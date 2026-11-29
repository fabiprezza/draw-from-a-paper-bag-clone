import * as B from './bag.js';
import * as N from './numbers.js';
import { loadState, requestPersistence, sanitizeState, saveState } from './storage.js';

// ---------------------------------------------------------------------------
// Estado

const state = loadState();
const ui = {
  view: 'home',
  bagId: null,
  tab: 'items',
  last: null, // último resultado mostrado: { bagId, results: [{ itemId, text }] }
  anim: null, // animación en curso: { finish, cancel }
  newItemId: null,
  fileMode: null,
  confirm: null,
  numbersLast: [],
};
let installEvent = null;

const $ = (sel, root = document) => root.querySelector(sel);
const app = $('#app');
const sheet = $('#sheet');
const toastEl = $('#toast');
const fileInput = $('#file-input');

function save() {
  if (!saveState(state)) toast('No se pudo guardar en el teléfono.');
}

function currentBag() {
  return state.bags.find((b) => b.id === ui.bagId) ?? null;
}

// ---------------------------------------------------------------------------
// Utilidades

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const plural = (n, one, many) => `${n.toLocaleString('es-AR')} ${n === 1 ? one : many}`;

const motionOK = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;

function vibrate(ms = 25) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* sin vibración */
  }
}

function when(ts) {
  const d = new Date(ts);
  const now = new Date();
  const secs = (now - d) / 1000;
  if (secs < 45) return 'recién';
  if (secs < 3600) return `hace ${Math.max(1, Math.round(secs / 60))} min`;
  const hm = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return `hoy, ${hm}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return `ayer, ${hm}`;
  return `${d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })}, ${hm}`;
}

function slug(text) {
  return (
    text
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase()
      .slice(0, 40) || 'bolsa'
  );
}

function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

async function shareText(text) {
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    toast('Copiado al portapapeles');
  } catch {
    toast('No se pudo compartir');
  }
}

// ---------------------------------------------------------------------------
// Íconos y dibujos

const ICONS = {
  back: '<path d="M15 18l-6-6 6-6"/>',
  chevron: '<path d="M9 18l6-6-6-6"/>',
  more: '<circle cx="12" cy="5" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="1.7" fill="currentColor" stroke="none"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  share: '<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><path d="m16 6-4-4-4 4"/><path d="M12 2v13"/>',
  pencil: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.4" fill="currentColor" stroke="none"/><circle cx="16" cy="8" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="8" cy="16" r="1.4" fill="currentColor" stroke="none"/><circle cx="16" cy="16" r="1.4" fill="currentColor" stroke="none"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="m19 6-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
  clear: '<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6M9 9l6 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
};

const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

function zigzag(x0, x1, yTop, yBottom, teeth) {
  const step = (x1 - x0) / teeth;
  let d = '';
  for (let i = 0; i <= teeth; i += 1) {
    d += `${i ? 'L' : 'M'}${(x0 + i * step).toFixed(1)} ${i % 2 ? yTop : yBottom}`;
  }
  return d;
}

const crease = 'style="stroke:var(--kraft-dark)" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".55"';

const BAG_BACK = `<svg class="bag-back" viewBox="0 0 200 180" aria-hidden="true">
  <path d="${zigzag(26, 174, 16, 21, 18)} L176 70 L24 70 Z" style="fill:var(--kraft-inner)"/>
  <path d="M26 21 L16 58 L16 70 L32 70 Z M174 21 L184 58 L184 70 L168 70 Z" style="fill:var(--kraft-dark)"/>
</svg>`;

const BAG_FRONT = `<svg class="bag-front" viewBox="0 0 200 180" aria-hidden="true">
  <path d="${zigzag(16, 184, 54, 59, 20)} L188 171 Q188 176 183 176 L17 176 Q12 176 12 171 Z" style="fill:var(--kraft)"/>
  <path d="${zigzag(16, 184, 54, 59, 20)} L184 68 L16 68 Z" style="fill:var(--kraft-light)" opacity=".7"/>
  <path d="M30 70 V150 L14 174 M30 150 L46 175 M170 70 V150 L186 174 M170 150 L154 175 M30 150 H170" ${crease}/>
</svg>`;

const MINI_BAG = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <path d="M15 9 H49 L52 26 H12 Z" style="fill:var(--kraft-inner)"/>
  <g transform="rotate(-9 32 16)">
    <rect x="21" y="3" width="24" height="22" rx="1.5" fill="#fffdf6" stroke="rgba(0,0,0,.15)"/>
    <path d="M26 10h14M26 15.5h9" stroke="#d64528" stroke-width="2.2" stroke-linecap="round"/>
  </g>
  <path d="${zigzag(10, 54, 22, 25, 10)} L56 57 Q56 60 53 60 L11 60 Q8 60 8 57 Z" style="fill:var(--kraft)"/>
  <path d="M17 28 V51 L10 59 M17 51 L23 59 M47 28 V51 L54 59 M47 51 L41 59" style="stroke:var(--kraft-dark)" stroke-width="1.4" fill="none" opacity=".6"/>
</svg>`;

// ---------------------------------------------------------------------------
// Navegación

function route() {
  if (ui.anim) {
    ui.anim.cancel();
    ui.anim = null;
  }
  if (sheet.open) sheet.close();

  const [, section = '', rawId = ''] = (location.hash || '#/').slice(1).split('/');
  if (section === 'bolsa') {
    const id = decodeURIComponent(rawId);
    if (!state.bags.some((b) => b.id === id)) {
      location.replace('#/');
      return;
    }
    if (ui.bagId !== id) ui.tab = 'items';
    ui.view = 'bag';
    ui.bagId = id;
    renderBag();
  } else if (section === 'numeros') {
    ui.view = 'numbers';
    ui.bagId = null;
    renderNumbers();
  } else {
    ui.view = 'home';
    ui.bagId = null;
    renderHome();
  }
  window.scrollTo(0, 0);
}

const bagHref = (bag) => `#/bolsa/${encodeURIComponent(bag.id)}`;

// ---------------------------------------------------------------------------
// Inicio

function renderHome() {
  document.title = 'Papelitos';
  const bags = [...state.bags].sort((a, b) => b.updatedAt - a.updatedAt);

  app.innerHTML = `
    <header class="topbar">
      <div class="brand">${MINI_BAG}<h1>Papelitos</h1></div>
      <button type="button" class="icon-btn" data-action="home-menu" aria-label="Más opciones">${icon('more')}</button>
    </header>
    <main class="page">
      <p class="lead">Meté opciones en una bolsa y sacá una al azar.</p>
      ${
        installEvent
          ? `<div class="install-banner"><span>Instalala en tu teléfono y usala como cualquier app, incluso sin internet.</span>
               <button type="button" class="btn btn-secondary btn-sm" data-action="install">${icon('download')} Instalar</button></div>`
          : ''
      }
      <section class="section">
        <h2 class="section-title">Tus bolsas</h2>
        ${bags.length ? `<ul class="bag-list">${bags.map(bagCard).join('')}</ul>` : emptyHome()}
        <button type="button" class="btn btn-primary btn-big btn-block" data-action="new-bag">${icon('plus')} Nueva bolsa</button>
      </section>
      <section class="section">
        <h2 class="section-title">Otros sorteos</h2>
        <a class="card-link" href="#/numeros">
          <span class="card-icon">${icon('dice')}</span>
          <span class="card-body"><strong>Sorteo de números</strong><span>Dados, rifas y bingo: números al azar entre dos valores.</span></span>
          ${icon('chevron')}
        </a>
      </section>
    </main>`;
}

function bagCard(bag) {
  const total = B.totalCount(bag);
  const inside = B.insideCount(bag);
  let sub;
  if (!total) sub = 'Vacía';
  else if (inside < total) sub = `Quedan ${inside} de ${plural(total, 'papelito', 'papelitos')}`;
  else sub = plural(total, 'papelito', 'papelitos');
  const progress =
    total && inside < total
      ? `<span class="progress" aria-hidden="true"><span style="width:${((inside / total) * 100).toFixed(1)}%"></span></span>`
      : '';
  return `<li><a class="card-link" href="${bagHref(bag)}">
      <span class="card-icon">${MINI_BAG}</span>
      <span class="card-body"><strong>${esc(bag.name)}</strong><span>${sub}</span>${progress}</span>
      ${icon('chevron')}
    </a></li>`;
}

function emptyHome() {
  return `<div class="empty">
      ${MINI_BAG}
      <p><strong>Todavía no tenés bolsas.</strong><br>Creá una, cargale opciones y sacá una al azar.</p>
      <button type="button" class="btn btn-secondary" data-action="example-bag">Probar con un ejemplo</button>
    </div>`;
}

// ---------------------------------------------------------------------------
// Bolsa

function renderBag() {
  const bag = currentBag();
  document.title = `${bag.name} · Papelitos`;

  app.innerHTML = `
    <header class="topbar">
      <a class="icon-btn" href="#/" aria-label="Volver al inicio">${icon('back')}</a>
      <button type="button" class="title-btn" data-action="rename-bag" aria-label="Cambiar el nombre de la bolsa">
        <h1 id="bag-title">${esc(bag.name)}</h1>${icon('pencil')}
      </button>
      <button type="button" class="icon-btn" data-action="bag-menu" aria-label="Opciones de la bolsa">${icon('more')}</button>
    </header>
    <main class="page">
      <div class="stage" id="stage">
        <p class="stage-hint" id="stage-hint"></p>
        <div class="bag-wrap" aria-hidden="true">
          ${BAG_BACK}
          <div class="slip" id="slip" hidden><span class="slip-text" id="slip-text"></span></div>
          ${BAG_FRONT}
        </div>
      </div>
      <div id="result-area" aria-live="polite"></div>
      <div class="draw-controls">
        <button type="button" class="btn btn-primary btn-big btn-block" id="draw-btn" data-action="draw"></button>
        <p class="counter" id="counter"></p>
        <div class="options">
          <label class="option-row">
            <span class="option-label"><span>Devolver a la bolsa</span><small id="replace-help"></small></span>
            <input type="checkbox" class="switch" id="replace-switch" data-change="replace">
          </label>
          <div class="option-row">
            <span class="option-label"><span>Cuántos sacar</span><small>Papelitos por cada vez que metés la mano</small></span>
            <div class="stepper">
              <button type="button" id="count-dec" data-action="count-dec" aria-label="Sacar menos">${icon('minus')}</button>
              <output id="count-out" aria-live="polite">1</output>
              <button type="button" id="count-inc" data-action="count-inc" aria-label="Sacar más">${icon('plus')}</button>
            </div>
          </div>
        </div>
      </div>
      <div class="tabs" role="tablist" id="tabs"></div>
      <section id="panel" role="tabpanel"></section>
    </main>`;

  showLastResult(bag);
  updateBagStatus(bag);
  renderPanel(bag, true);
}

function refreshBag(bag) {
  if (ui.view !== 'bag' || ui.bagId !== bag.id) return;
  updateBagStatus(bag);
  renderPanel(bag);
}

function updateBagStatus(bag) {
  const total = B.totalCount(bag);
  const inside = B.insideCount(bag);
  const out = bag.out.length;
  const n = Math.min(bag.drawCount, Math.max(1, inside));

  const btn = $('#draw-btn');
  if (!total) {
    btn.textContent = 'Sacar un papelito';
    btn.disabled = true;
    btn.dataset.action = 'draw';
  } else if (!inside) {
    btn.innerHTML = `${icon('undo')} Volver a meter todos`;
    btn.disabled = false;
    btn.dataset.action = 'return-all';
  } else {
    btn.textContent = n === 1 ? 'Sacar un papelito' : `Sacar ${n} papelitos`;
    btn.disabled = false;
    btn.dataset.action = 'draw';
  }

  let counter = '';
  if (total && out) {
    counter = `<span><b>${inside}</b> adentro · <b>${out}</b> afuera</span>`;
    if (inside) counter += `<button type="button" class="link-btn" data-action="return-all">Volver a meter todos</button>`;
  } else if (total) {
    counter = `<span><b>${total}</b> ${total === 1 ? 'papelito' : 'papelitos'} en la bolsa</span>`;
  }
  $('#counter').innerHTML = counter;

  $('#replace-switch').checked = bag.replace;
  $('#replace-help').textContent = bag.replace
    ? 'Cada papelito vuelve adentro después de salir.'
    : 'Los que salen quedan afuera hasta que los vuelvas a meter.';

  $('#count-out').textContent = n;
  $('#count-dec').disabled = n <= 1;
  $('#count-inc').disabled = n >= inside;

  const hint = $('#stage-hint');
  hint.hidden = !$('#slip').hidden || Boolean(ui.anim);
  if (!total) hint.innerHTML = '<strong>La bolsa está vacía</strong>Agregá papelitos acá abajo.';
  else if (!inside) hint.innerHTML = '<strong>¡No quedan papelitos!</strong>Ya salieron todos.';
  else hint.innerHTML = '<strong>¿Qué saldrá?</strong>Tocá el botón para meter la mano.';

  renderTabs(bag);
}

function renderTabs(bag) {
  const tabs = [
    ['items', 'Papelitos', B.totalCount(bag)],
    ['out', 'Afuera', bag.out.length],
    ['history', 'Historial', null],
  ];
  $('#tabs').innerHTML = tabs
    .map(
      ([id, label, count]) =>
        `<button type="button" role="tab" class="tab" aria-selected="${ui.tab === id}" data-action="tab" data-tab="${id}">
          ${label}${count === null ? '' : ` <span class="count">${count}</span>`}</button>`,
    )
    .join('');
}

function renderPanel(bag, force = false) {
  const panel = $('#panel');
  if (ui.tab === 'items') {
    if (force || !$('#add-form')) {
      panel.innerHTML = `
        <form class="add-form" id="add-form" data-form="add-item" autocomplete="off">
          <input id="add-input" name="text" type="text" maxlength="${B.MAX_TEXT}" placeholder="Escribí una opción…" aria-label="Nuevo papelito" enterkeyhint="enter">
          <button class="btn btn-primary" aria-label="Agregar papelito">${icon('plus')}</button>
        </form>
        <p class="hint">Podés pegar una lista: se agrega un papelito por línea. Tocá uno para editarlo o ponerle más copias.</p>
        <div id="item-list-wrap"></div>`;
    }
    renderItemList(bag);
  } else if (ui.tab === 'out') {
    panel.innerHTML = outPanel(bag);
  } else {
    panel.innerHTML = historyPanel(bag);
  }
}

function renderItemList(bag) {
  const wrap = $('#item-list-wrap');
  if (!bag.items.length) {
    wrap.innerHTML = '<div class="panel-empty">Todavía no hay papelitos. Escribí una opción arriba.</div>';
    return;
  }
  const rows = [...bag.items]
    .reverse()
    .map((item) => {
      const outN = B.outCountOf(bag, item.id);
      const classes = [outN >= item.qty ? 'is-out' : '', item.id === ui.newItemId ? 'is-new' : ''].join(' ').trim();
      const qtyChip = item.qty > 1 ? `<span class="chip" title="${item.qty} papelitos">×${item.qty}</span>` : '';
      const outChip = outN ? `<span class="chip chip-out">${outN === item.qty && outN === 1 ? 'afuera' : `${outN} afuera`}</span>` : '';
      return `<li class="${classes}">
          <button type="button" class="item-main" data-action="edit-item" data-id="${esc(item.id)}">
            <span class="item-text">${esc(item.text)}</span>${qtyChip}${outChip}
          </button>
          <button type="button" class="icon-btn icon-btn-sm" data-action="delete-item" data-id="${esc(item.id)}" aria-label="Borrar «${esc(item.text)}»">${icon('x')}</button>
        </li>`;
    })
    .join('');
  wrap.innerHTML = `<ul class="item-list">${rows}</ul>`;
}

function outPanel(bag) {
  if (!bag.out.length) {
    return `<div class="panel-empty">${
      bag.replace
        ? 'Con «Devolver a la bolsa» activado, los papelitos vuelven adentro apenas salen.'
        : 'Acá van a aparecer, en orden, los papelitos que vayas sacando.'
    }</div>`;
  }
  const rows = bag.out
    .map((o, i) => {
      const text = bag.items.find((it) => it.id === o.itemId)?.text ?? '';
      return `<li><span class="ord">${i + 1}º</span><span class="out-text">${esc(text)}</span>
        <button type="button" class="icon-btn icon-btn-sm" data-action="return-one" data-index="${i}" aria-label="Volver a meter «${esc(text)}»">${icon('undo')}</button></li>`;
    })
    .join('');
  return `<div class="panel-actions top">
      <span class="muted">${plural(bag.out.length, 'papelito afuera', 'papelitos afuera')}</span>
      <button type="button" class="btn btn-secondary btn-sm" data-action="return-all">${icon('undo')} Volver a meter todos</button>
    </div>
    <ol class="out-list">${rows}</ol>`;
}

function historyPanel(bag) {
  if (!bag.history.length) return '<div class="panel-empty">Acá vas a ver todo lo que fue saliendo.</div>';
  const rows = bag.history
    .map(
      (h) => `<li>
        <time datetime="${new Date(h.at).toISOString()}">${when(h.at)}${h.returned ? ' · se devolvió' : ''}</time>
        <span class="h-results">${h.results.map(esc).join('<span class="sep">·</span>')}</span>
      </li>`,
    )
    .join('');
  return `<ul class="history-list">${rows}</ul>
    <div class="panel-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="clear-history">${icon('trash')} Borrar historial</button></div>`;
}

// --- El sorteo con animación

function doDraw() {
  const bag = currentBag();
  if (!bag) return;
  if (ui.anim) {
    ui.anim.finish();
    return;
  }
  if (!B.insideCount(bag)) return;
  const results = B.drawFromBag(bag, bag.drawCount);
  if (!results.length) return;
  save();
  ui.last = { bagId: bag.id, results };
  playDraw(bag, results);
}

function playDraw(bag, results) {
  const stage = $('#stage');
  const slip = $('#slip');
  let t1;
  let t2;

  const cancel = () => {
    clearTimeout(t1);
    clearTimeout(t2);
  };
  const finish = () => {
    cancel();
    ui.anim = null;
    stage.classList.remove('is-shaking');
    showLastResult(bag);
    refreshBag(bag);
  };

  $('#result-area').innerHTML = '';
  $('#stage-hint').hidden = true;
  slip.hidden = true;
  slip.classList.remove('is-rising');

  if (!motionOK()) {
    vibrate();
    finish();
    return;
  }

  ui.anim = { finish, cancel };
  stage.classList.add('is-shaking');
  t1 = setTimeout(() => {
    stage.classList.remove('is-shaking');
    fillSlip(results);
    slip.hidden = false;
    void slip.offsetWidth; // reinicia la animación
    slip.classList.add('is-rising');
    vibrate();
    t2 = setTimeout(finish, 560);
  }, 420);
}

function fillSlip(results) {
  const slip = $('#slip');
  const text = $('#slip-text');
  slip.classList.remove('len-m', 'len-l', 'len-xl');
  if (results.length === 1) {
    const t = results[0].text;
    text.textContent = t;
    if (t.length > 60) slip.classList.add('len-xl');
    else if (t.length > 26) slip.classList.add('len-l');
    else if (t.length > 12) slip.classList.add('len-m');
  } else {
    text.innerHTML = `¡Salieron ${results.length}!<span class="slip-sub">Mirá la lista acá abajo</span>`;
    slip.classList.add('len-m');
  }
}

function showLastResult(bag) {
  const slip = $('#slip');
  const area = $('#result-area');
  const last = ui.last?.bagId === bag.id ? ui.last : null;
  slip.classList.remove('is-rising');
  if (!last) {
    slip.hidden = true;
    area.innerHTML = '';
    return;
  }
  fillSlip(last.results);
  slip.hidden = false;

  const list =
    last.results.length > 1
      ? `<ol class="result-list">${last.results
          .map((r, i) => `<li style="animation-delay:${i * 70}ms"><span class="ord">${i + 1}º</span><span>${esc(r.text)}</span></li>`)
          .join('')}</ol>`
      : `<p class="visually-hidden">Salió: ${esc(last.results[0].text)}</p>`;
  area.innerHTML = `${list}
    <div class="result-actions">
      <button type="button" class="btn btn-ghost btn-sm" data-action="share-result">${icon('share')} Compartir</button>
    </div>`;
}

// --- Agregar / editar papelitos

function addTexts(bag, texts) {
  const before = new Set(bag.items.map((i) => i.id));
  const { added, merged } = B.addItems(bag, texts);
  if (!added && !merged) return;
  save();
  const fresh = bag.items.filter((i) => !before.has(i.id));
  ui.newItemId = fresh.length === 1 ? fresh[0].id : null;
  if (ui.tab !== 'items') {
    ui.tab = 'items';
    updateBagStatus(bag);
    renderPanel(bag, true);
  } else {
    refreshBag(bag);
  }
  ui.newItemId = null;

  if (texts.length > 1) {
    toast(`Se agregaron ${plural(added + merged, 'papelito', 'papelitos')}`);
  } else if (merged) {
    const item = bag.items.find((i) => B.textKey(i.text) === B.textKey(texts[0]));
    if (item) toast(`«${item.text}» ahora tiene ${item.qty} papelitos`);
  }
}

function openEditItem(id) {
  const bag = currentBag();
  const item = bag?.items.find((i) => i.id === id);
  if (!item) return;
  const outN = B.outCountOf(bag, id);
  openSheet(`
    <form class="sheet-body" data-form="edit-item" data-id="${esc(id)}" autocomplete="off">
      <h2 id="sheet-title">Editar papelito</h2>
      <label class="field"><span>Texto</span>
        <input name="text" value="${esc(item.text)}" maxlength="${B.MAX_TEXT}" required></label>
      <div class="qty-row">
        <span class="option-label"><span>Copias en la bolsa</span><small>Más copias, más chances de que salga</small></span>
        <div class="stepper">
          <button type="button" data-action="qty-dec" aria-label="Una copia menos">${icon('minus')}</button>
          <input name="qty" type="number" inputmode="numeric" min="1" max="${B.MAX_QTY}" value="${item.qty}" aria-label="Copias">
          <button type="button" data-action="qty-inc" aria-label="Una copia más">${icon('plus')}</button>
        </div>
      </div>
      ${outN ? `<p>${outN === 1 ? 'Una copia está' : `${outN} copias están`} afuera de la bolsa.</p>` : ''}
      <div class="sheet-actions">
        <button type="button" class="btn btn-ghost is-danger" data-action="delete-item" data-id="${esc(id)}">${icon('trash')} Borrar</button>
        <button type="button" class="btn btn-ghost" data-action="close-sheet">Cancelar</button>
        <button class="btn btn-primary">Guardar</button>
      </div>
    </form>`);
}

function deleteItem(id) {
  const bag = currentBag();
  const snap = bag && B.removeItem(bag, id);
  if (!snap) return;
  save();
  closeSheet();
  refreshBag(bag);
  toast(`Se borró «${snap.item.text}»`, {
    action: 'Deshacer',
    onAction: () => {
      B.restoreItem(bag, snap);
      save();
      refreshBag(bag);
    },
  });
}

// ---------------------------------------------------------------------------
// Sorteo de números

const PRESETS = [
  { label: 'Dado', min: 1, max: 6, count: 1, allowRepeat: true, bingo: false },
  { label: '2 dados', min: 1, max: 6, count: 2, allowRepeat: true, bingo: false },
  { label: '1 a 10', min: 1, max: 10, count: 1, allowRepeat: false, bingo: false },
  { label: '1 a 100', min: 1, max: 100, count: 1, allowRepeat: false, bingo: false },
  { label: 'Bingo 1 a 90', min: 1, max: 90, count: 1, allowRepeat: false, bingo: true },
];

function renderNumbers() {
  document.title = 'Sorteo de números · Papelitos';
  const s = state.numbers;
  app.innerHTML = `
    <header class="topbar">
      <a class="icon-btn" href="#/" aria-label="Volver al inicio">${icon('back')}</a>
      <h1 class="topbar-title">Sorteo de números</h1>
      <span class="spacer"></span>
    </header>
    <main class="page">
      <div class="presets" role="group" aria-label="Atajos">
        ${PRESETS.map((p, i) => `<button type="button" class="chip-btn" data-action="preset" data-i="${i}">${p.label}</button>`).join('')}
      </div>
      <form class="options" id="numbers-form" data-form="numbers" novalidate autocomplete="off">
        <div class="range-row">
          <label class="field"><span>Desde</span><input name="min" type="number" inputmode="numeric" step="1" value="${s.min}"></label>
          <label class="field"><span>Hasta</span><input name="max" type="number" inputmode="numeric" step="1" value="${s.max}"></label>
        </div>
        <div class="option-row">
          <span class="option-label"><span>Cuántos números</span></span>
          <div class="stepper">
            <button type="button" data-action="num-count-dec" aria-label="Menos números">${icon('minus')}</button>
            <output id="num-count" aria-live="polite">${s.count}</output>
            <button type="button" data-action="num-count-inc" aria-label="Más números">${icon('plus')}</button>
          </div>
        </div>
        <label class="option-row">
          <span class="option-label"><span>Pueden repetirse</span><small>Como tirar varios dados a la vez</small></span>
          <input type="checkbox" class="switch" name="allowRepeat" data-change="numbers" ${s.allowRepeat ? 'checked' : ''}>
        </label>
        <label class="option-row">
          <span class="option-label"><span>No repetir los que ya salieron</span><small>Modo bingo: recuerda los números entre un sorteo y otro</small></span>
          <input type="checkbox" class="switch" name="bingo" data-change="numbers" ${s.bingo ? 'checked' : ''}>
        </label>
      </form>
      <p class="form-error" id="num-error" role="alert"></p>
      <button type="submit" form="numbers-form" class="btn btn-primary btn-big btn-block">Sortear</button>
      <div class="balls" id="balls" aria-live="polite"></div>
      <section class="section" id="bingo-section"></section>
      <section class="section" id="num-history"></section>
    </main>`;
  syncNumbersForm();
  renderBalls(ui.numbersLast, false);
  renderNumbersExtras();
}

function readNumbersForm() {
  const form = $('#numbers-form');
  const int = (v) => (String(v).trim() === '' ? NaN : Number(v));
  return {
    min: int(form.min.value),
    max: int(form.max.value),
    count: state.numbers.count,
    allowRepeat: form.allowRepeat.checked,
    bingo: form.bingo.checked,
  };
}

function storeNumbersForm() {
  const f = readNumbersForm();
  const s = state.numbers;
  if (Number.isInteger(f.min) && Math.abs(f.min) <= N.LIMIT) s.min = f.min;
  if (Number.isInteger(f.max) && Math.abs(f.max) <= N.LIMIT) s.max = f.max;
  s.allowRepeat = f.allowRepeat;
  s.bingo = f.bingo;
  save();
}

function syncNumbersForm() {
  const form = $('#numbers-form');
  form.allowRepeat.disabled = form.bingo.checked;
  $('#num-count').textContent = state.numbers.count;
}

function drawNumbersNow() {
  const s = state.numbers;
  const opts = { ...readNumbersForm(), bingoOut: s.bingoOut };
  const error = N.validateNumbers(opts);
  $('#num-error').textContent = error ?? '';
  if (error) return;

  const numbers = N.drawNumbers(opts);
  storeNumbersForm();
  if (opts.bingo) s.bingoOut.push(...numbers);
  s.history.unshift({ at: Date.now(), numbers, min: opts.min, max: opts.max });
  if (s.history.length > N.HISTORY_LIMIT) s.history.length = N.HISTORY_LIMIT;
  save();

  ui.numbersLast = numbers;
  vibrate();
  renderBalls(numbers, true);
  renderNumbersExtras();
}

function renderBalls(numbers, animate) {
  const el = $('#balls');
  if (!numbers.length) {
    el.innerHTML = '<p class="balls-hint">Elegí el rango y tocá «Sortear».</p>';
    return;
  }
  const digits = Math.max(...numbers.map((n) => String(n).length));
  const size = numbers.length > 12 || digits > 5 ? 'tiny' : numbers.length > 4 || digits > 3 ? 'small' : '';
  el.innerHTML = numbers
    .map(
      (n, i) =>
        `<span class="ball ${size}" style="${animate ? `animation-delay:${i * 80}ms` : 'animation:none'}">${n.toLocaleString('es-AR')}</span>`,
    )
    .join('');
}

function renderNumbersExtras() {
  const s = state.numbers;
  const bingoEl = $('#bingo-section');
  if (s.bingo) {
    const sorted = [...new Set(s.bingoOut)].sort((a, b) => a - b);
    const lastSet = new Set(ui.numbersLast);
    const available = Number.isInteger(s.min) && s.min <= s.max ? N.availableCount(s) : 0;
    bingoEl.innerHTML = `
      <div class="panel-actions top">
        <h2 class="section-title flush">Ya salieron · ${sorted.length}</h2>
        <button type="button" class="btn btn-secondary btn-sm" data-action="bingo-reset" ${sorted.length ? '' : 'disabled'}>${icon('undo')} Reiniciar</button>
      </div>
      ${
        sorted.length
          ? `<div class="number-chips">${sorted
              .map((n) => `<span class="chip ${lastSet.has(n) ? 'is-last' : ''}">${n.toLocaleString('es-AR')}</span>`)
              .join('')}</div>`
          : '<div class="panel-empty">Todavía no salió ningún número.</div>'
      }
      <p class="hint">Quedan ${plural(available, 'número', 'números')} sin salir entre ${s.min.toLocaleString('es-AR')} y ${s.max.toLocaleString('es-AR')}.</p>`;
  } else {
    bingoEl.innerHTML = '';
  }

  const histEl = $('#num-history');
  if (!s.history.length) {
    histEl.innerHTML = '';
    return;
  }
  histEl.innerHTML = `
    <h2 class="section-title">Historial</h2>
    <ul class="history-list">${s.history
      .slice(0, 30)
      .map(
        (h) => `<li>
          <time datetime="${new Date(h.at).toISOString()}">${when(h.at)} · de ${h.min.toLocaleString('es-AR')} a ${h.max.toLocaleString('es-AR')}</time>
          <span class="h-results">${h.numbers.map((n) => n.toLocaleString('es-AR')).join('<span class="sep">·</span>')}</span>
        </li>`,
      )
      .join('')}</ul>
    <div class="panel-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="clear-num-history">${icon('trash')} Borrar historial</button></div>`;
}

// ---------------------------------------------------------------------------
// Hoja inferior, confirmaciones y avisos

function openSheet(html) {
  sheet.innerHTML = html;
  // Si nada pide foco, que lo tome el título: así el teclado del celu
  // no se abre solo (por ejemplo, al querer cambiar solo las copias).
  const title = sheet.querySelector('h2');
  if (!sheet.querySelector('[autofocus]') && title) {
    title.tabIndex = -1;
    title.autofocus = true;
  }
  if (!sheet.open) sheet.showModal();
}

function closeSheet() {
  if (sheet.open) sheet.close();
}

sheet.addEventListener('click', (e) => {
  if (e.target === sheet) closeSheet();
});
sheet.addEventListener('close', () => {
  sheet.innerHTML = '';
  ui.confirm = null;
});

function confirmSheet({ title, message, confirmLabel, onConfirm }) {
  openSheet(`
    <div class="sheet-body">
      <h2 id="sheet-title">${esc(title)}</h2>
      <p>${esc(message)}</p>
      <div class="sheet-actions">
        <button type="button" class="btn btn-ghost" data-action="close-sheet">Cancelar</button>
        <button type="button" class="btn btn-danger" data-action="confirm-yes">${esc(confirmLabel)}</button>
      </div>
    </div>`);
  ui.confirm = onConfirm;
}

let toastTimer;
function toast(message, { action, onAction } = {}) {
  clearTimeout(toastTimer);
  toastEl.innerHTML = `<span>${esc(message)}</span>${action ? `<button type="button">${esc(action)}</button>` : ''}`;
  if (action) {
    toastEl.querySelector('button').addEventListener('click', () => {
      hideToast();
      onAction();
    });
  }
  toastEl.classList.add('is-visible');
  toastTimer = setTimeout(hideToast, action ? 6000 : 3000);
}

function hideToast() {
  clearTimeout(toastTimer);
  toastEl.classList.remove('is-visible');
}

function newBagSheet() {
  openSheet(`
    <form class="sheet-body" data-form="new-bag" autocomplete="off">
      <h2 id="sheet-title">Nueva bolsa</h2>
      <label class="field"><span>Nombre</span>
        <input name="name" maxlength="80" placeholder="Ej: ¿Qué comemos hoy?" autofocus></label>
      <label class="field"><span>Papelitos <small>(uno por línea, si querés cargarlos ya)</small></span>
        <textarea name="items" rows="5" placeholder="Pizza&#10;Empanadas&#10;Sushi"></textarea></label>
      <div class="sheet-actions">
        <button type="button" class="btn btn-ghost" data-action="close-sheet">Cancelar</button>
        <button class="btn btn-primary">Crear bolsa</button>
      </div>
    </form>`);
}

function createAndOpenBag(name, texts) {
  const bag = B.createBag(name || `Bolsa ${state.bags.length + 1}`, texts);
  state.bags.push(bag);
  save();
  requestPersistence();
  location.hash = bagHref(bag);
}

function pickFile(mode, accept) {
  closeSheet();
  ui.fileMode = mode;
  fileInput.accept = accept;
  fileInput.value = '';
  fileInput.click();
}

// ---------------------------------------------------------------------------
// Acciones (delegación de eventos)

const ACTIONS = {
  // Inicio
  'new-bag': newBagSheet,
  'example-bag': () =>
    createAndOpenBag('¿Qué comemos hoy?', ['Pizza', 'Empanadas', 'Milanesa con puré', 'Sushi', 'Hamburguesas', 'Pastas', 'Asado', 'Ensalada']),
  'home-menu': () =>
    openSheet(`
      <div class="sheet-body">
        <h2 id="sheet-title">Papelitos</h2>
        <ul class="menu">
          ${installEvent ? `<li><button type="button" data-action="install">${icon('download')} Instalar en el teléfono</button></li>` : ''}
          <li><button type="button" data-action="backup-export">${icon('download')} Guardar copia de seguridad</button></li>
          <li><button type="button" data-action="backup-import">${icon('upload')} Restaurar copia de seguridad</button></li>
          <li><button type="button" data-action="about">${icon('info')} Acerca de Papelitos</button></li>
        </ul>
      </div>`),
  install: async () => {
    closeSheet();
    if (!installEvent) return;
    installEvent.prompt();
    try {
      await installEvent.userChoice;
    } catch {
      /* el usuario cerró el diálogo */
    }
    installEvent = null;
    if (ui.view === 'home') renderHome();
  },
  about: () =>
    openSheet(`
      <div class="sheet-body">
        <h2 id="sheet-title">Acerca de Papelitos</h2>
        <p>Meté opciones en una bolsa y sacá una al azar. Sirve para decidir qué comer, sortear premios, armar el orden de una ronda o elegir quién lava los platos.</p>
        <p>Todo se guarda en este teléfono: no hace falta cuenta ni internet y no tiene publicidad. El azar usa el generador criptográfico del navegador, así que cada papelito tiene exactamente las mismas chances.</p>
        <p>Si cambiás de teléfono, guardá una copia de seguridad y restaurala en el nuevo.</p>
        <div class="sheet-actions"><button type="button" class="btn btn-primary" data-action="close-sheet">Entendido</button></div>
      </div>`),
  'backup-export': () => {
    closeSheet();
    const data = { app: 'papelitos', version: 1, exportedAt: new Date().toISOString(), bags: state.bags, numbers: state.numbers };
    download(`papelitos-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2), 'application/json');
    toast('Copia de seguridad descargada');
  },
  'backup-import': () => pickFile('backup', '.json,application/json'),

  // Bolsa
  draw: doDraw,
  'return-all': () => {
    const bag = currentBag();
    if (!bag?.out.length) return;
    const previous = B.returnAll(bag);
    save();
    refreshBag(bag);
    toast(`${previous.length === 1 ? 'Volvió 1 papelito' : `Volvieron ${previous.length} papelitos`} a la bolsa`, {
      action: 'Deshacer',
      onAction: () => {
        bag.out = previous;
        save();
        refreshBag(bag);
      },
    });
  },
  'return-one': (el) => {
    const bag = currentBag();
    const index = Number(el.dataset.index);
    const text = bag?.items.find((i) => i.id === bag.out[index]?.itemId)?.text;
    if (!bag || !B.returnOne(bag, index)) return;
    save();
    refreshBag(bag);
    toast(`«${text}» volvió a la bolsa`);
  },
  'count-inc': () => changeDrawCount(1),
  'count-dec': () => changeDrawCount(-1),
  tab: (el) => {
    const bag = currentBag();
    ui.tab = el.dataset.tab;
    renderTabs(bag);
    renderPanel(bag, true);
  },
  'edit-item': (el) => openEditItem(el.dataset.id),
  'delete-item': (el) => deleteItem(el.dataset.id),
  'qty-inc': (el) => stepInput(el, 1),
  'qty-dec': (el) => stepInput(el, -1),
  'share-result': () => {
    const bag = currentBag();
    const results = ui.last?.bagId === bag?.id ? ui.last.results.map((r) => r.text) : null;
    if (!results) return;
    shareText(
      results.length === 1
        ? `Saqué un papelito de «${bag.name}»: ${results[0]}`
        : `Saqué ${results.length} papelitos de «${bag.name}»:\n${results.map((t, i) => `${i + 1}. ${t}`).join('\n')}`,
    );
  },
  'clear-history': () => {
    const bag = currentBag();
    const previous = bag.history;
    bag.history = [];
    save();
    renderPanel(bag, true);
    toast('Historial borrado', {
      action: 'Deshacer',
      onAction: () => {
        bag.history = previous;
        save();
        if (ui.tab === 'history') renderPanel(bag, true);
      },
    });
  },
  'rename-bag': () => {
    const bag = currentBag();
    openSheet(`
      <form class="sheet-body" data-form="rename" autocomplete="off">
        <h2 id="sheet-title">Nombre de la bolsa</h2>
        <label class="field"><span>Nombre</span><input name="name" maxlength="80" value="${esc(bag.name)}" autofocus required></label>
        <div class="sheet-actions">
          <button type="button" class="btn btn-ghost" data-action="close-sheet">Cancelar</button>
          <button class="btn btn-primary">Guardar</button>
        </div>
      </form>`);
  },
  'bag-menu': () => {
    const bag = currentBag();
    openSheet(`
      <div class="sheet-body">
        <h2 id="sheet-title">${esc(bag.name)}</h2>
        <ul class="menu">
          <li><button type="button" data-action="paste-list">${icon('list')} Pegar una lista</button></li>
          <li><button type="button" data-action="import-txt">${icon('upload')} Importar desde un archivo .txt</button></li>
          <li><button type="button" data-action="export-txt" ${bag.items.length ? '' : 'disabled'}>${icon('download')} Exportar papelitos (.txt)</button></li>
          <li><button type="button" data-action="rename-bag">${icon('pencil')} Cambiar nombre</button></li>
          <li><button type="button" data-action="duplicate-bag">${icon('copy')} Duplicar bolsa</button></li>
          <li role="separator"><hr></li>
          <li><button type="button" class="danger" data-action="clear-bag" ${bag.items.length ? '' : 'disabled'}>${icon('clear')} Borrar todos los papelitos</button></li>
          <li><button type="button" class="danger" data-action="delete-bag">${icon('trash')} Borrar bolsa</button></li>
        </ul>
      </div>`);
  },
  'paste-list': () =>
    openSheet(`
      <form class="sheet-body" data-form="paste-list" autocomplete="off">
        <h2 id="sheet-title">Pegar una lista</h2>
        <label class="field"><span>Un papelito por línea</span>
          <textarea name="items" rows="8" placeholder="Ana&#10;Bruno&#10;Carla&#10;Diego" autofocus></textarea></label>
        <div class="sheet-actions">
          <button type="button" class="btn btn-ghost" data-action="close-sheet">Cancelar</button>
          <button class="btn btn-primary">Agregar</button>
        </div>
      </form>`),
  'import-txt': () => pickFile('txt', '.txt,text/plain'),
  'export-txt': () => {
    const bag = currentBag();
    closeSheet();
    download(`${slug(bag.name)}.txt`, `${B.bagToText(bag)}\n`, 'text/plain;charset=utf-8');
  },
  'duplicate-bag': () => {
    const copy = B.duplicateBag(currentBag());
    state.bags.push(copy);
    save();
    location.hash = bagHref(copy);
    toast('Bolsa duplicada');
  },
  'clear-bag': () => {
    const bag = currentBag();
    confirmSheet({
      title: '¿Borrar todos los papelitos?',
      message: `Se van a borrar los ${plural(B.totalCount(bag), 'papelito', 'papelitos')} de «${bag.name}». La bolsa queda vacía.`,
      confirmLabel: 'Borrar papelitos',
      onConfirm: () => {
        B.clearItems(bag);
        if (ui.last?.bagId === bag.id) ui.last = null;
        save();
        showLastResult(bag);
        refreshBag(bag);
      },
    });
  },
  'delete-bag': () => {
    const bag = currentBag();
    confirmSheet({
      title: '¿Borrar la bolsa?',
      message: `Se va a borrar «${bag.name}» con todos sus papelitos y su historial.`,
      confirmLabel: 'Borrar bolsa',
      onConfirm: () => {
        state.bags = state.bags.filter((b) => b.id !== bag.id);
        if (ui.last?.bagId === bag.id) ui.last = null;
        save();
        location.hash = '#/';
        toast(`Se borró «${bag.name}»`);
      },
    });
  },

  // Hoja
  'close-sheet': closeSheet,
  'confirm-yes': () => {
    const fn = ui.confirm;
    closeSheet();
    fn?.();
  },

  // Números
  preset: (el) => {
    const p = PRESETS[Number(el.dataset.i)];
    Object.assign(state.numbers, { min: p.min, max: p.max, count: p.count, allowRepeat: p.allowRepeat, bingo: p.bingo });
    save();
    const form = $('#numbers-form');
    form.min.value = p.min;
    form.max.value = p.max;
    form.allowRepeat.checked = p.allowRepeat;
    form.bingo.checked = p.bingo;
    $('#num-error').textContent = '';
    syncNumbersForm();
    renderNumbersExtras();
  },
  'num-count-inc': () => changeNumbersCount(1),
  'num-count-dec': () => changeNumbersCount(-1),
  'bingo-reset': () => {
    const s = state.numbers;
    const previous = s.bingoOut;
    s.bingoOut = [];
    ui.numbersLast = [];
    save();
    renderBalls([], false);
    renderNumbersExtras();
    toast('Empezamos de nuevo', {
      action: 'Deshacer',
      onAction: () => {
        s.bingoOut = previous;
        save();
        if (ui.view === 'numbers') renderNumbersExtras();
      },
    });
  },
  'clear-num-history': () => {
    state.numbers.history = [];
    save();
    renderNumbersExtras();
  },
};

function changeDrawCount(delta) {
  const bag = currentBag();
  const inside = Math.max(1, B.insideCount(bag));
  const current = Math.min(bag.drawCount, inside);
  bag.drawCount = Math.min(inside, Math.max(1, current + delta));
  save();
  updateBagStatus(bag);
}

function changeNumbersCount(delta) {
  const s = state.numbers;
  s.count = Math.min(N.MAX_COUNT, Math.max(1, s.count + delta));
  save();
  $('#num-error').textContent = '';
  syncNumbersForm();
}

function stepInput(el, delta) {
  const input = el.closest('.stepper').querySelector('input');
  const value = Number.parseInt(input.value, 10) || 1;
  input.value = Math.min(Number(input.max) || 99, Math.max(Number(input.min) || 1, value + delta));
}

const FORMS = {
  'add-item': (form) => {
    const bag = currentBag();
    const text = B.cleanText(form.text.value);
    if (!text) return;
    form.text.value = '';
    addTexts(bag, [text]);
    form.text.focus();
  },
  'new-bag': (form) => {
    const texts = B.parseLines(form.items.value);
    closeSheet();
    createAndOpenBag(B.cleanText(form.name.value), texts);
  },
  rename: (form) => {
    const bag = currentBag();
    const name = B.cleanText(form.name.value);
    closeSheet();
    if (!name || name === bag.name) return;
    bag.name = name;
    bag.updatedAt = Date.now();
    save();
    $('#bag-title').textContent = name;
    document.title = `${name} · Papelitos`;
  },
  'edit-item': (form) => {
    const bag = currentBag();
    const id = form.dataset.id;
    const resultId = B.updateItem(bag, id, { text: form.text.value, qty: Number.parseInt(form.qty.value, 10) || 1 });
    save();
    closeSheet();
    refreshBag(bag);
    if (resultId && resultId !== id) {
      const merged = bag.items.find((i) => i.id === resultId);
      toast(`Se juntó con «${merged.text}»: ahora tiene ${merged.qty} copias`);
    }
  },
  'paste-list': (form) => {
    const texts = B.parseLines(form.items.value);
    closeSheet();
    if (texts.length) addTexts(currentBag(), texts);
  },
  numbers: () => drawNumbersNow(),
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  ACTIONS[el.dataset.action]?.(el, e);
});

document.addEventListener('submit', (e) => {
  const form = e.target;
  const handler = FORMS[form.dataset.form];
  if (!handler) return;
  e.preventDefault();
  handler(form);
});

document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.change === 'replace') {
    const bag = currentBag();
    bag.replace = el.checked;
    save();
    updateBagStatus(bag);
    if (ui.tab === 'out') renderPanel(bag, true);
  } else if (el.dataset.change === 'numbers') {
    $('#num-error').textContent = '';
    syncNumbersForm();
    storeNumbersForm();
    renderNumbersExtras();
  }
});

document.addEventListener('input', (e) => {
  if (ui.view !== 'numbers' || !e.target.closest('#numbers-form')) return;
  $('#num-error').textContent = '';
  storeNumbersForm();
  renderNumbersExtras();
});

// Pegar varias líneas en el campo de agregar = varios papelitos de una.
document.addEventListener('paste', (e) => {
  if (e.target.id !== 'add-input') return;
  const lines = B.parseLines(e.clipboardData?.getData('text') ?? '');
  if (lines.length < 2) return;
  e.preventDefault();
  addTexts(currentBag(), lines);
});

fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  let text = '';
  try {
    text = await file.text();
  } catch {
    toast('No se pudo leer el archivo');
    return;
  }

  if (ui.fileMode === 'txt') {
    const bag = currentBag();
    const lines = B.parseLines(text);
    if (!bag || !lines.length) {
      toast('El archivo no tiene líneas con texto');
      return;
    }
    addTexts(bag, lines);
  } else if (ui.fileMode === 'backup') {
    restoreBackup(text);
  }
});

function restoreBackup(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    raw = null;
  }
  if (!raw || !Array.isArray(raw.bags)) {
    toast('Ese archivo no es una copia de Papelitos');
    return;
  }
  const incoming = sanitizeState(raw);
  for (const bag of incoming.bags) {
    const index = state.bags.findIndex((b) => b.id === bag.id);
    if (index >= 0) state.bags[index] = bag;
    else state.bags.push(bag);
  }
  if (raw.numbers) state.numbers = incoming.numbers;
  save();
  requestPersistence();
  if (ui.view === 'home') renderHome();
  else location.hash = '#/';
  toast(`Listo: se restauraron ${plural(incoming.bags.length, 'bolsa', 'bolsas')}`);
}

// ---------------------------------------------------------------------------
// Instalación y arranque

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvent = e;
  if (ui.view === 'home') renderHome();
});

window.addEventListener('appinstalled', () => {
  installEvent = null;
  if (ui.view === 'home') renderHome();
  toast('¡Listo! Papelitos quedó instalada');
});

window.addEventListener('hashchange', route);

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

route();
