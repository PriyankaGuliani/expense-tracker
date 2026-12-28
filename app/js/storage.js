import { createState } from './model.js';
import { parseImport } from './backup.js';

export const KEY = 'expense-tracker:v1';

// Reads saved state. Corrupt or inconsistent data is kept under KEY + ':corrupt' and a fresh state returned.
export function load(store) {
  const raw = store.getItem(KEY);
  if (raw === null) return createState();
  try {
    return parseImport(raw);
  } catch {
    store.setItem(KEY + ':corrupt', raw);
    return createState();
  }
}

export function save(store, state) {
  store.setItem(KEY, JSON.stringify(state));
}
