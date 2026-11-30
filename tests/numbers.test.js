import { test } from 'node:test';
import assert from 'node:assert/strict';
import { availableCount, drawNumbers, sanitizeNumbers, validateNumbers } from '../js/numbers.js';
import { randomInt } from '../js/random.js';

const base = { min: 1, max: 10, count: 1, allowRepeat: false, bingo: false, bingoOut: [] };

test('randomInt queda dentro del rango y cubre todos los valores', () => {
  const seen = new Set();
  for (let i = 0; i < 2000; i += 1) {
    const n = randomInt(6);
    assert.ok(n >= 0 && n < 6);
    seen.add(n);
  }
  assert.equal(seen.size, 6);
  assert.throws(() => randomInt(0));
});

test('validateNumbers detecta configuraciones imposibles', () => {
  assert.equal(validateNumbers(base), null);
  assert.match(validateNumbers({ ...base, min: 5, max: 1 }), /menor o igual/);
  assert.match(validateNumbers({ ...base, count: 11 }), /solo 10/);
  assert.equal(validateNumbers({ ...base, count: 11, allowRepeat: true }), null);
  assert.match(validateNumbers({ ...base, min: 1.5 }), /enteros/);
});

test('sin repetir: todos distintos y dentro del rango', () => {
  const nums = drawNumbers({ ...base, count: 10 });
  assert.equal(nums.length, 10);
  assert.deepEqual([...nums].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test('con repetición permite más números que el tamaño del rango', () => {
  const nums = drawNumbers({ ...base, min: 1, max: 6, count: 20, allowRepeat: true });
  assert.equal(nums.length, 20);
  assert.ok(nums.every((n) => n >= 1 && n <= 6));
});

test('modo bingo no repite números que ya salieron', () => {
  const opts = { ...base, bingo: true, bingoOut: [1, 2, 3, 4, 5, 6, 7, 8] };
  assert.equal(availableCount(opts), 2);
  const nums = drawNumbers({ ...opts, count: 2 });
  assert.deepEqual([...nums].sort((a, b) => a - b), [9, 10]);
  assert.match(validateNumbers({ ...opts, bingoOut: [...opts.bingoOut, 9, 10] }), /Reiniciar/);
});

test('rangos enormes funcionan sin armar listas gigantes', () => {
  const nums = drawNumbers({ ...base, min: -1_000_000_000, max: 1_000_000_000, count: 50 });
  assert.equal(new Set(nums).size, 50);
  assert.ok(nums.every((n) => n >= -1_000_000_000 && n <= 1_000_000_000));
});

test('sanitizeNumbers usa valores por defecto ante basura', () => {
  const n = sanitizeNumbers({ min: 'x', max: 50, count: 9999, bingoOut: [1, 'a', 2.5, 3] });
  assert.equal(n.min, 1);
  assert.equal(n.max, 50);
  assert.equal(n.count, 100);
  assert.deepEqual(n.bingoOut, [1, 3]);
});
