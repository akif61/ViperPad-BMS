// ============================================================================
// ViperPad 4.37 — Left Console View (Ramp Start, Power, Fuel, Comms, Ext Lts)
// ============================================================================

import { store } from '../store.js';
import { SWITCH_CALLBACKS } from '../bmsCallbacks.js';
import {
  el,
  createPanelPlate,
  createToggleSwitch,
  createGuardedSwitch,
  createRotaryKnob,
  createPushButton,
} from '../components/controls.js';

export function createElecFuelPanel() {
  const { plate, body } = createPanelPlate('ELEC / MAIN POWER & FUEL', 'LEFT CONSOLE');
  const grid = el('div', 'control-grid');
  const controls = [];

  controls.push(
    createToggleSwitch({
      label: 'MAIN PWR',
      switchKey: 'mainPower',
      options: [
        { value: 'MAIN', label: 'MAIN PWR', tone: 'ok' },
        { value: 'BATT', label: 'BATT', tone: 'amber' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.mainPower,
    })
  );

  controls.push(
    createGuardedSwitch({
      label: 'MASTER FUEL',
      switchKey: 'masterFuel',
      guardKey: 'masterFuel',
      options: [
        { value: 'ON', label: 'MASTER ON', tone: 'ok' },
        { value: 'OFF', label: 'FUEL OFF', tone: 'danger' },
      ],
      callbacks: SWITCH_CALLBACKS.masterFuel,
    })
  );

  controls.push(
    createRotaryKnob({
      label: 'ENG FEED',
      switchKey: 'engFeed',
      positions: [
        { value: 'OFF', label: 'OFF' },
        { value: 'NORM', label: 'NORM' },
        { value: 'AFT', label: 'AFT' },
        { value: 'FWD', label: 'FWD' },
      ],
      callbacks: SWITCH_CALLBACKS.engFeed,
    })
  );

  controls.push(
    createToggleSwitch({
      label: 'AIR REFUEL',
      switchKey: 'airRefuel',
      options: [
        { value: 'OPEN', label: 'OPEN', tone: 'amber' },
        { value: 'CLOSE', label: 'CLOSE', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.airRefuel,
    })
  );

  controls.push(
    createToggleSwitch({
      label: 'JFS START',
      switchKey: 'jfs',
      options: [
        { value: 'START_2', label: 'START 2', tone: 'amber' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
        { value: 'START_1', label: 'START 1', tone: 'amber' },
      ],
      callbacks: SWITCH_CALLBACKS.jfs,
    })
  );

  controls.push(
    createPushButton({
      label: 'IDLE DETENT',
      subLabel: 'CUTOFF / IDLE (≥20% RPM)',
      callbackName: 'SimThrottleIdleDetent',
      tone: 'amber',
    })
  );

  // Momentary Hold-to-Operate Canopy Rocker (OPEN / CLOSE) + Spider Lock
  const canopyCard = el('div', 'ctrl-tile');
  canopyCard.appendChild(el('span', 'ctrl-label', 'CANOPY (HOLD)'));
  const canopyRow = el('div', 'canopy-hold-row');
  const mkHoldBtn = (txt, cbName, cls) => {
    const b = el('button', `canopy-hold-btn ${cls} mono`, txt);
    b.type = 'button';
    let holding = false;
    const onDown = (e) => {
      e.preventDefault();
      if (holding) return;
      holding = true;
      b.setPointerCapture?.(e.pointerId);
      b.classList.add('holding');
      store.holdCallbackStart(cbName);
    };
    const onUp = () => {
      if (!holding) return;
      holding = false;
      b.classList.remove('holding');
      store.holdCallbackStop(cbName);
    };
    b.addEventListener('pointerdown', onDown);
    b.addEventListener('pointerup', onUp);
    b.addEventListener('pointercancel', onUp);
    b.addEventListener('lostpointercapture', onUp);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    return b;
  };
  canopyRow.appendChild(mkHoldBtn('▲ OPEN', 'AFCanopyInc', 'open'));
  canopyRow.appendChild(mkHoldBtn('▼ CLOSE', 'AFCanopyDec', 'close'));
  canopyCard.appendChild(canopyRow);
  const canopyStateTag = el('span', 'ctrl-state-tag mono', 'CLOSED');
  canopyCard.appendChild(canopyStateTag);
  controls.push({
    element: canopyCard,
    update(state) {
      const open = !!state.telemetry.canopyOpen;
      canopyStateTag.textContent = open ? 'CANOPY OPEN' : 'CANOPY CLOSED';
      canopyStateTag.className = `ctrl-state-tag mono ${open ? 'warn' : 'ok'}`;
    },
  });

  controls.push(
    createPushButton({
      label: 'CANOPY SPIDER',
      subLabel: 'LOCK / UNLOCK',
      callbackName: 'AFCanopyLockToggle',
      tone: 'amber',
    })
  );

  controls.push(
    createPushButton({
      label: 'ELEC CAUTION',
      subLabel: 'RESET',
      callbackName: SWITCH_CALLBACKS.cautionReset,
      tone: 'amber',
    })
  );

  controls.forEach((c) => grid.appendChild(c.element));
  body.appendChild(grid);

  return {
    element: plate,
    update(state) {
      controls.forEach((c) => c.update(state));
    },
  };
}

export function createLeftConsoleView() {
  const shell = el('div', 'f16-console-shell');
  const orientBar = el('div', 'console-orientation-bar');
  orientBar.appendChild(el('span', 'panel-title', 'F-16C LEFT CONSOLE — PHYSICAL COCKPIT LAYOUT'));
  orientBar.appendChild(el('span', 'console-axis-tag', '◀ AFT (FUEL / TEST / EPU)  ·  MID (ELEC / ENG / UHF)  ·  FWD (IFF / EXT LTS) ▶'));
  shell.appendChild(orientBar);

  const root = el('div', 'f16-left-console-map');
  const bankAft = el('div', 'f16-console-bank');
  bankAft.appendChild(el('div', 'f16-bank-label', 'AFT LEFT WALL — FUEL & EPU'));
  const bankMid = el('div', 'f16-console-bank');
  bankMid.appendChild(el('div', 'f16-bank-label', 'MID LEFT CONSOLE — ELEC / JFS / UHF'));
  const bankFwd = el('div', 'f16-console-bank');
  bankFwd.appendChild(el('div', 'f16-bank-label', 'FWD LEFT CONSOLE — IFF / EXT LIGHTS'));
  root.appendChild(bankAft);
  root.appendChild(bankMid);
  root.appendChild(bankFwd);
  shell.appendChild(root);

  const updaters = [];

  // MID: ELEC & MAIN POWER + FUEL (Shared composite panel)
  const elecFuel = createElecFuelPanel();
  bankMid.appendChild(elecFuel.element);
  updaters.push((s) => elecFuel.update(s));

  // AFT: EPU & ENGINE / FLCS Panel
  const epuPanel = createPanelPlate('EPU / ENG CONT / FLCS', 'LEFT AFT');
  const epuGrid = el('div', 'control-grid');

  const epuControls = [
    createGuardedSwitch({
      label: 'EPU SWITCH',
      switchKey: 'epu',
      guardKey: 'epu',
      options: [
        { value: 'ON', label: 'EPU ON', tone: 'danger' },
        { value: 'NORM', label: 'NORM', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.epu,
    }),
    createGuardedSwitch({
      label: 'ENG CONT',
      switchKey: 'engCont',
      guardKey: 'engCont',
      options: [
        { value: 'PRI', label: 'PRI', tone: 'ok' },
        { value: 'SEC', label: 'SEC', tone: 'amber' },
      ],
      callbacks: SWITCH_CALLBACKS.engCont,
    }),
    createToggleSwitch({
      label: 'FLCS PWR TEST',
      switchKey: 'flcsPwrTest',
      options: [
        { value: 'TEST', label: 'TEST', tone: 'amber' },
        { value: 'NORM', label: 'NORM', tone: 'ok' },
        { value: 'MAINT', label: 'MAINT', tone: 'amber' },
      ],
      callbacks: SWITCH_CALLBACKS.flcsPwrTest,
    }),
    createToggleSwitch({
      label: 'MPO OVERRIDE',
      switchKey: 'mpo',
      options: [
        { value: 'OVRD', label: 'OVRD', tone: 'amber' },
        { value: 'NORM', label: 'NORM', tone: 'ok' },
      ],
      callbacks: SWITCH_CALLBACKS.mpo,
    }),
    createPushButton({
      label: 'EPU GEN TEST',
      subLabel: 'BIT',
      callbackName: SWITCH_CALLBACKS.epuGenTest,
    }),
    createPushButton({
      label: 'AB RESET',
      subLabel: 'ENG',
      callbackName: SWITCH_CALLBACKS.abReset,
    }),
  ];
  epuControls.forEach((c) => {
    epuGrid.appendChild(c.element);
    updaters.push((s) => c.update(s));
  });
  epuPanel.body.appendChild(epuGrid);

  // Hydrazine indicator strip
  const hydStrip = el('div', 'eng-strip');
  const hydBox = el('div', 'eng-gauge');
  const hydHead = el('div', 'eng-gauge-head');
  hydHead.appendChild(el('span', 'ctrl-label', 'EPU HYDRAZINE'));
  const hydVal = el('span', 'eng-gauge-val', '98%');
  hydHead.appendChild(hydVal);
  const hydTrack = el('div', 'eng-bar-track');
  const hydFill = el('div', 'eng-bar-fill');
  hydFill.style.width = '98%';
  hydTrack.appendChild(hydFill);
  hydBox.appendChild(hydHead);
  hydBox.appendChild(hydTrack);
  hydStrip.appendChild(hydBox);
  epuPanel.body.appendChild(hydStrip);
  updaters.push((s) => {
    const pct = Math.round(s.telemetry.epuHydrazine ?? 98);
    hydVal.textContent = `${pct}%`;
    hydFill.style.width = `${pct}%`;
  });
  bankAft.appendChild(epuPanel.plate);

  // AFT: FUEL QTY & TRANSFER Panel
  const fuelPanel = createPanelPlate('FUEL QTY SEL & TRANSFER', 'LEFT CONSOLE');
  const fuelGrid = el('div', 'control-grid');
  const fuelControls = [
    createRotaryKnob({
      label: 'FUEL QTY SEL',
      switchKey: 'fuelQtySel',
      positions: [
        { value: 'TEST', label: 'TEST' },
        { value: 'NORM', label: 'NORM' },
        { value: 'RSVR', label: 'RSVR' },
        { value: 'INT_WING', label: 'INT W' },
        { value: 'EXT_WING', label: 'EXT W' },
        { value: 'EXT_CTR', label: 'EXT C' },
      ],
      callbacks: SWITCH_CALLBACKS.fuelQtySel,
    }),
    createToggleSwitch({
      label: 'EXT FUEL TRANS',
      switchKey: 'extFuelTrans',
      options: [
        { value: 'NORM', label: 'NORM', tone: 'ok' },
        { value: 'WING_FIRST', label: 'WING FIRST', tone: 'amber' },
      ],
      callbacks: SWITCH_CALLBACKS.extFuelTrans,
    }),
  ];
  fuelControls.forEach((c) => {
    fuelGrid.appendChild(c.element);
    updaters.push((s) => c.update(s));
  });
  fuelPanel.body.appendChild(fuelGrid);
  bankAft.appendChild(fuelPanel.plate);

  // MID: BACKUP UHF / AUX COMM Panel
  const uhfPanel = createPanelPlate('AUX COMM / BACKUP UHF', 'AN/ARC-164');
  const drum = el('div', 'uhf-drum');
  const uhfFreqText = el('span', '', '251.000 MHz');
  const uhfPreBox = el('div', 'flight-bar-right');
  const btnPreDn = el('button', 'rotary-step-btn', '−');
  btnPreDn.type = 'button';
  btnPreDn.addEventListener('click', () => store.stepUhfBackupPreset(-1, SWITCH_CALLBACKS.uhfPresetDn));
  const uhfPreVal = el('span', 'ctrl-state-tag warn mono', 'CH 01');
  const btnPreUp = el('button', 'rotary-step-btn', '+');
  btnPreUp.type = 'button';
  btnPreUp.addEventListener('click', () => store.stepUhfBackupPreset(1, SWITCH_CALLBACKS.uhfPresetUp));
  uhfPreBox.appendChild(btnPreDn);
  uhfPreBox.appendChild(uhfPreVal);
  uhfPreBox.appendChild(btnPreUp);
  drum.appendChild(uhfFreqText);
  drum.appendChild(uhfPreBox);
  uhfPanel.body.appendChild(drum);

  const uhfGrid = el('div', 'control-grid');
  const uhfControls = [
    createRotaryKnob({
      label: 'FUNCTION',
      switchKey: 'uhfFunc',
      positions: [
        { value: 'OFF', label: 'OFF' },
        { value: 'MAIN', label: 'MAIN' },
        { value: 'BOTH', label: 'BOTH' },
        { value: 'ADF', label: 'ADF' },
      ],
      callbacks: SWITCH_CALLBACKS.uhfFunc,
    }),
    createToggleSwitch({
      label: 'UHF MODE',
      switchKey: 'uhfMode',
      options: [
        { value: 'MNL', label: 'MNL', tone: 'ok' },
        { value: 'PRESET', label: 'PRESET', tone: 'ok' },
        { value: 'GRD', label: 'GUARD', tone: 'amber' },
      ],
      callbacks: SWITCH_CALLBACKS.uhfMode,
    }),
    createPushButton({
      label: 'UHF STATUS',
      subLabel: 'TEST',
      callbackName: SWITCH_CALLBACKS.uhfTest,
    }),
  ];
  uhfControls.forEach((c) => {
    uhfGrid.appendChild(c.element);
    updaters.push((s) => c.update(s));
  });
  uhfPanel.body.appendChild(uhfGrid);
  updaters.push((s) => {
    uhfFreqText.textContent = `${s.telemetry.uhfBackupFreq} MHz`;
    uhfPreVal.textContent = `CH ${String(s.telemetry.uhfBackupPreset).padStart(2, '0')}`;
  });
  bankMid.appendChild(uhfPanel.plate);

  // FWD: IFF Panel
  const iffPanel = createPanelPlate('IFF CONTROL PANEL', 'AN/APX-113');
  const iffGrid = el('div', 'control-grid');
  const iffControls = [
    createRotaryKnob({
      label: 'IFF MASTER',
      switchKey: 'iffMaster',
      positions: [
        { value: 'OFF', label: 'OFF' },
        { value: 'STBY', label: 'STBY' },
        { value: 'LOW', label: 'LOW' },
        { value: 'NORM', label: 'NORM' },
        { value: 'EMER', label: 'EMER' },
      ],
      callbacks: SWITCH_CALLBACKS.iffMaster,
    }),
    createToggleSwitch({
      label: 'M-4 CODE',
      switchKey: 'iffM4',
      options: [
        { value: 'HOLD', label: 'HOLD', tone: 'ok' },
        { value: 'AB', label: 'A / B', tone: 'amber' },
        { value: 'ZERO', label: 'ZERO', tone: 'danger' },
      ],
      callbacks: SWITCH_CALLBACKS.iffM4,
    }),
    createToggleSwitch({
      label: 'C & I',
      switchKey: 'iffCI',
      options: [
        { value: 'UFC', label: 'UFC', tone: 'ok' },
        { value: 'BACKUP', label: 'BACKUP', tone: 'amber' },
      ],
      callbacks: SWITCH_CALLBACKS.iffCI,
    }),
    createToggleSwitch({
      label: 'ENABLE',
      switchKey: 'iffEnable',
      options: [
        { value: 'M3MS', label: 'M3/MS', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
        { value: 'M1M3', label: 'M1/M3', tone: 'ok' },
      ],
      callbacks: SWITCH_CALLBACKS.iffEnable,
    }),
  ];
  iffControls.forEach((c) => {
    iffGrid.appendChild(c.element);
    updaters.push((s) => c.update(s));
  });
  iffPanel.body.appendChild(iffGrid);
  bankFwd.appendChild(iffPanel.plate);

  // FWD: EXT LIGHTING Panel
  const extPanel = createPanelPlate('EXTERIOR LIGHTING', 'LEFT CONSOLE');
  const extGrid = el('div', 'control-grid');
  const extControls = [
    createRotaryKnob({
      label: 'ANTI-COLL',
      switchKey: 'extAntiColl',
      positions: [
        { value: 'OFF', label: 'OFF' },
        { value: '1', label: '1' },
        { value: '2', label: '2' },
        { value: '3', label: '3' },
        { value: '4', label: '4' },
        { value: 'A', label: 'A' },
        { value: 'B', label: 'B' },
        { value: 'C', label: 'C' },
      ],
      callbacks: SWITCH_CALLBACKS.extAntiColl,
    }),
    createToggleSwitch({
      label: 'MASTER LTS',
      switchKey: 'extMaster',
      options: [
        { value: 'NORM', label: 'NORM', tone: 'ok' },
        { value: 'COVERT', label: 'COVERT', tone: 'amber' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.extMaster,
    }),
    createToggleSwitch({
      label: 'POS FLASH',
      switchKey: 'extPos',
      options: [
        { value: 'FLASH', label: 'FLASH', tone: 'amber' },
        { value: 'STEADY', label: 'STEADY', tone: 'ok' },
      ],
      callbacks: SWITCH_CALLBACKS.extPos,
    }),
    createToggleSwitch({
      label: 'WING / TAIL',
      switchKey: 'extWingTail',
      options: [
        { value: 'BRT', label: 'BRT', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
        { value: 'DIM', label: 'DIM', tone: 'amber' },
      ],
      callbacks: SWITCH_CALLBACKS.extWingTail,
    }),
    createToggleSwitch({
      label: 'FUSELAGE',
      switchKey: 'extFuselage',
      options: [
        { value: 'BRT', label: 'BRT', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
        { value: 'DIM', label: 'DIM', tone: 'amber' },
      ],
      callbacks: SWITCH_CALLBACKS.extFuselage,
    }),
  ];
  extControls.forEach((c) => {
    extGrid.appendChild(c.element);
    updaters.push((s) => c.update(s));
  });
  extPanel.body.appendChild(extGrid);
  bankFwd.appendChild(extPanel.plate);

  function update(state) {
    updaters.forEach((fn) => fn(state));
  }

  update(store.state);
  return { element: shell, update };
}
