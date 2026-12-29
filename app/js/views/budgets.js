import { el } from '../dom.js';
import { parseAmount, setBudget, todayLocal } from '../model.js';
import { categoryStyle } from '../theme.js';
import { monthKey, byCategory, budgetStatus, formatMoney } from '../summary.js';

export function render(container, state, dispatch) {
  const ym = monthKey(todayLocal());
  const spent = new Map(byCategory(state, ym).map((r) => [r.categoryId, r.totalCents]));
  const error = el('p', { class: 'error', role: 'alert' });

  const rows = state.categories.map((c) => {
    const budget = state.budgets[c.id];
    const used = spent.get(c.id) ?? 0;
    const status = budgetStatus(used, budget);
    const input = el('input', {
      type: 'text', inputmode: 'decimal', placeholder: 'No budget', 'aria-label': `${c.name} budget`,
      value: budget ? (budget / 100).toFixed(2) : false,
      onchange: (ev) => {
        const text = ev.target.value.trim();
        const amount = text === '' ? null : parseAmount(text);
        if (text !== '' && amount === null) { error.textContent = 'Enter a budget greater than 0, or leave it empty'; return; }
        const message = dispatch((s) => setBudget(s, c.id, amount));
        if (message) error.textContent = message;
      },
    });
    return el('li', { class: 'col' },
      el('div', { class: 'row-between' }, el('strong', {}, `${categoryStyle(c.id).emoji} ${c.name}`), input),
      el('div', { class: 'muted small' }, budget
        ? `${formatMoney(used, state.currency)} of ${formatMoney(budget, state.currency)}`
        : `${formatMoney(used, state.currency)} spent this month`),
      status.level !== 'none' && el('div', { class: 'bar' },
        el('div', { class: `fill ${status.level}`, style: `width:${Math.min(status.ratio, 1) * 100}%` })));
  });

  container.append(el('h1', {}, 'Budgets'), el('p', { class: 'muted' }, 'Monthly limit per category. Leave empty for none.'),
    error, el('ul', { class: 'list' }, rows));
}
