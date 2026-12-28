import { el } from '../dom.js';
import { addCategory, renameCategory, setCurrency, todayLocal } from '../model.js';
import { exportJson, parseImport } from '../backup.js';

export function render(container, state, dispatch) {
  const error = el('p', { class: 'error', role: 'alert' });
  const run = (fn) => { const message = dispatch(fn); if (message) error.textContent = message; };

  const currency = el('input', {
    type: 'text', maxlength: '3', value: state.currency, 'aria-label': 'Currency symbol',
    onchange: (ev) => run((s) => setCurrency(s, ev.target.value)),
  });

  const categories = state.categories.map((c) => el('li', {},
    el('input', { type: 'text', value: c.name, 'aria-label': `Rename ${c.name}`, class: 'grow',
      onchange: (ev) => run((s) => renameCategory(s, c.id, ev.target.value)) })));
  const newName = el('input', { type: 'text', placeholder: 'New category', 'aria-label': 'New category' });
  const addForm = el('form', { class: 'row', onsubmit: (ev) => { ev.preventDefault(); run((s) => addCategory(s, newName.value)); } },
    newName, el('button', { type: 'submit' }, 'Add'));

  const exportBackup = () => {
    const url = URL.createObjectURL(new Blob([exportJson(state)], { type: 'application/json' }));
    const a = el('a', { href: url, download: `expenses-${todayLocal()}.json` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000); // Safari reads the blob asynchronously
  };

  const file = el('input', { type: 'file', accept: 'application/json,.json', 'aria-label': 'Import backup',
    onchange: async (ev) => {
      const chosen = ev.target.files[0];
      if (!chosen) return;
      try {
        const imported = parseImport(await chosen.text());
        if (!confirm('This replaces all current data. Continue?')) { ev.target.value = ''; return; }
        run(() => imported);
      } catch (e) {
        error.textContent = e.message;
        ev.target.value = '';
      }
    } });

  container.append(
    el('h1', {}, 'Settings'), error,
    el('h2', {}, 'Currency symbol'), currency,
    el('h2', {}, 'Categories'), el('ul', { class: 'list' }, categories), addForm,
    el('h2', {}, 'Backup'),
    el('p', { class: 'muted' }, 'Your data lives only on this phone. Export a copy now and then.'),
    el('button', { type: 'button', onclick: exportBackup }, 'Export backup'),
    el('h3', {}, 'Import backup'), file);
}
