# Expense Tracker (iPhone) - Design

## Intent and why
Priyanka tracks nothing today. The main goal is to see **where her money is going**; budgeting is secondary. Success: she logs expenses quickly enough to keep doing it, and can see spending by category for the month.

## Goals
- Add an expense in about 5 seconds (amount, category, optional note, date defaults to today).
- Monthly summary: total spent, breakdown by category, browsable past months.
- Optional monthly budget per category with progress bar (amber at 80%, red when over).
- Works offline, installs to iPhone home screen, looks like a normal app.
- Edit and delete past expenses.
- Export/import data as a file (backup).

## Non-goals
Bank syncing, receipt scanning, multiple currencies, multi-device sync, accounts/login.

## Anti-goals
Anything that makes logging slow or requires setup before first use. Sending financial data to any server.

## Constraints
- iPhone (Safari). Installed via "Share > Add to Home Screen".
- Needs to be served over HTTPS once for install; free static hosting (e.g. GitHub Pages or Netlify) is the proposed route.
- Data lives on the device (IndexedDB/localStorage). Installed home-screen apps are not subject to Safari's 7-day eviction of unused site data, but the export backup remains important. (Builder's call: confirm during implementation.)

## Approaches considered
1. **Installable web app (PWA), data on device** - chosen. No App Store, no fee, no server, private. Trade-off: no cross-device sync; less native feel.
2. Native iOS app (Swift) - best feel, but needs Mac/Xcode and an Apple developer account for easy installation. Too heavy.
3. Web app with cloud backend - enables sync but adds accounts, hosting cost and privacy risk. Not needed.

## Decisions (as agreed)
- Approach 1, local-only storage.
- Home screen is the add-expense screen.
- Categories ship with sensible defaults (food, transport, rent, bills, shopping, health, fun, other); user can add/rename.
- Default currency: not specified; builder's call is a single configurable currency symbol, defaulting to $.

## Left to the builder
Framework (plain HTML/JS or a light library), visual styling, chart style for the category breakdown, exact default category list, hosting steps.

## Size
Small project: one app, a few screens (Add, Summary, Budgets, Settings/Export).
