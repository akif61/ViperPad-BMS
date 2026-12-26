// ============================================================================
// ViperPad 4.37 — Right Console View (Avionics, INS, Sensors, HUD, ECS, Caution)
// ============================================================================

import { store } from '../store.js';
import { SWITCH_CALLBACKS } from '../bmsCallbacks.js';
import {
  el,
  createPanelPlate,
  createToggleSwitch,
  createRotaryKnob,
  createPushButton,
} from '../components/controls.js';

export function createAvionicsInsPanel() {
  const { plate, body } = createPanelPlate('AVIONICS POWER & INS', 'RIGHT CONSOLE');
  const grid = el('div', 'control-grid compact');
  const controls = [
    createToggleSwitch({
      label: 'MMC',
      switchKey: 'avMmc',
      options: [
        { value: 'ON', label: 'ON', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.avMmc,
    }),
    createToggleSwitch({
      label: 'ST STA',
      switchKey: 'avStSta',
      options: [
        { value: 'ON', label: 'ON', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.avStSta,
    }),
    createToggleSwitch({
      label: 'MFD',
      switchKey: 'avMfd',
      options: [
        { value: 'ON', label: 'ON', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.avMfd,
    }),
    createToggleSwitch({
      label: 'UFC',
      switchKey: 'avUfc',
      options: [
        { value: 'ON', label: 'ON', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.avUfc,
    }),
    createToggleSwitch({
      label: 'GPS',
      switchKey: 'avGps',
      options: [
        { value: 'ON', label: 'ON', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.avGps,
    }),
    createToggleSwitch({
      label: 'DL (LINK16)',
      switchKey: 'avDl',
      options: [
        { value: 'ON', label: 'ON', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.avDl,
    }),
    createToggleSwitch({
      label: 'MAP',
      switchKey: 'avMap',
      options: [
        { value: 'ON', label: 'ON', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.avMap,
    }),
    createToggleSwitch({
      label: 'MIDS LVT',
      switchKey: 'midsLvt',
      options: [
        { value: 'ON', label: 'ON', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
        { value: 'ZERO', label: 'ZERO', tone: 'danger' },
      ],
      callbacks: SWITCH_CALLBACKS.midsLvt,
    }),
  ];

  const insRotary = createRotaryKnob({
    label: 'INS ALIGNMENT KNOB',
    switchKey: 'insKnob',
    positions: [
      { value: 'OFF', label: 'OFF' },
      { value: 'STOR_HDG', label: 'STOR HDG' },
      { value: 'NORM', label: 'NORM' },
      { value: 'NAV', label: 'NAV' },
      { value: 'CAL', label: 'CAL' },
      { value: 'IN_FLT', label: 'IN FLT' },
      { value: 'ATT', label: 'ATT' },
    ],
    callbacks: SWITCH_CALLBACKS.insKnob,
  });

  controls.forEach((c) => grid.appendChild(c.element));
  body.appendChild(grid);
  body.appendChild(insRotary.element);

  return {
    element: plate,
    update(state) {
      controls.forEach((c) => c.update(state));
      insRotary.update(state);
    },
  };
}

const CAUTION_LAMPS = [
  { id: 'flcsFault', label: 'FLCS FAULT', tone: 'yellow' },
  { id: 'engFault', label: 'ENGINE FAULT', tone: 'yellow' },
  { id: 'avFault', label: 'AVIONICS FAULT', tone: 'yellow' },
  { id: 'seatNotArmed', label: 'SEAT NOT ARMED', tone: 'yellow' },
  { id: 'elecSys', label: 'ELEC SYS', tone: 'yellow' },
  { id: 'sec', label: 'SEC', tone: 'yellow' },
  { id: 'equipHot', label: 'EQUIP HOT', tone: 'yellow' },
  { id: 'nwsFail', label: 'NWS FAIL', tone: 'yellow' },
  { id: 'probeHeat', label: 'PROBE HEAT', tone: 'yellow' },
  { id: 'fuelOilHot', label: 'FUEL OIL HOT', tone: 'yellow' },
  { id: 'radarAlt', label: 'RADAR ALT', tone: 'yellow' },
  { id: 'antiSkid', label: 'ANTI SKID', tone: 'yellow' },
  { id: 'cadc', label: 'CADC', tone: 'yellow' },
  { id: 'inletIcing', label: 'INLET ICING', tone: 'yellow' },
  { id: 'iff', label: 'IFF', tone: 'yellow' },
  { id: 'hook', label: 'HOOK', tone: 'yellow' },
  { id: 'storesConfig', label: 'STORES CONFIG', tone: 'yellow' },
  { id: 'overheat', label: 'OVERHEAT', tone: 'yellow' },
  { id: 'nuclear', label: 'NUCLEAR', tone: 'yellow' },
  { id: 'obogs', label: 'OBOGS', tone: 'yellow' },
  { id: 'atfNotEng', label: 'ATF NOT ENGAGED', tone: 'yellow' },
  { id: 'eec', label: 'EEC', tone: 'yellow' },
  { id: 'cabinPress', label: 'CABIN PRESS', tone: 'yellow' },
  { id: 'fwdFuelLow', label: 'FWD FUEL LOW', tone: 'yellow' },
  { id: 'buc', label: 'BUC', tone: 'yellow' },
  { id: 'aftFuelLow', label: 'AFT FUEL LOW', tone: 'yellow' },
  { id: 'oxyLow', label: 'OXY LOW', tone: 'red' },
  { id: 'canopyOpen', label: 'CANOPY', tone: 'red' },
];

export function createCautionLightsPanel() {
  const { plate, body } = createPanelPlate('RIGHT CAUTION ANNUNCIATOR', '28-LAMP PANEL');
  const matrix = el('div', 'caution-matrix');
  const lampRefs = {};

  CAUTION_LAMPS.forEach((lamp) => {
    const node = el('div', 'caution-lamp', lamp.label);
    lampRefs[lamp.id] = { node, tone: lamp.tone };
    matrix.appendChild(node);
  });
  body.appendChild(matrix);

  const testRow = el('div', 'flight-bar-right');
  const testBtn = el('button', 'studio-btn', 'HOLD / TOGGLE LAMP TEST');
  testBtn.type = 'button';
  testBtn.addEventListener('click', () => {
    const cur = store.state.switches.malIndLts;
    store.setSwitch(
      'malIndLts',
      cur === 'TEST' ? 'BRT' : 'TEST',
      cur === 'TEST' ? SWITCH_CALLBACKS.malIndLts.BRT : SWITCH_CALLBACKS.malIndLts.TEST,
      'toggle'
    );
  });
  testRow.appendChild(testBtn);
  body.appendChild(testRow);

  function update(state) {
    const allLit = state.telemetry.lampTestActive || state.switches.malIndLts === 'TEST';
    const sw = state.switches;
    const tel = state.telemetry;

    const litFlags =
      state.connection.status === 'live' && state.liveCautions
        ? state.liveCautions
        : {
            flcsFault: tel.flcsFault,
            seatNotArmed: tel.seatNotArmed,
            elecSys: sw.mainPower !== 'MAIN',
            sec: sw.engCont === 'SEC',
            radarAlt: sw.rdrAlt === 'OFF',
            antiSkid: sw.antiSkid === 'OFF',
            iff: sw.iffMaster === 'OFF',
            hook: sw.hook === 'DN',
            obogs: sw.oxySupply === 'OFF',
            fwdFuelLow: tel.fuelTotal < 1200,
            aftFuelLow: tel.fuelTotal < 1200,
            oxyLow: tel.oxyLow || sw.oxySupply === 'OFF',
            canopyOpen: tel.canopyOpen,
          };

    CAUTION_LAMPS.forEach((lamp) => {
      const ref = lampRefs[lamp.id];
      const isLit = allLit || !!litFlags[lamp.id];
      ref.node.className = `caution-lamp${isLit ? ` lit-${ref.tone}` : ''}`;
    });
  }

  update(store.state);
  return { element: plate, update };
}

export function createRightConsoleView() {
  const shell = el('div', 'f16-console-shell');
  const orientBar = el('div', 'console-orientation-bar');
  orientBar.appendChild(el('span', 'panel-title', 'F-16C RIGHT CONSOLE — PHYSICAL COCKPIT LAYOUT'));
  orientBar.appendChild(el('span', 'console-axis-tag', '◀ FWD (SNSR / HUD / CAUTION)  ·  MID (AVIONICS / INS)  ·  AFT (ECS / OBOGS / LTS) ▶'));
  shell.appendChild(orientBar);

  const root = el('div', 'f16-right-console-map');
  const bankFwd = el('div', 'f16-console-bank');
  bankFwd.appendChild(el('div', 'f16-bank-label', 'FWD RIGHT CONSOLE — SNSR / HUD'));
  const bankMid = el('div', 'f16-console-bank');
  bankMid.appendChild(el('div', 'f16-bank-label', 'MID RIGHT CONSOLE — AVIONICS & INS'));
  const bankAft = el('div', 'f16-console-bank');
  bankAft.appendChild(el('div', 'f16-bank-label', 'AFT RIGHT WALL — ECS / OBOGS / CAUTION'));
  root.appendChild(bankFwd);
  root.appendChild(bankMid);
  root.appendChild(bankAft);
  shell.appendChild(root);

  const updaters = [];

  // MID: AVIONICS POWER & INS
  const avIns = createAvionicsInsPanel();
  bankMid.appendChild(avIns.element);
  updaters.push((s) => avIns.update(s));

  // FWD: SENSOR POWER Panel
  const snsrPanel = createPanelPlate('SNSR PWR PANEL', 'RIGHT CONSOLE');
  const snsrGrid = el('div', 'control-grid');
  const snsrControls = [
    createToggleSwitch({
      label: 'LEFT HDPT',
      switchKey: 'leftHdpt',
      options: [
        { value: 'ON', label: 'ON', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.leftHdpt,
    }),
    createToggleSwitch({
      label: 'RIGHT HDPT (TGP)',
      switchKey: 'rightHdpt',
      options: [
        { value: 'ON', label: 'ON', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.rightHdpt,
    }),
    createToggleSwitch({
      label: 'FCR RADAR',
      switchKey: 'fcrPwr',
      options: [
        { value: 'ON', label: 'FCR ON', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.fcrPwr,
    }),
    createToggleSwitch({
      label: 'RDR ALT',
      switchKey: 'rdrAlt',
      options: [
        { value: 'RDR_ALT', label: 'RDR ALT', tone: 'ok' },
        { value: 'STBY', label: 'STBY', tone: 'amber' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.rdrAlt,
    }),
  ];
  snsrControls.forEach((c) => {
    snsrGrid.appendChild(c.element);
    updaters.push((s) => c.update(s));
  });
  snsrPanel.body.appendChild(snsrGrid);
  bankFwd.appendChild(snsrPanel.plate);

  // FWD: HUD CONTROL Panel
  const hudPanel = createPanelPlate('HUD CONTROL PANEL', 'RIGHT AUX');
  const hudGrid = el('div', 'control-grid compact');
  const hudControls = [
    createToggleSwitch({
      label: 'SCALES',
      switchKey: 'hudScales',
      options: [
        { value: 'VV_VAH', label: 'VV/VAH', tone: 'ok' },
        { value: 'VAH', label: 'VAH', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.hudScales,
    }),
    createToggleSwitch({
      label: 'FLIGHT PATH',
      switchKey: 'hudFpm',
      options: [
        { value: 'ATT_FPM', label: 'ATT/FPM', tone: 'ok' },
        { value: 'FPM', label: 'FPM', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.hudFpm,
    }),
    createToggleSwitch({
      label: 'DED DATA',
      switchKey: 'hudDedData',
      options: [
        { value: 'DED', label: 'DED', tone: 'ok' },
        { value: 'PFL', label: 'PFL', tone: 'amber' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.hudDedData,
    }),
    createToggleSwitch({
      label: 'DEPR RET',
      switchKey: 'hudDeprRet',
      options: [
        { value: 'STBY', label: 'STBY', tone: 'amber' },
        { value: 'PRI', label: 'PRI', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'off' },
      ],
      callbacks: SWITCH_CALLBACKS.hudDeprRet,
    }),
    createToggleSwitch({
      label: 'VELOCITY',
      switchKey: 'hudVelocity',
      options: [
        { value: 'CAS', label: 'CAS', tone: 'ok' },
        { value: 'TAS', label: 'TAS', tone: 'ok' },
        { value: 'GND', label: 'GND SPD', tone: 'ok' },
      ],
      callbacks: SWITCH_CALLBACKS.hudVelocity,
    }),
    createToggleSwitch({
      label: 'ALTITUDE',
      switchKey: 'hudAlt',
      options: [
        { value: 'RADAR', label: 'RADAR', tone: 'ok' },
        { value: 'BARO', label: 'BARO', tone: 'ok' },
        { value: 'AUTO', label: 'AUTO', tone: 'ok' },
      ],
      callbacks: SWITCH_CALLBACKS.hudAlt,
    }),
    createToggleSwitch({
      label: 'BRIGHTNESS',
      switchKey: 'hudBrt',
      options: [
        { value: 'DAY', label: 'DAY', tone: 'ok' },
        { value: 'AUTO', label: 'AUTO', tone: 'ok' },
        { value: 'NIGHT', label: 'NIGHT', tone: 'amber' },
      ],
      callbacks: SWITCH_CALLBACKS.hudBrt,
    }),
  ];
  hudControls.forEach((c) => {
    hudGrid.appendChild(c.element);
    updaters.push((s) => c.update(s));
  });
  hudPanel.body.appendChild(hudGrid);
  bankFwd.appendChild(hudPanel.plate);

  // AFT: INTERIOR LIGHTING & ECS / OBOGS Panel
  const ecsPanel = createPanelPlate('ECS / OBOGS & INT LIGHTING', 'RIGHT AFT');
  const ecsGrid = el('div', 'control-grid');
  const ecsControls = [
    createRotaryKnob({
      label: 'AIR SOURCE',
      switchKey: 'airSource',
      positions: [
        { value: 'OFF', label: 'OFF' },
        { value: 'NORM', label: 'NORM' },
        { value: 'DUMP', label: 'DUMP' },
        { value: 'RAM', label: 'RAM' },
      ],
      callbacks: SWITCH_CALLBACKS.airSource,
    }),
    createToggleSwitch({
      label: 'OXY SUPPLY',
      switchKey: 'oxySupply',
      options: [
        { value: 'PBG', label: 'PBG', tone: 'ok' },
        { value: 'ON', label: 'ON', tone: 'ok' },
        { value: 'OFF', label: 'OFF', tone: 'danger' },
      ],
      callbacks: SWITCH_CALLBACKS.oxySupply,
    }),
    createToggleSwitch({
      label: 'OXY DILUTER',
      switchKey: 'oxyDiluter',
      options: [
        { value: '100%', label: '100%', tone: 'amber' },
        { value: 'NORM', label: 'NORM', tone: 'ok' },
      ],
      callbacks: SWITCH_CALLBACKS.oxyDiluter,
    }),
    createToggleSwitch({
      label: 'OXY EMER',
      switchKey: 'oxyEmer',
      options: [
        { value: 'EMER', label: 'EMER', tone: 'danger' },
        { value: 'NORM', label: 'NORM', tone: 'ok' },
        { value: 'TEST', label: 'TEST', tone: 'amber' },
      ],
      callbacks: SWITCH_CALLBACKS.oxyEmer,
    }),
    createToggleSwitch({
      label: 'MAL & IND LTS',
      switchKey: 'malIndLts',
      options: [
        { value: 'BRT', label: 'BRT', tone: 'ok' },
        { value: 'DIM', label: 'DIM', tone: 'amber' },
        { value: 'TEST', label: 'TEST', tone: 'amber' },
      ],
      callbacks: SWITCH_CALLBACKS.malIndLts,
    }),
    createPushButton({
      label: 'NVIS / NIGHT',
      subLabel: 'CYCLE THEME',
      onClick: () => store.cycleTheme(),
    }),
  ];
  ecsControls.forEach((c) => {
    ecsGrid.appendChild(c.element);
    updaters.push((s) => c.update(s));
  });
  ecsPanel.body.appendChild(ecsGrid);
  bankAft.appendChild(ecsPanel.plate);

  // AFT/EYEBROW: RIGHT CAUTION PANEL
  const cautionPanel = createCautionLightsPanel();
  bankAft.appendChild(cautionPanel.element);
  updaters.push((s) => cautionPanel.update(s));

  function update(state) {
    updaters.forEach((fn) => fn(state));
  }

  update(store.state);
  return { element: shell, update };
}
