// Lógica de una bolsa de papelitos. Sin DOM: se puede testear con Node.
//
// Modelo:
//   bag.items  -> [{ id, text, qty }]  qty = cuántos papelitos con ese texto hay
//   bag.out    -> [{ itemId, at }]     papelitos que salieron y quedaron afuera, en orden
//   bag.replace                         true = cada papelito vuelve a la bolsa al sacarlo
//
// Lo que está "adentro" de un ítem es qty - (cuántas veces figura en out).
// Cambiar `replace` no toca lo que ya está afuera: solo define qué pasa
// con los próximos papelitos que se saquen.

import { randomInt } from './random.js';

export const MAX_QTY = 99;
export const MAX_TEXT = 200;
export const HISTORY_LIMIT = 100;

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function cleanText(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
}

export function textKey(text) {
  return cleanText(text).toLocaleLowerCase('es');
}

/** Separa un texto pegado o importado en papelitos (uno por línea). */
export function parseLines(raw) {
  return String(raw ?? '')
    .split(/\r?\n/)
    .map(cleanText)
    .filter(Boolean);
}

export function createBag(name = '', texts = []) {
  const now = Date.now();
  const bag = {
    id: uid(),
    name: cleanText(name) || 'Bolsa sin nombre',
    items: [],
    out: [],
    replace: false,
    drawCount: 1,
    history: [],
    createdAt: now,
    updatedAt: now,
  };
  addItems(bag, texts);
  return bag;
}

/**
 * Agrega papelitos. Si el texto ya existe (sin importar mayúsculas),
 * suma un papelito más a ese ítem en vez de duplicarlo.
 */
export function addItems(bag, texts) {
  let added = 0;
  let merged = 0;
  for (const raw of texts) {
    const text = cleanText(raw);
    if (!text) continue;
    const key = textKey(text);
    const existing = bag.items.find((i) => textKey(i.text) === key);
    if (existing) {
      if (existing.qty < MAX_QTY) {
        existing.qty += 1;
        merged += 1;
      }
    } else {
      bag.items.push({ id: uid(), text, qty: 1 });
      added += 1;
    }
  }
  if (added || merged) touch(bag);
  return { added, merged };
}

export function outCountOf(bag, itemId) {
  let n = 0;
  for (const o of bag.out) if (o.itemId === itemId) n += 1;
  return n;
}

export function insideCountOf(bag, item) {
  return Math.max(0, item.qty - outCountOf(bag, item.id));
}

export function totalCount(bag) {
  return bag.items.reduce((sum, i) => sum + i.qty, 0);
}

export function insideCount(bag) {
  return bag.items.reduce((sum, i) => sum + insideCountOf(bag, i), 0);
}

/**
 * Saca `count` papelitos distintos de la bolsa (como meter la mano y
 * agarrar varios a la vez). Si un ítem tiene qty > 1 puede salir más de
 * una vez, porque hay varios papelitos con ese texto.
 * Devuelve [{ itemId, text }] en el orden en que salieron.
 */
export function drawFromBag(bag, count = 1, rng = randomInt) {
  const pool = bag.items
    .map((item) => ({ item, left: insideCountOf(bag, item) }))
    .filter((p) => p.left > 0);
  let total = pool.reduce((sum, p) => sum + p.left, 0);
  const n = Math.min(Math.max(1, Math.floor(count) || 1), total);

  const results = [];
  for (let k = 0; k < n; k += 1) {
    let r = rng(total);
    let picked = pool[pool.length - 1];
    for (const p of pool) {
      if (r < p.left) {
        picked = p;
        break;
      }
      r -= p.left;
    }
    picked.left -= 1;
    total -= 1;
    results.push({ itemId: picked.item.id, text: picked.item.text });
  }

  if (results.length) {
    const at = Date.now();
    if (!bag.replace) {
      for (const r of results) bag.out.push({ itemId: r.itemId, at });
    }
    bag.history.unshift({ at, results: results.map((r) => r.text), returned: bag.replace });
    if (bag.history.length > HISTORY_LIMIT) bag.history.length = HISTORY_LIMIT;
    touch(bag);
  }
  return results;
}

/** Vuelve a meter un papelito puntual de los que están afuera. */
export function returnOne(bag, outIndex) {
  if (outIndex < 0 || outIndex >= bag.out.length) return false;
  bag.out.splice(outIndex, 1);
  touch(bag);
  return true;
}

/** Vuelve a meter todos los papelitos. Devuelve lo que estaba afuera (para deshacer). */
export function returnAll(bag) {
  const previous = bag.out;
  bag.out = [];
  touch(bag);
  return previous;
}

/**
 * Edita texto y/o cantidad. Si el nuevo texto coincide con otro ítem,
 * los fusiona. Devuelve el id del ítem resultante (o null si no existe).
 */
export function updateItem(bag, itemId, { text, qty } = {}) {
  const item = bag.items.find((i) => i.id === itemId);
  if (!item) return null;

  if (qty !== undefined) {
    item.qty = clampQty(qty);
  }

  if (text !== undefined) {
    const newText = cleanText(text);
    if (newText) {
      const other = bag.items.find((i) => i.id !== itemId && textKey(i.text) === textKey(newText));
      if (other) {
        other.qty = clampQty(other.qty + item.qty);
        for (const o of bag.out) if (o.itemId === itemId) o.itemId = other.id;
        bag.items = bag.items.filter((i) => i.id !== itemId);
        trimOut(bag, other);
        touch(bag);
        return other.id;
      }
      item.text = newText;
    }
  }

  trimOut(bag, item);
  touch(bag);
  return item.id;
}

/** Borra un ítem. Devuelve una "foto" para poder deshacer con restoreItem. */
export function removeItem(bag, itemId) {
  const index = bag.items.findIndex((i) => i.id === itemId);
  if (index === -1) return null;
  const [item] = bag.items.splice(index, 1);
  const outEntries = [];
  bag.out = bag.out.filter((o, i) => {
    if (o.itemId === itemId) {
      outEntries.push({ index: i, entry: o });
      return false;
    }
    return true;
  });
  touch(bag);
  return { item, index, outEntries };
}

export function restoreItem(bag, snapshot) {
  if (!snapshot) return;
  const { item, index, outEntries } = snapshot;
  bag.items.splice(Math.min(index, bag.items.length), 0, item);
  for (const { index: i, entry } of outEntries) {
    bag.out.splice(Math.min(i, bag.out.length), 0, entry);
  }
  touch(bag);
}

export function clearItems(bag) {
  bag.items = [];
  bag.out = [];
  touch(bag);
}

/** Texto plano, un papelito por línea (los repetidos se escriben varias veces). */
export function bagToText(bag) {
  const lines = [];
  for (const item of bag.items) {
    for (let i = 0; i < item.qty; i += 1) lines.push(item.text);
  }
  return lines.join('\n');
}

export function duplicateBag(bag) {
  const copy = createBag(`${bag.name} (copia)`);
  copy.items = bag.items.map((i) => ({ id: uid(), text: i.text, qty: i.qty }));
  copy.replace = bag.replace;
  copy.drawCount = bag.drawCount;
  return copy;
}

/** Repara una bolsa leída de almacenamiento o de un backup. */
export function sanitizeBag(raw) {
  const bag = createBag(raw?.name);
  if (isSafeId(raw?.id)) bag.id = raw.id;
  bag.replace = Boolean(raw?.replace);
  bag.drawCount = Math.max(1, Math.floor(Number(raw?.drawCount)) || 1);
  bag.createdAt = Number(raw?.createdAt) || bag.createdAt;
  bag.updatedAt = Number(raw?.updatedAt) || bag.updatedAt;

  const seen = new Set();
  for (const it of Array.isArray(raw?.items) ? raw.items : []) {
    const text = cleanText(it?.text);
    if (!text) continue;
    const key = textKey(text);
    const existing = bag.items.find((i) => textKey(i.text) === key);
    if (existing) {
      existing.qty = clampQty(existing.qty + clampQty(it.qty));
      continue;
    }
    const id = isSafeId(it.id) && !seen.has(it.id) ? it.id : uid();
    seen.add(id);
    bag.items.push({ id, text, qty: clampQty(it.qty) });
  }

  const ids = new Set(bag.items.map((i) => i.id));
  bag.out = (Array.isArray(raw?.out) ? raw.out : [])
    .filter((o) => ids.has(o?.itemId))
    .map((o) => ({ itemId: o.itemId, at: Number(o.at) || 0 }));
  for (const item of bag.items) trimOut(bag, item);

  bag.history = (Array.isArray(raw?.history) ? raw.history : [])
    .filter((h) => Array.isArray(h?.results))
    .slice(0, HISTORY_LIMIT)
    .map((h) => ({
      at: Number(h.at) || 0,
      results: h.results.map(cleanText).filter(Boolean),
      returned: Boolean(h.returned),
    }));
  return bag;
}

function isSafeId(id) {
  return typeof id === 'string' && /^[a-z0-9]{4,40}$/i.test(id);
}

function clampQty(qty) {
  const n = Math.floor(Number(qty));
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(MAX_QTY, n);
}

/** Si un ítem tiene menos papelitos que los que figuran afuera, saca los más recientes. */
function trimOut(bag, item) {
  let excess = outCountOf(bag, item.id) - item.qty;
  for (let i = bag.out.length - 1; i >= 0 && excess > 0; i -= 1) {
    if (bag.out[i].itemId === item.id) {
      bag.out.splice(i, 1);
      excess -= 1;
    }
  }
}

function touch(bag) {
  bag.updatedAt = Date.now();
}
