// ============================================================================
// ViperPad 4.37 — ALR-56M RWR Scope & Threat Warning Controls (TWP/TWA)
// ============================================================================

import { store } from '../store.js';
import { RWR_CALLBACKS } from '../bmsCallbacks.js';
import { drawRwrScope } from '../rwrRenderer.js';
import { el } from './controls.js';

export function createRwrComponent() {
  const plate = el('section', 'rwr-plate');

  const hdr = el('div', 'ded-header-row');
  hdr.appendChild(el('span', 'panel-title', 'ALR-56M RWR / TWP'));
  const statusTag = el('span', 'panel-subtag mono', 'PWR ON | OPEN');
  hdr.appendChild(statusTag);
  plate.appendChild(hdr);

  const layout = el('div', 'rwr-layout');

  const scopeWrap = el('div', 'rwr-scope-wrap');
  const canvas = el('canvas', 'rwr-canvas');
  const rttImg = el('img', 'rwr-rtt-img hidden');
  rttImg.alt = 'Live BMS ALR-56M RWR CRT';
  scopeWrap.appendChild(canvas);
  scopeWrap.appendChild(rttImg);
  layout.appendChild(scopeWrap);

  const btnGrid = el('div', 'rwr-btn-grid');
  const btnDefs = [
    { key: 'HANDOFF', label: 'HANDOFF', cb: RWR_CALLBACKS.HANDOFF },
    { key: 'LAUNCH', label: 'LAUNCH', cb: RWR_CALLBACKS.LAUNCH },
    { key: 'MODE', label: 'MODE', cb: RWR_CALLBACKS.MODE },
    { key: 'UNKNOWN', label: 'UNKNOWN', cb: RWR_CALLBACKS.UNKNOWN },
    { key: 'SYS_TEST', label: 'SYS TEST', cb: RWR_CALLBACKS.SYS_TEST },
    { key: 'TGT_SEP', label: 'T / SEP', cb: RWR_CALLBACKS.TGT_SEP },
    { key: 'SEARCH', label: 'SEARCH', cb: RWR_CALLBACKS.SEARCH },
    { key: 'ACT_PWR', label: 'ACT/PWR', cb: RWR_CALLBACKS.ACT_PWR },
    { key: 'ALT_LOW', label: 'ALT LOW', cb: RWR_CALLBACKS.ALT_LOW },
  ];

  const btnRefs = {};
  btnDefs.forEach((def) => {
    const btn = el('button', 'rwr-btn');
    btn.type = 'button';
    btn.appendChild(el('span', '', def.label));
    const st = el('span', 'rwr-btn-state', 'OFF');
    btn.appendChild(st);
    btn.addEventListener('click', () => store.pressRwr(def.key, def.cb));
    btnRefs[def.key] = { btn, st };
    btnGrid.appendChild(btn);
  });

  layout.appendChild(btnGrid);
  plate.appendChild(layout);

  function updateRttOnly(state) {
    const useLiveRwr = state.connection.status === 'live' && !!state.rttFrames.rwr;
    if (useLiveRwr) {
      if (rttImg.classList.contains('hidden')) {
        rttImg.classList.remove('hidden');
        canvas.classList.add('hidden');
      }
      rttImg.src = state.rttFrames.rwr;
      return true;
    }
    return false;
  }

  function update(state, timeSec = performance.now() / 1000) {
    const r = state.rwrState;
    const contacts = store.getRwrContacts(timeSec);
    const hasLaunch = r.power && contacts.some((c) => c.launch);

    const useLiveRwr = updateRttOnly(state);
    if (!useLiveRwr) {
      rttImg.classList.add('hidden');
      canvas.classList.remove('hidden');
      drawRwrScope(canvas, contacts, r, state.theme, timeSec);
    }

    statusTag.textContent = useLiveRwr
      ? `LIVE BMS RWR | ${r.priority ? 'PRI' : 'OPEN'}`
      : r.power
        ? `SIM ON | ${r.priority ? 'PRI' : 'OPEN'}${hasLaunch ? ' | LAUNCH!' : ''}`
        : 'RWR OFF';

    setRwrBtn(btnRefs.HANDOFF, r.power && r.handoff ? 'lit-green' : '', r.handoff ? 'DIAMOND' : 'STBY');
    setRwrBtn(btnRefs.LAUNCH, hasLaunch ? 'lit-red' : '', hasLaunch ? 'MSL!' : 'SAFE');
    setRwrBtn(btnRefs.MODE, r.power ? (r.priority ? 'lit-amber' : 'lit-green') : '', r.priority ? 'PRI' : 'OPEN');
    setRwrBtn(btnRefs.UNKNOWN, r.power && r.unknown ? 'lit-green' : '', r.unknown ? 'UNK ON' : 'OFF');
    setRwrBtn(btnRefs.SYS_TEST, r.power && r.sysTest ? 'lit-amber' : '', r.sysTest ? 'TEST' : 'NORM');
    setRwrBtn(btnRefs.TGT_SEP, r.power && r.tgtSep ? 'lit-green' : '', r.tgtSep ? 'SEP' : 'OFF');
    setRwrBtn(btnRefs.SEARCH, r.power && r.search ? 'lit-green' : '', r.search ? 'S ON' : 'OFF');
    setRwrBtn(btnRefs.ACT_PWR, r.power ? 'lit-green' : '', r.power ? 'ON' : 'OFF');
    setRwrBtn(btnRefs.ALT_LOW, r.power && r.altLow ? 'lit-amber' : '', r.altLow ? 'LOW' : 'NORM');
  }

  return { element: plate, update, updateRttOnly };
}

function setRwrBtn(ref, cls, stateText) {
  ref.btn.className = `rwr-btn${cls ? ` ${cls}` : ''}`;
  ref.st.textContent = stateText;
}
