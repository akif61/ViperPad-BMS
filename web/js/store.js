// ============================================================================
// ViperPad 4.37 — Cockpit Engine, WebSocket Bridge Client & Profile Store
// Live BMS 4.37 FlightData + FlightData2 + RTT Sync + Cold & Dark Awareness
// ============================================================================

import { tactileAudio } from './audio.js';
import { SWITCH_STEP_FALLBACKS } from './bmsCallbacks.js';
import { createInitialDedState, handleDedInput, renderDedLines } from './dedEngine.js';
import { createInitialMfdState, handleMfdOsb } from './mfdRenderer.js';
import { getDemoRwrContacts } from './rwrRenderer.js';

const STORAGE_KEYS = {
  PREFS: 'viperpad437_prefs_v1',
  PROFILES: 'viperpad437_custom_profiles_v2',
};

export const WIDGET_CATALOG = [
  { type: 'ded', title: 'DED (5x25 Display)', defaultCol: 6, defaultRow: 1, category: 'Avionics' },
  { type: 'icp', title: 'ICP Keypad & Dobber', defaultCol: 6, defaultRow: 1, category: 'Avionics' },
  { type: 'rwr', title: 'ALR-56M RWR Scope', defaultCol: 6, defaultRow: 1, category: 'Threat' },
  { type: 'mfd_l', title: 'Left MFD Bezel', defaultCol: 6, defaultRow: 2, category: 'Displays' },
  { type: 'mfd_r', title: 'Right MFD Bezel', defaultCol: 6, defaultRow: 2, category: 'Displays' },
  { type: 'cmds', title: 'CMDS Countermeasures', defaultCol: 6, defaultRow: 1, category: 'Defense' },
  { type: 'misc_arm', title: 'Master Arm & Misc', defaultCol: 6, defaultRow: 1, category: 'Armament' },
  { type: 'gear_stores', title: 'Gear, Hook & Stores', defaultCol: 6, defaultRow: 1, category: 'Center' },
  { type: 'elec_fuel', title: 'Main Power & Fuel', defaultCol: 6, defaultRow: 1, category: 'Left Console' },
  { type: 'avionics_ins', title: 'Avionics Power & INS', defaultCol: 6, defaultRow: 1, category: 'Right Console' },
  { type: 'caution_lights', title: 'Right Caution Panel', defaultCol: 6, defaultRow: 1, category: 'Warnings' },
  { type: 'engine_strip', title: 'Engine & Fuel Tape', defaultCol: 12, defaultRow: 1, category: 'Telemetry' },
  { type: 'glare_aoa', title: 'Glareshield & AOA', defaultCol: 6, defaultRow: 1, category: 'Warnings' },
];

export function createDefaultCustomProfiles() {
  return [
    {
      id: 'ramp-start',
      name: '1. Ramp Start (Cold & Dark)',
      locked: false,
      widgets: [
        { id: 'w-rs-1', type: 'elec_fuel', colSpan: 6, rowSpan: 1 },
        { id: 'w-rs-2', type: 'avionics_ins', colSpan: 6, rowSpan: 1 },
        { id: 'w-rs-3', type: 'caution_lights', colSpan: 6, rowSpan: 1 },
        { id: 'w-rs-4', type: 'engine_strip', colSpan: 6, rowSpan: 1 },
        { id: 'w-rs-5', type: 'gear_stores', colSpan: 6, rowSpan: 1 },
        { id: 'w-rs-6', type: 'ded', colSpan: 6, rowSpan: 1 },
      ],
    },
    {
      id: 'aa-combat',
      name: '2. A-A BVR / Dogfight',
      locked: false,
      widgets: [
        { id: 'w-aa-1', type: 'mfd_l', colSpan: 4, rowSpan: 2 },
        { id: 'w-aa-2', type: 'ded', colSpan: 4, rowSpan: 1 },
        { id: 'w-aa-3', type: 'rwr', colSpan: 4, rowSpan: 1 },
        { id: 'w-aa-4', type: 'icp', colSpan: 4, rowSpan: 1 },
        { id: 'w-aa-5', type: 'cmds', colSpan: 4, rowSpan: 1 },
        { id: 'w-aa-6', type: 'misc_arm', colSpan: 6, rowSpan: 1 },
        { id: 'w-aa-7', type: 'engine_strip', colSpan: 6, rowSpan: 1 },
      ],
    },
    {
      id: 'ag-strike',
      name: '3. A-G Strike / SEAD',
      locked: false,
      widgets: [
        { id: 'w-ag-1', type: 'mfd_l', colSpan: 4, rowSpan: 2 },
        { id: 'w-ag-2', type: 'ded', colSpan: 4, rowSpan: 1 },
        { id: 'w-ag-3', type: 'mfd_r', colSpan: 4, rowSpan: 2 },
        { id: 'w-ag-4', type: 'icp', colSpan: 4, rowSpan: 1 },
        { id: 'w-ag-5', type: 'misc_arm', colSpan: 6, rowSpan: 1 },
        { id: 'w-ag-6', type: 'cmds', colSpan: 6, rowSpan: 1 },
      ],
    },
    {
      id: 'nav-aar',
      name: '4. Navigation & AAR',
      locked: false,
      widgets: [
        { id: 'w-nv-1', type: 'ded', colSpan: 6, rowSpan: 1 },
        { id: 'w-nv-2', type: 'glare_aoa', colSpan: 6, rowSpan: 1 },
        { id: 'w-nv-3', type: 'icp', colSpan: 6, rowSpan: 1 },
        { id: 'w-nv-4', type: 'elec_fuel', colSpan: 6, rowSpan: 1 },
        { id: 'w-nv-5', type: 'engine_strip', colSpan: 12, rowSpan: 1 },
      ],
    },
    {
      id: 'landing-app',
      name: '5. Landing & Approach',
      locked: false,
      widgets: [
        { id: 'w-ld-1', type: 'glare_aoa', colSpan: 6, rowSpan: 1 },
        { id: 'w-ld-2', type: 'gear_stores', colSpan: 6, rowSpan: 1 },
        { id: 'w-ld-3', type: 'ded', colSpan: 6, rowSpan: 1 },
        { id: 'w-ld-4', type: 'caution_lights', colSpan: 6, rowSpan: 1 },
        { id: 'w-ld-5', type: 'engine_strip', colSpan: 12, rowSpan: 1 },
      ],
    },
    {
      id: 'ew-defense',
      name: '6. Full EW & Defense',
      locked: false,
      widgets: [
        { id: 'w-ew-1', type: 'rwr', colSpan: 6, rowSpan: 1 },
        { id: 'w-ew-2', type: 'cmds', colSpan: 6, rowSpan: 1 },
        { id: 'w-ew-3', type: 'misc_arm', colSpan: 6, rowSpan: 1 },
        { id: 'w-ew-4', type: 'glare_aoa', colSpan: 6, rowSpan: 1 },
        { id: 'w-ew-5', type: 'caution_lights', colSpan: 12, rowSpan: 1 },
      ],
    },
  ];
}

function createColdDarkSwitchBaseline() {
  return {
    mainPower: 'OFF',
    flcsPwrTest: 'NORM',
    epu: 'OFF',
    engFeed: 'OFF',
    airRefuel: 'CLOSE',
    masterFuel: 'OFF',
    fuelQtySel: 'NORM',
    extFuelTrans: 'NORM',
    jfs: 'OFF',
    engCont: 'PRI',
    mpo: 'NORM',
    uhfFunc: 'OFF',
    uhfMode: 'PRESET',
    iffMaster: 'OFF',
    iffM4: 'HOLD',
    iffCI: 'BACKUP',
    iffEnable: 'OFF',
    extAntiColl: 'OFF',
    extPos: 'STEADY',
    extWingTail: 'OFF',
    extFuselage: 'OFF',
    extMaster: 'OFF',
    leftHdpt: 'OFF',
    rightHdpt: 'OFF',
    fcrPwr: 'OFF',
    rdrAlt: 'OFF',
    avMmc: 'OFF',
    avStSta: 'OFF',
    avMfd: 'OFF',
    avUfc: 'OFF',
    avGps: 'OFF',
    avDl: 'OFF',
    avMap: 'OFF',
    midsLvt: 'OFF',
    insKnob: 'OFF',
    hudScales: 'OFF',
    hudFpm: 'OFF',
    hudDedData: 'OFF',
    hudDeprRet: 'OFF',
    hudVelocity: 'CAS',
    hudAlt: 'AUTO',
    hudBrt: 'DAY',
    malIndLts: 'BRT',
    airSource: 'OFF',
    oxySupply: 'OFF',
    oxyDiluter: 'NORM',
    oxyEmer: 'NORM',
    masterArm: 'OFF',
    laserArm: 'OFF',
    rfSwitch: 'NORM',
    ecmPwr: 'OFF',
    apRoll: 'ATT_HOLD',
    apPitch: 'OFF',
    cmdsRwr: 'OFF',
    cmdsJmr: 'OFF',
    cmdsMws: 'OFF',
    cmdsJett: 'OFF',
    cmdsCh: 'OFF',
    cmdsFl: 'OFF',
    cmdsO1: 'OFF',
    cmdsO2: 'OFF',
    cmdsPrgm: '1',
    cmdsMode: 'OFF',
    gear: 'DN',
    hook: 'UP',
    storesConfig: 'CAT_I',
    antiSkid: 'ANTI_SKID',
    brakesChan: 'CHAN_1',
    gndJett: 'OFF',
    ldgLights: 'OFF',
  };
}

function createDemoHotSwitchBaseline() {
  return {
    mainPower: 'MAIN',
    flcsPwrTest: 'NORM',
    epu: 'NORM',
    engFeed: 'NORM',
    airRefuel: 'CLOSE',
    masterFuel: 'ON',
    fuelQtySel: 'NORM',
    extFuelTrans: 'NORM',
    jfs: 'OFF',
    engCont: 'PRI',
    mpo: 'NORM',
    uhfFunc: 'BOTH',
    uhfMode: 'PRESET',
    iffMaster: 'NORM',
    iffM4: 'HOLD',
    iffCI: 'UFC',
    iffEnable: 'M1M3',
    extAntiColl: '1',
    extPos: 'STEADY',
    extWingTail: 'BRT',
    extFuselage: 'BRT',
    extMaster: 'NORM',
    leftHdpt: 'ON',
    rightHdpt: 'ON',
    fcrPwr: 'ON',
    rdrAlt: 'RDR_ALT',
    avMmc: 'ON',
    avStSta: 'ON',
    avMfd: 'ON',
    avUfc: 'ON',
    avGps: 'ON',
    avDl: 'ON',
    avMap: 'ON',
    midsLvt: 'ON',
    insKnob: 'NAV',
    hudScales: 'VV_VAH',
    hudFpm: 'ATT_FPM',
    hudDedData: 'DED',
    hudDeprRet: 'PRI',
    hudVelocity: 'CAS',
    hudAlt: 'AUTO',
    hudBrt: 'DAY',
    malIndLts: 'BRT',
    airSource: 'NORM',
    oxySupply: 'ON',
    oxyDiluter: 'NORM',
    oxyEmer: 'NORM',
    masterArm: 'OFF',
    laserArm: 'OFF',
    rfSwitch: 'NORM',
    ecmPwr: 'STBY',
    apRoll: 'ATT_HOLD',
    apPitch: 'OFF',
    cmdsRwr: 'ON',
    cmdsJmr: 'ON',
    cmdsMws: 'OFF',
    cmdsJett: 'OFF',
    cmdsCh: 'ON',
    cmdsFl: 'ON',
    cmdsO1: 'OFF',
    cmdsO2: 'OFF',
    cmdsPrgm: '1',
    cmdsMode: 'MAN',
    gear: 'DN',
    hook: 'UP',
    storesConfig: 'CAT_I',
    antiSkid: 'ANTI_SKID',
    brakesChan: 'CHAN_1',
    gndJett: 'OFF',
    ldgLights: 'OFF',
  };
}

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function defaultBridgeUrl() {
  const host = window.location.hostname || '127.0.0.1';
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${host}:8765`;
}

class CockpitStore {
  constructor() {
    const prefs = loadJson(STORAGE_KEYS.PREFS, {});
    this.listeners = new Set();
    this.ws = null;
    this.reconnectTimer = null;
    this.pingTimer = null;
    this.lastPingSent = 0;
    this.telemetryCountWindow = 0;
    this.mfdFrameCountWindow = 0;
    this._liveBaselineInitialized = false;

    this.state = {
      activeView: 'main',
      theme: prefs.theme || 'day',
      sfxEnabled: prefs.sfxEnabled !== undefined ? prefs.sfxEnabled : true,
      localSyncMode: false, // When true, flipping switches updates UI locally WITHOUT sending keys to BMS
      bridgeUrl: prefs.bridgeUrl || defaultBridgeUrl(),
      autoReconnect: prefs.autoReconnect !== undefined ? prefs.autoReconnect : true,

      briefingRaw: '',
      briefingMeta: { found: false, path: '', updatedAt: '' },

      connection: {
        status: 'demo', // demo | connecting | live
        latencyMs: 0,
        telemetryHz: 0,
        mfdFps: 0,
        bmsVersion: 'OFFLINE SIM',
        lastError: '',
      },

      ded: createInitialDedState(),
      mfdL: createInitialMfdState('L'),
      mfdR: createInitialMfdState('R'),

      rwrState: {
        power: true,
        priority: false,
        unknown: true,
        search: true,
        altLow: false,
        sysTest: false,
        tgtSep: false,
        handoff: false,
      },

      rttFrames: {
        left: null,
        right: null,
        rwr: null,
      },

      liveDed: null,
      liveRwrContacts: null,
      liveCautions: null,
      livePowerOff: false,

      telemetry: {
        rpm: 78.4,
        ftit: 512,
        oil: 64,
        nozPos: 12,
        fuelTotal: 7420,
        fuelInternal: 5620,
        fuelExternal: 1800,
        hydA: 3000,
        hydB: 3000,
        chaffCount: 60,
        flareCount: 30,
        o1Count: 0,
        o2Count: 0,
        aoaState: 'ON_SPEED',
        nwsState: 'RDY',
        masterCaution: false,
        tfFail: false,
        engFire: false,
        hydOilPress: false,
        flcsFault: false,
        canopyOpen: false,
        oxyLow: false,
        toLdg: false,
        dbu: false,
        seatNotArmed: false,
        lampTestActive: false,
        gearNose: true,
        gearLeft: true,
        gearRight: true,
        uhfBackupFreq: '251.000',
        uhfBackupPreset: 1,
        epuHydrazine: 98,
        x: 0,
        y: 0,
        lat: 37.0906,
        lon: 127.0296,
        heading: 90,
        kias: 0,
        gs: 0,
        altFt: 40,
        onGround: true,
        bullseyeX: 0,
        bullseyeY: 0,
      },

      switches: createDemoHotSwitchBaseline(),

      guards: {
        masterArm: false,
        epu: false,
        masterFuel: false,
        engCont: false,
        cmdsJett: false,
        emerJett: false,
      },

      customProfiles: loadJson(STORAGE_KEYS.PROFILES, createDefaultCustomProfiles()),
      activeCustomProfileId: null,
      callbackLog: [],
    };

    if (this.state.customProfiles.length > 0) {
      this.state.activeCustomProfileId = this.state.customProfiles[0].id;
    }

    tactileAudio.setEnabled(this.state.sfxEnabled);
    document.documentElement.setAttribute('data-theme', this.state.theme);

    setInterval(() => this._tick1Hz(), 1000);
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(channel = 'all') {
    for (const fn of this.listeners) {
      try {
        fn(this.state, channel);
      } catch (err) {
        console.error('Store listener error:', err);
      }
    }
  }

  _persistPrefs() {
    try {
      localStorage.setItem(
        STORAGE_KEYS.PREFS,
        JSON.stringify({
          theme: this.state.theme,
          sfxEnabled: this.state.sfxEnabled,
          bridgeUrl: this.state.bridgeUrl,
          autoReconnect: this.state.autoReconnect,
        })
      );
    } catch {
      // Ignore
    }
  }

  _persistProfiles() {
    try {
      localStorage.setItem(STORAGE_KEYS.PROFILES, JSON.stringify(this.state.customProfiles));
    } catch {
      // Ignore
    }
  }

  _tick1Hz() {
    let dirty = false;
    if (this.state.ded.hackRunning) {
      this.state.ded.hackSeconds += 1;
      dirty = true;
    }

    if (this.state.connection.status === 'live') {
      this.state.connection.telemetryHz = this.telemetryCountWindow;
      this.state.connection.mfdFps = this.mfdFrameCountWindow;
      this.telemetryCountWindow = 0;
      this.mfdFrameCountWindow = 0;
      this.emit('connection');
    } else {
      const t = Date.now() / 1000;
      const baseRpm = this.state.switches.mainPower === 'OFF' ? 0 : 78.4 + Math.sin(t * 0.7) * 0.3;
      this.state.telemetry.rpm = Number(baseRpm.toFixed(1));
      this.state.telemetry.ftit = this.state.switches.mainPower === 'OFF' ? 24 : Math.round(512 + Math.sin(t * 0.5) * 4);
      dirty = true;
    }

    if (dirty) {
      this.emit('tick');
    }
  }

  setView(view) {
    if (this.state.activeView === view) return;
    this.state.activeView = view;
    tactileAudio.play('key');
    this.emit('view');
  }

  cycleTheme() {
    const order = ['day', 'night', 'nvg'];
    const next = order[(order.indexOf(this.state.theme) + 1) % order.length];
    this.state.theme = next;
    document.documentElement.setAttribute('data-theme', next);
    this._persistPrefs();
    tactileAudio.play('toggle');
    this.emit('theme');
  }

  toggleSfx() {
    this.state.sfxEnabled = !this.state.sfxEnabled;
    tactileAudio.setEnabled(this.state.sfxEnabled);
    this._persistPrefs();
    if (this.state.sfxEnabled) tactileAudio.play('key');
    this.emit('prefs');
  }

  toggleLocalSyncMode() {
    this.state.localSyncMode = !this.state.localSyncMode;
    tactileAudio.play('guard');
    this.emit('prefs');
  }

  setBriefingRaw(rawText, meta = {}) {
    this.state.briefingRaw = rawText || '';
    this.state.briefingMeta = {
      found: !!rawText,
      path: meta.path || 'Uploaded briefing.txt',
      updatedAt: meta.updatedAt || new Date().toTimeString().slice(0, 8),
    };
    this.emit('briefing');
  }

  async fetchBridgeBriefing() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify({ type: 'request_briefing' }));
      } catch {
        // fallback to HTTP below
      }
    }
    try {
      const res = await fetch('./api/briefing');
      if (res.ok) {
        const data = await res.json();
        if (data && data.rawText) {
          this.setBriefingRaw(data.rawText, data);
          return true;
        }
      }
    } catch {
      // ignore offline
    }
    return false;
  }

  setBridgeUrl(url) {
    this.state.bridgeUrl = url.trim();
    this._persistPrefs();
    this.emit('connection');
  }

  setAutoReconnect(flag) {
    this.state.autoReconnect = !!flag;
    this._persistPrefs();
    this.emit('connection');
  }

  dispatchCallback(callbackName, soundKind = 'key', opts = {}) {
    tactileAudio.play(soundKind);
    const isLive = this.state.connection.status === 'live' && this.ws && this.ws.readyState === WebSocket.OPEN;

    if (isLive) {
      try {
        const payload = { type: 'callback', name: callbackName };
        if (opts.fallback) payload.fallback = opts.fallback;
        if (opts.repeat && opts.repeat > 1) payload.repeat = opts.repeat;
        this.ws.send(JSON.stringify(payload));
      } catch (err) {
        console.warn('WS send failed:', err);
      }
    }

    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    this.state.callbackLog.unshift({
      time: ts,
      name: opts.fallback ? `${callbackName} (fb:${opts.fallback})` : callbackName,
      mode: isLive ? 'LIVE' : 'SIM',
    });
    if (this.state.callbackLog.length > 80) {
      this.state.callbackLog.length = 80;
    }
    this.emit('callback');
  }

  clearCallbackLog() {
    this.state.callbackLog = [];
    this.emit('callback');
  }

  pressIcp(action, callbackName) {
    this.dispatchCallback(callbackName, 'key');
    this.state.ded = handleDedInput(this.state.ded, action);
    if (action === 'WARN_RESET') {
      this.state.telemetry.masterCaution = false;
    }
    this.emit('ded');
  }

  pressMfdOsb(side, osbNum, callbackName) {
    this.dispatchCallback(callbackName, 'key');
    if (side === 'L') {
      this.state.mfdL = handleMfdOsb(this.state.mfdL, osbNum, this.state.ded.masterMode);
    } else {
      this.state.mfdR = handleMfdOsb(this.state.mfdR, osbNum, this.state.ded.masterMode);
    }
    this.emit('mfd');
  }

  pressRwr(key, callbackName) {
    this.dispatchCallback(callbackName, 'key');
    if (this.state.connection.status !== 'live') {
      const r = this.state.rwrState;
      if (key === 'ACT_PWR') r.power = !r.power;
      else if (key === 'MODE') r.priority = !r.priority;
      else if (key === 'UNKNOWN') r.unknown = !r.unknown;
      else if (key === 'SEARCH') r.search = !r.search;
      else if (key === 'ALT_LOW') r.altLow = !r.altLow;
      else if (key === 'TGT_SEP') r.tgtSep = !r.tgtSep;
      else if (key === 'HANDOFF') r.handoff = !r.handoff;
      else if (key === 'SYS_TEST') {
        r.sysTest = true;
        setTimeout(() => {
          this.state.rwrState.sysTest = false;
          this.emit('rwr');
        }, 2400);
      }
      this.emit('rwr');
    }
  }

  toggleGuard(guardKey) {
    this.state.guards[guardKey] = !this.state.guards[guardKey];
    tactileAudio.play('guard');
    this.emit('switches');
  }

  setSwitch(switchKey, value, callbackName, soundKind = 'toggle') {
    const prevValue = this.state.switches[switchKey];
    if (prevValue === value) return; // Guard: never re-fire toggle on already-active state!
    this.state.switches[switchKey] = value;

    // In Local Sync Mode, update tablet visual state WITHOUT dispatching key to BMS
    if (this.state.localSyncMode) {
      tactileAudio.play(soundKind);
      this.emit('switches');
      return;
    }

    // Compute smart step fallback for multi-position switches/rotaries whose discrete
    // positions are unbound (0XFFFFFFFF) in default BMS - Auto.key
    let opts = {};
    const stepSpec = SWITCH_STEP_FALLBACKS[switchKey];
    if (stepSpec) {
      const prevIdx = stepSpec.order.indexOf(prevValue);
      const nextIdx = stepSpec.order.indexOf(value);
      if (prevIdx >= 0 && nextIdx >= 0) {
        const delta = nextIdx - prevIdx;
        opts = {
          fallback: delta > 0 ? stepSpec.inc : stepSpec.dec,
          repeat: Math.abs(delta),
        };
      }
    }

    if (callbackName) {
      this.dispatchCallback(callbackName, soundKind, opts);
    } else {
      tactileAudio.play(soundKind);
    }

    if (this.state.connection.status !== 'live') {
      if (switchKey === 'gear') {
        const dn = value === 'DN';
        this.state.telemetry.gearNose = dn;
        this.state.telemetry.gearLeft = dn;
        this.state.telemetry.gearRight = dn;
      } else if (switchKey === 'malIndLts') {
        this.state.telemetry.lampTestActive = value === 'TEST';
      } else if (switchKey === 'mainPower' && value === 'OFF') {
        this.state.telemetry.masterCaution = false;
      } else if (switchKey === 'masterFuel' && value === 'OFF') {
        this.state.telemetry.masterCaution = true;
      }
    }

    this.emit('switches');
  }

  dispenseCmds(callbackName) {
    this.dispatchCallback(callbackName, 'toggle');
    if (this.state.connection.status !== 'live' && this.state.switches.cmdsMode !== 'OFF') {
      if (this.state.switches.cmdsCh === 'ON' && this.state.telemetry.chaffCount > 0) {
        this.state.telemetry.chaffCount = Math.max(0, this.state.telemetry.chaffCount - 2);
      }
      if (this.state.switches.cmdsFl === 'ON' && this.state.telemetry.flareCount > 0) {
        this.state.telemetry.flareCount = Math.max(0, this.state.telemetry.flareCount - 1);
      }
    }
    this.emit('switches');
  }

  stepUhfBackupPreset(delta, callbackName) {
    this.dispatchCallback(callbackName, 'rotary');
    if (this.state.connection.status !== 'live') {
      let p = this.state.telemetry.uhfBackupPreset + delta;
      if (p > 20) p = 1;
      if (p < 1) p = 20;
      this.state.telemetry.uhfBackupPreset = p;
      const freqMap = ['251.000', '255.400', '264.150', '275.800', '292.300', '305.000', '318.250', '341.700'];
      this.state.telemetry.uhfBackupFreq = freqMap[(p - 1) % freqMap.length];
      this.emit('switches');
    }
  }

  triggerMasterCautionReset(callbackName = 'ExtinguishMasterCaution') {
    this.dispatchCallback(callbackName, 'key');
    if (this.state.connection.status !== 'live') {
      this.state.telemetry.masterCaution = false;
      this.emit('switches');
    }
  }

  toggleDemoCaution() {
    this.state.telemetry.masterCaution = !this.state.telemetry.masterCaution;
    tactileAudio.play('warn');
    this.emit('switches');
  }

  sendRadioDigit(digit) {
    tactileAudio.play('key');
    const entry = {
      time: new Date().toLocaleTimeString('en-GB', { hour12: false }),
      name: `RadioDigit_${digit}`,
      mode: this.state.connection.status === 'live' ? 'LIVE' : 'DEMO',
    };
    this.state.callbackLog.unshift(entry);
    if (this.state.callbackLog.length > 40) this.state.callbackLog.pop();
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'radio_digit', digit }));
    }
    this.emit('log');
  }

  holdCallbackStart(callbackName) {
    tactileAudio.play('toggle');
    const isLive = this.state.connection.status === 'live' && this.ws && this.ws.readyState === WebSocket.OPEN;
    if (isLive) {
      this.ws.send(JSON.stringify({ type: 'callback_hold', name: callbackName, action: 'down' }));
    }
    this.state.callbackLog.unshift({
      time: new Date().toLocaleTimeString('en-GB', { hour12: false }),
      name: `${callbackName} [HOLD]`,
      mode: isLive ? 'LIVE' : 'SIM',
    });
    if (this.state.callbackLog.length > 60) this.state.callbackLog.pop();
    this.emit('callback');
  }

  holdCallbackStop(callbackName) {
    const isLive = this.state.connection.status === 'live' && this.ws && this.ws.readyState === WebSocket.OPEN;
    if (isLive) {
      this.ws.send(JSON.stringify({ type: 'callback_hold', name: callbackName, action: 'up' }));
    }
  }

  sendRadioMacro({ menuCb, page = 1, item = 0, directCb = '', label = '' }) {
    tactileAudio.play('toggle');
    const entry = {
      time: new Date().toLocaleTimeString('en-GB', { hour12: false }),
      name: label || directCb || `${menuCb} p${page}#${item}`,
      mode: this.state.connection.status === 'live' ? 'LIVE' : 'DEMO',
    };
    this.state.callbackLog.unshift(entry);
    if (this.state.callbackLog.length > 40) this.state.callbackLog.pop();
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'radio_macro',
          menuCb,
          page,
          item,
          directCb,
        })
      );
    }
    this.emit('log');
  }

  getDedDisplay() {
    if (this.state.connection.status === 'live' && this.state.liveDed) {
      return this.state.liveDed;
    }
    return renderDedLines(this.state.ded, this.state.telemetry);
  }

  getRwrContacts(timeSec) {
    if (this.state.connection.status === 'live' && Array.isArray(this.state.liveRwrContacts)) {
      return this.state.liveRwrContacts;
    }
    return getDemoRwrContacts(timeSec);
  }

  // ======================== WEBSOCKET BRIDGE CLIENT ========================

  connectBridge() {
    this.disconnectBridge(false);
    const url = this.state.bridgeUrl;
    if (!url) return;

    this.state.connection.status = 'connecting';
    this.state.connection.lastError = '';
    this._liveBaselineInitialized = false;
    this.emit('connection');

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.state.connection.status = 'live';
        this.state.connection.bmsVersion = 'BMS 4.37 BRIDGE';
        this.state.connection.lastError = '';
        this._liveBaselineInitialized = false;
        this.emit('connection');

        this.pingTimer = setInterval(() => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.lastPingSent = performance.now();
            this.ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
          }
        }, 2000);
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          this._handleBridgeMessage(msg);
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onerror = () => {
        this.state.connection.lastError = 'Unable to reach Python bridge (check PC IP, port 8765, and firewall)';
        this.emit('connection');
      };

      ws.onclose = () => {
        if (this.pingTimer) {
          clearInterval(this.pingTimer);
          this.pingTimer = null;
        }
        this.ws = null;
        this._liveBaselineInitialized = false;
        this.state.connection.status = 'demo';
        this.state.connection.latencyMs = 0;
        this.state.connection.telemetryHz = 0;
        this.state.connection.mfdFps = 0;
        this.state.connection.bmsVersion = 'OFFLINE SIM';
        this.state.liveDed = null;
        this.state.liveRwrContacts = null;
        this.state.liveCautions = null;
        this.state.livePowerOff = false;
        this.state.rttFrames = { left: null, right: null, rwr: null };
        this.state.switches = createDemoHotSwitchBaseline();
        this.emit('connection');

        if (this.state.autoReconnect && !this._manualDisconnect) {
          this.reconnectTimer = setTimeout(() => this.connectBridge(), 4000);
        }
      };
    } catch (err) {
      this.state.connection.status = 'demo';
      this.state.connection.lastError = String(err.message || err);
      this.emit('connection');
    }
  }

  disconnectBridge(manual = true) {
    this._manualDisconnect = manual;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
    this._liveBaselineInitialized = false;
    this.state.connection.status = 'demo';
    this.state.rttFrames = { left: null, right: null };
    this.state.liveCautions = null;
    this.emit('connection');
  }

  _handleBridgeMessage(msg) {
    if (msg.type === 'pong') {
      if (this.lastPingSent > 0) {
        this.state.connection.latencyMs = Math.round(performance.now() - this.lastPingSent);
        this.emit('connection');
      }
      return;
    }

    if (msg.type === 'telemetry') {
      this.telemetryCountWindow += 1;
      if (msg.bmsVersion) {
        this.state.connection.bmsVersion = msg.bmsVersion;
      }

      // On first live BMS telemetry packet, match Cold & Dark vs Hot-Start baseline
      // so unexported switches do not falsely appear ON during a Ramp Start!
      if (!this._liveBaselineInitialized) {
        this._liveBaselineInitialized = true;
        const isColdDark = !!msg.powerOff || (msg.flight && msg.flight.rpm < 20);
        this.state.switches = isColdDark ? createColdDarkSwitchBaseline() : createDemoHotSwitchBaseline();
      }

      this.state.livePowerOff = !!msg.powerOff;

      if (msg.syncedSwitches && typeof msg.syncedSwitches === 'object') {
        Object.assign(this.state.switches, msg.syncedSwitches);
      }

      if (msg.syncedRwr && typeof msg.syncedRwr === 'object') {
        Object.assign(this.state.rwrState, msg.syncedRwr);
      }

      if (msg.cautions && typeof msg.cautions === 'object') {
        this.state.liveCautions = msg.cautions;
      }

      if (Array.isArray(msg.dedLines) && msg.dedLines.length === 5) {
        const inverts = Array.isArray(msg.dedInvert)
          ? msg.dedInvert.map((row) =>
              typeof row === 'string'
                ? Array.from(row).map((ch) => ch !== ' ' && ch !== '\x00' && ch !== '0')
                : Array.isArray(row)
                  ? row.map(Boolean)
                  : new Array(25).fill(false)
            )
          : msg.dedLines.map(() => new Array(25).fill(false));
        this.state.liveDed = { lines: msg.dedLines, inverts };
      }

      if (Array.isArray(msg.rwrContacts)) {
        this.state.liveRwrContacts = msg.rwrContacts;
      }

      if (msg.flight) {
        Object.assign(this.state.telemetry, msg.flight);
      }

      this.emit('telemetry');
      return;
    }

    if (msg.type === 'mfd_frames') {
      this.mfdFrameCountWindow += 1;
      if (msg.left) this.state.rttFrames.left = msg.left;
      if (msg.right) this.state.rttFrames.right = msg.right;
      if (msg.rwr) this.state.rttFrames.rwr = msg.rwr;
      this.emit('rtt');
      return;
    }

    if (msg.type === 'briefing_raw' && typeof msg.rawText === 'string' && msg.rawText.trim()) {
      this.setBriefingRaw(msg.rawText, {
        found: true,
        path: msg.path || 'BMS User\\Briefings\\briefing.txt',
        updatedAt: msg.updatedAt || '',
      });
    }
  }

  // ======================== CUSTOM DASHBOARD PROFILES ========================

  getActiveProfile() {
    return (
      this.state.customProfiles.find((p) => p.id === this.state.activeCustomProfileId) ||
      this.state.customProfiles[0]
    );
  }

  selectCustomProfile(id) {
    this.state.activeCustomProfileId = id;
    tactileAudio.play('key');
    this.emit('studio');
  }

  createCustomProfile(name) {
    const id = 'page-' + Date.now();
    this.state.customProfiles.push({
      id,
      name: name || `Custom ${this.state.customProfiles.length + 1}`,
      locked: false,
      widgets: [],
    });
    this.state.activeCustomProfileId = id;
    this._persistProfiles();
    tactileAudio.play('toggle');
    this.emit('studio');
  }

  renameActiveProfile(newName) {
    const p = this.getActiveProfile();
    if (!p || !newName.trim()) return;
    p.name = newName.trim();
    this._persistProfiles();
    this.emit('studio');
  }

  deleteActiveProfile() {
    if (this.state.customProfiles.length <= 1) return;
    const id = this.state.activeCustomProfileId;
    this.state.customProfiles = this.state.customProfiles.filter((p) => p.id !== id);
    this.state.activeCustomProfileId = this.state.customProfiles[0].id;
    this._persistProfiles();
    tactileAudio.play('toggle');
    this.emit('studio');
  }

  toggleProfileLock() {
    const p = this.getActiveProfile();
    if (!p) return;
    p.locked = !p.locked;
    this._persistProfiles();
    tactileAudio.play('guard');
    this.emit('studio');
  }

  addWidgetToProfile(type) {
    const p = this.getActiveProfile();
    const spec = WIDGET_CATALOG.find((w) => w.type === type);
    if (!p || !spec) return;
    p.widgets.push({
      id: `w-${type}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      type,
      colSpan: spec.defaultCol,
      rowSpan: spec.defaultRow,
    });
    this._persistProfiles();
    tactileAudio.play('key');
    this.emit('studio');
  }

  removeWidgetFromProfile(widgetId) {
    const p = this.getActiveProfile();
    if (!p) return;
    p.widgets = p.widgets.filter((w) => w.id !== widgetId);
    this._persistProfiles();
    tactileAudio.play('key');
    this.emit('studio');
  }

  updateWidgetLayout(widgetId, patch) {
    const p = this.getActiveProfile();
    if (!p) return;
    const w = p.widgets.find((item) => item.id === widgetId);
    if (!w) return;
    Object.assign(w, patch);
    this._persistProfiles();
    tactileAudio.play('key');
    this.emit('studio');
  }

  moveWidget(widgetId, direction) {
    const p = this.getActiveProfile();
    if (!p) return;
    const idx = p.widgets.findIndex((w) => w.id === widgetId);
    if (idx < 0) return;
    const target = idx + direction;
    if (target < 0 || target >= p.widgets.length) return;
    const [item] = p.widgets.splice(idx, 1);
    p.widgets.splice(target, 0, item);
    this._persistProfiles();
    tactileAudio.play('key');
    this.emit('studio');
  }

  reorderWidgetsById(sourceId, targetId) {
    const p = this.getActiveProfile();
    if (!p || sourceId === targetId) return;
    const fromIdx = p.widgets.findIndex((w) => w.id === sourceId);
    const toIdx = p.widgets.findIndex((w) => w.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [item] = p.widgets.splice(fromIdx, 1);
    p.widgets.splice(toIdx, 0, item);
    this._persistProfiles();
    tactileAudio.play('key');
    this.emit('studio');
  }

  exportProfilesJson() {
    return JSON.stringify({ version: 'viperpad-4.37', profiles: this.state.customProfiles }, null, 2);
  }

  importProfilesJson(rawText) {
    const parsed = JSON.parse(rawText);
    const list = Array.isArray(parsed) ? parsed : parsed.profiles;
    if (!Array.isArray(list) || list.length === 0) {
      throw new Error('JSON must contain at least one dashboard profile.');
    }
    this.state.customProfiles = list;
    this.state.activeCustomProfileId = list[0].id;
    this._persistProfiles();
    this.emit('studio');
  }

  resetDefaultProfiles() {
    this.state.customProfiles = createDefaultCustomProfiles();
    this.state.activeCustomProfileId = this.state.customProfiles[0].id;
    this._persistProfiles();
    this.emit('studio');
  }
}

export const store = new CockpitStore();
