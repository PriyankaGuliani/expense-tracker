// State shape and pure state changes. Money is integer cents everywhere.

const DEFAULT_CATEGORIES = [
  ['food', 'Food'], ['transport', 'Transport'], ['rent', 'Rent'], ['bills', 'Bills'],
  ['shopping', 'Shopping'], ['health', 'Health'], ['fun', 'Fun'], ['other', 'Other'],
];
const MAX_AMOUNT = 1_000_000;

export function createState() {
  return {
    version: 1,
    currency: '$',
    categories: DEFAULT_CATEGORIES.map(([id, name]) => ({ id, name })),
    expenses: [],
    budgets: {},
    income: [],
    budgetPercent: null,
  };
}

export const INCOME_SOURCES = [
  { id: 'paycheque', name: 'Paycheque' },
  { id: 'side', name: 'Side income' },
  { id: 'gift', name: 'Gift' },
  { id: 'refund', name: 'Refund' },
  { id: 'other-income', name: 'Other' },
];

export function parseAmount(text) {
  let t = String(text ?? '').trim();
  // "2,000" / "2,000.00" use commas as thousands separators; otherwise a comma is a decimal point ("12,50").
  t = /^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(t) ? t.replace(/,/g, '') : t.replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 && n <= MAX_AMOUNT ? n : null;
}

const pad = (n) => String(n).padStart(2, '0');

export function todayLocal(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function isValidDate(date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date));
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
}

function checkDate(date) {
  if (!isValidDate(date)) throw new Error('Enter a valid date');
  return date;
}

function toCents(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
    throw new Error('Enter an amount greater than 0');
  }
  const cents = Math.round(amount * 100);
  if (cents < 1) throw new Error('Enter an amount of at least 0.01');
  return cents;
}

function checkCategory(state, id) {
  if (!state.categories.some((c) => c.id === id)) throw new Error('Choose a category');
  return id;
}

export function addExpense(state, { amount, categoryId, note = '', date }) {
  const expense = {
    id: crypto.randomUUID(),
    amountCents: toCents(amount),
    categoryId: checkCategory(state, categoryId),
    note: String(note).trim(),
    date: checkDate(date),
  };
  return { ...state, expenses: [...state.expenses, expense] };
}

export function updateExpense(state, id, patch) {
  if (!state.expenses.some((e) => e.id === id)) throw new Error('Expense not found');
  const expenses = state.expenses.map((e) => {
    if (e.id !== id) return e;
    const next = { ...e };
    if ('amount' in patch) next.amountCents = toCents(patch.amount);
    if ('categoryId' in patch) next.categoryId = checkCategory(state, patch.categoryId);
    if ('note' in patch) next.note = String(patch.note).trim();
    if ('date' in patch) next.date = checkDate(patch.date);
    return next;
  });
  return { ...state, expenses };
}

export function deleteExpense(state, id) {
  return { ...state, expenses: state.expenses.filter((e) => e.id !== id) };
}

function cleanName(state, name, exceptId) {
  const n = String(name ?? '').trim();
  if (!n) throw new Error('Enter a name');
  const dup = state.categories.some((c) => c.id !== exceptId && c.name.toLowerCase() === n.toLowerCase());
  if (dup) throw new Error('That category already exists');
  return n;
}

export function addCategory(state, name) {
  const n = cleanName(state, name);
  return { ...state, categories: [...state.categories, { id: crypto.randomUUID(), name: n }] };
}

export function renameCategory(state, id, name) {
  checkCategory(state, id);
  const n = cleanName(state, name, id);
  return { ...state, categories: state.categories.map((c) => (c.id === id ? { ...c, name: n } : c)) };
}

export function setBudget(state, categoryId, amount) {
  checkCategory(state, categoryId);
  const budgets = { ...state.budgets };
  if (amount === null) delete budgets[categoryId];
  else budgets[categoryId] = toCents(amount);
  return { ...state, budgets };
}

export function setCurrency(state, symbol) {
  const s = String(symbol ?? '').trim();
  if (!s) throw new Error('Enter a currency symbol');
  return { ...state, currency: s };
}

function checkSource(source) {
  if (!INCOME_SOURCES.some((s) => s.id === source)) throw new Error('Choose an income source');
  return source;
}

export function addIncome(state, { amount, source, note = '', date }) {
  const entry = {
    id: crypto.randomUUID(),
    amountCents: toCents(amount),
    source: checkSource(source),
    note: String(note).trim(),
    date: checkDate(date),
  };
  return { ...state, income: [...state.income, entry] };
}

export function updateIncome(state, id, patch) {
  if (!state.income.some((i) => i.id === id)) throw new Error('Income not found');
  const income = state.income.map((i) => {
    if (i.id !== id) return i;
    const next = { ...i };
    if ('amount' in patch) next.amountCents = toCents(patch.amount);
    if ('source' in patch) next.source = checkSource(patch.source);
    if ('note' in patch) next.note = String(patch.note).trim();
    if ('date' in patch) next.date = checkDate(patch.date);
    return next;
  });
  return { ...state, income };
}

export function deleteIncome(state, id) {
  return { ...state, income: state.income.filter((i) => i.id !== id) };
}

export function parsePercent(text) {
  const t = String(text ?? '').trim();
  if (!/^\d{1,3}$/.test(t)) return null;
  const n = Number(t);
  return n >= 1 && n <= 100 ? n : null;
}

export function setBudgetPercent(state, percent) {
  if (percent !== null && !(Number.isInteger(percent) && percent >= 1 && percent <= 100)) {
    throw new Error('Enter a whole percent from 1 to 100');
  }
  return { ...state, budgetPercent: percent };
}
