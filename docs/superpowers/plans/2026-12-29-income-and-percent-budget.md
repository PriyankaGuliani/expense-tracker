# Income and Percent-of-Income Budget Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the user log income, see what percentage of the month's income she has spent, and set an overall budget as a percentage of that month's income.

**Architecture:** Extend the existing pure modules (`model.js`, `backup.js`, `summary.js`, `theme.js`) with income data and calculations, unit-tested first; then update the Add, Summary and Budgets screens to use them. Existing saved data and backups must keep loading.

**Tech Stack:** Plain HTML/ES modules, `node:test` (`npm test`), localStorage. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-29-income-and-percent-budget-design.md` (extends `2026-12-28-expense-tracker-design.md`)

## Global Constraints

- Money is integer cents; amounts use `parseAmount` rules (0.01 to 1,000,000, max 2 decimals).
- Income sources are fixed: ids `paycheque`, `side`, `gift`, `refund`, `other-income` named Paycheque, Side income, Gift, Refund, Other (emoji 💼 💻 🎁 ↩️ 📦).
- Income belongs to the month of its date.
- `budgetPercent` is a whole number 1-100 or `null`. Overall limit = `round(budgetPercent / 100 x month income)`.
- State `version` stays `1`. New fields `income: []` and `budgetPercent: null` are optional when loading/importing and always written when saving/exporting.
- Per-category budgets stay unchanged as optional extra limits.
- User text (notes) is only ever inserted as text nodes (`dom.js` `el()`); native `append()` prints falsy values as text, so never pass `false`/`null` to it.
- Bump `VERSION` in `app/sw.js` so phones pick up the update; any new JS file must be added to `FILES` there.

## Review Focus

- Saved data from before this feature (no `income`/`budgetPercent`) must load as-is, not be treated as corrupt and set aside. (Task 1)
- A month with no income: no `NaN`, `Infinity`, or division by zero anywhere; the Summary says "No income logged" and Budgets says "Add income to see your limit". (Tasks 2, 4)
- Percent input `0`, `101`, `12.5`, `abc`, empty: rejected with a message (empty clears the budget); nothing saved. (Tasks 1, 4)
- Spending above the limit or above income: the bar is capped at 100%, colour is red, and wording says "over". (Tasks 2, 4)
- Income dated in another month, or the third paycheque in a month, counts only for its own month and raises that month's limit. (Task 2)
- An income note containing `<b>` or `<script>` is shown literally; no stray `false`/`null` text on any screen. (Task 3)

---

## File Structure

```
app/js/model.js       + INCOME_SOURCES, addIncome, updateIncome, deleteIncome, setBudgetPercent, parsePercent; createState gains income/budgetPercent
app/js/backup.js      parseImport accepts missing income/budgetPercent, validates them when present, always returns both
app/js/summary.js     + monthIncome, incomeSpentRatio, overallLimit, leftToSpend
app/js/theme.js       + incomeStyle
app/js/views/add.js   Expense | Income switch, income form and list
app/js/views/summary.js   income card, "% of income spent", left to spend
app/js/views/budgets.js   overall budget percent field
app/sw.js             VERSION bump
tests/model.test.js  tests/backup.test.js  tests/storage.test.js  tests/summary.test.js  tests/theme.test.js
```

Updated state shape: `State = { version: 1, currency, categories, expenses, budgets, income: {id: string, amountCents: number, source: string, note: string, date: 'YYYY-MM-DD'}[], budgetPercent: number | null }`

---

### Task 1: Income in the model, import and storage

**Files:**
- Modify: `app/js/model.js`, `app/js/backup.js`
- Test: `tests/model.test.js`, `tests/backup.test.js`, `tests/storage.test.js`

**Interfaces:**
- Produces (`model.js`; state functions are pure, return a new `State`, and throw `Error` with a readable message on invalid input):
  - `INCOME_SOURCES: { id: string, name: string }[]` (the five above, in that order)
  - `addIncome(state, { amount: number, source: string, note?: string, date: string }): State`
  - `updateIncome(state, id: string, patch: Partial<{ amount, source, note, date }>): State`
  - `deleteIncome(state, id: string): State`
  - `setBudgetPercent(state, percent: number | null): State`
  - `parsePercent(text: string): number | null` (whole number 1-100 after trimming, else `null`)
  - `createState()` now includes `income: []` and `budgetPercent: null`
- Produces (`backup.js`): `parseImport(text)` returns a `State` that always has `income` and `budgetPercent` (defaults `[]` / `null` when absent).

- [ ] **Step 1: Write failing tests**
  - `model`: `createState()` has `income` `[]` and `budgetPercent` `null`; `INCOME_SOURCES.map(s => s.id)` is `['paycheque','side','gift','refund','other-income']`.
  - `addIncome(createState(), {amount: 1234.56, source: 'paycheque', date: '2026-12-05'})` stores `amountCents` `123456`, `note` `''`, an `id`; throws for unknown source, date `'2026-13-40'`, amounts `0`, `-1`, `0.004`, `NaN`; original state not mutated.
  - `updateIncome` / `deleteIncome` change only the target entry; `updateIncome` throws for an unknown source or unknown id.
  - `setBudgetPercent(s, 80).budgetPercent === 80`; `null` clears; throws for `0`, `101`, `12.5`, `NaN`.
  - `parsePercent`: `'80'` and `' 80 '` give `80`; `'0'`, `'101'`, `'12.5'`, `'abc'`, `''` give `null`.
  - `backup`: a state JSON without `income`/`budgetPercent` (an "old" export) imports with `income` `[]` and `budgetPercent` `null`; round trip of a state with income and `budgetPercent: 80` is deep-equal; `parseImport` throws for income with an unknown source, non-integer `amountCents`, bad date, and for `budgetPercent` `0`, `101`, `1.5`, `'x'`.
  - `storage`: a saved pre-feature state (JSON without the new fields but with an expense) `load`s with the expense intact, `income` `[]`, and nothing under `KEY + ':corrupt'`.
- [ ] **Step 2: Run `npm test`; expect the new tests FAIL**
- [ ] **Step 3: Implement in `model.js`** (reuse `toCents`, `checkDate`; a `checkSource` helper beside `checkCategory`) **and `backup.js`** (default the missing fields before validating; validate each income entry like an expense but against `INCOME_SOURCES` ids).
- [ ] **Step 4: Run `npm test`; expect all PASS**
- [ ] **Step 5: Commit**

---

### Task 2: Income summaries

**Files:**
- Modify: `app/js/summary.js`
- Test: `tests/summary.test.js`

**Interfaces:**
- Consumes: `State`, `addIncome`, `addExpense`, `setBudgetPercent`, `setBudget` (Task 1 and earlier), existing `monthTotal`, `monthRemaining`.
- Produces (`summary.js`):
  - `monthIncome(state, ym: string): number` (cents)
  - `incomeSpentRatio(state, ym): number | null` (month spending / month income; `null` when income is 0; may exceed 1)
  - `overallLimit(state, ym): number | null` (cents; `null` when `budgetPercent` is `null` or the month has no income)
  - `leftToSpend(state, ym): { cents: number, basis: 'overall' | 'category' } | null`

- [ ] **Step 1: Write failing tests** using income: paycheque 2000.00 on `2026-12-05` and `2026-12-19`, side 150.50 on `2026-12-20`, paycheque 100.00 on `2026-11-30`:
  - `monthIncome(s, '2026-12') === 415050`; `'2026-11' === 10000`; `'2027-01' === 0` (third paycheque or other-month income only counts for its own month)
  - with `83010` cents spent in December, `incomeSpentRatio === 0.2`; `incomeSpentRatio(s, '2027-01') === null`; spending 500000 gives a ratio above 1
  - `overallLimit` with `budgetPercent` 80 is `332040`; `null` with no percent; `null` for `'2027-01'`
  - `leftToSpend` with percent 80 and `83010` spent is `{ cents: 249030, basis: 'overall' }`; overspending the limit gives a negative `cents`; with no percent but a per-category budget it equals `{ cents: monthRemaining(...), basis: 'category' }`; with neither it is `null`; a percent set but no income in the month falls back to the category figure or `null`
- [ ] **Step 2: Run; expect FAIL**
- [ ] **Step 3: Implement** the four functions in `summary.js` (`Math.round` for the limit).
- [ ] **Step 4: Run; expect PASS**
- [ ] **Step 5: Commit**

---

### Task 3: Add screen with Income

**Files:**
- Modify: `app/js/theme.js`, `app/js/views/add.js`, `app/js/main.js`, `app/styles.css`
- Test: `tests/theme.test.js`

**Interfaces:**
- Consumes: Task 1 model functions, `formatMoney`, `categoryStyle`.
- Produces: `incomeStyle(source: string): { emoji: string, color: string }` in `theme.js` (the five emoji above, distinct colours, a usable default for unknown ids). `ui` gains `kind: 'expense' | 'income'` (default `'expense'`) in `main.js`; switching `kind` or tabs clears `ui.editingId`.

- [ ] **Step 1: Write failing test** `incomeStyle` returns five distinct emoji/colour pairs for the five source ids and a non-empty default for `'x'` and `undefined`.
- [ ] **Step 2: Run; expect FAIL. Implement `incomeStyle`; run; expect PASS.**
- [ ] **Step 3: Build the Add screen changes.** An `Expense | Income` segmented switch above the form (`aria-pressed` on the active one). Income mode: amount (same field and error text as expenses), source chips from `INCOME_SOURCES` using `incomeStyle`, optional note, date defaulting to `todayLocal()`, Save/Update. The Recent list shows income entries (newest first, same "Show older" behaviour) with emoji, source name, note on its own line, date, amount, Edit and Delete (confirm). Expense mode is unchanged. Nothing falsy is passed to native `append()`.
- [ ] **Step 4: Check in the browser at iPhone size (`npx serve app`, or the existing throwaway Playwright scripts outside the repo)** — and compare with the expected result:
  - Switch to Income, add `2,000` Paycheque: appears as `$2,000.00` in the income list and not in the expense list; survives reload
  - Empty / `0` / `abc` / `0.004`: error shown, nothing added
  - Note `<b>hi</b><script>alert(1)</script>`: shown literally, no alert
  - Edit changes amount and source; Delete removes after confirmation
  - No stray `false`/`null`/`undefined` text on the Add screen in either mode, with and without entries
  - All earlier checks still pass (expense add/edit/delete, 17-item UI run)
- [ ] **Step 5: Commit**

---

### Task 4: Summary and Budgets screens

**Files:**
- Modify: `app/js/views/summary.js`, `app/js/views/budgets.js`, `app/styles.css`

**Interfaces:**
- Consumes: Task 2 summaries, `setBudgetPercent`, `parsePercent`, `budgetStatus`, `formatMoney`.
- Produces:
  - Summary: below the month total card, an income line (`Income $X`; `No income logged` when 0). When income > 0: `N% of income spent` (rounded whole number) with a bar whose fill is `min(ratio, 1)`; colour from `budgetStatus(spent, limit)` when `overallLimit` exists, otherwise the accent colour. Left-to-spend line from `leftToSpend`: `$X left to spend` or `$X over budget` (red) when negative.
  - Budgets: an "Overall budget" card at the top: a percent field (empty clears, invalid shows `Enter a whole percent from 1 to 100, or leave it empty`), text under it showing `= $X of this month's $Y income`, or `Add income to see your limit` when this month has no income.

- [ ] **Step 1: Build both changes.**
- [ ] **Step 2: Check in the browser:**
  - No income in the month: Summary shows `No income logged`, no percent bar, no `NaN`/`Infinity`; Budgets shows `Add income to see your limit`
  - Income `2,000` + `2,000` + `150.50` (total `$4,150.50`) and spending `830.10`: Summary shows `20% of income spent`; set overall `80`: Budgets shows `= $3,320.40 of this month's $4,150.50 income`; Summary left to spend is `$2,490.30` (limit minus spent)
  - Spend beyond the limit: red bar capped at the full width, text says over budget; spend beyond income: percent above 100 shown and bar capped
  - Percent `0`, `101`, `12.5`, `abc`: error shown, saved value unchanged; empty clears and Summary falls back to the per-category left-to-spend
  - Income dated last month does not appear in this month's totals; the month picker shows that month's own income
  - Export then import a backup containing income and a percent: all restored; importing an old-format backup (no income fields) works
  - All earlier checks still pass
- [ ] **Step 3: Commit**

---

### Task 5: Release prep

**Files:**
- Modify: `app/sw.js`

- [ ] **Step 1:** Bump `VERSION` (currently `'v3'`) to `'v4'`; no new files, so `FILES` is unchanged.
- [ ] **Step 2: Run everything:** `npm test` (expect all PASS), the full UI check, the offline check (expect the precache count and `expenses-v4` cache name updated in the throwaway script, and offline reload still works).
- [ ] **Step 3: Commit.** Publishing (push to the user's GitHub) is left to the user's go-ahead.

---

## Self-review notes

- Spec coverage: income logging/edit/delete (T1, T3), fixed sources (T1, T3), income card and % spent (T2, T4), left to spend (T2, T4), percent budget and dollar display (T1, T2, T4), old data and backups (T1), approach A with category budgets intact (T2 fallback, T4).
- Names used consistently: `monthIncome`, `incomeSpentRatio`, `overallLimit`, `leftToSpend`, `setBudgetPercent`, `parsePercent`, `incomeStyle`, `INCOME_SOURCES`, `ui.kind`.
- UI screens are verified by browser checks as in the first plan, not committed tests.
