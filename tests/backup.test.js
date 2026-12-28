import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, addExpense, setBudget } from '../app/js/model.js';
import { exportJson, parseImport } from '../app/js/backup.js';

const sample = () => {
  let s = addExpense(createState(), { amount: 12.34, categoryId: 'food', note: 'lunch', date: '2026-12-28' });
  return setBudget(s, 'food', 100);
};

test('parseImport(exportJson(s)) round-trips', () => {
  const s = sample();
  assert.deepEqual(parseImport(exportJson(s)), s);
});

const mutate = (fn) => {
  const o = JSON.parse(exportJson(sample()));
  fn(o);
  return JSON.stringify(o);
};

test('parseImport rejects malformed or inconsistent files', () => {
  assert.throws(() => parseImport('{not json'), /valid/i);
  assert.throws(() => parseImport(mutate((o) => { o.version = 2; })), /version/i);
  assert.throws(() => parseImport(mutate((o) => { delete o.expenses; })));
  assert.throws(() => parseImport(mutate((o) => { o.expenses[0].categoryId = 'ghost'; })));
  assert.throws(() => parseImport(mutate((o) => { o.expenses[0].amountCents = 1.5; })));
  assert.throws(() => parseImport(mutate((o) => { o.expenses[0].date = '2026-02-31'; })));
  assert.throws(() => parseImport(mutate((o) => { o.budgets.ghost = 100; })));
  assert.throws(() => parseImport('null'));
  assert.throws(() => parseImport('[]'));
});
