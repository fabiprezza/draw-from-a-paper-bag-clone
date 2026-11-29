// Sorteo de números: rango, cantidad, con o sin repetición y "modo bingo"
// (no vuelve a sacar números que ya salieron en sorteos anteriores).

import { randomInt } from './random.js';

export const LIMIT = 1_000_000_000;
export const MAX_COUNT = 100;
export const HISTORY_LIMIT = 100;
const SMALL_RANGE = 100_000;

export function defaultNumbers() {
  return { min: 1, max: 100, count: 1, allowRepeat: false, bingo: false, bingoOut: [], history: [] };
}

/** Devuelve un mensaje de error (en castellano) o null si la configuración sirve. */
export function validateNumbers(opts) {
  const { min, max, count, allowRepeat, bingo } = opts;
  if (!Number.isInteger(min) || !Number.isInteger(max)) return 'Escribí números enteros en "Desde" y "Hasta".';
  if (Math.abs(min) > LIMIT || Math.abs(max) > LIMIT) return 'Los números tienen que estar entre -1.000.000.000 y 1.000.000.000.';
  if (min > max) return '"Desde" tiene que ser menor o igual que "Hasta".';
  if (!Number.isInteger(count) || count < 1) return 'La cantidad tiene que ser al menos 1.';
  if (count > MAX_COUNT) return `Podés sacar hasta ${MAX_COUNT} números por vez.`;

  const available = availableCount(opts);
  if (bingo && available === 0) return 'Ya salieron todos los números del rango. Tocá "Reiniciar".';
  if ((bingo || !allowRepeat) && count > available) {
    return bingo
      ? `Solo quedan ${available} números sin salir.`
      : `En ese rango hay solo ${available} números distintos.`;
  }
  return null;
}

export function availableCount({ min, max, bingo, bingoOut = [] }) {
  const size = max - min + 1;
  if (!bingo) return size;
  const usedInRange = new Set(bingoOut.filter((n) => n >= min && n <= max)).size;
  return size - usedInRange;
}

/** Sortea según opts. Lanza Error si la configuración no es válida. */
export function drawNumbers(opts, rng = randomInt) {
  const error = validateNumbers(opts);
  if (error) throw new Error(error);

  const { min, max, count, allowRepeat, bingo, bingoOut = [] } = opts;
  const size = max - min + 1;

  if (allowRepeat && !bingo) {
    return Array.from({ length: count }, () => min + rng(size));
  }

  const excluded = bingo ? new Set(bingoOut) : new Set();

  if (size <= SMALL_RANGE) {
    // Fisher–Yates parcial sobre los números disponibles.
    const pool = [];
    for (let n = min; n <= max; n += 1) if (!excluded.has(n)) pool.push(n);
    for (let i = 0; i < count; i += 1) {
      const j = i + rng(pool.length - i);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, count);
  }

  // Rango enorme: elegimos al azar y descartamos repetidos.
  const taken = new Set(excluded);
  const result = [];
  while (result.length < count) {
    const n = min + rng(size);
    if (!taken.has(n)) {
      taken.add(n);
      result.push(n);
    }
  }
  return result;
}

export function sanitizeNumbers(raw) {
  const d = defaultNumbers();
  const int = (v, fallback) => (Number.isInteger(Number(v)) ? Number(v) : fallback);
  return {
    min: int(raw?.min, d.min),
    max: int(raw?.max, d.max),
    count: Math.max(1, Math.min(MAX_COUNT, int(raw?.count, d.count))),
    allowRepeat: Boolean(raw?.allowRepeat),
    bingo: Boolean(raw?.bingo),
    bingoOut: Array.isArray(raw?.bingoOut) ? raw.bingoOut.filter(Number.isInteger) : [],
    history: (Array.isArray(raw?.history) ? raw.history : [])
      .filter((h) => Array.isArray(h?.numbers))
      .slice(0, HISTORY_LIMIT)
      .map((h) => ({
        at: Number(h.at) || 0,
        numbers: h.numbers.filter(Number.isInteger),
        min: int(h.min, 0),
        max: int(h.max, 0),
      })),
  };
}
