// Presentation only: an emoji and colour per category. Not stored in the data, so backups are unaffected.
const DEFAULTS = {
  food: ['🍔', '#ea580c'],
  transport: ['🚌', '#2563eb'],
  rent: ['🏠', '#db2777'],
  bills: ['💡', '#0f766e'],
  shopping: ['🛍️', '#c026d3'],
  health: ['💊', '#0891b2'],
  fun: ['🎉', '#65a30d'],
  other: ['📦', '#64748b'],
};
const CUSTOM_COLORS = ['#be123c', '#4d7c0f', '#0369a1', '#a21caf', '#b45309', '#047857'];

export function categoryStyle(id) {
  if (id in DEFAULTS) {
    const [emoji, color] = DEFAULTS[id];
    return { emoji, color };
  }
  let hash = 0;
  for (const ch of String(id ?? '')) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return { emoji: '🏷️', color: CUSTOM_COLORS[hash % CUSTOM_COLORS.length] };
}

const INCOME = {
  paycheque: ['💼', '#059669'],
  side: ['💻', '#0284c7'],
  gift: ['🎁', '#db2777'],
  refund: ['↩️', '#d97706'],
  'other-income': ['📦', '#64748b'],
};

export function incomeStyle(source) {
  const [emoji, color] = INCOME[source] ?? ['💰', '#64748b'];
  return { emoji, color };
}
