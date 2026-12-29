import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, parseAmount, todayLocal, addExpense, updateExpense, deleteExpense,
  addCategory, renameCategory, setBudget, setCurrency,
} from '../app/js/model.js';

const base = () => createState();
const exp = (over = {}) => ({ amount: 10, categoryId: 'food', date: '2026-12-28', ...over });

test('createState has default categories, $ currency, no expenses', () => {
  const s = createState();
  assert.deepEqual(s.categories.map((c) => c.id),
    ['food', 'transport', 'rent', 'bills', 'shopping', 'health', 'fun', 'other']);
  assert.equal(s.currency, '$');
  assert.equal(s.version, 1);
  assert.deepEqual(s.expenses, []);
  assert.deepEqual(s.budgets, {});
});

test('parseAmount accepts dot and comma decimals and whitespace', () => {
  assert.equal(parseAmount('12.5'), 12.5);
  assert.equal(parseAmount('12,50'), 12.5);
  assert.equal(parseAmount(' 7 '), 7);
});

test('parseAmount rejects empty, zero, negative, non-numeric, exponent, too large', () => {
  for (const bad of ['', '0', '-3', 'abc', '1e9', '1000000000', '1000001']) {
    assert.equal(parseAmount(bad), null, `should reject ${JSON.stringify(bad)}`);
  }
  assert.equal(parseAmount('1000000'), 1000000);
});

test('todayLocal uses local date at 11:30pm', () => {
  assert.equal(todayLocal(new Date(2026, 11, 28, 23, 30)), '2026-12-28');
  assert.equal(todayLocal(new Date(2026, 0, 5, 0, 5)), '2026-01-05');
});

test('addExpense stores integer cents; 0.1 + 0.2 is exactly 30 cents', () => {
  let s = addExpense(base(), exp({ amount: 0.1 }));
  s = addExpense(s, exp({ amount: 0.2 }));
  assert.equal(s.expenses.reduce((t, e) => t + e.amountCents, 0), 30);
});

test('addExpense defaults note to empty string and assigns an id', () => {
  const s = addExpense(base(), exp());
  assert.equal(s.expenses[0].note, '');
  assert.ok(s.expenses[0].id);
});

test('addExpense throws on unknown category, bad date, non-positive amount; does not mutate', () => {
  const s = base();
  assert.throws(() => addExpense(s, exp({ categoryId: 'nope' })));
  assert.throws(() => addExpense(s, exp({ date: '2026-13-40' })));
  assert.throws(() => addExpense(s, exp({ amount: 0 })));
  assert.throws(() => addExpense(s, exp({ amount: -5 })));
  assert.throws(() => addExpense(s, exp({ amount: NaN })));
  assert.deepEqual(s.expenses, []);
});

test('updateExpense and deleteExpense touch only the target', () => {
  let s = addExpense(base(), exp({ amount: 1 }));
  s = addExpense(s, exp({ amount: 2 }));
  const [a, b] = s.expenses;
  const u = updateExpense(s, a.id, { amount: 5, categoryId: 'fun', note: 'x' });
  assert.equal(u.expenses[0].amountCents, 500);
  assert.equal(u.expenses[0].categoryId, 'fun');
  assert.equal(u.expenses[0].note, 'x');
  assert.deepEqual(u.expenses[1], b);
  assert.throws(() => updateExpense(s, a.id, { categoryId: 'nope' }));
  const d = deleteExpense(s, a.id);
  assert.deepEqual(d.expenses, [b]);
});

test('addCategory rejects blank and case-insensitive duplicates; renameCategory keeps id', () => {
  const s = base();
  assert.throws(() => addCategory(s, '  '));
  assert.throws(() => addCategory(s, 'food'));
  const a = addCategory(s, ' Pets ');
  const pets = a.categories.at(-1);
  assert.equal(pets.name, 'Pets');
  const r = renameCategory(a, pets.id, 'Animals');
  assert.equal(r.categories.at(-1).id, pets.id);
  assert.equal(r.categories.at(-1).name, 'Animals');
  assert.throws(() => renameCategory(a, pets.id, 'Fun'));
});

test('setBudget stores cents and null removes it', () => {
  const s = setBudget(base(), 'food', 200);
  assert.equal(s.budgets.food, 20000);
  assert.equal('food' in setBudget(s, 'food', null).budgets, false);
  assert.throws(() => setBudget(base(), 'nope', 5));
});

test('setCurrency trims and rejects blank', () => {
  assert.equal(setCurrency(base(), ' £ ').currency, '£');
  assert.throws(() => setCurrency(base(), ' '));
});

test('parseAmount allows at most two decimals (no sub-cent or 3-decimal amounts)', () => {
  for (const bad of ['0.004', '0.001', '12.345', '0.00']) {
    assert.equal(parseAmount(bad), null, `should reject ${bad}`);
  }
  assert.equal(parseAmount('0.01'), 0.01);
  assert.equal(parseAmount('12.5'), 12.5);
});

test('addExpense and setBudget reject amounts that round to 0 cents', () => {
  assert.throws(() => addExpense(createState(), { amount: 0.004, categoryId: 'food', date: '2026-12-28' }));
  assert.throws(() => setBudget(createState(), 'food', 0.001));
});

test('parseAmount accepts comma thousands separators but keeps comma decimals', () => {
  assert.equal(parseAmount('1,234'), 1234);
  assert.equal(parseAmount('2,000'), 2000);
  assert.equal(parseAmount('2,000.00'), 2000);
  assert.equal(parseAmount('1,234.5'), 1234.5);
  assert.equal(parseAmount('12,345'), 12345);
  assert.equal(parseAmount('12,50'), 12.5);
  assert.equal(parseAmount('12,5'), 12.5);
  for (const bad of ['1,23,4', ',500', '1,2345', '1,000,001', '2,000,00']) {
    assert.equal(parseAmount(bad), null, `should reject ${bad}`);
  }
});
