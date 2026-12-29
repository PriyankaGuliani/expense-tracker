import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, addIncome, addExpense, setBudgetPercent, setBudget } from '../app/js/model.js';
import { monthIncome, incomeSpentRatio, overallLimit, leftToSpend, monthRemaining, availableMonths } from '../app/js/summary.js';

const earn = (s, amount, source, date) => addIncome(s, { amount, source, date });
const spend = (s, amount, date = '2026-12-10') => addExpense(s, { amount, categoryId: 'food', date });

let base = createState();
base = earn(base, 2000, 'paycheque', '2026-12-05');
base = earn(base, 2000, 'paycheque', '2026-12-19');
base = earn(base, 150.5, 'side', '2026-12-20');
base = earn(base, 100, 'paycheque', '2026-11-30');

test('monthIncome counts each income only in its own month', () => {
  assert.equal(monthIncome(base, '2026-12'), 415050);
  assert.equal(monthIncome(base, '2026-11'), 10000);
  assert.equal(monthIncome(base, '2027-01'), 0);
});

test('incomeSpentRatio is spent / income, null without income, may exceed 1', () => {
  assert.equal(incomeSpentRatio(spend(base, 830.1), '2026-12'), 0.2);
  assert.equal(incomeSpentRatio(spend(base, 830.1, '2027-01-03'), '2027-01'), null);
  assert.ok(incomeSpentRatio(spend(base, 5000), '2026-12') > 1);
});

test('overallLimit is round(percent x income); null without percent or without income', () => {
  assert.equal(overallLimit(setBudgetPercent(base, 80), '2026-12'), 332040);
  assert.equal(overallLimit(base, '2026-12'), null);
  assert.equal(overallLimit(setBudgetPercent(base, 80), '2027-01'), null);
  const odd = setBudgetPercent(earn(createState(), 0.03, 'gift', '2026-12-01'), 50);
  assert.equal(overallLimit(odd, '2026-12'), 2); // 1.5 cents rounds to 2
});

test('leftToSpend uses the overall limit when a percent budget and income exist', () => {
  const s = spend(setBudgetPercent(base, 80), 830.1);
  assert.deepEqual(leftToSpend(s, '2026-12'), { cents: 249030, basis: 'overall' });
  const over = spend(setBudgetPercent(base, 80), 3500);
  assert.ok(leftToSpend(over, '2026-12').cents < 0);
});

test('leftToSpend falls back to per-category budgets, then null', () => {
  const cat = spend(setBudget(base, 'food', 100), 30);
  assert.deepEqual(leftToSpend(cat, '2026-12'), { cents: monthRemaining(cat, '2026-12'), basis: 'category' });
  assert.equal(leftToSpend(spend(base, 30), '2026-12'), null);
  // percent set but this month has no income: fall back
  const noIncome = setBudget(setBudgetPercent(base, 80), 'food', 100);
  assert.equal(leftToSpend(noIncome, '2027-01').basis, 'category');
  assert.equal(leftToSpend(setBudgetPercent(base, 80), '2027-01'), null);
});

test('availableMonths also lists months that only have income, newest first', () => {
  let s = earn(createState(), 100, 'gift', '2026-09-02');
  s = spend(s, 5, '2026-11-05');
  assert.deepEqual(availableMonths(s, '2026-12-29'), ['2026-12', '2026-11', '2026-09']);
});
