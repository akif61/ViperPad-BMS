// ============================================================================
// ViperPad 4.37 — Main Flight Deck View (Strict 1:1 Square MFD Alignment +
// Zero-Lag 30 FPS RTT Fast Path for LMFD, RMFD, and Live BMS RWR CRT)
// ============================================================================

import { createMfdBezel } from '../components/mfdBezel.js';
import { createDedComponent, createIcpComponent } from '../components/dedIcp.js';
import { createRwrComponent } from '../components/rwrPanel.js';
import { el } from '../components/controls.js';

export function createMainFlightView() {
  const root = el('div', 'main-flight-grid');

  const leftMfd = createMfdBezel('L');
  const rightMfd = createMfdBezel('R');

  const centerCol = el('div', 'main-flight-center');
  const ded = createDedComponent();
  const icp = createIcpComponent();
  const rwr = createRwrComponent();

  centerCol.appendChild(ded.element);
  centerCol.appendChild(icp.element);
  centerCol.appendChild(rwr.element);

  root.appendChild(leftMfd.element);
  root.appendChild(centerCol);
  root.appendChild(rightMfd.element);

  function updateRttOnly(state) {
    leftMfd.updateRttOnly(state);
    rightMfd.updateRttOnly(state);
    rwr.updateRttOnly(state);
  }

  function update(state, timeSec) {
    leftMfd.update(state, timeSec);
    rightMfd.update(state, timeSec);
    ded.update(state);
    icp.update(state);
    rwr.update(state, timeSec);
  }

  return { element: root, update, updateRttOnly, needsAnimationLoop: true };
}
