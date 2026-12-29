import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../app/js/model.js';
import { categoryStyle } from '../app/js/theme.js';

test('every default category has its own emoji and colour', () => {
  const styles = createState().categories.map((c) => categoryStyle(c.id));
  assert.equal(new Set(styles.map((s) => s.color)).size, 8);
  assert.equal(new Set(styles.map((s) => s.emoji)).size, 8);
  assert.deepEqual(categoryStyle('food'), { emoji: '🍔', color: '#ea580c' });
});

test('custom categories get a stable colour and the tag emoji', () => {
  const a = categoryStyle('3f2b9c1e-aaaa-bbbb-cccc-111122223333');
  assert.equal(a.emoji, '🏷️');
  assert.match(a.color, /^#[0-9a-f]{6}$/i);
  assert.deepEqual(categoryStyle('3f2b9c1e-aaaa-bbbb-cccc-111122223333'), a);
});

test('unknown or empty ids still return a usable style', () => {
  for (const id of ['', undefined, 'x']) {
    const s = categoryStyle(id);
    assert.ok(s.emoji && s.color);
  }
});
