import { isValidDate, INCOME_SOURCES } from './model.js';

export function exportJson(state) {
  return JSON.stringify(state, null, 2);
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isCents = (n) => Number.isInteger(n) && n > 0;

// Returns a clean State or throws Error with a readable message. Never touches stored data.
export function parseImport(text) {
  let o;
  try {
    o = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid backup data');
  }
  if (!isObj(o)) throw new Error('That file is not valid backup data');
  if (o.version !== 1) throw new Error('Unsupported backup version');
  if (typeof o.currency !== 'string' || !o.currency.trim()) throw new Error('Backup is missing a currency');
  if (!Array.isArray(o.categories) || !Array.isArray(o.expenses) || !isObj(o.budgets)) {
    throw new Error('Backup is missing categories, expenses or budgets');
  }
  const ids = new Set();
  for (const c of o.categories) {
    if (!isObj(c) || typeof c.id !== 'string' || typeof c.name !== 'string' || !c.name.trim() || ids.has(c.id)) {
      throw new Error('Backup has an invalid category');
    }
    ids.add(c.id);
  }
  for (const e of o.expenses) {
    if (!isObj(e) || typeof e.id !== 'string' || typeof e.note !== 'string'
      || !isCents(e.amountCents) || !ids.has(e.categoryId) || !isValidDate(e.date)) {
      throw new Error('Backup has an invalid expense');
    }
  }
  for (const [id, cents] of Object.entries(o.budgets)) {
    if (!ids.has(id) || !isCents(cents)) throw new Error('Backup has an invalid budget');
  }
  // Older data (saved before income existed) has no income fields: default them.
  const income = o.income ?? [];
  if (!Array.isArray(income)) throw new Error('Backup has invalid income');
  const sources = new Set(INCOME_SOURCES.map((s) => s.id));
  for (const i of income) {
    if (!isObj(i) || typeof i.id !== 'string' || typeof i.note !== 'string'
      || !isCents(i.amountCents) || !sources.has(i.source) || !isValidDate(i.date)) {
      throw new Error('Backup has invalid income');
    }
  }
  const budgetPercent = o.budgetPercent ?? null;
  if (budgetPercent !== null && !(Number.isInteger(budgetPercent) && budgetPercent >= 1 && budgetPercent <= 100)) {
    throw new Error('Backup has an invalid budget percent');
  }
  return {
    version: 1,
    currency: o.currency.trim(),
    categories: o.categories.map(({ id, name }) => ({ id, name })),
    expenses: o.expenses.map(({ id, amountCents, categoryId, note, date }) => ({ id, amountCents, categoryId, note, date })),
    budgets: { ...o.budgets },
    income: income.map(({ id, amountCents, source, note, date }) => ({ id, amountCents, source, note, date })),
    budgetPercent,
  };
}
