// Guarda todo en el teléfono (localStorage). Nada sale del dispositivo.

import { sanitizeBag } from './bag.js';
import { defaultNumbers, sanitizeNumbers } from './numbers.js';

const KEY = 'papelitos:v1';

export function emptyState() {
  return { version: 1, bags: [], numbers: defaultNumbers() };
}

export function sanitizeState(raw) {
  const state = emptyState();
  if (Array.isArray(raw?.bags)) {
    const ids = new Set();
    for (const b of raw.bags) {
      const bag = sanitizeBag(b);
      if (ids.has(bag.id)) continue;
      ids.add(bag.id);
      state.bags.push(bag);
    }
  }
  state.numbers = sanitizeNumbers(raw?.numbers);
  return state;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? sanitizeState(JSON.parse(raw)) : emptyState();
  } catch {
    return emptyState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/** Pide al navegador que no borre los datos si falta espacio (Android/Chrome). */
export function requestPersistence() {
  try {
    navigator.storage?.persist?.();
  } catch {
    /* no pasa nada */
  }
}
