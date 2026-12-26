// ============================================================================
// ViperPad 4.37 — V6 Ultra-HD (4220x4771) Zoom-Adaptive F-16C Photo-Cockpit
// - Native 2110x2385 HiDPI world backed by 4220x4771 WebP (zero zoom blur!)
// - Focal-point two-finger pinch-to-zoom (up to 9x), drag/pan & double-tap
// - Clean zoomed-out overview; exact 1:1 physical 3D switches fade in >= 2.2x
// ============================================================================

import { store } from '../store.js';
import { SWITCH_CALLBACKS, RWR_CALLBACKS } from '../bmsCallbacks.js';
import { el } from '../components/controls.js';

// Native CSS layout dimensions = exact 0.5x of 4220x4771 UHD WebP (2x Retina density at scale=1.0!)
const WORLD_W = 2110;
const WORLD_H = 2385;

// Physical 3D switches reveal cleanly only once zoomed in >= 2.2x relative to full-cockpit fit
const LOD_THRESHOLD = 2.2;

// Exact sub-percent coordinates locked to 4220x4771 cropped UHD blueprint
const COCKPIT_CONTROLS = [
  // ======================== FRONT & MISC ========================
  { id: 'm_caut', kind: 'lamp_btn', label: 'MASTER CAUTION', x: 36.6, y: 13.0, cb: 'ExtinguishMasterCaution', liveLit: (s) => s.telemetry.masterCaution },
  { id: 'f_ack', kind: 'push', label: 'F-ACK', x: 38.0, y: 15.0, cb: 'SimICPFAck' },
  { id: 'rf_sw', kind: 'toggle', label: 'RF', x: 33.0, y: 17.5, switchKey: 'rfSwitch', cycle: ['NORM', 'QUIET', 'SILENT'], cbMap: SWITCH_CALLBACKS.rfSwitch },
  { id: 'ecm_btn', kind: 'push', label: 'ECM', x: 33.0, y: 19.3, switchKey: 'ecmPwr', cycle: ['OFF', 'STBY', 'XMIT'], cbMap: SWITCH_CALLBACKS.ecmPwr },
  { id: 'laser_arm', kind: 'toggle', label: 'LASER', x: 31.8, y: 20.6, switchKey: 'laserArm', cycle: ['ARM', 'OFF'], cbMap: SWITCH_CALLBACKS.laserArm },
  { id: 'alt_rel', kind: 'push', label: 'ALT REL', x: 33.0, y: 21.1, cb: 'SimPickle', tone: 'red' },
  { id: 'master_arm', kind: 'guard', label: 'M-ARM', x: 32.3, y: 23.0, switchKey: 'masterArm', guardKey: 'masterArm', cycle: ['ARM', 'OFF', 'SIM'], cbMap: SWITCH_CALLBACKS.masterArm },
  { id: 'adv_tfr', kind: 'push', label: 'ADV TFR', x: 32.2, y: 24.7, cb: 'SimToggleTFR' },
  { id: 'ap_roll', kind: 'toggle', label: 'AP ROLL', x: 30.5, y: 26.8, switchKey: 'apRoll', cycle: ['HDG_SEL', 'ATT_HOLD', 'STRG_SEL'], cbMap: SWITCH_CALLBACKS.apRoll },
  { id: 'ap_pitch', kind: 'toggle', label: 'AP PITCH', x: 32.5, y: 26.8, switchKey: 'apPitch', cycle: ['ALT_HOLD', 'OFF', 'ATT_HOLD'], cbMap: SWITCH_CALLBACKS.apPitch },
  { id: 'hsi_mode', kind: 'rotary', label: 'INSTR', x: 46.0, y: 32.8, cb: 'SimStepHSIMode' },
  { id: 'fuel_qty', kind: 'rotary', label: 'FUEL QTY', x: 54.5, y: 33.4, switchKey: 'fuelQtySel', cycle: ['TEST', 'NORM', 'RSVR', 'INT_WING', 'EXT_WING', 'EXT_CTR'], cbMap: SWITCH_CALLBACKS.fuelQtySel },
  { id: 'ext_trans', kind: 'toggle', label: 'EXT TRANS', x: 54.6, y: 35.6, switchKey: 'extFuelTrans', cycle: ['NORM', 'WING_FIRST'], cbMap: SWITCH_CALLBACKS.extFuelTrans },

  // ======================== LEFT AUX (GEAR & CMDS) ========================
  { id: 'emer_jett', kind: 'push', label: 'EMER JETT', x: 26.1, y: 32.5, cb: 'SimEmergencyJettison', tone: 'red' },
  { id: 'hook', kind: 'toggle', label: 'HOOK', x: 31.4, y: 31.6, switchKey: 'hook', cycle: ['UP', 'DN'], cbMap: SWITCH_CALLBACKS.hook },
  { id: 'gnd_jett', kind: 'toggle', label: 'GND JETT', x: 23.5, y: 35.5, switchKey: 'gndJett', cycle: ['ENABLE', 'OFF'], cbMap: SWITCH_CALLBACKS.gndJett },
  { id: 'brakes_ch', kind: 'toggle', label: 'BRAKES', x: 25.2, y: 35.4, switchKey: 'brakesChan', cycle: ['CHAN_1', 'CHAN_2'], cbMap: SWITCH_CALLBACKS.brakesChan },
  { id: 'park_brk', kind: 'toggle', label: 'A-SKID', x: 26.8, y: 35.4, switchKey: 'antiSkid', cycle: ['PARK', 'ANTI_SKID', 'OFF'], cbMap: SWITCH_CALLBACKS.antiSkid },
  { id: 'cat_cfg', kind: 'toggle', label: 'CAT I/III', x: 22.8, y: 37.9, switchKey: 'storesConfig', cycle: ['CAT_I', 'CAT_III'], cbMap: SWITCH_CALLBACKS.storesConfig },
  { id: 'horn_sil', kind: 'push', label: 'HORN', x: 25.2, y: 38.0, cb: 'SimSilenceHorn' },
  { id: 'ldg_lts', kind: 'toggle', label: 'LDG LTS', x: 27.5, y: 38.0, switchKey: 'ldgLights', cycle: ['LANDING', 'OFF', 'TAXI'], cbMap: SWITCH_CALLBACKS.ldgLights },
  { id: 'dn_lock', kind: 'push', label: 'DN LOCK', x: 29.8, y: 37.2, cb: 'AFEmergencyGearHandleUnlock' },
  { id: 'gear_hdl', kind: 'gear', label: 'GEAR', x: 31.4, y: 36.2, switchKey: 'gear', cycle: ['UP', 'DN'], cbMap: SWITCH_CALLBACKS.gear },
  { id: 'twa_srch', kind: 'push', label: 'SRCH', x: 20.6, y: 43.3, cb: RWR_CALLBACKS.SEARCH },
  { id: 'twa_pwr', kind: 'push', label: 'ACT/PWR', x: 22.0, y: 43.3, cb: RWR_CALLBACKS.ACT_PWR },
  { id: 'twa_low', kind: 'push', label: 'ALT LOW', x: 20.6, y: 44.5, cb: RWR_CALLBACKS.ALT_LOW },
  { id: 'cmds_rwr', kind: 'toggle', label: 'RWR', x: 24.5, y: 41.5, switchKey: 'cmdsRwr', cycle: ['ON', 'OFF'], cbMap: SWITCH_CALLBACKS.cmdsRwr },
  { id: 'cmds_jmr', kind: 'toggle', label: 'JMR', x: 24.5, y: 43.0, switchKey: 'cmdsJmr', cycle: ['ON', 'OFF'], cbMap: SWITCH_CALLBACKS.cmdsJmr },
  { id: 'cmds_mws', kind: 'toggle', label: 'MWS', x: 24.5, y: 44.4, switchKey: 'cmdsMws', cycle: ['ON', 'OFF'], cbMap: SWITCH_CALLBACKS.cmdsMws },
  { id: 'cmds_ch', kind: 'toggle', label: 'CH', x: 28.7, y: 42.3, switchKey: 'cmdsCh', cycle: ['ON', 'OFF'], cbMap: SWITCH_CALLBACKS.cmdsCh },
  { id: 'cmds_fl', kind: 'toggle', label: 'FL', x: 30.2, y: 42.3, switchKey: 'cmdsFl', cycle: ['ON', 'OFF'], cbMap: SWITCH_CALLBACKS.cmdsFl },
  { id: 'cmds_jett', kind: 'guard', label: 'JETT', x: 26.0, y: 44.3, switchKey: 'cmdsJett', guardKey: 'cmdsJett', cycle: ['ON', 'OFF'], cbMap: SWITCH_CALLBACKS.cmdsJett },
  { id: 'cmds_prgm', kind: 'rotary', label: 'PRGM', x: 28.0, y: 44.3, switchKey: 'cmdsPrgm', cycle: ['BIT', '1', '2', '3', '4'], cbMap: SWITCH_CALLBACKS.cmdsPrgm },
  { id: 'cmds_mode', kind: 'rotary', label: 'MODE', x: 30.1, y: 44.3, switchKey: 'cmdsMode', cycle: ['OFF', 'STBY', 'MAN', 'SEMI', 'AUTO', 'BYP'], cbMap: SWITCH_CALLBACKS.cmdsMode },

  // ======================== THROTTLE & LEFT WALL ========================
  { id: 'idle_detent', kind: 'throttle_idle', label: 'IDLE DETENT', x: 8.6, y: 58.6, cb: 'SimThrottleIdleDetent' },
  { id: 'slap_sw', kind: 'push', label: 'SLAP', x: 3.1, y: 54.4, cb: 'SimSlapSwitch', tone: 'red' },
  { id: 'canopy_rocker', kind: 'canopy_rocker', label: 'CANOPY', x: 2.8, y: 82.8, openCb: 'AFCanopyInc', closeCb: 'AFCanopyDec' },
  { id: 'canopy_lock', kind: 'push', label: 'SPIDER', x: 5.8, y: 78.8, cb: 'AFCanopyLockToggle' },

  // ======================== LEFT CONSOLE ========================
  { id: 'mpo', kind: 'toggle', label: 'MPO', x: 20.5, y: 52.0, switchKey: 'mpo', cycle: ['OVRD', 'NORM'], cbMap: SWITCH_CALLBACKS.mpo },
  { id: 'jfs_sw', kind: 'toggle', label: 'JFS', x: 21.6, y: 56.2, switchKey: 'jfs', cycle: ['START_1', 'OFF', 'START_2'], cbMap: SWITCH_CALLBACKS.jfs },
  { id: 'eng_cont', kind: 'guard', label: 'ENG CONT', x: 20.4, y: 59.3, switchKey: 'engCont', guardKey: 'engCont', cycle: ['PRI', 'SEC'], cbMap: SWITCH_CALLBACKS.engCont },
  { id: 'main_pwr', kind: 'toggle', label: 'MAIN PWR', x: 19.7, y: 66.8, switchKey: 'mainPower', cycle: ['MAIN', 'BATT', 'OFF'], cbMap: SWITCH_CALLBACKS.mainPower },
  { id: 'elec_rst', kind: 'push', label: 'ELEC RST', x: 20.1, y: 68.8, cb: 'SimElecReset' },
  { id: 'epu_sw', kind: 'guard', label: 'EPU', x: 15.5, y: 69.2, switchKey: 'epu', guardKey: 'epu', cycle: ['ON', 'NORM', 'OFF'], cbMap: SWITCH_CALLBACKS.epu },
  { id: 'ecm_opr', kind: 'toggle', label: 'ECM OPR', x: 25.5, y: 65.8, switchKey: 'ecmPwr', cycle: ['XMIT', 'STBY', 'OFF'], cbMap: SWITCH_CALLBACKS.ecmPwr },
  { id: 'uhf_pre', kind: 'rotary', label: 'UHF CH', x: 31.8, y: 51.8, cb: 'SimCycleRadioChannel' },
  { id: 'uhf_func', kind: 'rotary', label: 'UHF FUNC', x: 25.8, y: 56.4, switchKey: 'uhfFunc', cycle: ['OFF', 'MAIN', 'BOTH'], cbMap: SWITCH_CALLBACKS.uhfFunc },
  { id: 'uhf_mode', kind: 'rotary', label: 'UHF MODE', x: 31.2, y: 56.4, switchKey: 'uhfMode', cycle: ['MNL', 'PRESET', 'GRD'], cbMap: SWITCH_CALLBACKS.uhfMode },
  { id: 'air_refuel', kind: 'toggle', label: 'A/R DOOR', x: 16.7, y: 73.1, switchKey: 'airRefuel', cycle: ['OPEN', 'CLOSE'], cbMap: SWITCH_CALLBACKS.airRefuel },
  { id: 'eng_feed', kind: 'rotary', label: 'ENG FEED', x: 16.8, y: 75.2, switchKey: 'engFeed', cycle: ['OFF', 'NORM', 'AFT', 'FWD'], cbMap: SWITCH_CALLBACKS.engFeed },
  { id: 'master_fuel', kind: 'guard', label: 'M-FUEL', x: 16.5, y: 79.3, switchKey: 'masterFuel', guardKey: 'masterFuel', cycle: ['ON', 'OFF'], cbMap: SWITCH_CALLBACKS.masterFuel },
  { id: 'iff_ci', kind: 'rotary', label: 'C&I', x: 20.1, y: 73.6, switchKey: 'iffCI', cycle: ['BACKUP', 'UFC'], cbMap: SWITCH_CALLBACKS.iffCI },
  { id: 'iff_master', kind: 'rotary', label: 'IFF', x: 20.4, y: 78.6, switchKey: 'iffMaster', cycle: ['OFF', 'STBY', 'LOW', 'NORM', 'EMER'], cbMap: SWITCH_CALLBACKS.iffMaster },
  { id: 'ext_fus', kind: 'toggle', label: 'FUS LTS', x: 26.9, y: 73.4, switchKey: 'extFuselage', cycle: ['BRT', 'OFF', 'DIM'], cbMap: SWITCH_CALLBACKS.extFuselage },
  { id: 'ext_wt', kind: 'toggle', label: 'WING/TAIL', x: 26.9, y: 75.2, switchKey: 'extWingTail', cycle: ['BRT', 'OFF', 'DIM'], cbMap: SWITCH_CALLBACKS.extWingTail },
  { id: 'ext_pos', kind: 'toggle', label: 'FLASH', x: 26.9, y: 77.2, switchKey: 'extPos', cycle: ['FLASH', 'STEADY'], cbMap: SWITCH_CALLBACKS.extPos },
  { id: 'ext_ac', kind: 'toggle', label: 'ANTI-COL', x: 26.9, y: 79.0, switchKey: 'extAntiColl', cycle: ['1', 'OFF'], cbMap: SWITCH_CALLBACKS.extAntiColl },
  { id: 'ext_mst', kind: 'rotary', label: 'EXT MST', x: 29.8, y: 76.2, switchKey: 'extMaster', cycle: ['OFF', 'COVERT', 'NORM'], cbMap: SWITCH_CALLBACKS.extMaster },
  { id: 'flcs_test', kind: 'toggle', label: 'FLCS TST', x: 19.7, y: 90.0, switchKey: 'flcsPwrTest', cycle: ['TEST', 'NORM', 'MAINT'], cbMap: SWITCH_CALLBACKS.flcsPwrTest },
  { id: 'mal_test', kind: 'push', label: 'MAL LTS', x: 15.4, y: 90.0, cb: 'SimMalIndLights' },
  { id: 'epu_test', kind: 'push', label: 'EPU TEST', x: 18.0, y: 91.6, cb: 'SimEpuGenTest' },

  // ======================== RIGHT CONSOLE ========================
  { id: 'l_hdpt', kind: 'toggle', label: 'L HDPT', x: 74.6, y: 51.6, switchKey: 'leftHdpt', cycle: ['ON', 'OFF'], cbMap: SWITCH_CALLBACKS.leftHdpt },
  { id: 'r_hdpt', kind: 'toggle', label: 'R HDPT', x: 76.3, y: 51.6, switchKey: 'rightHdpt', cycle: ['ON', 'OFF'], cbMap: SWITCH_CALLBACKS.rightHdpt },
  { id: 'fcr_pwr', kind: 'toggle', label: 'FCR', x: 78.1, y: 51.6, switchKey: 'fcrPwr', cycle: ['ON', 'OFF'], cbMap: SWITCH_CALLBACKS.fcrPwr },
  { id: 'rdr_alt', kind: 'toggle', label: 'RDR ALT', x: 80.1, y: 51.6, switchKey: 'rdrAlt', cycle: ['RDR_ALT', 'STBY', 'OFF'], cbMap: SWITCH_CALLBACKS.rdrAlt },
  { id: 'hud_sc', kind: 'toggle', label: 'SCALES', x: 74.6, y: 54.0, switchKey: 'hudScales', cycle: ['VV_VAH', 'VAH', 'OFF'], cbMap: SWITCH_CALLBACKS.hudScales },
  { id: 'hud_fpm', kind: 'toggle', label: 'FPM', x: 76.4, y: 54.0, switchKey: 'hudFpm', cycle: ['ATT_FPM', 'FPM', 'OFF'], cbMap: SWITCH_CALLBACKS.hudFpm },
  { id: 'hud_ded', kind: 'toggle', label: 'DED', x: 78.3, y: 54.0, switchKey: 'hudDedData', cycle: ['DED', 'PFL', 'OFF'], cbMap: SWITCH_CALLBACKS.hudDedData },
  { id: 'hud_ret', kind: 'toggle', label: 'RETICLE', x: 80.2, y: 54.0, switchKey: 'hudDeprRet', cycle: ['STBY', 'PRI', 'OFF'], cbMap: SWITCH_CALLBACKS.hudDeprRet },
  { id: 'hud_vel', kind: 'toggle', label: 'VEL', x: 74.5, y: 56.6, switchKey: 'hudVelocity', cycle: ['CAS', 'TAS', 'GND'], cbMap: SWITCH_CALLBACKS.hudVelocity },
  { id: 'hud_alt', kind: 'toggle', label: 'ALT', x: 76.4, y: 56.6, switchKey: 'hudAlt', cycle: ['RADAR', 'BARO', 'AUTO'], cbMap: SWITCH_CALLBACKS.hudAlt },
  { id: 'hud_brt', kind: 'toggle', label: 'HUD BRT', x: 78.3, y: 56.6, switchKey: 'hudBrt', cycle: ['DAY', 'AUTO', 'NIGHT'], cbMap: SWITCH_CALLBACKS.hudBrt },
  { id: 'int_lt', kind: 'rotary', label: 'INST LT', x: 77.6, y: 59.0, cb: 'SimInstrumentLight' },
  { id: 'mal_r', kind: 'toggle', label: 'MAL LTS', x: 80.2, y: 61.5, switchKey: 'malIndLts', cycle: ['BRT', 'DIM', 'TEST'], cbMap: SWITCH_CALLBACKS.malIndLts },
  { id: 'air_src', kind: 'rotary', label: 'AIR SRC', x: 79.8, y: 65.5, switchKey: 'airSource', cycle: ['OFF', 'NORM', 'DUMP', 'RAM'], cbMap: SWITCH_CALLBACKS.airSource },
  { id: 'av_mmc', kind: 'toggle', label: 'MMC', x: 82.1, y: 79.3, switchKey: 'avMmc', cycle: ['ON', 'OFF'], cbMap: SWITCH_CALLBACKS.avMmc },
  { id: 'av_st', kind: 'toggle', label: 'ST STA', x: 82.1, y: 80.7, switchKey: 'avStSta', cycle: ['ON', 'OFF'], cbMap: SWITCH_CALLBACKS.avStSta },
  { id: 'av_mfd', kind: 'toggle', label: 'MFD', x: 82.1, y: 82.2, switchKey: 'avMfd', cycle: ['ON', 'OFF'], cbMap: SWITCH_CALLBACKS.avMfd },
  { id: 'av_ufc', kind: 'toggle', label: 'UFC', x: 82.1, y: 83.6, switchKey: 'avUfc', cycle: ['ON', 'OFF'], cbMap: SWITCH_CALLBACKS.avUfc },
  { id: 'ins_knob', kind: 'rotary', label: 'INS', x: 78.9, y: 80.2, switchKey: 'insKnob', cycle: ['OFF', 'STOR_HDG', 'NORM', 'NAV', 'IN_FLT'], cbMap: SWITCH_CALLBACKS.insKnob },
  { id: 'av_gps', kind: 'toggle', label: 'GPS', x: 78.9, y: 82.6, switchKey: 'avGps', cycle: ['ON', 'OFF'], cbMap: SWITCH_CALLBACKS.avGps },
  { id: 'av_dl', kind: 'toggle', label: 'DL', x: 78.9, y: 83.8, switchKey: 'avDl', cycle: ['ON', 'OFF'], cbMap: SWITCH_CALLBACKS.avDl },
  { id: 'av_map', kind: 'toggle', label: 'MAP', x: 78.9, y: 85.0, switchKey: 'avMap', cycle: ['ON', 'OFF'], cbMap: SWITCH_CALLBACKS.avMap },
  { id: 'oxy_sup', kind: 'toggle', label: 'OXY', x: 82.5, y: 92.5, switchKey: 'oxySupply', cycle: ['ON', 'OFF'], cbMap: SWITCH_CALLBACKS.oxySupply },
];

// Camera Presets: target center (cx%, cy%) + relative zoom multiplier (1.0 = full cockpit fit)
const CAMERA_PRESETS = [
  { id: 'overview', label: 'FULL COCKPIT', cx: 50, cy: 50, relZoom: 1.0 },
  { id: 'front', label: 'FRONT / MISC', cx: 44, cy: 22.5, relZoom: 3.1 },
  { id: 'left_aux', label: 'GEAR & CMDS', cx: 26.2, cy: 38.5, relZoom: 4.1 },
  { id: 'left_fwd', label: 'LEFT: THROTTLE / ELEC / JFS', cx: 19.2, cy: 61.5, relZoom: 3.35 },
  { id: 'left_aft', label: 'LEFT: CANOPY / FUEL / IFF / LTS', cx: 19.2, cy: 78.5, relZoom: 3.35 },
  { id: 'right_fwd', label: 'RIGHT: SNSR / HUD / ECS', cx: 77.2, cy: 57.5, relZoom: 4.0 },
  { id: 'right_aft', label: 'RIGHT: AVIONICS / INS', cx: 79.5, cy: 83.5, relZoom: 4.1 },
  { id: 'right_aux', label: 'CAUTION & GAUGES', cx: 73.5, cy: 38.5, relZoom: 3.9 },
];

// Clean overview zone rectangles visible ONLY when zoomed out (< 2.2x)
const OVERVIEW_ZONES = [
  { preset: 'front', label: 'FRONT & MISC', x: 28, y: 9, w: 44, h: 29 },
  { preset: 'left_aux', label: 'GEAR & CMDS', x: 15, y: 30, w: 20, h: 19 },
  { preset: 'left_fwd', label: 'LEFT CONSOLE (ELEC / UHF)', x: 13, y: 50, w: 22, h: 21 },
  { preset: 'left_aft', label: 'LEFT CONSOLE (FUEL / IFF / LTS)', x: 12, y: 71, w: 23, h: 24 },
  { preset: 'right_aux', label: 'CAUTION & GAUGES', x: 66, y: 30, w: 18, h: 19 },
  { preset: 'right_fwd', label: 'RIGHT CONSOLE (SNSR / HUD / ECS)', x: 66, y: 50, w: 21, h: 22 },
  { preset: 'right_aft', label: 'RIGHT CONSOLE (AVIONICS / INS)', x: 66, y: 72, w: 22, h: 24 },
];

export function createPhotoCockpitView(initialPreset = 'overview', showToast) {
  const root = el('div', 'hd-cockpit-shell');

  let activePreset = initialPreset || 'overview';
  let forceShowControls = false;
  const updaters = [];

  // Transform state: cam.scale is actual CSS scale applied to 2110x2385 world;
  // fitScale maps WORLD_W x WORLD_H to fit the viewport (relZoom = cam.scale / fitScale).
  let fitScale = 0.28;
  const cam = { x: 0, y: 0, scale: 0.28 };

  const stage = el('div', 'hd-cockpit-stage');
  const topFloat = el('div', 'map-float-top');
  const presetGrp = el('div', 'glass-pill-group');
  const presetBtns = {};

  CAMERA_PRESETS.forEach((pr) => {
    const b = el('button', `glass-btn${pr.id === activePreset ? ' active' : ''}`, pr.label);
    b.type = 'button';
    b.addEventListener('click', () => jumpToPreset(pr.id, true));
    presetBtns[pr.id] = b;
    presetGrp.appendChild(b);
  });

  const rightGrp = el('div', 'glass-pill-group');
  const zoomBadge = el('span', 'mono', '1.0×');
  zoomBadge.style.fontSize = '11px';
  zoomBadge.style.padding = '0 6px';
  zoomBadge.style.color = 'var(--status-amber)';

  const btnAlwaysShow = el('button', 'glass-btn', 'AUTO LOD');
  btnAlwaysShow.type = 'button';
  btnAlwaysShow.title = 'Toggle Zoom-Adaptive Controls (>= 2.2x) vs Always Visible';
  btnAlwaysShow.addEventListener('click', () => {
    forceShowControls = !forceShowControls;
    btnAlwaysShow.textContent = forceShowControls ? 'SWITCHES: ALL' : 'AUTO LOD';
    btnAlwaysShow.classList.toggle('active', forceShowControls);
    syncLodState();
  });

  rightGrp.appendChild(zoomBadge);
  rightGrp.appendChild(btnAlwaysShow);
  topFloat.appendChild(presetGrp);
  topFloat.appendChild(rightGrp);
  stage.appendChild(topFloat);

  const hudPill = el('div', 'map-legend-overlay', 'PINCH TO ZOOM (≥2.2×) OR TAP ANY PANEL TO REVEAL 1:1 3D SWITCHES');
  hudPill.style.fontSize = '11px';
  hudPill.style.padding = '6px 10px';
  stage.appendChild(hudPill);

  const zoomTools = el('div', 'map-float-right-tools');
  const mkZ = (txt, title, fn) => {
    const b = el('button', 'map-tool-sq', txt);
    b.type = 'button';
    b.title = title;
    b.addEventListener('click', fn);
    return b;
  };
  zoomTools.appendChild(mkZ('+', 'Zoom In', () => zoomAround(cam.scale * 1.4, 0, 0, true)));
  zoomTools.appendChild(mkZ('−', 'Zoom Out', () => zoomAround(cam.scale / 1.4, 0, 0, true)));
  zoomTools.appendChild(mkZ('⤢', 'Full Cockpit Overview', () => jumpToPreset('overview', true)));
  stage.appendChild(zoomTools);

  // Fixed High-DPI World Container (2110x2385 CSS px backed by 4220x4771 WebP -> Razor-Sharp!)
  const world = el('div', 'hd-cockpit-world');
  world.style.width = `${WORLD_W}px`;
  world.style.height = `${WORLD_H}px`;

  const img = document.createElement('img');
  img.src = './assets/cockpit/f16_full_uhd.webp';
  img.alt = 'F-16C Block 50/52 Ultra-HD Cockpit Diagram';
  img.className = 'hd-cockpit-img';
  img.decoding = 'async';
  img.draggable = false;
  world.appendChild(img);

  // 1. Overview Clickable Zone Layer (shown ONLY when zoomed out < 2.2x)
  const zonesLayer = el('div', 'hd-zones-layer');
  OVERVIEW_ZONES.forEach((z) => {
    const zb = el('button', 'hd-zone-box');
    zb.type = 'button';
    zb.style.left = `${z.x}%`;
    zb.style.top = `${z.y}%`;
    zb.style.width = `${z.w}%`;
    zb.style.height = `${z.h}%`;
    zb.appendChild(el('span', 'hd-zone-label', z.label));
    zb.addEventListener('click', (e) => {
      e.stopPropagation();
      if (wasDragging) return;
      jumpToPreset(z.preset, true);
    });
    zonesLayer.appendChild(zb);
  });
  world.appendChild(zonesLayer);

  // 2. Always-Visible Live BMS LEDs (Gear 3-Green, Chaff/Flare, 28 Caution Lamps)
  const liveLayer = el('div', 'hd-live-layer');

  const gN = el('span', 'hd-led-dot', 'N'); gN.style.left = '29.1%'; gN.style.top = '31.1%';
  const gL = el('span', 'hd-led-dot', 'L'); gL.style.left = '27.9%'; gL.style.top = '32.7%';
  const gR = el('span', 'hd-led-dot', 'R'); gR.style.left = '30.1%'; gR.style.top = '32.7%';
  liveLayer.appendChild(gN); liveLayer.appendChild(gL); liveLayer.appendChild(gR);

  const chLed = el('span', 'hd-mini-dig mono', '60'); chLed.style.left = '28.9%'; chLed.style.top = '41.0%';
  const flLed = el('span', 'hd-mini-dig mono', '30'); flLed.style.left = '30.3%'; flLed.style.top = '41.0%';
  liveLayer.appendChild(chLed); liveLayer.appendChild(flLed);

  const cautGrid = el('div', 'hd-caution-grid');
  const cautKeys = [
    'flcsFault', 'engFault', 'avFault', 'seatNotArmed',
    'elecSys', 'sec', 'equipHot', 'nwsFail',
    'probeHeat', 'fuelOilHot', 'radarAlt', 'antiSkid',
    'cadc', 'inletIcing', 'iff', 'hook',
    'storesConfig', 'overheat', 'nuclear', 'oxyLow',
    'atfNotEng', 'eec', 'buc', 'cabinPress',
    'fwdFuelLow', 'aftFuelLow', 'canopyOpen', 'obogs',
  ];
  const cautCells = cautKeys.map((k) => {
    const cell = el('span', 'hd-caut-dot');
    cautGrid.appendChild(cell);
    return { k, cell };
  });
  liveLayer.appendChild(cautGrid);
  world.appendChild(liveLayer);

  updaters.push((state) => {
    const t = state.telemetry;
    gN.classList.toggle('lit', !!t.gearNose || !!t.lampTestActive);
    gL.classList.toggle('lit', !!t.gearLeft || !!t.lampTestActive);
    gR.classList.toggle('lit', !!t.gearRight || !!t.lampTestActive);
    chLed.textContent = String(t.chaffCount ?? 60).padStart(2, '0');
    flLed.textContent = String(t.flareCount ?? 30).padStart(2, '0');
    const liveMap = state.liveCautions || {};
    cautCells.forEach(({ k, cell }) => {
      cell.classList.toggle('lit', !!t.lampTestActive || !!liveMap[k] || !!t[k]);
    });
  });

  // 3. Zoom-Adaptive 1:1 Physical 3D Hardware Controls Layer (Reveals >= 2.2x)
  const controlsLayer = el('div', 'hd-controls-layer');
  COCKPIT_CONTROLS.forEach((ctrl) => {
    controlsLayer.appendChild(buildOverlayControl(ctrl));
  });
  world.appendChild(controlsLayer);

  stage.appendChild(world);
  root.appendChild(stage);

  function buildOverlayControl(ctrl) {
    if (ctrl.kind === 'canopy_rocker') {
      const box = el('div', 'hd-ctrl hd-canopy-rocker');
      box.style.left = `${ctrl.x}%`;
      box.style.top = `${ctrl.y}%`;
      box.title = 'Hold ▲ OPEN or ▼ CLOSE until canopy finishes moving';

      const btnOpen = el('button', 'hd-canopy-half hd-canopy-open mono', '▲ OPEN');
      btnOpen.type = 'button';
      const statusBadge = el('span', 'hd-canopy-status mono', 'CANOPY');
      const btnClose = el('button', 'hd-canopy-half hd-canopy-close mono', '▼ CLOSE');
      btnClose.type = 'button';

      const wireHold = (btn, cbName, activeText) => {
        let holding = false;
        const startHold = (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (holding) return;
          holding = true;
          btn.setPointerCapture?.(e.pointerId);
          btn.classList.add('holding');
          store.holdCallbackStart(cbName);
          hudPill.textContent = `CANOPY: ${activeText} (RELEASE TO STOP)`;
        };
        const endHold = (e) => {
          if (!holding) return;
          e.stopPropagation();
          holding = false;
          btn.classList.remove('holding');
          store.holdCallbackStop(cbName);
          hudPill.textContent = 'CANOPY SWITCH RELEASED';
        };
        btn.addEventListener('pointerdown', startHold);
        btn.addEventListener('pointerup', endHold);
        btn.addEventListener('pointercancel', endHold);
        btn.addEventListener('lostpointercapture', endHold);
        btn.addEventListener('contextmenu', (e) => e.preventDefault());
      };

      wireHold(btnOpen, ctrl.openCb, 'HOLDING OPEN ▲');
      wireHold(btnClose, ctrl.closeCb, 'HOLDING CLOSE ▼');

      box.appendChild(btnOpen);
      box.appendChild(statusBadge);
      box.appendChild(btnClose);

      updaters.push((state) => {
        const isOpen = !!state.telemetry.canopyOpen;
        box.classList.toggle('canopy-open', isOpen);
        statusBadge.textContent = isOpen ? 'OPEN' : 'CLOSED';
      });
      return box;
    }

    const wrap = el('button', `hd-ctrl hd-ctrl-${ctrl.kind}`);
    wrap.type = 'button';
    wrap.style.left = `${ctrl.x}%`;
    wrap.style.top = `${ctrl.y}%`;
    wrap.title = ctrl.label;

    let innerVisual = null;
    let statePill = null;

    if (ctrl.kind === 'toggle' || ctrl.kind === 'guard') {
      const well = el('span', 'hd-bat-well');
      if (ctrl.kind === 'guard') {
        well.appendChild(el('span', 'hd-guard-flap', 'G'));
      }
      well.appendChild(el('span', 'hd-bat-nut'));
      well.appendChild(el('span', 'hd-bat-shaft'));
      well.appendChild(el('span', 'hd-bat-led'));
      wrap.appendChild(well);
      innerVisual = well;
    } else if (ctrl.kind === 'rotary') {
      const knob = el('span', 'hd-rotary-dial');
      knob.appendChild(el('span', 'hd-rotary-needle'));
      wrap.appendChild(knob);
      innerVisual = knob;
    } else if (ctrl.kind === 'gear') {
      const gTrack = el('span', 'hd-gear-track');
      gTrack.appendChild(el('span', 'hd-gear-wheel', 'DN'));
      wrap.appendChild(gTrack);
      innerVisual = gTrack;
    } else if (ctrl.kind === 'throttle_idle') {
      const detent = el('span', 'hd-throttle-detent');
      const dTitle = el('span', 'hd-detent-title mono', 'IDLE DETENT');
      const dRpm = el('span', 'hd-detent-rpm mono', 'RPM 0%');
      detent.appendChild(dTitle);
      detent.appendChild(dRpm);
      wrap.appendChild(detent);
      innerVisual = detent;
    } else {
      const pbtn = el('span', `hd-push-cap${ctrl.tone === 'red' ? ' red' : ''}`, ctrl.kind === 'lamp_btn' ? 'M-CAUT' : ctrl.label.slice(0, 6));
      wrap.appendChild(pbtn);
      innerVisual = pbtn;
    }

    // Crisp micro state value pill ONLY for stateful switches/rotaries (never blocks painted stencil above!)
    if (ctrl.switchKey && ctrl.cycle) {
      statePill = el('span', 'hd-ctrl-tag mono', '');
      wrap.appendChild(statePill);
    }

    wrap.addEventListener('click', (e) => {
      e.stopPropagation();
      if (wasDragging) return;

      if (ctrl.kind === 'guard' && ctrl.guardKey && !store.state.guards[ctrl.guardKey]) {
        store.toggleGuard(ctrl.guardKey);
        hudPill.textContent = `${ctrl.label}: GUARD OPEN — TAP AGAIN TO FLIP`;
        showToast?.(`${ctrl.label}: Guard lifted`);
        return;
      }

      if (ctrl.switchKey && ctrl.cycle) {
        const cur = store.state.switches[ctrl.switchKey];
        const idx = ctrl.cycle.indexOf(cur);
        const next = ctrl.cycle[(idx + 1) % ctrl.cycle.length];
        const cbName = ctrl.cbMap ? ctrl.cbMap[next] : ctrl.cb;
        store.setSwitch(ctrl.switchKey, next, cbName, ctrl.kind === 'rotary' ? 'rotary' : ctrl.kind === 'gear' ? 'guard' : 'toggle');
        hudPill.textContent = `${ctrl.label} → ${next}`;
        showToast?.(`${ctrl.label} → ${next}`);
      } else if (ctrl.cb) {
        store.dispatchCallback(ctrl.cb, ctrl.kind === 'rotary' ? 'rotary' : 'key');
        hudPill.textContent = `DISPATCHED: ${ctrl.label}`;
        showToast?.(`${ctrl.label}`);
      }
    });

    updaters.push((state) => {
      if (ctrl.switchKey && ctrl.cycle) {
        const val = state.switches[ctrl.switchKey];
        const idx = Math.max(0, ctrl.cycle.indexOf(val));
        const isOff = val === 'OFF' || val === 'CLOSE';
        if (statePill) statePill.textContent = val;
        wrap.classList.toggle('state-on', !isOff);
        wrap.classList.toggle('state-off', isOff);

        if (ctrl.kind === 'toggle' || ctrl.kind === 'guard') {
          const pos = ctrl.cycle.length === 2 ? (idx === 0 ? 'up' : 'dn') : idx === 0 ? 'up' : idx === ctrl.cycle.length - 1 ? 'dn' : 'mid';
          innerVisual.dataset.pos = pos;
          if (ctrl.kind === 'guard' && ctrl.guardKey) {
            innerVisual.classList.toggle('guard-open', !!state.guards[ctrl.guardKey]);
          }
        } else if (ctrl.kind === 'rotary') {
          const deg = ctrl.cycle.length > 1 ? -110 + (idx / (ctrl.cycle.length - 1)) * 220 : 0;
          innerVisual.style.transform = `rotate(${deg}deg)`;
        } else if (ctrl.kind === 'gear') {
          const isDn = val === 'DN';
          innerVisual.classList.toggle('gear-up', !isDn);
          const wheel = innerVisual.querySelector('.hd-gear-wheel');
          if (wheel) wheel.textContent = isDn ? 'DN' : 'UP';
        }
      } else if (ctrl.kind === 'throttle_idle') {
        const rpm = Math.round(state.telemetry.rpm || 0);
        const rpmEl = innerVisual.querySelector('.hd-detent-rpm');
        const readyLightOff = rpm >= 18 && rpm <= 55;
        const running = rpm > 55;
        innerVisual.classList.toggle('ready', readyLightOff);
        innerVisual.classList.toggle('running', running);
        if (rpmEl) {
          rpmEl.textContent = readyLightOff
            ? `RPM ${rpm}% · CLICK!`
            : running
              ? `IDLE · ${rpm}%`
              : `CUTOFF · ${rpm}%`;
        }
      } else if (ctrl.liveLit) {
        wrap.classList.toggle('state-alert', !!ctrl.liveLit(state));
      }
    });

    return wrap;
  }

  // ======================== HI-DPI CAMERA, PINCH-ZOOM & LOD ENGINE ========================
  function computeFitScale() {
    const sw = stage.clientWidth || 960;
    const sh = stage.clientHeight || 640;
    fitScale = Math.min((sw * 0.95) / WORLD_W, (sh * 0.96) / WORLD_H);
    return fitScale;
  }

  function currentRelZoom() {
    return fitScale > 0 ? cam.scale / fitScale : 1.0;
  }

  let crispTimer = null;
  function applyTransform(animate = false) {
    world.style.transition = animate ? 'transform 260ms cubic-bezier(0.2, 0.85, 0.25, 1)' : 'none';
    world.style.transform = `translate3d(${cam.x.toFixed(1)}px, ${cam.y.toFixed(1)}px, 0) scale(${cam.scale.toFixed(5)})`;
    const rz = currentRelZoom();
    zoomBadge.textContent = `${rz.toFixed(1)}×`;
    syncLodState();

    // Release will-change shortly after zoom settles so mobile Chrome re-rasterizes at crisp 4K detail!
    world.style.willChange = 'transform';
    clearTimeout(crispTimer);
    crispTimer = setTimeout(() => {
      world.style.willChange = 'auto';
    }, animate ? 320 : 180);
  }

  function syncLodState() {
    const showControls = forceShowControls || currentRelZoom() >= LOD_THRESHOLD;
    controlsLayer.classList.toggle('visible', showControls);
    zonesLayer.classList.toggle('hidden-zones', showControls);
  }

  // Focal-point zoom around (fx, fy) offset relative to stage center
  function zoomAround(nextAbsScale, fx = 0, fy = 0, animate = false) {
    const minAbs = fitScale * 0.85;
    const maxAbs = fitScale * 9.0;
    const clamped = Math.max(minAbs, Math.min(maxAbs, nextAbsScale));
    const ratio = clamped / cam.scale;
    cam.x = fx + (cam.x - fx) * ratio;
    cam.y = fy + (cam.y - fy) * ratio;
    cam.scale = clamped;
    applyTransform(animate);
  }

  function jumpToPreset(presetId, animate = true) {
    const pr = CAMERA_PRESETS.find((p) => p.id === presetId) || CAMERA_PRESETS[0];
    activePreset = pr.id;
    Object.entries(presetBtns).forEach(([k, b]) => b.classList.toggle('active', k === activePreset));
    computeFitScale();
    cam.scale = fitScale * pr.relZoom;
    cam.x = (0.5 - pr.cx / 100) * WORLD_W * cam.scale;
    cam.y = (0.5 - pr.cy / 100) * WORLD_H * cam.scale;
    applyTransform(animate);
    hudPill.textContent =
      pr.id === 'overview'
        ? 'PINCH TO ZOOM (≥2.2×) OR TAP ANY PANEL TO REVEAL 1:1 3D SWITCHES'
        : `${pr.label} — TAP 1:1 SWITCHES TO FLIP · PINCH UP TO 9× FOR FULL DETAIL`;
  }

  // Multi-touch Focal-Point Pinch-to-Zoom + Pan + Double-Tap
  const pointers = new Map();
  let lastPinchDist = null;
  let lastPinchMid = null;
  let lastDragPt = null;
  let wasDragging = false;
  let lastTapTime = 0;

  function stageCenterOffset(clientX, clientY) {
    const rect = stage.getBoundingClientRect();
    return {
      fx: clientX - (rect.left + rect.width / 2),
      fy: clientY - (rect.top + rect.height / 2),
    };
  }

  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.map-float-top, .map-float-right-tools, .hd-canopy-rocker')) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    wasDragging = false;
    if (pointers.size === 1) {
      lastDragPt = { x: e.clientX, y: e.clientY };
      lastPinchDist = null;
      lastPinchMid = null;

      // Double-tap on empty background zooms in to 3.8x (or back out if zoomed)
      if (!e.target.closest('.hd-ctrl')) {
        const now = performance.now();
        if (now - lastTapTime < 280) {
          lastTapTime = 0;
          const { fx, fy } = stageCenterOffset(e.clientX, e.clientY);
          if (currentRelZoom() < 2.2) {
            zoomAround(fitScale * 3.8, fx, fy, true);
          } else {
            jumpToPreset('overview', true);
          }
          return;
        }
        lastTapTime = now;
      }
    } else if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      lastPinchMid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
    }
  });

  stage.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 1 && lastDragPt) {
      const dx = e.clientX - lastDragPt.x;
      const dy = e.clientY - lastDragPt.y;
      if (Math.hypot(dx, dy) > 4) wasDragging = true;
      cam.x += dx;
      cam.y += dy;
      lastDragPt = { x: e.clientX, y: e.clientY };
      applyTransform(false);
    } else if (pointers.size === 2) {
      wasDragging = true;
      const pts = Array.from(pointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      if (lastPinchMid) {
        cam.x += mid.x - lastPinchMid.x;
        cam.y += mid.y - lastPinchMid.y;
      }
      if (lastPinchDist && dist > 12) {
        const { fx, fy } = stageCenterOffset(mid.x, mid.y);
        zoomAround(cam.scale * (dist / lastPinchDist), fx, fy, false);
      } else {
        applyTransform(false);
      }
      lastPinchDist = dist;
      lastPinchMid = mid;
    }
  });

  const endPtr = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) {
      lastPinchDist = null;
      lastPinchMid = null;
    }
    if (pointers.size === 1) {
      const only = Array.from(pointers.values())[0];
      lastDragPt = { x: only.x, y: only.y };
    } else {
      lastDragPt = null;
    }
    setTimeout(() => { wasDragging = false; }, 70);
  };
  stage.addEventListener('pointerup', endPtr);
  stage.addEventListener('pointercancel', endPtr);

  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    const { fx, fy } = stageCenterOffset(e.clientX, e.clientY);
    zoomAround(cam.scale * (e.deltaY < 0 ? 1.22 : 1 / 1.22), fx, fy, false);
  }, { passive: false });

  const onResize = () => {
    const prevRel = currentRelZoom();
    const prevFit = fitScale;
    computeFitScale();
    const scaleAdj = fitScale / (prevFit || fitScale);
    cam.x *= scaleAdj;
    cam.y *= scaleAdj;
    cam.scale = fitScale * prevRel;
    applyTransform(false);
  };
  window.addEventListener('resize', onResize);

  function update(state) {
    updaters.forEach((fn) => fn(state));
  }

  requestAnimationFrame(() => {
    jumpToPreset(activePreset, false);
    update(store.state);
  });

  return { element: root, update };
}
