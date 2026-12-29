import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, INCOME_SOURCES, addIncome, updateIncome, deleteIncome, setBudgetPercent, parsePercent, addExpense,
} from '../app/js/model.js';
import { exportJson, parseImport } from '../app/js/backup.js';
import { KEY, load } from '../app/js/storage.js';

const inc = (over = {}) => ({ amount: 1234.56, source: 'paycheque', date: '2026-12-05', ...over });

test('createState has no income and no percent budget', () => {
  const s = createState();
  assert.deepEqual(s.income, []);
  assert.equal(s.budgetPercent, null);
  assert.equal(s.version, 1);
});

test('INCOME_SOURCES are the five fixed sources in order', () => {
  assert.deepEqual(INCOME_SOURCES.map((s) => s.id), ['paycheque', 'side', 'gift', 'refund', 'other-income']);
  assert.deepEqual(INCOME_SOURCES.map((s) => s.name), ['Paycheque', 'Side income', 'Gift', 'Refund', 'Other']);
});

test('addIncome stores cents, empty note and an id', () => {
  const s = addIncome(createState(), inc());
  assert.equal(s.income[0].amountCents, 123456);
  assert.equal(s.income[0].note, '');
  assert.equal(s.income[0].source, 'paycheque');
  assert.ok(s.income[0].id);
});

test('addIncome rejects bad source, date and amounts; does not mutate', () => {
  const s = createState();
  assert.throws(() => addIncome(s, inc({ source: 'lottery' })));
  assert.throws(() => addIncome(s, inc({ date: '2026-13-40' })));
  for (const amount of [0, -1, 0.004, NaN]) assert.throws(() => addIncome(s, inc({ amount })), `amount ${amount}`);
  assert.deepEqual(s.income, []);
});

test('updateIncome and deleteIncome touch only the target', () => {
  let s = addIncome(createState(), inc({ amount: 1 }));
  s = addIncome(s, inc({ amount: 2 }));
  const [a, b] = s.income;
  const u = updateIncome(s, a.id, { amount: 5, source: 'gift', note: 'bday' });
  assert.equal(u.income[0].amountCents, 500);
  assert.equal(u.income[0].source, 'gift');
  assert.equal(u.income[0].note, 'bday');
  assert.deepEqual(u.income[1], b);
  assert.throws(() => updateIncome(s, a.id, { source: 'nope' }));
  assert.throws(() => updateIncome(s, 'missing', { amount: 1 }));
  assert.deepEqual(deleteIncome(s, a.id).income, [b]);
});

test('setBudgetPercent accepts whole 1-100 or null', () => {
  const s = createState();
  assert.equal(setBudgetPercent(s, 80).budgetPercent, 80);
  assert.equal(setBudgetPercent(setBudgetPercent(s, 80), null).budgetPercent, null);
  for (const bad of [0, 101, 12.5, NaN]) assert.throws(() => setBudgetPercent(s, bad), `percent ${bad}`);
});

test('parsePercent parses whole percents 1-100 only', () => {
  assert.equal(parsePercent('80'), 80);
  assert.equal(parsePercent(' 80 '), 80);
  for (const bad of ['0', '101', '12.5', 'abc', '']) assert.equal(parsePercent(bad), null, `should reject ${JSON.stringify(bad)}`);
});

const sample = () => setBudgetPercent(addIncome(addExpense(createState(), { amount: 5, categoryId: 'food', date: '2026-12-05' }), inc()), 80);

test('parseImport round-trips income and budgetPercent', () => {
  const s = sample();
  assert.deepEqual(parseImport(exportJson(s)), s);
});

test('parseImport accepts old data without income fields and fills defaults', () => {
  const old = JSON.parse(exportJson(sample()));
  delete old.income; delete old.budgetPercent;
  const s = parseImport(JSON.stringify(old));
  assert.deepEqual(s.income, []);
  assert.equal(s.budgetPercent, null);
  assert.equal(s.expenses.length, 1);
});

const mutate = (fn) => { const o = JSON.parse(exportJson(sample())); fn(o); return JSON.stringify(o); };

test('parseImport rejects invalid income and percent', () => {
  assert.throws(() => parseImport(mutate((o) => { o.income[0].source = 'lottery'; })));
  assert.throws(() => parseImport(mutate((o) => { o.income[0].amountCents = 1.5; })));
  assert.throws(() => parseImport(mutate((o) => { o.income[0].date = '2026-02-31'; })));
  assert.throws(() => parseImport(mutate((o) => { o.income = 'x'; })));
  for (const bad of [0, 101, 1.5, 'x']) assert.throws(() => parseImport(mutate((o) => { o.budgetPercent = bad; })), `percent ${bad}`);
});

test('saved data from before income existed loads intact and is not set aside as corrupt', () => {
  const store = { m: new Map(), getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }, setItem(k, v) { this.m.set(k, v); } };
  const old = JSON.parse(exportJson(sample()));
  delete old.income; delete old.budgetPercent;
  store.setItem(KEY, JSON.stringify(old));
  const s = load(store);
  assert.equal(s.expenses.length, 1);
  assert.deepEqual(s.income, []);
  assert.equal(store.getItem(KEY + ':corrupt'), null);
});
