import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, addExpense } from '../app/js/model.js';
import { KEY, load, save } from '../app/js/storage.js';

const memoryStore = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

test('load on an empty store returns a fresh state', () => {
  assert.deepEqual(load(memoryStore()), createState());
});

test('save then load round-trips', () => {
  const store = memoryStore();
  const s = addExpense(createState(), { amount: 5, categoryId: 'fun', date: '2026-12-28' });
  save(store, s);
  assert.deepEqual(load(store), s);
});

test('corrupt saved data gives a fresh state and keeps the raw text under a backup key', () => {
  const store = memoryStore();
  store.setItem(KEY, '{not json');
  assert.deepEqual(load(store), createState());
  assert.equal(store.getItem(KEY + ':corrupt'), '{not json');
});

test('inconsistent saved data is treated as corrupt too', () => {
  const store = memoryStore();
  const bad = JSON.stringify({ ...createState(), expenses: [{ id: 'x', amountCents: 5, categoryId: 'ghost', note: '', date: '2026-12-28' }] });
  store.setItem(KEY, bad);
  assert.deepEqual(load(store), createState());
  assert.equal(store.getItem(KEY + ':corrupt'), bad);
});

test('everything the model can produce is loadable again (no self-inflicted data loss)', async () => {
  const { parseAmount, setBudget } = await import('../app/js/model.js');
  const store = memoryStore();
  let s = createState();
  for (const text of ['0.004', '0.01', '12.5']) {
    const amount = parseAmount(text);
    if (amount !== null) s = addExpense(s, { amount, categoryId: 'food', date: '2026-12-28' });
  }
  s = setBudget(s, 'food', 0.01);
  save(store, s);
  assert.deepEqual(load(store), s);
  assert.equal(store.getItem(KEY + ':corrupt'), null);
});
