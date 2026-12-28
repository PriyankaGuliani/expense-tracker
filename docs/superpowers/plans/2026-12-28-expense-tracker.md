# Expense Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An installable iPhone web app (PWA) for logging expenses in ~5 seconds, seeing monthly spending by category, and optionally budgeting per category.

**Architecture:** Plain HTML + ES modules, no build step, no dependencies. All logic (state changes, summaries, storage, backup) lives in small pure modules under `app/js/` that are unit-tested with Node's built-in test runner. A thin UI layer renders screens from that state. Data lives in `localStorage` on the device; a service worker makes it work offline.

**Tech Stack:** HTML/CSS/JS (ES modules), `node:test` for tests, static hosting over HTTPS for install.

**Spec:** `docs/superpowers/specs/2026-12-28-expense-tracker-design.md`

## Global Constraints

- Target: iPhone Safari, installed via "Share > Add to Home Screen".
- Local-only storage; no accounts, no server calls, no analytics.
- Home screen is the Add Expense screen; adding an expense takes amount, category, optional note, date defaulting to today.
- Default categories: Food, Transport, Rent, Bills, Shopping, Health, Fun, Other (user can add and rename; none can be deleted, so expenses never lose their category).
- Default currency symbol `$`, configurable.
- Budget colour levels: amber at >= 80% of budget, red when spending is over budget (> 100%).
- Money is stored as integer cents everywhere.
- Out of scope: bank sync, receipt scanning, multi-currency, multi-device sync.

## Review Focus

- Amount text like `12,50`, `12.5`, `""`, `0`, `-3`, `abc`, `1e9`: comma decimals accepted; empty/zero/negative/non-numeric/absurdly large rejected with a message and nothing stored. (Task 1)
- Logging an expense at 11:30pm local time: it must land on today's local date, not tomorrow's UTC date. (Task 1)
- Corrupt or empty saved data: app opens with a fresh state instead of crashing, and the corrupt text is kept under a backup key rather than overwritten. (Task 3)
- Importing a malformed, wrong-version, or inconsistent file (expense pointing at unknown category): rejected with a message, existing data untouched. (Task 3)
- Note text containing `<script>` or `<b>`: shown literally, never interpreted as HTML. (Task 4)

---

## File Structure

```
package.json                 {"type":"module","scripts":{"test":"node --test tests/"}}
app/index.html               shell: nav bar + <main id="view">, registers sw.js
app/styles.css               mobile-first styles
app/manifest.webmanifest     PWA manifest
app/sw.js                    cache-first offline service worker
app/icons/                   apple-touch-icon.png (180), icon-192.png, icon-512.png
app/js/model.js              state shape + pure state changes + amount/date helpers
app/js/summary.js            pure month totals, category breakdown, budget status
app/js/storage.js            load/save state via a storage object
app/js/backup.js             export/import JSON
app/js/main.js               wires state, storage, navigation, re-render
app/js/views/add.js          Add Expense + recent list (edit/delete)
app/js/views/summary.js      month picker, total, category breakdown
app/js/views/budgets.js      per-category budget editing + progress bars
app/js/views/settings.js     currency, categories, export/import
tests/model.test.js  tests/summary.test.js  tests/storage.test.js  tests/backup.test.js
```

State shape (used by every task):
`State = { version: 1, currency: string, categories: {id: string, name: string}[], expenses: {id: string, amountCents: number, categoryId: string, note: string, date: 'YYYY-MM-DD'}[], budgets: Record<categoryId, number /*cents*/> }`

---

### Task 1: Project setup and model

**Files:**
- Create: `package.json`, `app/js/model.js`, `tests/model.test.js`
- Run once: `git init` in the project root

**Interfaces:**
- Produces (all in `app/js/model.js`; every state function is pure and returns a new `State`, throwing `Error` with a user-readable message on invalid input):
  - `createState(): State` (default categories with ids `food, transport, rent, bills, shopping, health, fun, other`, currency `'$'`)
  - `parseAmount(text: string): number | null` (dollars as a number; `null` if invalid)
  - `todayLocal(now?: Date): string` (local `YYYY-MM-DD`)
  - `addExpense(state, { amount: number, categoryId: string, note?: string, date: string }): State`
  - `updateExpense(state, id: string, patch: Partial<{amount:number, categoryId:string, note:string, date:string}>): State`
  - `deleteExpense(state, id: string): State`
  - `addCategory(state, name: string): State`, `renameCategory(state, id: string, name: string): State` (trimmed, non-empty, case-insensitive unique)
  - `setBudget(state, categoryId: string, amount: number | null): State` (`null` removes it)
  - `setCurrency(state, symbol: string): State`

- [ ] **Step 1: `git init`; create `package.json` as above**
- [ ] **Step 2: Write failing tests in `tests/model.test.js`**
  - `parseAmount('12.5') === 12.5`, `parseAmount('12,50') === 12.5`, `parseAmount(' 7 ') === 7`
  - `parseAmount` returns `null` for `''`, `'0'`, `'-3'`, `'abc'`, `'1e9'`, `'1000000000'` (upper limit: 1,000,000 dollars)
  - `todayLocal(new Date(2026, 11, 28, 23, 30))` is `'2026-12-28'` (local constructor, so the test is timezone-independent)
  - `addExpense` stores `amountCents` as `Math.round(amount*100)`: adding `0.1` then `0.2` sums to exactly `30` cents
  - `addExpense` throws on unknown `categoryId`, bad date (`'2026-13-40'`), non-positive amount; original state is not mutated
  - `updateExpense`/`deleteExpense` change only the target expense
  - `addCategory` rejects `'  '` and `'food'` (duplicate of Food); `renameCategory` keeps the id
  - `setBudget(s,'food',200)` stores `20000`; `setBudget(s,'food',null)` removes the key
- [ ] **Step 3: Run `npm test`; expect FAIL (module not found)**
- [ ] **Step 4: Implement `app/js/model.js`** — ids for new expenses/categories from `crypto.randomUUID()`; date validity checked by round-tripping through `new Date(y, m-1, d)`.
- [ ] **Step 5: Run `npm test`; expect all PASS**
- [ ] **Step 6: Commit**

---

### Task 2: Summaries and budget status

**Files:**
- Create: `app/js/summary.js`, `tests/summary.test.js`

**Interfaces:**
- Consumes: `State`, `createState`, `addExpense`, `setBudget` from Task 1.
- Produces (`app/js/summary.js`):
  - `monthKey(date: string): string` (`'2026-12-28'` -> `'2026-12'`)
  - `monthTotal(state, ym: string): number` (cents)
  - `byCategory(state, ym): { categoryId: string, name: string, totalCents: number, share: number /*0..1*/ }[]` (only categories with spending, sorted highest first)
  - `budgetStatus(spentCents: number, budgetCents: number | undefined): { ratio: number, level: 'none' | 'ok' | 'warn' | 'over' }`
  - `monthRemaining(state, ym): number | null` (sum of budgets minus spending in budgeted categories; `null` if no budgets set)
  - `availableMonths(state, today: string): string[]` (every month with expenses plus the current one, newest first)
  - `formatMoney(cents: number, currency: string): string` (e.g. `'$1,234.50'`)

- [ ] **Step 1: Write failing tests**
  - `monthTotal` ignores other months; empty month is `0`
  - `byCategory` shares sum to 1 (within 1e-9), sorted descending, zero-spend categories omitted
  - `budgetStatus(7999, 10000).level === 'ok'`, `(8000, 10000) === 'warn'`, `(10000, 10000) === 'warn'`, `(10001, 10000) === 'over'`, `(500, undefined) === 'none'`
  - `monthRemaining` is `null` with no budgets; with Food budget 100 and 30 spent on Food plus 50 spent on Fun (unbudgeted) it is `7000`
  - `availableMonths` includes the current month even when it has no expenses
  - `formatMoney(123450, '$') === '$1,234.50'`
- [ ] **Step 2: Run; expect FAIL**
- [ ] **Step 3: Implement `app/js/summary.js`** (use `toLocaleString('en-US')` for thousands separators)
- [ ] **Step 4: Run; expect PASS**
- [ ] **Step 5: Commit**

---

### Task 3: Storage and backup

**Files:**
- Create: `app/js/storage.js`, `app/js/backup.js`, `tests/storage.test.js`, `tests/backup.test.js`

**Interfaces:**
- Consumes: `State`, `createState`, `addExpense` from Task 1.
- Produces:
  - `storage.js`: `KEY = 'expense-tracker:v1'`; `load(store: {getItem, setItem}): State`; `save(store, state): void`. Tests use a plain in-memory object as `store`.
  - `backup.js`: `exportJson(state): string` (pretty-printed); `parseImport(text: string): State` (throws `Error` with a readable message)

- [ ] **Step 1: Write failing tests**
  - `load` on an empty store returns `createState()`; `save` then `load` round-trips equal state
  - `load` with `'{not json'` in the store returns `createState()` and the raw text is now under `KEY + ':corrupt'`
  - `parseImport(exportJson(s))` deep-equals `s`
  - `parseImport` throws for: invalid JSON, `version: 2`, missing `expenses`, expense with unknown `categoryId`, non-integer `amountCents`, bad date
- [ ] **Step 2: Run; expect FAIL**
- [ ] **Step 3: Implement both modules** — validation lives in `parseImport`; `load` reuses it, treating any throw as corrupt.
- [ ] **Step 4: Run; expect PASS**
- [ ] **Step 5: Commit**

---

### Task 4: App shell and Add Expense screen

**Files:**
- Create: `app/index.html`, `app/styles.css`, `app/js/main.js`, `app/js/views/add.js`

**Interfaces:**
- Consumes: Tasks 1-3 modules.
- Produces:
  - `main.js`: holds the single `state`; `dispatch(fn: (state) => State)` applies a model function, calls `save`, re-renders. Bottom nav with four tabs (Add, Summary, Budgets, Settings); Add is the default.
  - Each view exports `render(container: HTMLElement, state: State, dispatch: Function, ui: {month?: string}): void`.
  - `views/add.js`: amount field (`inputmode="decimal"`, autofocus), category chips, optional note, date (defaults to `todayLocal()`), Save button; inline error text from model errors; below it, the last 20 expenses, each with Edit and Delete (delete asks for confirmation).

- [ ] **Step 1: Build the shell and Add view.** All user-supplied text (notes, category names) is inserted with `textContent`, never `innerHTML`.
- [ ] **Step 2: Serve and check by hand** — run `npx serve app` (or `python -m http.server -d app`) and open in a desktop browser with the device toolbar set to iPhone:
  - Add `12,50` Food: appears in the list as `$12.50` and survives a page reload
  - Submit empty / `0` / `abc`: error shown, nothing added
  - Note `<b>hi</b><script>alert(1)</script>`: shown literally, no alert
  - Edit changes amount and category; Delete removes after confirmation
- [ ] **Step 3: Commit**

---

### Task 5: Summary and Budgets screens

**Files:**
- Create: `app/js/views/summary.js`, `app/js/views/budgets.js`; modify `app/styles.css`

**Interfaces:**
- Consumes: Task 2 functions, `setBudget`.
- Produces:
  - Summary view: month picker (from `availableMonths`, defaults to current, stored in `ui.month`), big month total, "left to spend" line when `monthRemaining` is not `null`, category list with horizontal bars and `%` ordered by `byCategory`; empty-state text "No spending this month yet" when total is 0.
  - Budgets view: one row per category with a budget input, spent-this-month, progress bar coloured by `budgetStatus` (`ok` green, `warn` amber, `over` red, `none` grey, no bar); clearing the field removes the budget.

- [ ] **Step 1: Build both views**
- [ ] **Step 2: Check by hand**
  - Summary matches the Add list totals; switching to an earlier month (add an expense dated last month to test) shows only that month
  - Food budget 100: spend 79 -> green, 80 -> amber, 100 -> amber, 101 -> red
  - Empty month shows the empty-state text, no NaN or division errors
- [ ] **Step 3: Commit**

---

### Task 6: Settings (currency, categories, backup)

**Files:**
- Create: `app/js/views/settings.js`

**Interfaces:**
- Consumes: `setCurrency`, `addCategory`, `renameCategory`, `exportJson`, `parseImport`, `save`.
- Produces: Settings view with currency symbol field, category list (rename inline, add new), "Export backup" (downloads `expenses-YYYY-MM-DD.json`), "Import backup" (file picker; confirms "This replaces all current data" before replacing; shows the error message and keeps current data if `parseImport` throws).

- [ ] **Step 1: Build the view.** Import replaces state only after `parseImport` succeeds and the user confirms.
- [ ] **Step 2: Check by hand**
  - Change currency to `£`: all screens show `£`
  - Add category "Pets", log an expense in it, rename it; the expense follows the rename
  - Export, clear site data, import the file: everything restored
  - Import a hand-broken file (delete a category the expenses use): error shown, data unchanged
- [ ] **Step 3: Commit**

---

### Task 7: Installable and offline

**Files:**
- Create: `app/manifest.webmanifest`, `app/sw.js`, `app/icons/*`; modify `app/index.html`

**Interfaces:**
- Produces: manifest (`name` "Expenses", `display: standalone`, `start_url: "./"`, theme colour, 192/512 icons); `<link rel="apple-touch-icon">` (180px PNG), `apple-mobile-web-app-capable`, viewport with `viewport-fit=cover`; `sw.js` precaches every file under `app/` and serves cache-first, with a cache name containing a version constant to bump on change.

- [ ] **Step 1: Create icons** (a solid-colour square with a `$` is fine; generate with a throwaway canvas page, not committed code) and the manifest, meta tags and service worker.
- [ ] **Step 2: Check offline on desktop** — load via `npx serve app`, stop the server, reload: the app still works and data persists.
- [ ] **Step 3: Hosting — confirm with Priyanka before publishing.** Deploying makes the app's code public at a URL (her data stays on her phone). Offer Netlify Drop or GitHub Pages and use whichever she picks.
- [ ] **Step 4: Check on her iPhone** — open the URL in Safari, Share > Add to Home Screen, launch from the icon: opens full-screen with no browser bar; add an expense; turn on airplane mode, reopen: app and data still there.
- [ ] **Step 5: Commit**

---

## Self-review notes

- Spec coverage: fast add (T4), edit/delete (T4), summary + past months (T5), budgets with amber/red (T2, T5), offline + install (T7), export/import (T3, T6), categories add/rename and currency (T1, T6). No gaps.
- Names checked across tasks: `monthKey`, `byCategory`, `budgetStatus`, `monthRemaining`, `availableMonths`, `formatMoney`, `parseImport`, `exportJson` are used as defined.
- Not automated: UI screens are verified by the manual checks listed in each task; all logic they depend on is unit-tested.
