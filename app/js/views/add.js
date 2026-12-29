import { el } from '../dom.js';
import {
  parseAmount, todayLocal, INCOME_SOURCES,
  addExpense, updateExpense, deleteExpense, addIncome, updateIncome, deleteIncome,
} from '../model.js';
import { formatMoney } from '../summary.js';
import { categoryStyle, incomeStyle } from '../theme.js';

// One form and list serve both kinds; this says what differs between them.
function kindConfig(kind, state, ui) {
  if (kind === 'income') {
    return {
      noun: 'income', items: state.income, groups: INCOME_SOURCES, field: 'source', style: incomeStyle,
      selected: ui.lastSource, remember: (v) => { ui.lastSource = v; },
      add: addIncome, update: updateIncome, remove: deleteIncome, chipName: 'source',
    };
  }
  return {
    noun: 'expense', items: state.expenses, groups: state.categories, field: 'categoryId', style: categoryStyle,
    selected: ui.lastCategory, remember: (v) => { ui.lastCategory = v; },
    add: addExpense, update: updateExpense, remove: deleteExpense, chipName: 'category',
  };
}

export function render(container, state, dispatch, ui) {
  const kind = ui.kind;
  const cfg = kindConfig(kind, state, ui);
  const editing = ui.editingId ? cfg.items.find((e) => e.id === ui.editingId) : null;
  const selected = editing ? editing[cfg.field] : cfg.selected;
  const error = el('p', { class: 'error', role: 'alert' });

  const amount = el('input', {
    id: 'amount', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '0.00',
    'aria-label': 'Amount', value: editing ? (editing.amountCents / 100).toFixed(2) : false,
  });
  const chips = cfg.groups.map((g) => {
    const { emoji, color } = cfg.style(g.id);
    return el('label', { class: 'chip', style: `--c:${color}` },
      el('input', { type: 'radio', name: cfg.chipName, value: g.id, checked: g.id === selected }),
      el('span', {}, `${emoji} ${g.name}`));
  });
  const note = el('input', { type: 'text', placeholder: 'Note (optional)', 'aria-label': 'Note', value: editing ? editing.note : false });
  const date = el('input', { type: 'date', 'aria-label': 'Date', value: editing ? editing.date : todayLocal() });

  const form = el('form', { class: 'card', novalidate: true,
    onsubmit: (ev) => {
      ev.preventDefault();
      const value = parseAmount(amount.value);
      if (value === null) { error.textContent = 'Enter an amount from 0.01 up to 1,000,000 (max 2 decimals)'; return; }
      const choice = form.querySelector(`input[name=${cfg.chipName}]:checked`)?.value;
      const data = { amount: value, [cfg.field]: choice, note: note.value, date: date.value };
      // dispatch re-renders immediately on success, so leave edit mode first and restore it if the save fails.
      ui.editingId = null;
      cfg.remember(choice);
      const message = dispatch((s) => (editing ? cfg.update(s, editing.id, data) : cfg.add(s, data)));
      if (message) { ui.editingId = editing ? editing.id : null; error.textContent = message; }
    } },
    el('div', { class: 'amount-row' }, el('span', { class: 'currency' }, state.currency), amount),
    el('div', { class: 'chips' }, chips),
    note, date, error,
    el('div', { class: 'row' },
      el('button', { type: 'submit', class: 'primary' }, editing ? 'Update' : 'Save'),
      editing && el('button', { type: 'button', onclick: () => { ui.editingId = null; dispatch((s) => s); } }, 'Cancel')));

  const names = new Map(cfg.groups.map((g) => [g.id, g.name]));
  const recent = [...cfg.items].reverse().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, ui.limit);
  const list = recent.length === 0
    ? el('p', { class: 'muted' }, `No ${cfg.noun === 'income' ? 'income' : 'expenses'} yet. Add your first one above.`)
    : el('ul', { class: 'list' }, recent.map((e) => {
      const { emoji, color } = cfg.style(e[cfg.field]);
      return el('li', {},
        el('span', { class: 'dot', style: `--c:${color}` }, emoji),
        el('div', { class: 'grow' },
          el('strong', {}, names.get(e[cfg.field])),
          e.note && el('div', { class: 'muted' }, e.note),
          el('div', { class: 'muted small' }, e.date)),
        el('span', { class: 'money' }, formatMoney(e.amountCents, state.currency)),
        el('div', { class: 'actions' },
          el('button', { type: 'button', onclick: () => { ui.editingId = e.id; dispatch((s) => s); } }, 'Edit'),
          el('button', { type: 'button', class: 'danger', onclick: () => {
            if (confirm(`Delete this ${cfg.noun}?`)) dispatch((s) => cfg.remove(s, e.id));
          } }, 'Delete')));
    }));

  const choose = (next) => () => { ui.kind = next; ui.editingId = null; ui.limit = 20; dispatch((s) => s); };
  const switcher = el('div', { class: 'seg', role: 'group', 'aria-label': 'Type' },
    el('button', { type: 'button', 'aria-pressed': kind === 'expense' ? 'true' : 'false', onclick: choose('expense') }, 'Expense'),
    el('button', { type: 'button', 'aria-pressed': kind === 'income' ? 'true' : 'false', onclick: choose('income') }, 'Income'));

  container.append(el('h1', {}, `${editing ? 'Edit' : 'Add'} ${cfg.noun}`), switcher, form, el('h2', {}, 'Recent'), list);
  // Native append() would print a falsy value as text, so only append the button when it exists.
  if (cfg.items.length > ui.limit) {
    container.append(el('button', { type: 'button', onclick: () => { ui.limit += 20; dispatch((s) => s); } }, 'Show older'));
  }
}
