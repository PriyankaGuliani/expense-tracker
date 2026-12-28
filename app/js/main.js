import { load, save } from './storage.js';
import { el } from './dom.js';
import * as add from './views/add.js';
import * as summary from './views/summary.js';
import * as budgets from './views/budgets.js';
import * as settings from './views/settings.js';

const TABS = [
  ['add', 'Add', add],
  ['summary', 'Summary', summary],
  ['budgets', 'Budgets', budgets],
  ['settings', 'Settings', settings],
];

let state = load(localStorage);
const ui = { tab: 'add', month: null, editingId: null, lastCategory: 'food' };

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
  const view = document.getElementById('view');
  const nav = document.getElementById('nav');
  view.replaceChildren();
  TABS.find(([id]) => id === ui.tab)[2].render(view, state, dispatch, ui);
  nav.replaceChildren(...TABS.map(([id, label]) =>
    el('button', {
      type: 'button',
      'aria-current': id === ui.tab ? 'page' : false,
      onclick: () => { ui.tab = id; ui.editingId = null; render(); },
    }, label)));
}

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
