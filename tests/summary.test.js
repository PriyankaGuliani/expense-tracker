import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, addExpense, setBudget } from '../app/js/model.js';
import {
  monthKey, monthTotal, byCategory, budgetStatus, monthRemaining, availableMonths, formatMoney,
} from '../app/js/summary.js';

const add = (s, amount, categoryId, date) => addExpense(s, { amount, categoryId, date });

test('monthKey cuts the year-month', () => {
  assert.equal(monthKey('2026-12-28'), '2026-12');
});

test('monthTotal ignores other months; empty month is 0', () => {
  let s = add(createState(), 10, 'food', '2026-12-01');
  s = add(s, 5, 'fun', '2026-11-30');
  assert.equal(monthTotal(s, '2026-12'), 1000);
  assert.equal(monthTotal(s, '2026-10'), 0);
});

test('byCategory sorts descending, omits zero spend, shares sum to 1', () => {
  let s = add(createState(), 10, 'food', '2026-12-01');
  s = add(s, 30, 'rent', '2026-12-02');
  s = add(s, 10, 'food', '2026-12-03');
  const r = byCategory(s, '2026-12');
  assert.deepEqual(r.map((c) => c.categoryId), ['rent', 'food']);
  assert.equal(r[0].name, 'Rent');
  assert.equal(r[0].totalCents, 3000);
  assert.equal(r[1].totalCents, 2000);
  assert.ok(Math.abs(r.reduce((t, c) => t + c.share, 0) - 1) < 1e-9);
  assert.deepEqual(byCategory(s, '2026-01'), []);
});

test('budgetStatus levels at the 80% and 100% boundaries', () => {
  assert.equal(budgetStatus(7999, 10000).level, 'ok');
  assert.equal(budgetStatus(8000, 10000).level, 'warn');
  assert.equal(budgetStatus(10000, 10000).level, 'warn');
  assert.equal(budgetStatus(10001, 10000).level, 'over');
  assert.equal(budgetStatus(500, undefined).level, 'none');
  assert.equal(budgetStatus(5000, 10000).ratio, 0.5);
});

test('monthRemaining is null without budgets; counts only budgeted categories', () => {
  let s = add(createState(), 30, 'food', '2026-12-01');
  s = add(s, 50, 'fun', '2026-12-02');
  assert.equal(monthRemaining(s, '2026-12'), null);
  s = setBudget(s, 'food', 100);
  assert.equal(monthRemaining(s, '2026-12'), 7000);
});

test('availableMonths includes current month even when empty, newest first', () => {
  let s = add(createState(), 1, 'food', '2026-10-05');
  s = add(s, 1, 'food', '2026-12-05');
  assert.deepEqual(availableMonths(s, '2027-01-02'), ['2027-01', '2026-12', '2026-10']);
});

test('formatMoney adds thousands separators and two decimals', () => {
  assert.equal(formatMoney(123450, '$'), '$1,234.50');
  assert.equal(formatMoney(5, '£'), '£0.05');
});
