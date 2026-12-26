// ============================================================================
// ViperPad 4.37 — Physical MIL-SPEC F-16C Block 50/52 Hardware Controls
// Real 3D Metallic Bat-Handle Toggles, Hinged Red Guards & Fluted Rotaries
// ============================================================================

import { store } from '../store.js';

export function el(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== '') node.textContent = text;
  return node;
}

export function createPanelPlate(title, subtag = '') {
  const plate = el('section', 'panel-plate f16-panel');
  const header = el('div', 'panel-header');
  header.appendChild(el('div', 'panel-title', title));
  if (subtag) header.appendChild(el('span', 'panel-subtag', subtag));
  plate.appendChild(header);
  const body = el('div', 'panel-body');
  plate.appendChild(body);
  return { plate, body, header };
}

/**
 * Physical F-16C Metallic Bat-Handle Toggle Switch (2-pos or 3-pos)
 * - Visually renders a brushed titanium toggle shaft angled UP / MID / DOWN
 * - Clicking the lever body steps/toggles cleanly
 * - Clicking a specific position label moves directly to that position WITHOUT
 *   re-triggering if already in that position (eliminates toggle desync!)
 */
export function createToggleSwitch({ label, switchKey, options, callbacks = {} }) {
  const cell = el('div', 'ctrl-cell f16-switch-cell');
  cell.appendChild(el('div', 'ctrl-label', label));

  const assembly = el('div', 'bat-switch-assembly');

  // Left/Right silkscreen position labels clickable directly
  const labelsCol = el('div', 'bat-labels-col');
  const lblBtns = new Map();

  options.forEach((opt, idx) => {
    const b = el('button', 'bat-pos-btn', opt.label);
    b.type = 'button';
    b.addEventListener('click', () => {
      if (store.state.switches[switchKey] === opt.value) return; // Never double-toggle same state!
      store.setSwitch(switchKey, opt.value, callbacks[opt.value], 'toggle');
    });
    lblBtns.set(opt.value, { btn: b, tone: opt.tone || 'ok', idx });
    labelsCol.appendChild(b);
  });

  // Physical metallic bat-handle well (tap to toggle / step)
  const leverBtn = el('button', 'bat-lever-well');
  leverBtn.type = 'button';
  leverBtn.title = `Flip ${label} switch`;
  const nut = el('span', 'bat-hex-nut');
  const shaft = el('span', 'bat-shaft');
  const tip = el('span', 'bat-tip');
  shaft.appendChild(tip);
  leverBtn.appendChild(nut);
  leverBtn.appendChild(shaft);

  leverBtn.addEventListener('click', () => {
    const cur = store.state.switches[switchKey];
    const idx = Math.max(0, options.findIndex((o) => o.value === cur));
    const nextOpt = options[(idx + 1) % options.length];
    store.setSwitch(switchKey, nextOpt.value, callbacks[nextOpt.value], 'toggle');
  });

  assembly.appendChild(leverBtn);
  assembly.appendChild(labelsCol);
  cell.appendChild(assembly);

  const tag = el('span', 'ctrl-state-tag');
  cell.appendChild(tag);

  function update(state) {
    const cur = state.switches[switchKey];
    const idx = Math.max(0, options.findIndex((o) => o.value === cur));
    const activeOpt = options[idx] || options[0];

    // Map index to physical bat angle: 0 = UP, middle = MID, last = DOWN
    let posClass = 'pos-up';
    if (options.length === 2) {
      posClass = idx === 0 ? 'pos-up' : 'pos-dn';
    } else {
      posClass = idx === 0 ? 'pos-up' : idx === options.length - 1 ? 'pos-dn' : 'pos-mid';
    }
    leverBtn.className = `bat-lever-well ${posClass} tone-${activeOpt.tone || 'ok'}`;

    options.forEach((opt) => {
      const entry = lblBtns.get(opt.value);
      const isSel = opt.value === cur;
      entry.btn.className = `bat-pos-btn${isSel ? ` active tone-${entry.tone}` : ''}`;
    });

    tag.textContent = activeOpt.label;
    const tone = activeOpt.tone || 'ok';
    tag.className = `ctrl-state-tag ${tone === 'amber' ? 'warn' : tone === 'danger' ? 'danger' : tone === 'off' ? '' : 'on'}`;
  }

  update(store.state);
  return { element: cell, update };
}

/**
 * Physical F-16C Hinged Red Guarded Toggle Switch
 */
export function createGuardedSwitch({ label, switchKey, guardKey, options, callbacks = {} }) {
  const cell = el('div', 'ctrl-cell f16-switch-cell guarded-cell');
  cell.appendChild(el('div', 'ctrl-label', label));

  const wrap = el('div', 'guard-wrap');
  const coverBtn = el('button', 'guard-cover-btn', '▼ LIFT GUARD');
  coverBtn.type = 'button';
  coverBtn.addEventListener('click', () => store.toggleGuard(guardKey));

  const bodyWrap = el('div', 'guard-body locked');
  const inner = createToggleSwitch({ label: '', switchKey, options, callbacks });
  // Remove redundant inner label & outer cell padding
  inner.element.querySelector('.ctrl-label')?.remove();
  inner.element.classList.add('guard-inner-clean');
  bodyWrap.appendChild(inner.element);

  wrap.appendChild(coverBtn);
  wrap.appendChild(bodyWrap);
  cell.appendChild(wrap);

  function update(state) {
    const isOpen = !!state.guards[guardKey];
    coverBtn.className = `guard-cover-btn${isOpen ? ' open' : ''}`;
    coverBtn.textContent = isOpen ? '▲ CLOSE GUARD' : '▼ LIFT GUARD';
    bodyWrap.className = `guard-body${isOpen ? '' : ' locked'}`;
    inner.update(state);
  }

  update(store.state);
  return { element: cell, update };
}

/**
 * Guarded Momentary Pushbutton (e.g. Emergency Stores Jettison)
 */
export function createGuardedButton({ label, buttonLabel, guardKey, callbackName, tone = 'red' }) {
  const cell = el('div', 'ctrl-cell f16-switch-cell guarded-cell');
  cell.appendChild(el('div', 'ctrl-label', label));

  const wrap = el('div', 'guard-wrap');
  const coverBtn = el('button', 'guard-cover-btn', '▼ LIFT GUARD');
  coverBtn.type = 'button';
  coverBtn.addEventListener('click', () => store.toggleGuard(guardKey));

  const bodyWrap = el('div', 'guard-body locked');
  const pushBtn = el('button', `mil-push-btn lit-${tone}`, buttonLabel);
  pushBtn.type = 'button';
  pushBtn.addEventListener('click', () => {
    if (!store.state.guards[guardKey]) return;
    store.dispatchCallback(callbackName, 'warn');
  });

  bodyWrap.appendChild(pushBtn);
  wrap.appendChild(coverBtn);
  wrap.appendChild(bodyWrap);

  const tag = el('span', 'ctrl-state-tag', 'GUARDED');
  cell.appendChild(wrap);
  cell.appendChild(tag);

  function update(state) {
    const isOpen = !!state.guards[guardKey];
    coverBtn.className = `guard-cover-btn${isOpen ? ' open' : ''}`;
    coverBtn.textContent = isOpen ? '▲ CLOSE GUARD' : '▼ LIFT GUARD';
    bodyWrap.className = `guard-body${isOpen ? '' : ' locked'}`;
    tag.textContent = isOpen ? 'UNSAFE / OPEN' : 'GUARDED';
    tag.className = `ctrl-state-tag ${isOpen ? 'danger' : ''}`;
  }

  update(store.state);
  return { element: cell, update };
}

/**
 * Physical F-16C Fluted Rotary Selector Knob
 * - Tap knob face to rotate clockwise (wraps around)
 * - Drag left/right on knob face to rotate CCW/CW smoothly
 * - Tap CCW/CW detents or any radial position button directly
 */
export function createRotaryKnob({ label, switchKey, positions, callbacks = {} }) {
  const cell = el('div', 'ctrl-cell f16-rotary-cell');
  cell.appendChild(el('div', 'ctrl-label', label));

  const widget = el('div', 'rotary-widget');
  const dialRow = el('div', 'rotary-dial-row');

  const step = (delta, wrap = false) => {
    const cur = store.state.switches[switchKey];
    const idx = Math.max(0, positions.findIndex((p) => p.value === cur));
    let nextIdx = idx + delta;
    if (wrap) {
      nextIdx = (nextIdx + positions.length) % positions.length;
    } else {
      nextIdx = Math.max(0, Math.min(positions.length - 1, nextIdx));
    }
    if (nextIdx !== idx) {
      const target = positions[nextIdx];
      store.setSwitch(switchKey, target.value, callbacks[target.value], 'rotary');
    }
  };

  const btnPrev = el('button', 'rotary-step-btn', '↺');
  btnPrev.type = 'button';
  btnPrev.title = `${label} Rotate Left (CCW)`;
  btnPrev.addEventListener('click', () => step(-1, false));

  // Physical scalloped F-16 fluted pointer knob with radial tick ring
  const knobHousing = el('div', 'rotary-housing');
  const tickRing = el('div', 'rotary-tick-ring');
  const spread = Math.min(250, Math.max(100, (positions.length - 1) * 38));
  const startDeg = -spread / 2;

  positions.forEach((pos, idx) => {
    const deg = positions.length > 1 ? startDeg + (idx / (positions.length - 1)) * spread : 0;
    const tick = el('span', 'rotary-tick');
    tick.style.transform = `rotate(${deg}deg)`;
    tickRing.appendChild(tick);
  });

  const knobVis = el('div', 'rotary-knob-visual f16-fluted-knob');
  knobVis.title = `Tap to turn ${label} CW or drag left/right`;
  const pointer = el('div', 'rotary-pointer');
  const cap = el('div', 'rotary-center-cap');
  knobVis.appendChild(pointer);
  knobVis.appendChild(cap);

  // Tap CW + horizontal drag support for tablet touch
  let dragStartX = null;
  let dragged = false;
  knobVis.addEventListener('pointerdown', (e) => {
    dragStartX = e.clientX;
    dragged = false;
    knobVis.setPointerCapture?.(e.pointerId);
  });
  knobVis.addEventListener('pointermove', (e) => {
    if (dragStartX === null) return;
    const dx = e.clientX - dragStartX;
    if (Math.abs(dx) >= 26) {
      step(dx > 0 ? 1 : -1, false);
      dragStartX = e.clientX;
      dragged = true;
    }
  });
  knobVis.addEventListener('pointerup', () => {
    if (!dragged) step(1, true);
    dragStartX = null;
  });
  knobVis.addEventListener('pointercancel', () => {
    dragStartX = null;
  });

  knobHousing.appendChild(tickRing);
  knobHousing.appendChild(knobVis);

  const btnNext = el('button', 'rotary-step-btn', '↻');
  btnNext.type = 'button';
  btnNext.title = `${label} Rotate Right (CW)`;
  btnNext.addEventListener('click', () => step(1, false));

  dialRow.appendChild(btnPrev);
  dialRow.appendChild(knobHousing);
  dialRow.appendChild(btnNext);
  widget.appendChild(dialRow);

  const pillsWrap = el('div', 'rotary-pos-pills');
  const pillMap = new Map();
  positions.forEach((pos) => {
    const pill = el('button', 'rotary-pill', pos.label);
    pill.type = 'button';
    pill.addEventListener('click', () => {
      if (store.state.switches[switchKey] === pos.value) return;
      store.setSwitch(switchKey, pos.value, callbacks[pos.value], 'rotary');
    });
    pillMap.set(pos.value, pill);
    pillsWrap.appendChild(pill);
  });
  widget.appendChild(pillsWrap);

  const tag = el('span', 'ctrl-state-tag');
  cell.appendChild(widget);
  cell.appendChild(tag);

  function update(state) {
    const cur = state.switches[switchKey];
    const idx = Math.max(0, positions.findIndex((p) => p.value === cur));
    const deg = positions.length > 1 ? startDeg + (idx / (positions.length - 1)) * spread : 0;
    knobVis.style.transform = `rotate(${deg}deg)`;

    positions.forEach((pos) => {
      const pill = pillMap.get(pos.value);
      pill.className = `rotary-pill${pos.value === cur ? ' active' : ''}`;
    });
    const activePos = positions[idx] || positions[0];
    tag.textContent = activePos.label;
    tag.className = `ctrl-state-tag ${activePos.value === 'OFF' ? '' : 'warn'}`;
  }

  update(store.state);
  return { element: cell, update };
}

/**
 * Tactile MIL-SPEC Pushbutton
 */
export function createPushButton({ label, subLabel = '', callbackName, onClick = null, litGetter = null, tone = 'amber' }) {
  const cell = el('div', 'ctrl-cell');
  const btn = el('button', 'mil-push-btn');
  btn.type = 'button';
  btn.appendChild(el('span', '', label));
  if (subLabel) btn.appendChild(el('span', 'rwr-btn-state', subLabel));

  btn.addEventListener('click', () => {
    if (onClick) onClick();
    else if (callbackName) store.dispatchCallback(callbackName, 'key');
  });

  cell.appendChild(btn);

  function update(state) {
    if (litGetter) {
      const lit = litGetter(state);
      btn.className = `mil-push-btn${lit ? ` lit-${tone}` : ''}`;
    }
  }

  update(store.state);
  return { element: cell, update };
}
