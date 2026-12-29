import { el } from '../dom.js';
import { todayLocal } from '../model.js';
import { categoryStyle } from '../theme.js';
import {
  monthKey, monthTotal, byCategory, availableMonths, formatMoney,
  monthIncome, incomeSpentRatio, overallLimit, leftToSpend, budgetStatus,
} from '../summary.js';

const monthLabel = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
};

function incomeCard(state, ym, spent) {
  const income = monthIncome(state, ym);
  if (income === 0) {
    return el('div', { class: 'card' }, el('div', { class: 'row-between' },
      el('strong', {}, 'Income'), el('span', { class: 'muted' }, 'No income logged')));
  }
  const ratio = incomeSpentRatio(state, ym);
  const limit = overallLimit(state, ym);
  const level = limit !== null ? budgetStatus(spent, limit).level : ratio > 1 ? 'over' : 'accent';
  return el('div', { class: 'card' },
    el('div', { class: 'row-between' }, el('strong', {}, 'Income'),
      el('span', { class: 'money' }, formatMoney(income, state.currency))),
    el('div', { class: 'row-between' },
      el('span', {}, `${Math.round(ratio * 100)}% of income spent`),
      limit !== null && el('span', { class: 'muted small' }, `Budget ${state.budgetPercent}% = ${formatMoney(limit, state.currency)}`)),
    el('div', { class: 'bar' }, el('div', { class: `fill ${level}`, style: `width:${(Math.min(ratio, 1) * 100).toFixed(1)}%` })),
    ratio > 1 && el('div', { class: 'over-text small' }, 'More than you earned this month'));
}

export function render(container, state, dispatch, ui) {
  const today = todayLocal();
  const months = availableMonths(state, today);
  if (!ui.month || !months.includes(ui.month)) ui.month = monthKey(today);
  const ym = ui.month;
  const total = monthTotal(state, ym);
  const left = leftToSpend(state, ym);
  const rows = byCategory(state, ym);

  const picker = el('select', { 'aria-label': 'Month', onchange: (ev) => { ui.month = ev.target.value; dispatch((s) => s); } },
    months.map((m) => el('option', { value: m, selected: m === ym }, monthLabel(m))));

  container.append(
    el('h1', {}, 'Summary'), picker,
    el('div', { class: 'card big' },
      el('div', { class: 'muted' }, 'Spent'),
      el('div', { class: 'total' }, formatMoney(total, state.currency)),
      left !== null && el('div', { class: left.cents < 0 ? 'over-text' : 'muted' },
        left.cents < 0 ? `${formatMoney(-left.cents, state.currency)} over budget` : `${formatMoney(left.cents, state.currency)} left to spend`)),
    incomeCard(state, ym, total),
    el('h2', {}, 'By category'),
    total === 0
      ? el('p', { class: 'muted' }, 'No spending this month yet')
      : el('ul', { class: 'list' }, rows.map((r) => {
        const { emoji, color } = categoryStyle(r.categoryId);
        return el('li', { class: 'col', style: `--c:${color}` },
          el('div', { class: 'row-between' },
            el('strong', {}, `${emoji} ${r.name}`),
            el('span', { class: 'money' }, `${formatMoney(r.totalCents, state.currency)} · ${Math.round(r.share * 100)}%`)),
          el('div', { class: 'bar' }, el('div', { class: 'fill cat', style: `width:${(r.share * 100).toFixed(1)}%` })));
      })));
}
