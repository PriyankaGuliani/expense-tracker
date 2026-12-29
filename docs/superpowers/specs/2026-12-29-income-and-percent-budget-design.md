# Income and percent-of-income budget - Design

Extends `2026-12-28-expense-tracker-design.md`.

## Intent and why
Priyanka gets a biweekly paycheque plus other income. She wants to log income per month, see what percentage of it she has spent, and set her overall budget as a percentage of that month's income. Purpose: see at a glance how much of what she earned is gone and whether she is on track.

## Goals
- Log income (amount, source, date, optional note); edit and delete it.
- Sources (fixed, not editable): Paycheque, Side income, Gift, Refund, Other (emoji 💼 💻 🎁 ↩️ 📦).
- Summary shows the month's income, "N% of income spent" with a progress bar, and what is left.
- Overall budget = a whole-number percent (1-100) of the month's income, set on the Budgets screen, showing the dollar limit it works out to; with no income logged it says "Add income to see your limit".
- Existing per-category budgets stay as optional extra limits (approach A below).
- Existing saved data and older backup files keep working; backups include income.

## Non-goals
Recurring/automatic paycheques, editable income sources, splitting the percentage across categories, multi-currency.

## Anti-goals
Anything that breaks or loses existing data; a second place to log expenses that confuses the five-second add flow.

## Approaches considered
1. **Overall limit only (chosen):** one percent-of-income limit; per-category budgets unchanged. Simple; matches how she described it.
2. Split the percentage across categories: more setup, limits shift with income. Rejected as too heavy.

## Decisions
- Income belongs to the month of its date.
- Data: `state.income: {id, amountCents, source, note, date}[]` and `state.budgetPercent: number | null`. State `version` stays 1; loading/importing treats missing `income` as `[]` and missing `budgetPercent` as `null`, and exports always include both.
- Add screen: Expense | Income switch at the top; Income uses the same amount rules (0.01-1,000,000, max 2 decimals), source chips and date; the Recent list shows the selected kind.
- Overall limit (cents) = round(budgetPercent/100 x month income). Percent spent = total spent / month income, shown as a whole percent and `null`/"no income logged" when income is 0; bar fills to at most 100% and uses the existing ok/warn/over colours against the limit when one exists.
- "Left to spend" on Summary: overall limit minus spending when a percent budget exists; otherwise the existing per-category figure; spending beyond it shows "over budget".
- Biweekly note: months with three paycheques get a higher limit automatically; no special handling.

## Left to the builder
Exact layout and copy, chip styling for income sources, how the Expense/Income switch looks.
