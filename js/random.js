// Azar sin sesgo usando el generador criptográfico del navegador.
// Math.random() alcanzaría, pero así cada papelito tiene exactamente
// la misma probabilidad (muestreo por rechazo, sin sesgo de módulo).

const UINT32_RANGE = 2 ** 32;

/** Entero uniforme en [0, maxExclusive). */
export function randomInt(maxExclusive) {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0 || maxExclusive > UINT32_RANGE) {
    throw new RangeError(`randomInt: rango inválido (${maxExclusive})`);
  }
  if (maxExclusive === 1) return 0;

  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.getRandomValues) {
    return Math.floor(Math.random() * maxExclusive);
  }

  const limit = UINT32_RANGE - (UINT32_RANGE % maxExclusive);
  const buf = new Uint32Array(1);
  let x;
  do {
    cryptoObj.getRandomValues(buf);
    x = buf[0];
  } while (x >= limit);
  return x % maxExclusive;
}
