import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addItems,
  bagToText,
  createBag,
  drawFromBag,
  insideCount,
  parseLines,
  removeItem,
  restoreItem,
  returnAll,
  returnOne,
  sanitizeBag,
  totalCount,
  updateItem,
} from '../js/bag.js';

test('parseLines separa por línea y descarta vacíos', () => {
  assert.deepEqual(parseLines('  Pizza \n\nSushi\r\n  Empanadas  de carne \n'), ['Pizza', 'Sushi', 'Empanadas de carne']);
});

test('addItems junta repetidos como más papelitos del mismo ítem', () => {
  const bag = createBag('Comida', ['Pizza', 'Sushi']);
  const res = addItems(bag, ['pizza', 'Asado']);
  assert.deepEqual(res, { added: 1, merged: 1 });
  assert.equal(bag.items.length, 3);
  assert.equal(bag.items.find((i) => i.text === 'Pizza').qty, 2);
  assert.equal(totalCount(bag), 4);
});

test('sin devolver: los papelitos quedan afuera hasta vaciar la bolsa', () => {
  const bag = createBag('B', ['A', 'B', 'C']);
  bag.replace = false;
  const seen = new Set();
  for (let i = 0; i < 3; i += 1) {
    const [r] = drawFromBag(bag, 1);
    seen.add(r.text);
  }
  assert.equal(seen.size, 3);
  assert.equal(insideCount(bag), 0);
  assert.deepEqual(drawFromBag(bag, 1), []);
  returnAll(bag);
  assert.equal(insideCount(bag), 3);
});

test('devolviendo: la bolsa nunca se vacía', () => {
  const bag = createBag('B', ['A', 'B']);
  bag.replace = true;
  for (let i = 0; i < 20; i += 1) assert.equal(drawFromBag(bag, 1).length, 1);
  assert.equal(insideCount(bag), 2);
  assert.equal(bag.out.length, 0);
  assert.equal(bag.history.length, 20);
});

test('sacar varios a la vez no repite papelitos y respeta el límite', () => {
  const bag = createBag('B', ['A', 'B', 'C', 'D']);
  bag.replace = true;
  const res = drawFromBag(bag, 10);
  assert.equal(res.length, 4);
  assert.equal(new Set(res.map((r) => r.text)).size, 4);
});

test('un ítem con 2 papelitos puede salir 2 veces en el mismo sorteo', () => {
  const bag = createBag('B', ['A', 'A']);
  const res = drawFromBag(bag, 2);
  assert.deepEqual(res.map((r) => r.text), ['A', 'A']);
});

test('la probabilidad es proporcional a la cantidad de papelitos', () => {
  const bag = createBag('B', ['A', 'A', 'A', 'B']);
  bag.replace = true;
  // rng determinístico: recorre todos los valores posibles
  let k = 0;
  const rng = (n) => k++ % n;
  const counts = { A: 0, B: 0 };
  for (let i = 0; i < 400; i += 1) counts[drawFromBag(bag, 1, rng)[0].text] += 1;
  assert.deepEqual(counts, { A: 300, B: 100 });
});

test('returnOne vuelve a meter un papelito puntual', () => {
  const bag = createBag('B', ['A', 'B']);
  drawFromBag(bag, 2);
  assert.equal(insideCount(bag), 0);
  assert.ok(returnOne(bag, 0));
  assert.equal(insideCount(bag), 1);
  assert.equal(returnOne(bag, 5), false);
});

test('updateItem: bajar la cantidad recorta los que están afuera', () => {
  const bag = createBag('B', ['A', 'A', 'A']);
  const id = bag.items[0].id;
  drawFromBag(bag, 3);
  assert.equal(bag.out.length, 3);
  updateItem(bag, id, { qty: 1 });
  assert.equal(bag.out.length, 1);
  assert.equal(insideCount(bag), 0);
});

test('updateItem: renombrar a un texto existente fusiona los ítems', () => {
  const bag = createBag('B', ['Pizza', 'Sushi']);
  const sushi = bag.items[1];
  drawFromBag(bag, 2);
  const resultId = updateItem(bag, sushi.id, { text: 'PIZZA' });
  assert.equal(bag.items.length, 1);
  assert.equal(resultId, bag.items[0].id);
  assert.equal(bag.items[0].qty, 2);
  assert.equal(bag.out.length, 2);
  assert.ok(bag.out.every((o) => o.itemId === resultId));
});

test('removeItem + restoreItem deja todo como estaba', () => {
  const bag = createBag('B', ['A', 'B', 'C']);
  drawFromBag(bag, 3);
  const before = JSON.stringify({ items: bag.items, out: bag.out });
  const snap = removeItem(bag, bag.items[1].id);
  assert.equal(bag.items.length, 2);
  assert.equal(bag.out.length, 2);
  restoreItem(bag, snap);
  assert.equal(JSON.stringify({ items: bag.items, out: bag.out }), before);
});

test('bagToText repite los papelitos según la cantidad', () => {
  const bag = createBag('B', ['A', 'B', 'A']);
  assert.equal(bagToText(bag), 'A\nA\nB');
});

test('sanitizeBag repara datos rotos', () => {
  const bag = sanitizeBag({
    name: '  Mi   bolsa ',
    items: [
      { id: 'xxxx', text: 'A', qty: 2 },
      { id: 'xxxx', text: 'B', qty: 'nada' },
      { text: '   ' },
      { text: 'a', qty: 3 },
    ],
    out: [{ itemId: 'xxxx' }, { itemId: 'xxxx' }, { itemId: 'xxxx' }, { itemId: 'zzz' }, null],
    history: [{ results: ['A'], at: 1 }, { foo: 1 }],
  });
  assert.equal(bag.name, 'Mi bolsa');
  assert.equal(bag.items.length, 2);
  assert.equal(bag.items[0].qty, 5);
  assert.equal(bag.items[1].qty, 1);
  assert.notEqual(bag.items[1].id, 'xxxx');
  assert.notEqual(sanitizeBag({ id: '"><img src=x onerror=alert(1)>' }).id, '"><img src=x onerror=alert(1)>');
  assert.equal(bag.out.length, 3);
  assert.equal(bag.history.length, 1);
});
