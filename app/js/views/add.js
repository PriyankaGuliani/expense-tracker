import { el } from '../dom.js';
import { parseAmount, todayLocal, addExpense, updateExpense, deleteExpense } from '../model.js';
import { formatMoney } from '../summary.js';
import { categoryStyle } from '../theme.js';

export function render(container, state, dispatch, ui) {
  const editing = ui.editingId ? state.expenses.find((e) => e.id === ui.editingId) : null;
  const selected = editing ? editing.categoryId : ui.lastCategory;
  const error = el('p', { class: 'error', role: 'alert' });

  const amount = el('input', {
    id: 'amount', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '0.00',
    'aria-label': 'Amount', value: editing ? (editing.amountCents / 100).toFixed(2) : false,
  });
  const chips = state.categories.map((c) => {
    const { emoji, color } = categoryStyle(c.id);
    return el('label', { class: 'chip', style: `--c:${color}` },
      el('input', { type: 'radio', name: 'category', value: c.id, checked: c.id === selected }),
      el('span', {}, `${emoji} ${c.name}`));
  });
  const note = el('input', { type: 'text', placeholder: 'Note (optional)', 'aria-label': 'Note', value: editing ? editing.note : false });
  const date = el('input', { type: 'date', 'aria-label': 'Date', value: editing ? editing.date : todayLocal() });

  const form = el('form', { class: 'card', novalidate: true,
    onsubmit: (ev) => {
      ev.preventDefault();
      const value = parseAmount(amount.value);
      if (value === null) { error.textContent = 'Enter an amount from 0.01 up to 1,000,000 (max 2 decimals)'; return; }
      const categoryId = form.querySelector('input[name=category]:checked')?.value;
      const data = { amount: value, categoryId, note: note.value, date: date.value };
      const message = dispatch((s) => (editing ? updateExpense(s, editing.id, data) : addExpense(s, data)));
      if (message) { error.textContent = message; return; }
      ui.editingId = null;
      ui.lastCategory = categoryId;
    } },
    el('div', { class: 'amount-row' }, el('span', { class: 'currency' }, state.currency), amount),
    el('div', { class: 'chips' }, chips),
    note, date, error,
    el('div', { class: 'row' },
      el('button', { type: 'submit', class: 'primary' }, editing ? 'Update' : 'Save'),
      editing && el('button', { type: 'button', onclick: () => { ui.editingId = null; dispatch((s) => s); } }, 'Cancel')));

  const names = new Map(state.categories.map((c) => [c.id, c.name]));
  const recent = [...state.expenses].reverse().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, ui.limit);
  const list = recent.length === 0
    ? el('p', { class: 'muted' }, 'No expenses yet. Add your first one above.')
    : el('ul', { class: 'list' }, recent.map((e) => el('li', {},
      el('span', { class: 'dot', style: `--c:${categoryStyle(e.categoryId).color}` }, categoryStyle(e.categoryId).emoji),
      el('div', { class: 'grow' },
        el('strong', {}, names.get(e.categoryId)),
        e.note && el('div', { class: 'muted' }, e.note),
        el('div', { class: 'muted small' }, e.date)),
      el('span', { class: 'money' }, formatMoney(e.amountCents, state.currency)),
      el('button', { type: 'button', onclick: () => { ui.editingId = e.id; dispatch((s) => s); } }, 'Edit'),
      el('button', { type: 'button', class: 'danger', onclick: () => {
        if (confirm('Delete this expense?')) dispatch((s) => deleteExpense(s, e.id));
      } }, 'Delete'))));

  container.append(el('h1', {}, editing ? 'Edit expense' : 'Add expense'), form, el('h2', {}, 'Recent'), list);
  // Native append() would print a falsy value as text, so only append the button when it exists.
  if (state.expenses.length > ui.limit) {
    container.append(el('button', { type: 'button', onclick: () => { ui.limit += 20; dispatch((s) => s); } }, 'Show older'));
  }
}
