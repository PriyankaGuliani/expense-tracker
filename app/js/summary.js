// Pure read-only calculations over State. All money in integer cents.

export const monthKey = (date) => date.slice(0, 7);

const inMonth = (state, ym) => state.expenses.filter((e) => monthKey(e.date) === ym);

export function monthTotal(state, ym) {
  return inMonth(state, ym).reduce((t, e) => t + e.amountCents, 0);
}

export function byCategory(state, ym) {
  const totals = new Map();
  for (const e of inMonth(state, ym)) totals.set(e.categoryId, (totals.get(e.categoryId) ?? 0) + e.amountCents);
  const grand = [...totals.values()].reduce((t, n) => t + n, 0);
  return state.categories
    .filter((c) => totals.has(c.id))
    .map((c) => ({ categoryId: c.id, name: c.name, totalCents: totals.get(c.id), share: totals.get(c.id) / grand }))
    .sort((a, b) => b.totalCents - a.totalCents);
}

export function budgetStatus(spentCents, budgetCents) {
  if (!budgetCents) return { ratio: 0, level: 'none' };
  const ratio = spentCents / budgetCents;
  const level = spentCents > budgetCents ? 'over' : ratio >= 0.8 ? 'warn' : 'ok';
  return { ratio, level };
}

export function monthRemaining(state, ym) {
  const ids = Object.keys(state.budgets);
  if (ids.length === 0) return null;
  const budgeted = ids.reduce((t, id) => t + state.budgets[id], 0);
  const spent = inMonth(state, ym)
    .filter((e) => e.categoryId in state.budgets)
    .reduce((t, e) => t + e.amountCents, 0);
  return budgeted - spent;
}

export function availableMonths(state, today) {
  const set = new Set(state.expenses.map((e) => monthKey(e.date)));
  set.add(monthKey(today));
  return [...set].sort().reverse();
}

export function formatMoney(cents, currency) {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100).toLocaleString('en-US');
  return `${sign}${currency}${whole}.${String(abs % 100).padStart(2, '0')}`;
}
