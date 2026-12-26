// ============================================================================
// ViperPad 4.37 — Authentic F-16C Block 50/52 5x25 DED State Machine
// Supports: CNI, COM1, COM2, IFF, LIST, T-ILS, ALOW, STPT, CRUS, TIME,
//           MARK, FIX, A-CAL, BINGO, INS, CMDS, NAV, DLNK + Scratchpad Entry
// ============================================================================

const COLS = 25;

function pad25(str) {
  const s = String(str ?? '');
  return s.length >= COLS ? s.slice(0, COLS) : s.padEnd(COLS, ' ');
}

function makeInvertMask(line, patterns = []) {
  const mask = new Array(COLS).fill(false);
  for (const pat of patterns) {
    if (typeof pat === 'string') {
      const idx = line.indexOf(pat);
      if (idx >= 0) {
        for (let i = idx; i < Math.min(COLS, idx + pat.length); i++) mask[i] = true;
      }
    } else if (pat && typeof pat.start === 'number') {
      for (let i = pat.start; i < Math.min(COLS, pat.end); i++) mask[i] = true;
    }
  }
  return mask;
}

export function createInitialDedState() {
  return {
    page: 'CNI',
    cursorField: 0,
    scratchpad: '',
    uhfPreset: 6,
    uhfFreq: '305.000',
    vhfPreset: 1,
    vhfFreq: '126.200',
    steerpoint: 4,
    stptAuto: false,
    tacanChan: '070X',
    tacanMode: 'T/R',
    ilsFreq: '110.30',
    ilsCrs: '274',
    caraAlow: 500,
    mslFloor: 10000,
    bingoFuel: 2800,
    iffMode1: '21',
    iffMode3: '4521',
    iffMode4: 'A',
    insAlignMin: 8.0,
    insStatus: 'RDY',
    cmdsChaffBingo: 10,
    cmdsFlareBingo: 5,
    cmdsBurstQty: 2,
    cmdsSalvoQty: 3,
    hackRunning: false,
    hackSeconds: 0,
    masterMode: 'NAV', // NAV | A-A | A-G
    driftCO: false,
    wxMode: false,
  };
}

export function handleDedInput(ded, action) {
  const next = { ...ded };

  switch (action) {
    case 'COM1':
      next.page = 'COM1';
      next.cursorField = 0;
      next.scratchpad = '';
      break;
    case 'COM2':
      next.page = 'COM2';
      next.cursorField = 0;
      next.scratchpad = '';
      break;
    case 'IFF':
      next.page = 'IFF';
      next.cursorField = 0;
      next.scratchpad = '';
      break;
    case 'LIST':
      next.page = 'LIST';
      next.cursorField = 0;
      next.scratchpad = '';
      break;
    case 'AA':
      next.masterMode = next.masterMode === 'A-A' ? 'NAV' : 'A-A';
      break;
    case 'AG':
      next.masterMode = next.masterMode === 'A-G' ? 'NAV' : 'A-G';
      break;
    case 'WX':
      next.wxMode = !next.wxMode;
      break;
    case 'DRIFT_CO':
      next.driftCO = true;
      break;
    case 'DRIFT_NORM':
      next.driftCO = false;
      break;
    case 'DCS_RTN':
      next.page = 'CNI';
      next.cursorField = 0;
      next.scratchpad = '';
      break;
    case 'DCS_SEQ':
      if (next.page === 'T-ILS') {
        next.tacanMode = next.tacanMode === 'T/R' ? 'A/A TR' : 'T/R';
      } else if (next.page === 'STPT') {
        next.stptAuto = !next.stptAuto;
      } else if (next.page === 'CNI') {
        next.page = 'DLNK';
      } else if (next.page === 'CMDS') {
        next.page = 'CMDS_PROG';
      } else if (next.page === 'CMDS_PROG') {
        next.page = 'CMDS';
      } else if (next.page === 'LIST') {
        next.page = 'MISC';
      } else if (next.page === 'MISC') {
        next.page = 'LIST';
      }
      break;
    case 'DCS_DN':
      next.cursorField = (next.cursorField + 1) % 3;
      next.scratchpad = '';
      break;
    case 'DCS_UP':
      next.cursorField = (next.cursorField + 2) % 3;
      next.scratchpad = '';
      break;
    case 'INC':
      if (next.page === 'CNI' || next.page === 'STPT') {
        next.steerpoint = next.steerpoint >= 25 ? 1 : next.steerpoint + 1;
      } else if (next.page === 'COM1') {
        next.uhfPreset = next.uhfPreset >= 20 ? 1 : next.uhfPreset + 1;
      } else if (next.page === 'COM2') {
        next.vhfPreset = next.vhfPreset >= 20 ? 1 : next.vhfPreset + 1;
      } else if (next.page === 'BINGO') {
        next.bingoFuel = Math.min(9900, next.bingoFuel + 100);
      } else if (next.page === 'ALOW') {
        next.caraAlow = Math.min(5000, next.caraAlow + 100);
      }
      break;
    case 'DEC':
      if (next.page === 'CNI' || next.page === 'STPT') {
        next.steerpoint = next.steerpoint <= 1 ? 25 : next.steerpoint - 1;
      } else if (next.page === 'COM1') {
        next.uhfPreset = next.uhfPreset <= 1 ? 20 : next.uhfPreset - 1;
      } else if (next.page === 'COM2') {
        next.vhfPreset = next.vhfPreset <= 1 ? 20 : next.vhfPreset - 1;
      } else if (next.page === 'BINGO') {
        next.bingoFuel = Math.max(500, next.bingoFuel - 100);
      } else if (next.page === 'ALOW') {
        next.caraAlow = Math.max(100, next.caraAlow - 100);
      }
      break;
    case 'RCL':
      next.scratchpad = next.scratchpad.length > 0 ? next.scratchpad.slice(0, -1) : '';
      break;
    case 'ENTR':
      commitScratchpad(next);
      break;
    default:
      if (action.startsWith('KEY_')) {
        const digit = action.replace('KEY_', '');
        handleNumericKey(next, digit);
      }
      break;
  }

  return next;
}

function handleNumericKey(ded, digit) {
  // From CNI page, numeric keys jump directly to primary DED pages
  if (ded.page === 'CNI') {
    const map = {
      '1': 'T-ILS',
      '2': 'ALOW',
      '4': 'STPT',
      '5': 'CRUS',
      '6': 'TIME',
      '7': 'MARK',
      '8': 'FIX',
      '9': 'A-CAL',
    };
    if (map[digit]) {
      ded.page = map[digit];
      ded.cursorField = 0;
      ded.scratchpad = '';
      return;
    }
  }

  // From LIST page, numeric keys select sub-pages
  if (ded.page === 'LIST') {
    const listMap = {
      '1': 'DEST',
      '2': 'BINGO',
      '3': 'VIP',
      '4': 'NAV',
      '5': 'MAN',
      '6': 'INS',
      '7': 'CMDS',
      '8': 'MODE',
      '9': 'VRP',
      '0': 'MISC',
    };
    if (listMap[digit]) {
      ded.page = listMap[digit];
      ded.cursorField = 0;
      ded.scratchpad = '';
      return;
    }
  }

  // On TIME page, 0 M-SEL toggles HACK timer
  if (ded.page === 'TIME' && digit === '0' && ded.scratchpad === '') {
    ded.hackRunning = !ded.hackRunning;
    return;
  }

  // On T-ILS page, 0 M-SEL toggles X/Y band if scratchpad empty
  if (ded.page === 'T-ILS' && digit === '0' && ded.scratchpad === '') {
    ded.tacanChan = ded.tacanChan.endsWith('X')
      ? ded.tacanChan.slice(0, -1) + 'Y'
      : ded.tacanChan.slice(0, -1) + 'X';
    return;
  }

  // Otherwise append digit to scratchpad (max 6 digits)
  if (ded.scratchpad.length < 6) {
    ded.scratchpad += digit;
  }
}

function commitScratchpad(ded) {
  const raw = ded.scratchpad;
  if (!raw) return;
  const val = parseInt(raw, 10);

  if (ded.page === 'COM1') {
    if (raw.length <= 2 && val >= 1 && val <= 20) {
      ded.uhfPreset = val;
    } else if (raw.length >= 5) {
      ded.uhfFreq = `${raw.slice(0, 3)}.${raw.slice(3).padEnd(3, '0').slice(0, 3)}`;
    }
  } else if (ded.page === 'COM2') {
    if (raw.length <= 2 && val >= 1 && val <= 20) {
      ded.vhfPreset = val;
    } else if (raw.length >= 5) {
      ded.vhfFreq = `${raw.slice(0, 3)}.${raw.slice(3).padEnd(3, '0').slice(0, 3)}`;
    }
  } else if (ded.page === 'STPT') {
    if (val >= 1 && val <= 99) ded.steerpoint = val;
  } else if (ded.page === 'BINGO') {
    if (val >= 100 && val <= 9900) ded.bingoFuel = val;
  } else if (ded.page === 'ALOW') {
    if (ded.cursorField === 0 && val >= 50) ded.caraAlow = val;
    else if (ded.cursorField === 1 && val >= 100) ded.mslFloor = val;
  } else if (ded.page === 'T-ILS') {
    if (ded.cursorField === 0 && val >= 1 && val <= 126) {
      const band = ded.tacanChan.slice(-1);
      ded.tacanChan = String(val).padStart(3, '0') + band;
    } else if (ded.cursorField === 1 && raw.length >= 4) {
      ded.ilsFreq = `${raw.slice(0, 3)}.${raw.slice(3, 5).padEnd(2, '0')}`;
    } else if (ded.cursorField === 2 && val >= 0 && val <= 360) {
      ded.ilsCrs = String(val).padStart(3, '0');
    }
  } else if (ded.page === 'IFF') {
    if (ded.cursorField === 0 && raw.length === 2) ded.iffMode1 = raw;
    else if (ded.cursorField === 1 && raw.length === 4) ded.iffMode3 = raw;
  } else if (ded.page === 'CMDS') {
    if (ded.cursorField === 0 && val >= 0 && val <= 60) ded.cmdsChaffBingo = val;
    else if (ded.cursorField === 1 && val >= 0 && val <= 60) ded.cmdsFlareBingo = val;
  }

  ded.scratchpad = '';
}

export function renderDedLines(ded, telemetry) {
  const now = new Date();
  const hh = String(now.getUTCHours()).padStart(2, '0');
  const mm = String(now.getUTCMinutes()).padStart(2, '0');
  const ss = String(now.getUTCSeconds()).padStart(2, '0');
  const hackM = String(Math.floor(ded.hackSeconds / 60)).padStart(2, '0');
  const hackS = String(ded.hackSeconds % 60).padStart(2, '0');
  const stptStr = String(ded.steerpoint).padStart(2, ' ');
  const sp = ded.scratchpad ? `*${ded.scratchpad.padEnd(6, ' ')}*` : null;
  const fuel = Math.round(telemetry.fuelTotal ?? 7420);
  const chaff = telemetry.chaffCount ?? 60;
  const flare = telemetry.flareCount ?? 30;

  let lines = [];
  let inverts = [];

  switch (ded.page) {
    case 'COM1': {
      const freqField = sp || `*${ded.uhfFreq}*`;
      lines = [
        pad25(`UHF  BOTH        STPT ${stptStr}`),
        pad25(`     ${freqField}   PRE  ${String(ded.uhfPreset).padStart(2, ' ')}`),
        pad25(`     305.000     FREQ   `),
        pad25(`                 305.000`),
        pad25(`BAND  UHF  NB    GUARD  `),
      ];
      inverts = [
        makeInvertMask(lines[0], ['UHF']),
        makeInvertMask(lines[1], [freqField]),
        makeInvertMask(lines[2]),
        makeInvertMask(lines[3]),
        makeInvertMask(lines[4]),
      ];
      break;
    }

    case 'COM2': {
      const freqField = sp || `*${ded.vhfFreq}*`;
      lines = [
        pad25(`VHF  ON          STPT ${stptStr}`),
        pad25(`     ${freqField}   PRE  ${String(ded.vhfPreset).padStart(2, ' ')}`),
        pad25(`     126.200     FREQ   `),
        pad25(`                 126.200`),
        pad25(`BAND  VHF  AM    SQL ON `),
      ];
      inverts = [
        makeInvertMask(lines[0], ['VHF']),
        makeInvertMask(lines[1], [freqField]),
        makeInvertMask(lines[2]),
        makeInvertMask(lines[3]),
        makeInvertMask(lines[4]),
      ];
      break;
    }

    case 'T-ILS': {
      const f0 = ded.cursorField === 0 && sp ? sp : `*${ded.tacanChan}*`;
      const f1 = ded.cursorField === 1 && sp ? sp : `*${ded.ilsFreq}*`;
      const f2 = ded.cursorField === 2 && sp ? sp : `*${ded.ilsCrs}*`;
      lines = [
        pad25(`TCN ${ded.tacanMode.padEnd(6, ' ')}    ILS  ON   `),
        pad25(`CHAN ${f0}   FREQ ${f1}`),
        pad25(`BAND ${ded.tacanChan.slice(-1)}      CRS  ${f2}°`),
        pad25(`CMD STRG    GS   NORM   `),
        pad25(`SEQ TOGGLE  T/R - A/A   `),
      ];
      inverts = [
        makeInvertMask(lines[0], ['ON']),
        makeInvertMask(lines[1], ded.cursorField === 0 ? [f0] : ded.cursorField === 1 ? [f1] : []),
        makeInvertMask(lines[2], ded.cursorField === 2 ? [f2] : []),
        makeInvertMask(lines[3]),
        makeInvertMask(lines[4]),
      ];
      break;
    }

    case 'ALOW': {
      const f0 = ded.cursorField === 0 && sp ? sp : `*${String(ded.caraAlow).padStart(5, ' ')}*`;
      const f1 = ded.cursorField === 1 && sp ? sp : `*${String(ded.mslFloor).padStart(5, ' ')}*`;
      lines = [
        pad25(`       ALOW      STPT ${stptStr}`),
        pad25(`CARA ALOW  ${f0} FT`),
        pad25(`MSL FLOOR  ${f1} FT`),
        pad25(`TF ADV     *  400* FT`),
        pad25(`                          `),
      ];
      inverts = [
        makeInvertMask(lines[0]),
        makeInvertMask(lines[1], ded.cursorField === 0 ? [f0] : []),
        makeInvertMask(lines[2], ded.cursorField === 1 ? [f1] : []),
        makeInvertMask(lines[3]),
        makeInvertMask(lines[4]),
      ];
      break;
    }

    case 'STPT': {
      const f0 = sp || `*${String(ded.steerpoint).padStart(2, ' ')}*`;
      lines = [
        pad25(`STPT ${f0} ${ded.stptAuto ? 'AUTO' : 'MAN '}  TOS ${hh}:${mm}`),
        pad25(`LAT  N 37°31.42'         `),
        pad25(`LNG  E126°58.81'         `),
        pad25(`ELEV  1420 FT   SEQ AUTO `),
        pad25(`TOS  14:25:00   GS 420KT `),
      ];
      inverts = [
        makeInvertMask(lines[0], [f0]),
        makeInvertMask(lines[1]),
        makeInvertMask(lines[2]),
        makeInvertMask(lines[3]),
        makeInvertMask(lines[4]),
      ];
      break;
    }

    case 'CRUS': {
      lines = [
        pad25(`CRUS  TOS        STPT ${stptStr}`),
        pad25(`STPT  ${stptStr}    RNG   42 NM`),
        pad25(`HOME  01    FUEL  ${String(fuel).padStart(5, ' ')} `),
        pad25(`DES TOS     ${hh}:${mm}:00`),
        pad25(`REQ GS      445 KTS      `),
      ];
      inverts = lines.map((l, idx) => makeInvertMask(l, idx === 0 ? ['TOS'] : []));
      break;
    }

    case 'TIME': {
      lines = [
        pad25(`         TIME            `),
        pad25(`SYSTEM     ${hh}:${mm}:${ss}   `),
        pad25(`HACK       00:${hackM}:${hackS} ${ded.hackRunning ? '↑' : ' '}`),
        pad25(`DELTA TOS  +00:00:00     `),
        pad25(`0 M-SEL: START/STOP HACK `),
      ];
      inverts = lines.map((l, idx) => makeInvertMask(l, idx === 2 && ded.hackRunning ? [`00:${hackM}:${hackS}`] : []));
      break;
    }

    case 'BINGO': {
      const f0 = sp || `*${String(ded.bingoFuel).padStart(4, ' ')}*`;
      lines = [
        pad25(`       BINGO     STPT ${stptStr}`),
        pad25(`                         `),
        pad25(`BINGO     ${f0} LBS       `),
        pad25(`TOTAL     ${String(fuel).padStart(4, ' ')} LBS       `),
        pad25(`INC/DEC OR KEYPAD + ENTR `),
      ];
      inverts = [
        makeInvertMask(lines[0]),
        makeInvertMask(lines[1]),
        makeInvertMask(lines[2], [f0]),
        makeInvertMask(lines[3]),
        makeInvertMask(lines[4]),
      ];
      break;
    }

    case 'INS': {
      lines = [
        pad25(`INS   ${ded.insAlignMin.toFixed(1)}/10   ${ded.insStatus}      `),
        pad25(`LAT  N 37°33.10'         `),
        pad25(`LNG  E126°55.44'         `),
        pad25(`SALT  00110 FT           `),
        pad25(`THDG  274.2°   GPS AIDED `),
      ];
      inverts = lines.map((l, idx) => makeInvertMask(l, idx === 0 ? [ded.insStatus] : []));
      break;
    }

    case 'CMDS':
    case 'CMDS_PROG': {
      const f0 = ded.cursorField === 0 && sp ? sp : `*${String(ded.cmdsChaffBingo).padStart(2, '0')}*`;
      const f1 = ded.cursorField === 1 && sp ? sp : `*${String(ded.cmdsFlareBingo).padStart(2, '0')}*`;
      lines = [
        pad25(`CMDS  BINGO   PRGM 1     `),
        pad25(`CH BINGO ${f0}   REM ${String(chaff).padStart(2, '0')}    `),
        pad25(`FL BINGO ${f1}   REM ${String(flare).padStart(2, '0')}    `),
        pad25(`FDBK ON   REQCTR ON      `),
        pad25(`BINGO ON  SEQ: PROG EDIT `),
      ];
      inverts = [
        makeInvertMask(lines[0], ['BINGO']),
        makeInvertMask(lines[1], ded.cursorField === 0 ? [f0] : []),
        makeInvertMask(lines[2], ded.cursorField === 1 ? [f1] : []),
        makeInvertMask(lines[3]),
        makeInvertMask(lines[4]),
      ];
      break;
    }

    case 'IFF': {
      const f0 = ded.cursorField === 0 && sp ? sp : `*${ded.iffMode1}*`;
      const f1 = ded.cursorField === 1 && sp ? sp : `*${ded.iffMode3}*`;
      lines = [
        pad25(`IFF  ON   NORM   STAT    `),
        pad25(`M1 ${f0}   M2  2410   M4 ${ded.iffMode4}`),
        pad25(`M3 ${f1} MC  ON    POS   `),
        pad25(`C&I  UFC   TIM  00:00    `),
        pad25(`IDENT RDY  CRYPTO VALID  `),
      ];
      inverts = [
        makeInvertMask(lines[0], ['ON']),
        makeInvertMask(lines[1], ded.cursorField === 0 ? [f0] : []),
        makeInvertMask(lines[2], ded.cursorField === 1 ? [f1] : []),
        makeInvertMask(lines[3]),
        makeInvertMask(lines[4]),
      ];
      break;
    }

    case 'LIST': {
      lines = [
        pad25(`        LIST     STPT ${stptStr}`),
        pad25(`1DEST   2BNGO   3VIP     `),
        pad25(`4NAV    5MAN    6INS     `),
        pad25(`7CMDS   8MODE   9VRP     `),
        pad25(`0MISC           EINTG    `),
      ];
      inverts = lines.map((l) => makeInvertMask(l));
      break;
    }

    case 'MISC': {
      lines = [
        pad25(`        MISC     STPT ${stptStr}`),
        pad25(`1CORR   2MAGV   3OFP     `),
        pad25(`4INSM   5LASR   6GPS     `),
        pad25(`7DRNG   8BULL   9WPT     `),
        pad25(`0HMCS   RTN TO CNI       `),
      ];
      inverts = lines.map((l) => makeInvertMask(l));
      break;
    }

    case 'DLNK': {
      lines = [
        pad25(`LINK16  NET STATUS  TNDL `),
        pad25(`GPS TIME  ON   OWN  #11  `),
        pad25(`FLIGHT  11 12 13 14      `),
        pad25(`TEAM    21 22 31 32      `),
        pad25(`SYNC FINE    XMIT  NORM  `),
      ];
      inverts = lines.map((l, idx) => makeInvertMask(l, idx === 0 ? ['LINK16'] : []));
      break;
    }

    case 'MARK':
    case 'FIX':
    case 'A-CAL':
    case 'DEST':
    case 'NAV':
    case 'MAN':
    case 'VIP':
    case 'VRP':
    case 'MODE': {
      lines = [
        pad25(`       ${ded.page.padEnd(6, ' ')}    STPT ${stptStr}`),
        pad25(`SENSOR  FCR     VALID    `),
        pad25(`LAT  N 37°31.42'         `),
        pad25(`LNG  E126°58.81'         `),
        pad25(`RTN FOR CNI  ENTR ACCEPT `),
      ];
      inverts = lines.map((l, idx) => makeInvertMask(l, idx === 0 ? [ded.page] : []));
      break;
    }

    case 'CNI':
    default: {
      const wxTag = ded.wxMode ? 'WX' : '  ';
      const driftTag = ded.driftCO ? 'DCO' : '   ';
      lines = [
        pad25(`UHF  ${String(ded.uhfPreset).padStart(2, ' ')}  ${ded.uhfFreq} STPT ${stptStr}`),
        pad25(`VHF  ${String(ded.vhfPreset).padStart(2, ' ')}  ${ded.vhfFreq} ${driftTag}  ${wxTag}`),
        pad25(`        ${hh}:${mm}:${ss}         `),
        pad25(`M3 ${ded.iffMode3}  ${ded.masterMode.padEnd(3, ' ')}  CH${String(chaff).padStart(2, '0')} FL${String(flare).padStart(2, '0')}`),
        pad25(`M1 ${ded.iffMode1}  TCN ${ded.tacanChan}  B${String(ded.bingoFuel).padStart(4, ' ')}`),
      ];
      inverts = [
        makeInvertMask(lines[0], [`STPT ${stptStr}`]),
        makeInvertMask(lines[1], ded.driftCO ? ['DCO'] : []),
        makeInvertMask(lines[2]),
        makeInvertMask(lines[3], [ded.masterMode]),
        makeInvertMask(lines[4]),
      ];
      break;
    }
  }

  return { lines, inverts };
}
