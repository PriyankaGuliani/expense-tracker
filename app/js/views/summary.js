import { el } from '../dom.js';
import { todayLocal } from '../model.js';
import { monthKey, monthTotal, byCategory, monthRemaining, availableMonths, formatMoney } from '../summary.js';

const monthLabel = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
};

export function render(container, state, dispatch, ui) {
  const today = todayLocal();
  const months = availableMonths(state, today);
  if (!ui.month || !months.includes(ui.month)) ui.month = monthKey(today);
  const ym = ui.month;
  const total = monthTotal(state, ym);
  const left = monthRemaining(state, ym);
  const rows = byCategory(state, ym);

  const picker = el('select', { 'aria-label': 'Month', onchange: (ev) => { ui.month = ev.target.value; dispatch((s) => s); } },
    months.map((m) => el('option', { value: m, selected: m === ym }, monthLabel(m))));

  container.append(
    el('h1', {}, 'Summary'), picker,
    el('div', { class: 'card big' },
      el('div', { class: 'muted' }, 'Spent'),
      el('div', { class: 'total' }, formatMoney(total, state.currency)),
      left !== null && el('div', { class: left < 0 ? 'over-text' : 'muted' },
        left < 0 ? `${formatMoney(-left, state.currency)} over budget` : `${formatMoney(left, state.currency)} left to spend`)),
    total === 0
      ? el('p', { class: 'muted' }, 'No spending this month yet')
      : el('ul', { class: 'list' }, rows.map((r) => el('li', { class: 'col' },
        el('div', { class: 'row-between' },
          el('strong', {}, r.name),
          el('span', { class: 'money' }, `${formatMoney(r.totalCents, state.currency)} · ${Math.round(r.share * 100)}%`)),
        el('div', { class: 'bar' }, el('div', { class: 'fill ok', style: `width:${(r.share * 100).toFixed(1)}%` }))))));
}
