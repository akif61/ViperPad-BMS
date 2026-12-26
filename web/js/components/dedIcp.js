// ============================================================================
// ViperPad 4.37 — DED (5x25 Phosphor Amber Display) & Full Block 50/52 ICP
// ============================================================================

import { store } from '../store.js';
import { ICP_CALLBACKS } from '../bmsCallbacks.js';
import { el } from './controls.js';

export function createDedComponent() {
  const plate = el('section', 'ded-plate');

  const hdr = el('div', 'ded-header-row');
  hdr.appendChild(el('span', 'panel-title', 'DED — DATA ENTRY DISPLAY'));
  const modeTag = el('span', 'panel-subtag mono', 'PAGE: CNI');
  hdr.appendChild(modeTag);
  plate.appendChild(hdr);

  const screen = el('div', 'ded-screen');
  screen.setAttribute('aria-label', 'F-16 Data Entry Display 5 by 25');
  const lineEls = [];
  for (let r = 0; r < 5; r++) {
    const lineEl = el('div', 'ded-line');
    lineEls.push(lineEl);
    screen.appendChild(lineEl);
  }
  plate.appendChild(screen);

  function update(state) {
    const { lines, inverts } = store.getDedDisplay();
    modeTag.textContent =
      state.connection.status === 'live' && state.liveDed
        ? 'LIVE BMS SHARED MEM'
        : `PAGE: ${state.ded.page} | MODE: ${state.ded.masterMode}`;

    for (let r = 0; r < 5; r++) {
      const text = (lines[r] || '').padEnd(25, ' ').slice(0, 25);
      const mask = (inverts && inverts[r]) || [];
      const lineNode = lineEls[r];

      // Build spans grouped by inverse-video runs for zero flicker
      let html = '';
      let inInv = false;
      for (let c = 0; c < 25; c++) {
        const inv = !!mask[c];
        const ch = escapeHtml(text[c] || ' ');
        if (inv && !inInv) {
          html += '<span class="ded-inv">';
          inInv = true;
        } else if (!inv && inInv) {
          html += '</span>';
          inInv = false;
        }
        html += ch;
      }
      if (inInv) html += '</span>';
      if (lineNode.innerHTML !== html) {
        lineNode.innerHTML = html;
      }
    }
  }

  update(store.state);
  return { element: plate, update };
}

function escapeHtml(ch) {
  if (ch === '&') return '&amp;';
  if (ch === '<') return '&lt;';
  if (ch === '>') return '&gt;';
  return ch;
}

export function createIcpComponent() {
  const plate = el('section', 'icp-plate');

  // Top row: COM1, COM2, IFF, LIST (4 round override) + A-A, A-G
  const topRow = el('div', 'icp-top-row');
  const topKeys = [
    { label: 'COM1', action: 'COM1', cb: ICP_CALLBACKS.COM1, cls: 'override-key' },
    { label: 'COM2', action: 'COM2', cb: ICP_CALLBACKS.COM2, cls: 'override-key' },
    { label: 'IFF', action: 'IFF', cb: ICP_CALLBACKS.IFF, cls: 'override-key' },
    { label: 'LIST', action: 'LIST', cb: ICP_CALLBACKS.LIST, cls: 'override-key' },
    { label: 'A-A', action: 'AA', cb: ICP_CALLBACKS.AA, cls: 'mode-key', mode: 'A-A' },
    { label: 'A-G', action: 'AG', cb: ICP_CALLBACKS.AG_TRUE, cls: 'mode-key', mode: 'A-G' },
  ];

  const modeBtns = {};
  topKeys.forEach((k) => {
    const btn = el('button', `icp-key ${k.cls}`);
    btn.type = 'button';
    btn.appendChild(el('span', 'icp-key-sub', k.label));
    btn.addEventListener('click', () => store.pressIcp(k.action, k.cb));
    if (k.mode) modeBtns[k.mode] = btn;
    topRow.appendChild(btn);
  });
  plate.appendChild(topRow);

  // Main grid: Left thumbwheels | Keypad + Rocker | Right thumbwheels
  const mainGrid = el('div', 'icp-main-grid');

  // Left wheels: SYM & BRT
  const leftWheels = el('div', 'icp-wheels-col');
  leftWheels.appendChild(createThumbWheel('SYM', ICP_CALLBACKS.SYM_UP, ICP_CALLBACKS.SYM_DN));
  leftWheels.appendChild(createThumbWheel('BRT', ICP_CALLBACKS.BRT_UP, ICP_CALLBACKS.BRT_DN));
  mainGrid.appendChild(leftWheels);

  // Center stack: Numeric keypad + bottom row (Dobber + Drift + WX)
  const centerStack = el('div', 'icp-center-stack');
  const keypad = el('div', 'icp-keypad-area');

  const numKeys = [
    { num: '1', sub: 'T-ILS', action: 'KEY_1', cb: ICP_CALLBACKS.KEY_1 },
    { num: '2', sub: 'ALOW', action: 'KEY_2', cb: ICP_CALLBACKS.KEY_2 },
    { num: '3', sub: '', action: 'KEY_3', cb: ICP_CALLBACKS.KEY_3 },
    { num: '4', sub: 'STPT', action: 'KEY_4', cb: ICP_CALLBACKS.KEY_4 },
    { num: '5', sub: 'CRUS', action: 'KEY_5', cb: ICP_CALLBACKS.KEY_5 },
    { num: '6', sub: 'TIME', action: 'KEY_6', cb: ICP_CALLBACKS.KEY_6 },
    { num: '7', sub: 'MARK', action: 'KEY_7', cb: ICP_CALLBACKS.KEY_7 },
    { num: '8', sub: 'FIX', action: 'KEY_8', cb: ICP_CALLBACKS.KEY_8 },
    { num: '9', sub: 'A-CAL', action: 'KEY_9', cb: ICP_CALLBACKS.KEY_9 },
    { num: 'RCL', sub: 'CLR', action: 'RCL', cb: ICP_CALLBACKS.RCL, fn: true },
    { num: '0', sub: 'M-SEL', action: 'KEY_0', cb: ICP_CALLBACKS.KEY_0 },
    { num: 'ENTR', sub: 'SET', action: 'ENTR', cb: ICP_CALLBACKS.ENTR, fn: true },
  ];

  numKeys.forEach((k) => {
    const btn = el('button', `icp-key${k.fn ? ' fn-key' : ''}`);
    btn.type = 'button';
    btn.appendChild(el('span', 'icp-key-num', k.num));
    if (k.sub) btn.appendChild(el('span', 'icp-key-sub', k.sub));
    btn.addEventListener('click', () => store.pressIcp(k.action, k.cb));
    keypad.appendChild(btn);
  });

  // +/- Rocker column
  const rockerCol = el('div', 'icp-rocker-col');
  const incBtn = el('button', 'icp-rocker-btn', '▲');
  incBtn.type = 'button';
  incBtn.title = 'ICP Increment (+)';
  incBtn.appendChild(el('span', 'icp-key-sub', '+'));
  incBtn.addEventListener('click', () => store.pressIcp('INC', ICP_CALLBACKS.INC));

  const decBtn = el('button', 'icp-rocker-btn', '▼');
  decBtn.type = 'button';
  decBtn.title = 'ICP Decrement (-)';
  decBtn.appendChild(el('span', 'icp-key-sub', '−'));
  decBtn.addEventListener('click', () => store.pressIcp('DEC', ICP_CALLBACKS.DEC));

  rockerCol.appendChild(incBtn);
  rockerCol.appendChild(decBtn);
  keypad.appendChild(rockerCol);

  centerStack.appendChild(keypad);

  // Bottom row: 4-way DCS Dobber | Drift C/O / Norm / Warn Reset | WX
  const bottomRow = el('div', 'icp-bottom-row');

  const dobber = el('div', 'dobber-pad');
  const mkDobber = (cls, text, action, cb) => {
    const b = el('button', `dobber-btn ${cls}`, text);
    b.type = 'button';
    b.addEventListener('click', () => store.pressIcp(action, cb));
    return b;
  };
  dobber.appendChild(mkDobber('dobber-up', '▲', 'DCS_UP', ICP_CALLBACKS.DCS_UP));
  dobber.appendChild(mkDobber('dobber-rtn', 'RTN', 'DCS_RTN', ICP_CALLBACKS.DCS_RTN));
  dobber.appendChild(el('div', 'dobber-center', 'DCS'));
  dobber.appendChild(mkDobber('dobber-seq', 'SEQ', 'DCS_SEQ', ICP_CALLBACKS.DCS_SEQ));
  dobber.appendChild(mkDobber('dobber-dn', '▼', 'DCS_DN', ICP_CALLBACKS.DCS_DN));
  bottomRow.appendChild(dobber);

  const driftBox = el('div', 'drift-box');
  const driftCoBtn = el('button', 'drift-btn', 'DRIFT C/O');
  driftCoBtn.type = 'button';
  driftCoBtn.addEventListener('click', () => store.pressIcp('DRIFT_CO', ICP_CALLBACKS.DRIFT_CO));

  const driftNormBtn = el('button', 'drift-btn active', 'NORM');
  driftNormBtn.type = 'button';
  driftNormBtn.addEventListener('click', () => store.pressIcp('DRIFT_NORM', ICP_CALLBACKS.DRIFT_NORM));

  const warnResetBtn = el('button', 'drift-btn', 'WARN RST');
  warnResetBtn.type = 'button';
  warnResetBtn.addEventListener('click', () => store.pressIcp('WARN_RESET', ICP_CALLBACKS.WARN_RESET));

  driftBox.appendChild(driftCoBtn);
  driftBox.appendChild(driftNormBtn);
  driftBox.appendChild(warnResetBtn);
  bottomRow.appendChild(driftBox);

  const wxBtn = el('button', 'icp-key fn-key');
  wxBtn.type = 'button';
  wxBtn.style.height = '100%';
  wxBtn.appendChild(el('span', 'icp-key-num', 'WX'));
  wxBtn.appendChild(el('span', 'icp-key-sub', 'FLIR'));
  wxBtn.addEventListener('click', () => store.pressIcp('WX', ICP_CALLBACKS.WX));
  bottomRow.appendChild(wxBtn);

  centerStack.appendChild(bottomRow);
  mainGrid.appendChild(centerStack);

  // Right wheels: RET DEPR & CONT
  const rightWheels = el('div', 'icp-wheels-col');
  rightWheels.appendChild(createThumbWheel('DEPR', ICP_CALLBACKS.RET_UP, ICP_CALLBACKS.RET_DN));
  rightWheels.appendChild(createThumbWheel('CONT', ICP_CALLBACKS.CONT_UP, ICP_CALLBACKS.CONT_DN));
  mainGrid.appendChild(rightWheels);

  plate.appendChild(mainGrid);

  function update(state) {
    Object.entries(modeBtns).forEach(([mode, btn]) => {
      btn.classList.toggle('active-mode', state.ded.masterMode === mode);
    });
    driftCoBtn.classList.toggle('active', !!state.ded.driftCO);
    driftNormBtn.classList.toggle('active', !state.ded.driftCO);
    wxBtn.classList.toggle('active-mode', !!state.ded.wxMode);
  }

  update(store.state);
  return { element: plate, update };
}

function createThumbWheel(label, cbUp, cbDn) {
  const box = el('div', 'icp-wheel');
  const up = el('button', 'icp-wheel-btn', '+');
  up.type = 'button';
  up.addEventListener('click', () => store.dispatchCallback(cbUp, 'rotary'));
  const lbl = el('span', 'icp-wheel-lbl', label);
  const dn = el('button', 'icp-wheel-btn', '−');
  dn.type = 'button';
  dn.addEventListener('click', () => store.dispatchCallback(cbDn, 'rotary'));
  box.appendChild(up);
  box.appendChild(lbl);
  box.appendChild(dn);
  return box;
}
