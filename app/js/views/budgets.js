import { el } from '../dom.js';
import { parseAmount, parsePercent, setBudget, setBudgetPercent, todayLocal } from '../model.js';
import { categoryStyle } from '../theme.js';
import { monthKey, byCategory, budgetStatus, formatMoney, monthIncome, overallLimit } from '../summary.js';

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

  const income = monthIncome(state, ym);
  const limit = overallLimit(state, ym);
  const percentInput = el('input', {
    type: 'text', inputmode: 'numeric', placeholder: 'e.g. 80', 'aria-label': 'Overall budget percent of income',
    value: state.budgetPercent === null ? false : String(state.budgetPercent),
    onchange: (ev) => {
      const text = ev.target.value.trim();
      const percent = text === '' ? null : parsePercent(text);
      if (text !== '' && percent === null) { error.textContent = 'Enter a whole percent from 1 to 100, or leave it empty'; return; }
      const message = dispatch((s) => setBudgetPercent(s, percent));
      if (message) error.textContent = message;
    },
  });
  const hint = income === 0 ? 'Add income to see your limit'
    : limit === null ? "Set a limit as a percent of this month's income"
      : `= ${formatMoney(limit, state.currency)} of this month's ${formatMoney(income, state.currency)} income`;
  const overall = el('div', { class: 'card' },
    el('div', { class: 'row-between' }, el('strong', {}, '🎯 Overall budget'),
      el('span', { class: 'pct' }, percentInput, el('span', { class: 'muted' }, '% of income'))),
    el('div', { class: 'muted small' }, hint));

  container.append(el('h1', {}, 'Budgets'), overall, error,
    el('h2', {}, 'By category'), el('p', { class: 'muted' }, 'Monthly limit per category. Leave empty for none.'),
    el('ul', { class: 'list' }, rows));
}
