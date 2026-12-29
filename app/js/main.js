import { load, save } from './storage.js';
import { el } from './dom.js';
import { todayLocal } from './model.js';
import * as add from './views/add.js';
import * as summary from './views/summary.js';
import * as budgets from './views/budgets.js';
import * as settings from './views/settings.js';

const TABS = [
  ['add', 'Add', add, '➕'],
  ['summary', 'Summary', summary, '📊'],
  ['budgets', 'Budgets', budgets, '🎯'],
  ['settings', 'Settings', settings, '⚙️'],
];

let state = load(localStorage);
const ui = { tab: 'add', kind: 'expense', month: null, editingId: null, lastCategory: 'food', lastSource: 'paycheque', limit: 20 };
let renderedDay = todayLocal();

// Applies a state change, saves it, re-renders. Returns an error message or null.
function dispatch(fn) {
  try {
    const next = fn(state);
    save(localStorage, next);
    state = next;
  } catch (e) {
    return e.message || 'Something went wrong';
  }
  render();
  return null;
}

function render() {
  renderedDay = todayLocal();
  const view = document.getElementById('view');
  const nav = document.getElementById('nav');
  view.replaceChildren();
  TABS.find(([id]) => id === ui.tab)[2].render(view, state, dispatch, ui);
  nav.replaceChildren(...TABS.map(([id, label, , icon]) =>
    el('button', {
      type: 'button',
      'aria-current': id === ui.tab ? 'page' : false,
      onclick: () => { if (id !== ui.tab) ui.kind = 'expense'; ui.tab = id; ui.editingId = null; render(); },
    }, el('span', { class: 'nav-icon', 'aria-hidden': 'true' }, icon), el('span', {}, label))));
}

// iOS keeps home-screen apps alive in memory: when it comes back on a new day, refresh the
// default date and current month instead of showing yesterday's.
function refreshIfNewDay() {
  if (document.visibilityState === 'hidden' || todayLocal() === renderedDay) return;
  ui.month = null;
  render();
}
document.addEventListener('visibilitychange', refreshIfNewDay);
window.addEventListener('pageshow', refreshIfNewDay);

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
