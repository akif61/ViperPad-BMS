// ============================================================================
// ViperPad 4.37 — Complete Left/Right F-16C MFD Bezel Component
// 20 OSB Buttons (Top 1-5, Right 6-10, Bottom 11-15, Left 16-20)
// 4 Corner Rockers (GAIN, SYM, CON, BRT) + Live RTT or Interactive Offline Sim
// ============================================================================

import { store } from '../store.js';
import { mfdOsbCallback, mfdRockerCallback } from '../bmsCallbacks.js';
import { drawMfdCanvas } from '../mfdRenderer.js';
import { el } from './controls.js';

export function createMfdBezel(side = 'L') {
  const plate = el('section', 'mfd-plate');
  const frame = el('div', 'mfd-frame');

  const osbButtons = new Map();

  const makeOsb = (num) => {
    const btn = el('button', 'mfd-osb-btn');
    btn.type = 'button';
    btn.title = `${side === 'L' ? 'Left' : 'Right'} MFD OSB ${num} (${mfdOsbCallback(side, num)})`;
    btn.appendChild(el('span', 'mfd-osb-pip'));
    btn.appendChild(el('span', 'mfd-osb-num', String(num)));
    btn.addEventListener('click', () => {
      store.pressMfdOsb(side, num, mfdOsbCallback(side, num));
    });
    osbButtons.set(num, btn);
    return btn;
  };

  const makeCorner = (label, kind) => {
    const box = el('div', 'mfd-corner');
    box.appendChild(el('span', 'mfd-corner-lbl', label));
    const btns = el('div', 'mfd-corner-btns');
    const minus = el('button', 'mfd-corner-btn', '−');
    minus.type = 'button';
    minus.addEventListener('click', () => store.dispatchCallback(mfdRockerCallback(side, kind, -1), 'rotary'));
    const plus = el('button', 'mfd-corner-btn', '+');
    plus.type = 'button';
    plus.addEventListener('click', () => store.dispatchCallback(mfdRockerCallback(side, kind, 1), 'rotary'));
    btns.appendChild(minus);
    btns.appendChild(plus);
    box.appendChild(btns);
    return box;
  };

  // Row 1: GAIN corner | OSB 1-5 | SYM corner
  frame.appendChild(makeCorner('GAIN', 'GAIN'));
  const topRow = el('div', 'mfd-osb-row');
  for (let i = 1; i <= 5; i++) topRow.appendChild(makeOsb(i));
  frame.appendChild(topRow);
  frame.appendChild(makeCorner('SYM', 'SYM'));

  // Row 2: Left OSB 20..16 | Screen Well | Right OSB 6..10
  const leftCol = el('div', 'mfd-osb-col');
  for (let i = 20; i >= 16; i--) leftCol.appendChild(makeOsb(i));
  frame.appendChild(leftCol);

  const screenWell = el('div', 'mfd-screen-well');
  const canvas = el('canvas', 'mfd-canvas');
  const rttImg = el('img', 'mfd-rtt-img hidden');
  rttImg.alt = `${side === 'L' ? 'Left' : 'Right'} MFD Live RTT Stream`;
  const modePill = el('span', 'mfd-mode-pill', `${side}MFD SIM`);

  screenWell.appendChild(canvas);
  screenWell.appendChild(rttImg);
  screenWell.appendChild(modePill);
  frame.appendChild(screenWell);

  const rightCol = el('div', 'mfd-osb-col');
  for (let i = 6; i <= 10; i++) rightCol.appendChild(makeOsb(i));
  frame.appendChild(rightCol);

  // Row 3: CON corner | Bottom OSB 15..11 (clockwise F-16C standard: 15 left -> 11 right) | BRT corner
  frame.appendChild(makeCorner('CON', 'CON'));
  const bottomRow = el('div', 'mfd-osb-row');
  for (let i = 15; i >= 11; i--) bottomRow.appendChild(makeOsb(i));
  frame.appendChild(bottomRow);
  frame.appendChild(makeCorner('BRT', 'BRT'));

  plate.appendChild(frame);

  function updateRttOnly(state) {
    const rttSrc = side === 'L' ? state.rttFrames.left : state.rttFrames.right;
    const useRtt = state.connection.status === 'live' && !!rttSrc;
    if (useRtt) {
      if (rttImg.classList.contains('hidden')) {
        rttImg.classList.remove('hidden');
        canvas.classList.add('hidden');
        modePill.textContent = `${side}MFD LIVE`;
        modePill.className = 'mfd-mode-pill rtt';
      }
      rttImg.src = rttSrc;
      return true;
    }
    return false;
  }

  function update(state, timeSec = performance.now() / 1000) {
    const mfdState = side === 'L' ? state.mfdL : state.mfdR;
    const useRtt = updateRttOnly(state);

    if (!useRtt) {
      rttImg.classList.add('hidden');
      canvas.classList.remove('hidden');
      modePill.textContent = `${side}MFD ${mfdState.page}`;
      modePill.className = 'mfd-mode-pill';
      drawMfdCanvas(canvas, mfdState, state.telemetry, state.switches, state.theme, timeSec);
    }

    const pageToOsb = { TEST: 11, FCR: 12, HSD: 13, SMS: 14, TGP: 15 };
    for (let i = 11; i <= 15; i++) {
      const btn = osbButtons.get(i);
      if (btn) {
        btn.classList.toggle('active-page', !useRtt && pageToOsb[mfdState.page] === i);
      }
    }
  }

  return { element: plate, update, updateRttOnly };
}
