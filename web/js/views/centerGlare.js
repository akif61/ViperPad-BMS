// ============================================================================
// ViperPad 4.37 — Center & Glareshield View
// Glareshield Lights + AOA/NWS | MISC/Master Arm/AP | CMDS | Gear/Stores | Engine
// ============================================================================

import { store } from '../store.js';
import { SWITCH_CALLBACKS } from '../bmsCallbacks.js';
import {
  el,
  createPanelPlate,
  createToggleSwitch,
  createGuardedSwitch,
  createGuardedButton,
  createRotaryKnob,
  createPushButton,
} from '../components/controls.js';

export function createGlareAoaPanel() {
  const { plate, body } = createPanelPlate('GLARESHIELD & INDEXERS', 'EYEBROW WARNINGS');

  const topBtns = el('div', 'control-grid compact');
  const mcBtn = createPushButton({
    label: 'MASTER CAUTION',
    subLabel: 'RESET',
    onClick: () => store.triggerMasterCautionReset(SWITCH_CALLBACKS.masterCaution),
    litGetter: (s) => s.telemetry.masterCaution || s.telemetry.lampTestActive,
    tone: 'amber',
  });
  const fAckBtn = createPushButton({
    label: 'F-ACK',
    subLabel: 'PFL ACK',
    callbackName: SWITCH_CALLBACKS.fAck,
  });
  const iffBtn = createPushButton({
    label: 'IFF IDENT',
    subLabel: 'SQUAWK',
    callbackName: SWITCH_CALLBACKS.iffIdent,
  });
  const simWarnBtn = createPushButton({
    label: 'TEST WARN',
    subLabel: 'DEMO SIM',
    onClick: () => store.toggleDemoCaution(),
  });

  topBtns.appendChild(mcBtn.element);
  topBtns.appendChild(fAckBtn.element);
  topBtns.appendChild(iffBtn.element);
  topBtns.appendChild(simWarnBtn.element);
  body.appendChild(topBtns);

  // Eyebrow warning annunciators
  const eyebrowGrid = el('div', 'caution-matrix');
  const eyebrowDefs = [
    { key: 'tfFail', label: 'TF-FAIL', tone: 'red' },
    { key: 'engFire', label: 'ENG FIRE', tone: 'red' },
    { key: 'hydOilPress', label: 'HYD/OIL', tone: 'red' },
    { key: 'flcsFault', label: 'FLCS', tone: 'yellow' },
    { key: 'canopyOpen', label: 'CANOPY', tone: 'red' },
    { key: 'oxyLow', label: 'OXY LOW', tone: 'red' },
    { key: 'toLdg', label: 'TO/LDG CFG', tone: 'yellow' },
    { key: 'dbu', label: 'DBU ON', tone: 'yellow' },
  ];
  const eyebrowNodes = {};
  eyebrowDefs.forEach((d) => {
    const node = el('div', 'caution-lamp', d.label);
    eyebrowNodes[d.key] = { node, tone: d.tone };
    eyebrowGrid.appendChild(node);
  });
  body.appendChild(eyebrowGrid);

  // AOA Indexer & NWS/AR Indexer
  const idxRow = el('div', 'indexer-row');
  const aoaBox = el('div', 'indexer-box');
  aoaBox.appendChild(el('span', 'ctrl-label', 'AOA INDEXER'));
  const aoaHigh = el('span', 'aoa-sym', '▲ HIGH');
  const aoaOn = el('span', 'aoa-sym on-green', '● ON SPD');
  const aoaLow = el('span', 'aoa-sym', '▼ LOW');
  aoaBox.appendChild(aoaHigh);
  aoaBox.appendChild(aoaOn);
  aoaBox.appendChild(aoaLow);

  const nwsBox = el('div', 'indexer-box');
  nwsBox.appendChild(el('span', 'ctrl-label', 'AR / NWS INDEXER'));
  const nwsRdy = el('span', 'aoa-sym on-amber', 'RDY');
  const nwsAr = el('span', 'aoa-sym', 'AR / NWS');
  const nwsDisc = el('span', 'aoa-sym', 'DISC');
  nwsBox.appendChild(nwsRdy);
  nwsBox.appendChild(nwsAr);
  nwsBox.appendChild(nwsDisc);

  idxRow.appendChild(aoaBox);
  idxRow.appendChild(nwsBox);
  body.appendChild(idxRow);

  function update(state) {
    mcBtn.update(state);
    const t = state.telemetry;
    const test = t.lampTestActive;

    eyebrowDefs.forEach((d) => {
      const lit = test || !!t[d.key];
      eyebrowNodes[d.key].node.className = `caution-lamp${lit ? ` lit-${d.tone}` : ''}`;
    });

    aoaHigh.className = `aoa-sym${test || t.aoaState === 'HIGH' ? ' on-red' : ''}`;
    aoaOn.className = `aoa-sym${test || t.aoaState === 'ON_SPEED' ? ' on-green' : ''}`;
    aoaLow.className = `aoa-sym${test || t.aoaState === 'LOW' ? ' on-amber' : ''}`;

    const arOpen = state.switches.airRefuel === 'OPEN';
    nwsRdy.className = `aoa-sym${test || arOpen ? ' on-amber' : ''}`;
    nwsAr.className = `aoa-sym${test || t.nwsState === 'AR_NWS' ? ' on-green' : ''}`;
    nwsDisc.className = `aoa-sym${test || t.nwsState === 'DISC' ? ' on-red' : ''}`;
  }

  update(store.state);
  return { element: plate, update };
}

export function createMiscArmPanel() {
  const { plate, body } = createPanelPlate('MISC / MASTER ARM / AUTOPILOT', 'LEFT AUX');
  const grid = el('div', 'control-grid');

  const controls = [
    createGuardedSwitch({
      label: 'MASTER ARM',
      switchKey: 'masterArm',
      guardKey: 'masterArm',
      options: [
        { value: 'ARM', label: 'MASTER ARM', tone: 'danger' },
        { value: 'OFF', label: 'OFF / SAFE', tone: 'off' },
        { value: 'SIM', label: 'SIMULATE', tone: 'amber' },
      ],
      callbacks: SWITCH_CALLBACKS.masterArm,
    }),
    createToggleSwitch({
      label: 'LASER ARM',
      switchKey: 'laserArm',
      options: [
        { value: 'ARM', label: 'ARM', tone: 'amber' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.laserArm,
    }),
    createToggleSwitch({
      label: 'RF EMCON',
      switchKey: 'rfSwitch',
      options: [
        { value: 'NORM', label: 'NORM', tone: 'ok' },
        { value: 'QUIET', label: 'QUIET', tone: 'amber' },
        { value: 'SILENT', label: 'SILENT', tone: 'danger' },
      ],
      callbacks: SWITCH_CALLBACKS.rfSwitch,
    }),
    createToggleSwitch({
      label: 'ECM JAMMER',
      switchKey: 'ecmPwr',
      options: [
        { value: 'XMIT', label: 'XMIT', tone: 'amber' },
        { value: 'STBY', label: 'STBY', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.ecmPwr,
    }),
    createToggleSwitch({
      label: 'AP ROLL',
      switchKey: 'apRoll',
      options: [
        { value: 'HDG_SEL', label: 'HDG SEL', tone: 'ok' },
        { value: 'ATT_HOLD', label: 'ATT HOLD', tone: 'ok' },
        { value: 'STRG_SEL', label: 'STRG SEL', tone: 'ok' },
      ],
      callbacks: SWITCH_CALLBACKS.apRoll,
    }),
    createToggleSwitch({
      label: 'AP PITCH',
      switchKey: 'apPitch',
      options: [
        { value: 'ALT_HOLD', label: 'ALT HOLD', tone: 'ok' },
        { value: 'OFF', label: 'A/P OFF', tone: 'off' },
        { value: 'ATT_HOLD', label: 'ATT HOLD', tone: 'ok' },
      ],
      callbacks: SWITCH_CALLBACKS.apPitch,
    }),
    createPushButton({
      label: 'ALT REL',
      subLabel: 'BACKUP',
      callbackName: SWITCH_CALLBACKS.altRel,
    }),
  ];

  controls.forEach((c) => grid.appendChild(c.element));
  body.appendChild(grid);

  return {
    element: plate,
    update(state) {
      controls.forEach((c) => c.update(state));
    },
  };
}

export function createCmdsPanel() {
  const { plate, body } = createPanelPlate('CMDS — COUNTERMEASURES', 'AN/ALE-47');

  // Chaff / Flare / O1 / O2 counters
  const counters = el('div', 'cmds-counters');
  const mkCounter = (lbl) => {
    const box = el('div', 'cmds-counter-box');
    box.appendChild(el('span', 'cmds-counter-lbl', lbl));
    const val = el('span', 'cmds-counter-val mono', '00');
    box.appendChild(val);
    counters.appendChild(box);
    return val;
  };
  const chVal = mkCounter('CHAFF');
  const flVal = mkCounter('FLARE');
  const o1Val = mkCounter('OTHER 1');
  const o2Val = mkCounter('OTHER 2');
  body.appendChild(counters);

  const grid = el('div', 'control-grid compact');
  const controls = [
    createRotaryKnob({
      label: 'PRGM',
      switchKey: 'cmdsPrgm',
      positions: [
        { value: 'BIT', label: 'BIT' },
        { value: '1', label: '1' },
        { value: '2', label: '2' },
        { value: '3', label: '3' },
        { value: '4', label: '4' },
      ],
      callbacks: SWITCH_CALLBACKS.cmdsPrgm,
    }),
    createRotaryKnob({
      label: 'CMDS MODE',
      switchKey: 'cmdsMode',
      positions: [
        { value: 'OFF', label: 'OFF' },
        { value: 'STBY', label: 'STBY' },
        { value: 'MAN', label: 'MAN' },
        { value: 'SEMI', label: 'SEMI' },
        { value: 'AUTO', label: 'AUTO' },
        { value: 'BYP', label: 'BYP' },
      ],
      callbacks: SWITCH_CALLBACKS.cmdsMode,
    }),
    createToggleSwitch({
      label: 'CH ENABLE',
      switchKey: 'cmdsCh',
      options: [
        { value: 'ON', label: 'ON', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.cmdsCh,
    }),
    createToggleSwitch({
      label: 'FL ENABLE',
      switchKey: 'cmdsFl',
      options: [
        { value: 'ON', label: 'ON', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.cmdsFl,
    }),
    createToggleSwitch({
      label: 'RWR / JMR',
      switchKey: 'cmdsRwr',
      options: [
        { value: 'ON', label: 'ON', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.cmdsRwr,
    }),
    createGuardedSwitch({
      label: 'CMDS JETT',
      switchKey: 'cmdsJett',
      guardKey: 'cmdsJett',
      options: [
        { value: 'ON', label: 'JETT', tone: 'danger' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.cmdsJett,
    }),
    createPushButton({
      label: 'SLAP / DISPENSE',
      subLabel: 'PROGRAM',
      onClick: () => store.dispenseCmds(SWITCH_CALLBACKS.cmdsDispense),
      tone: 'green',
      litGetter: (s) => s.switches.cmdsMode !== 'OFF',
    }),
  ];

  controls.forEach((c) => grid.appendChild(c.element));
  body.appendChild(grid);

  function update(state) {
    controls.forEach((c) => c.update(state));
    const ch = state.telemetry.chaffCount ?? 60;
    const fl = state.telemetry.flareCount ?? 30;
    chVal.textContent = String(ch).padStart(2, '0');
    chVal.className = `cmds-counter-val mono${ch === 0 ? ' empty' : ch <= 10 ? ' low' : ''}`;
    flVal.textContent = String(fl).padStart(2, '0');
    flVal.className = `cmds-counter-val mono${fl === 0 ? ' empty' : fl <= 5 ? ' low' : ''}`;
    o1Val.textContent = String(state.telemetry.o1Count ?? 0).padStart(2, '0');
    o2Val.textContent = String(state.telemetry.o2Count ?? 0).padStart(2, '0');
  }

  update(store.state);
  return { element: plate, update };
}

export function createGearStoresPanel() {
  const { plate, body } = createPanelPlate('LANDING GEAR, HOOK & STORES', 'LEFT AUX LOWER');

  // Gear Handle + 3-Green
  const gearLayout = el('div', 'gear-layout');
  const handleBox = el('div', 'gear-handle');
  handleBox.appendChild(el('span', 'ctrl-label', 'LDG GEAR'));
  const gearBtn = el('button', 'gear-knob', 'DN');
  gearBtn.type = 'button';
  gearBtn.addEventListener('click', () => {
    const next = store.state.switches.gear === 'DN' ? 'UP' : 'DN';
    store.setSwitch('gear', next, SWITCH_CALLBACKS.gear[next], 'guard');
  });
  handleBox.appendChild(gearBtn);

  const greens = el('div', 'gear-greens');
  const gNose = el('div', 'gear-lamp down', 'N');
  const gLeft = el('div', 'gear-lamp down', 'L');
  const gRight = el('div', 'gear-lamp down', 'R');
  greens.appendChild(gNose);
  greens.appendChild(gLeft);
  greens.appendChild(gRight);
  handleBox.appendChild(greens);
  gearLayout.appendChild(handleBox);

  const rightGrid = el('div', 'control-grid compact');
  const controls = [
    createToggleSwitch({
      label: 'STORES CFG',
      switchKey: 'storesConfig',
      options: [
        { value: 'CAT_I', label: 'CAT I', tone: 'ok' },
        { value: 'CAT_III', label: 'CAT III', tone: 'amber' },
      ],
      callbacks: SWITCH_CALLBACKS.storesConfig,
    }),
    createToggleSwitch({
      label: 'ARREST HOOK',
      switchKey: 'hook',
      options: [
        { value: 'UP', label: 'UP', tone: 'ok' },
        { value: 'DN', label: 'DN', tone: 'amber' },
      ],
      callbacks: SWITCH_CALLBACKS.hook,
    }),
    createToggleSwitch({
      label: 'ANTI-SKID',
      switchKey: 'antiSkid',
      options: [
        { value: 'PARK', label: 'PARKING', tone: 'amber' },
        { value: 'ANTI_SKID', label: 'ANTI-SKID', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.antiSkid,
    }),
    createToggleSwitch({
      label: 'LDG / TAXI',
      switchKey: 'ldgLights',
      options: [
        { value: 'LANDING', label: 'LANDING', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
        { value: 'TAXI', label: 'TAXI', tone: 'amber' },
      ],
      callbacks: SWITCH_CALLBACKS.ldgLights,
    }),
    createToggleSwitch({
      label: 'BRAKES CH',
      switchKey: 'brakesChan',
      options: [
        { value: 'CHAN_1', label: 'CHAN 1', tone: 'ok' },
        { value: 'CHAN_2', label: 'CHAN 2', tone: 'amber' },
      ],
      callbacks: SWITCH_CALLBACKS.brakesChan,
    }),
    createGuardedButton({
      label: 'EMER STORES',
      buttonLabel: 'JETTISON',
      guardKey: 'emerJett',
      callbackName: SWITCH_CALLBACKS.emerJett,
      tone: 'red',
    }),
  ];

  controls.forEach((c) => rightGrid.appendChild(c.element));
  gearLayout.appendChild(rightGrid);
  body.appendChild(gearLayout);

  function update(state) {
    controls.forEach((c) => c.update(state));
    const isDn = state.switches.gear === 'DN';
    gearBtn.textContent = isDn ? 'GEAR DN' : 'GEAR UP';
    const t = state.telemetry;
    gNose.className = `gear-lamp${t.gearNose || t.lampTestActive ? ' down' : ''}`;
    gLeft.className = `gear-lamp${t.gearLeft || t.lampTestActive ? ' down' : ''}`;
    gRight.className = `gear-lamp${t.gearRight || t.lampTestActive ? ' down' : ''}`;
  }

  update(store.state);
  return { element: plate, update };
}

export function createEngineStripPanel() {
  const { plate, body } = createPanelPlate('ENGINE & FUEL TELEMETRY', 'F110-GE-129');
  const strip = el('div', 'eng-strip');

  const specs = [
    { key: 'rpm', label: 'RPM', unit: '%', max: 105 },
    { key: 'ftit', label: 'FTIT', unit: '°C', max: 1000 },
    { key: 'oil', label: 'OIL PRESS', unit: 'PSI', max: 100 },
    { key: 'nozPos', label: 'NOZ POS', unit: '%', max: 100 },
    { key: 'fuelTotal', label: 'TOTAL FUEL', unit: 'LBS', max: 12000 },
    { key: 'hydA', label: 'HYD A / B', unit: 'PSI', max: 4000 },
  ];

  const refs = {};
  specs.forEach((sp) => {
    const box = el('div', 'eng-gauge');
    const head = el('div', 'eng-gauge-head');
    head.appendChild(el('span', 'ctrl-label', sp.label));
    const val = el('span', 'eng-gauge-val mono', '--');
    head.appendChild(val);
    const track = el('div', 'eng-bar-track');
    const fill = el('div', 'eng-bar-fill');
    track.appendChild(fill);
    box.appendChild(head);
    box.appendChild(track);
    strip.appendChild(box);
    refs[sp.key] = { val, fill, unit: sp.unit, max: sp.max };
  });

  body.appendChild(strip);

  function update(state) {
    const t = state.telemetry;
    specs.forEach((sp) => {
      const raw = Number(t[sp.key] ?? 0);
      const ref = refs[sp.key];
      ref.val.textContent = `${sp.key === 'rpm' ? raw.toFixed(1) : Math.round(raw)} ${ref.unit}`;
      const pct = Math.max(0, Math.min(100, (raw / ref.max) * 100));
      ref.fill.style.width = `${pct}%`;
      const warn =
        (sp.key === 'ftit' && raw > 850) ||
        (sp.key === 'fuelTotal' && raw < (state.ded.bingoFuel || 2500));
      ref.fill.className = `eng-bar-fill${warn ? ' warn' : ''}`;
    });
  }

  update(store.state);
  return { element: plate, update };
}

export function createCenterGlareView() {
  const shell = el('div', 'f16-console-shell');
  const orientBar = el('div', 'console-orientation-bar');
  orientBar.appendChild(el('span', 'panel-title', 'F-16C CENTER PEDESTAL & GLARESHIELD'));
  orientBar.appendChild(el('span', 'console-axis-tag', 'TOP: GLARESHIELD EYEBROWS  ·  LEFT AUX: MISC / CMDS / GEAR  ·  RIGHT AUX: ENGINE & FUEL'));
  shell.appendChild(orientBar);

  const root = el('div', 'f16-center-pedestal');
  const glare = createGlareAoaPanel();
  glare.element.classList.add('glare-full-row');
  const misc = createMiscArmPanel();
  const cmds = createCmdsPanel();
  const gear = createGearStoresPanel();
  const eng = createEngineStripPanel();

  root.appendChild(glare.element);
  root.appendChild(misc.element);
  root.appendChild(cmds.element);
  root.appendChild(gear.element);
  root.appendChild(eng.element);
  shell.appendChild(root);

  function update(state) {
    glare.update(state);
    misc.update(state);
    cmds.update(state);
    gear.update(state);
    eng.update(state);
  }

  return { element: shell, update };
}
