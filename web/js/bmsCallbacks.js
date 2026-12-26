// ============================================================================
// ViperPad 4.37 — Authentic Falcon BMS 4.37.8 Callback Registry
// Verified verbatim against Falcon BMS 4.37 User\Config\BMS - Auto.key
// ============================================================================

export const ICP_CALLBACKS = {
  COM1: 'SimICPCom1',
  COM2: 'SimICPCom2',
  IFF: 'SimICPIFF',
  LIST: 'SimICPLIST',
  AA: 'SimICPAA',
  AG: 'SimICPAG',
  AG_TRUE: 'SimICPAG',
  KEY_1: 'SimICPTILS',
  KEY_2: 'SimICPALOW',
  KEY_3: 'SimICPTHREE',
  KEY_4: 'SimICPStpt',
  KEY_5: 'SimICPCrus',
  KEY_6: 'SimICPSIX',
  KEY_7: 'SimICPMark',
  KEY_8: 'SimICPEIGHT',
  KEY_9: 'SimICPNINE',
  KEY_0: 'SimICPZERO',
  RCL: 'SimICPCLEAR',
  ENTR: 'SimICPEnter',
  INC: 'SimICPNext',
  DEC: 'SimICPPrevious',
  DCS_UP: 'SimICPDEDUP',
  DCS_DN: 'SimICPDEDDOWN',
  DCS_RTN: 'SimICPResetDED',
  DCS_SEQ: 'SimICPDEDSEQ',
  DRIFT_CO: 'SimDriftCOOn',
  DRIFT_NORM: 'SimDriftCOOff',
  WARN_RESET: 'SimWarnReset',
  WX: 'SimSetWX',
  SYM_UP: 'SimSymWheelUp',
  SYM_DN: 'SimSymWheelDn',
  RET_UP: 'SimRetUp',
  RET_DN: 'SimRetDn',
  BRT_UP: 'SimBrtWheelUp',
  BRT_DN: 'SimBrtWheelDn',
  CONT_UP: 'SimFlirLevelUp',
  CONT_DN: 'SimFlirLevelDown',
};

export function mfdOsbCallback(side, osbNum) {
  const suffix = side === 'L' ? 'L' : 'R';
  return `SimCBEOSB_${osbNum}${suffix}`;
}

export function mfdRockerCallback(side, kind, dir) {
  const s = side === 'L' ? 'L' : 'R';
  const map = {
    GAIN: dir > 0 ? 'SimRadarGainUp' : 'SimRadarGainDown',
    SYM: dir > 0 ? `SimCBEOSB_BRTUP_${s}` : `SimCBEOSB_BRTDOWN_${s}`,
    CON: dir > 0 ? `SimCBEOSB_BRTUP_${s}` : `SimCBEOSB_BRTDOWN_${s}`,
    BRT: dir > 0 ? `SimCBEOSB_BRTUP_${s}` : `SimCBEOSB_BRTDOWN_${s}`,
  };
  return map[kind] || `SimCBEOSB_BRTUP_${s}`;
}

export const RWR_CALLBACKS = {
  HANDOFF: 'SimRWRHandoff',
  LAUNCH: 'SimRWRLaunch',
  MODE: 'SimRWRSetPriority',
  UNKNOWN: 'SimRWRSetUnknowns',
  SYS_TEST: 'SimRWRSysTest',
  TGT_SEP: 'SimRWRSetTargetSep',
  SEARCH: 'SimRWRSetSearch',
  ACT_PWR: 'SimRwrPower',
  ALT_LOW: 'SimRWRSetGroundPriority',
};

export const SWITCH_CALLBACKS = {
  // Left Console — ELEC / Main Power
  mainPower: { MAIN: 'SimMainPowerMain', BATT: 'SimMainPowerBatt', OFF: 'SimMainPowerOff' },
  flcsPwrTest: { TEST: 'SimFlcsPowerTest', NORM: 'SimFlcsPowerTest', MAINT: 'SimFlcsPowerTest' },
  cautionReset: 'SimElecReset',

  // Left Console — EPU
  epu: { ON: 'SimEpuOn', NORM: 'SimEpuAuto', OFF: 'SimEpuOff' },
  epuGenTest: 'SimEpuGenTest',

  // Left Console — Fuel
  engFeed: { OFF: 'SimFuelPumpOff', NORM: 'SimFuelPumpNorm', AFT: 'SimFuelPumpAft', FWD: 'SimFuelPumpFwd' },
  airRefuel: { OPEN: 'SimFuelDoorOpen', CLOSE: 'SimFuelDoorClose' },
  masterFuel: { ON: 'SimMasterFuelOn', OFF: 'SimMasterFuelOff' },
  fuelQtySel: {
    TEST: 'SimFuelSwitchTest',
    NORM: 'SimFuelSwitchNorm',
    RSVR: 'SimFuelSwitchResv',
    INT_WING: 'SimFuelSwitchWingInt',
    EXT_WING: 'SimFuelSwitchWingExt',
    EXT_CTR: 'SimFuelSwitchCenterExt',
  },
  extFuelTrans: { NORM: 'SimFuelTransNorm', WING_FIRST: 'SimFuelTransWing' },

  // Left Console — Engine / JFS / Trim
  jfs: { START_2: 'SimJfsStartDown', OFF: 'SimJfsStartMid', START_1: 'SimJfsStartUp' },
  engCont: { PRI: 'SimEngContPri', SEC: 'SimEngContSec' },
  abReset: 'SimElecReset',
  maxPower: 'SimMPOToggle',
  mpo: { OVRD: 'SimMPOToggle', NORM: 'SimMPOToggle' },

  // Left Console — UHF Backup & IFF
  uhfFunc: { OFF: 'SimBupUhfOff', MAIN: 'SimBupUhfMain', BOTH: 'SimBupUhfBoth', ADF: 'SimBupUhfBoth' },
  uhfMode: { MNL: 'SimBupUhfManual', PRESET: 'SimBupUhfPreset', GRD: 'SimBupUhfGuard' },
  uhfPresetUp: 'SimCycleRadioChannel',
  uhfPresetDn: 'SimCycleRadioChannel',
  uhfTest: 'SimMalIndLights',
  iffMaster: { OFF: 'SimIFFMasterOff', STBY: 'SimIFFMasterStby', LOW: 'SimIFFMasterLow', NORM: 'SimIFFMasterNorm', EMER: 'SimIFFMasterEmerg' },
  iffM4: { HOLD: 'SimIFFCodeSwitchHold', AB: 'SimIFFCodeSwitchHold', ZERO: 'SimIFFCodeSwitchZero' },
  iffCI: { BACKUP: 'SimAuxComBackup', UFC: 'SimAuxComUFC' },
  iffEnable: { M3MS: 'SimIFFEnableM3MS', OFF: 'SimIFFEnableOff', M1M3: 'SimIFFEnableM1M3' },

  // Left Console — Ext Lights
  extAntiColl: { OFF: 'SimExtlAntiColl', '1': 'SimExtlAntiColl', '2': 'SimExtlAntiColl', '3': 'SimExtlAntiColl', '4': 'SimExtlAntiColl', A: 'SimExtlAntiColl', B: 'SimExtlAntiColl', C: 'SimExtlAntiColl' },
  extPos: { FLASH: 'SimLightsFlash', STEADY: 'SimLightsSteady' },
  extWingTail: { BRT: 'SimWingLightUp', OFF: 'SimWingLightMid', DIM: 'SimWingLightDown' },
  extFuselage: { BRT: 'SimFuselageLightUp', OFF: 'SimFuselageLightMid', DIM: 'SimFuselageLightDown' },
  extMaster: { NORM: 'SimExtlMasterNorm', COVERT: 'SimExtlMasterCovertAll', OFF: 'SimExtlMasterOff' },

  // Right Console — Sensor Power
  leftHdpt: { ON: 'SimLeftHptOn', OFF: 'SimLeftHptOff' },
  rightHdpt: { ON: 'SimRightHptOn', OFF: 'SimRightHptOff' },
  fcrPwr: { ON: 'SimFCROn', OFF: 'SimFCROff' },
  rdrAlt: { RDR_ALT: 'SimRALTON', STBY: 'SimRALTSTDBY', OFF: 'SimRALTOFF' },

  // Right Console — Avionics Power & INS (BMS uses FCC for MMC & SMS for ST STA)
  avMmc: { ON: 'SimFCCOn', OFF: 'SimFCCOff' },
  avStSta: { ON: 'SimSMSOn', OFF: 'SimSMSOff' },
  avMfd: { ON: 'SimMFDOn', OFF: 'SimMFDOff' },
  avUfc: { ON: 'SimUFCOn', OFF: 'SimUFCOff' },
  avGps: { ON: 'SimGPSOn', OFF: 'SimGPSOff' },
  avDl: { ON: 'SimDLOn', OFF: 'SimDLOff' },
  avMap: { ON: 'SimMAPOn', OFF: 'SimMAPOff' },
  midsLvt: { ZERO: 'SimDLOff', OFF: 'SimDLOff', ON: 'SimDLOn' },
  insKnob: {
    OFF: 'SimINSOff',
    STOR_HDG: 'SimINSNorm',
    NORM: 'SimINSNorm',
    NAV: 'SimINSNav',
    CAL: 'SimINSNav',
    IN_FLT: 'SimINSInFlt',
    ATT: 'SimINSInFlt',
  },

  // Right Console — HUD Control
  hudScales: { VV_VAH: 'SimScalesVVVAH', VAH: 'SimScalesVAH', OFF: 'SimScalesOff' },
  hudFpm: { ATT_FPM: 'SimPitchLadderATTFPM', FPM: 'SimPitchLadderFPM', OFF: 'SimPitchLadderOff' },
  hudDedData: { DED: 'SimHUDDEDDED', PFL: 'SimHUDDEDPFL', OFF: 'SimHUDDEDOff' },
  hudDeprRet: { STBY: 'SimReticleStby', PRI: 'SimReticlePri', OFF: 'SimReticleOff' },
  hudVelocity: { CAS: 'SimHUDVelocityCAS', TAS: 'SimHUDVelocityTAS', GND: 'SimHUDVelocityGND' },
  hudAlt: { RADAR: 'SimHUDAltRadar', BARO: 'SimHUDAltBaro', AUTO: 'SimHUDAltAuto' },
  hudBrt: { DAY: 'SimHUDBrtDay', AUTO: 'SimHUDBrtAuto', NIGHT: 'SimHUDBrtNight' },

  // Right Console — Interior Lighting & ECS/OBOGS
  malIndLts: { BRT: 'SimMalIndLights', DIM: 'SimMalIndLights', TEST: 'SimMalIndLights' },
  airSource: { OFF: 'SimAirSourceOff', NORM: 'SimAirSourceNorm', DUMP: 'SimAirSourceDump', RAM: 'SimAirSourceRam' },
  oxySupply: { PBG: 'SimOxySupplyOn', ON: 'SimOxySupplyOn', OFF: 'SimOxySupplyOff' },
  oxyDiluter: { '100%': 'SimOxySupplyToggle', NORM: 'SimOxySupplyToggle' },
  oxyEmer: { EMER: 'SimOBOGSBit', NORM: 'SimOBOGSBit', TEST: 'SimOBOGSBit' },

  // Center & Glareshield
  masterCaution: 'ExtinguishMasterCaution',
  fAck: 'SimICPFAck',
  iffIdent: 'SimIFFEnableCycle',
  masterArm: { ARM: 'SimArmMasterArm', OFF: 'SimSafeMasterArm', SIM: 'SimSimMasterArm' },
  laserArm: { ARM: 'SimLaserArmOn', OFF: 'SimLaserArmOff' },
  altRel: 'SimPickle',
  rfSwitch: { NORM: 'SimRFNorm', QUIET: 'SimRFQuiet', SILENT: 'SimRFSilent' },
  ecmPwr: { XMIT: 'SimEcmPowerOn', STBY: 'SimEcmPowerOn', OFF: 'SimEcmPowerOff' },
  apRoll: { HDG_SEL: 'SimLeftAPUp', ATT_HOLD: 'SimLeftAPMid', STRG_SEL: 'SimLeftAPDown' },
  apPitch: { ALT_HOLD: 'SimRightAPUp', OFF: 'SimRightAPMid', ATT_HOLD: 'SimRightAPDown' },

  // CMDS
  cmdsRwr: { ON: 'SimEWSRWROn', OFF: 'SimEWSRWROff' },
  cmdsJmr: { ON: 'SimEWSJammerOn', OFF: 'SimEWSJammerOff' },
  cmdsMws: { ON: 'SimEWSMwsOn', OFF: 'SimEWSMwsOff' },
  cmdsJett: { ON: 'SimEwsJettOn', OFF: 'SimEwsJettOff' },
  cmdsCh: { ON: 'SimEWSChaffOn', OFF: 'SimEWSChaffOff' },
  cmdsFl: { ON: 'SimEWSFlareOn', OFF: 'SimEWSFlareOff' },
  cmdsO1: { ON: 'SimEWSO1On', OFF: 'SimEWSO1Off' },
  cmdsO2: { ON: 'SimEWSO2On', OFF: 'SimEWSO2Off' },
  cmdsPrgm: { BIT: 'SimEWSProgOne', '1': 'SimEWSProgOne', '2': 'SimEWSProgTwo', '3': 'SimEWSProgThree', '4': 'SimEWSProgFour' },
  cmdsMode: { OFF: 'SimEWSModeOff', STBY: 'SimEWSModeStby', MAN: 'SimEWSModeMan', SEMI: 'SimEWSModeSemi', AUTO: 'SimEWSModeAuto', BYP: 'SimEWSModeByp' },
  cmdsDispense: 'SimSlapSwitch',

  // Gear, Hook & Stores
  gear: { UP: 'AFGearUp', DN: 'AFGearDown' },
  hook: { UP: 'SimHookUp', DN: 'SimHookDown' },
  storesConfig: { CAT_I: 'SimCATI', CAT_III: 'SimCATIII' },
  antiSkid: { PARK: 'SimParkingBrakeUp', ANTI_SKID: 'SimParkingBrakeMid', OFF: 'SimParkingBrakeDown' },
  brakesChan: { CHAN_1: 'SimBrakeChannelUp', CHAN_2: 'SimBrakeChannelDown' },
  gndJett: { ENABLE: 'SimGndJettOn', OFF: 'SimGndJettOff' },
  emerJett: 'SimEmergencyJettison',
  ldgLights: { LANDING: 'SimLandingLightUp', OFF: 'SimLandingLightMid', TAXI: 'SimLandingLightDown' },
};

// Bound Toggle / Step-Up / Step-Down fallbacks from BMS - Auto.key
// Used automatically whenever discrete positions are 0XFFFFFFFF in BMS - Auto.key!
export const SWITCH_STEP_FALLBACKS = {
  mainPower: { inc: 'SimMainPowerInc', dec: 'SimMainPowerDec', order: ['OFF', 'BATT', 'MAIN'] },
  engFeed: { inc: 'SimIncFuelPump', dec: 'SimDecFuelPump', order: ['OFF', 'NORM', 'AFT', 'FWD'] },
  fuelQtySel: { inc: 'SimIncFuelSwitch', dec: 'SimDecFuelSwitch', order: ['TEST', 'NORM', 'RSVR', 'INT_WING', 'EXT_WING', 'EXT_CTR'] },
  uhfFunc: { inc: 'SimBupUhfFuncInc', dec: 'SimBupUhfFuncDec', order: ['OFF', 'MAIN', 'BOTH', 'ADF'] },
  uhfMode: { inc: 'SimBupUhfModeInc', dec: 'SimBupUhfModeDec', order: ['MNL', 'PRESET', 'GRD'] },
  iffMaster: { inc: 'SimIFFMasterInc', dec: 'SimIFFMasterDec', order: ['OFF', 'STBY', 'LOW', 'NORM', 'EMER'] },
  rdrAlt: { inc: 'SimRALTUp', dec: 'SimRALTDown', order: ['OFF', 'STBY', 'RDR_ALT'] },
  insKnob: { inc: 'SimINSInc', dec: 'SimINSDec', order: ['OFF', 'STOR_HDG', 'NORM', 'NAV', 'CAL', 'IN_FLT', 'ATT'] },
  airSource: { inc: 'SimIncAirSource', dec: 'SimDecAirSource', order: ['OFF', 'NORM', 'DUMP', 'RAM'] },
  cmdsPrgm: { inc: 'SimEWSProgInc', dec: 'SimEWSProgDec', order: ['BIT', '1', '2', '3', '4'] },
  cmdsMode: { inc: 'SimEWSPGMInc', dec: 'SimEWSPGMDec', order: ['OFF', 'STBY', 'MAN', 'SEMI', 'AUTO', 'BYP'] },
};
