// ============================================================================
// ViperPad 4.37 — Falcon BMS 4.37 / 4.38 Briefing Parser & KTO Airbase Database
// Cleanly parses real BMS `User\Briefings\briefing.txt` printouts including:
// - Trailing 'z'/'Z' Zulu timestamps (06:25:00z)
// - Dash '-' placeholders on Takeoff / Landing steerpoint rows
// - Tab or space separated columns & explicit DMS/DDM coordinates if present
// - Live BMS airbaseX/airbaseY anchor fallback for pinpoint route plotting
// ============================================================================

export const KTO_AIRBASES = [
  { icao: 'RKSO', chartKey: 'Osan', aliases: ['Osan'], name: 'Osan AB', lat: 37.0906, lon: 127.0296, elev: 38, tacan: '094X', ils: '111.30', rwyHdg: 90, rwyLabel: '09L / 27R', rwyLenFt: 9000, tower: '308.800', towerVhf: '122.100', ground: '253.700', ops: '272.700', atis: '132.125', dep: '306.300' },
  { icao: 'RKJK', chartKey: 'Gunsan', aliases: ['Gunsan', 'Kunsan'], name: 'Gunsan AB (Kunsan)', lat: 35.9038, lon: 126.6158, elev: 22, tacan: '075X', ils: '110.30', rwyHdg: 180, rwyLabel: '18 / 36', rwyLenFt: 9019, tower: '292.300', towerVhf: '126.500', ground: '273.525', ops: '304.800', atis: '120.225', dep: '292.650' },
  { icao: 'RKTP', chartKey: 'Seosan', aliases: ['Seosan', 'Sosan'], name: 'Seosan AB', lat: 36.7067, lon: 126.4864, elev: 39, tacan: '052X', ils: '111.50', rwyHdg: 30, rwyLabel: '03L / 21R', rwyLenFt: 9000, tower: '353.100', towerVhf: '126.750', ground: '275.800', ops: '318.100', atis: '130.300', dep: '253.950' },
  { icao: 'RKSW', chartKey: 'Suwon', aliases: ['Suwon'], name: 'Suwon AB', lat: 37.2394, lon: 127.0070, elev: 85, tacan: '022X', ils: '108.50', rwyHdg: 150, rwyLabel: '15L / 33R', rwyLenFt: 9000, tower: '366.000', towerVhf: '126.200', ground: '275.700', ops: '225.675', atis: '126.425', dep: '306.400' },
  { icao: 'RKSS', chartKey: 'Gimpo', aliases: ['Gimpo', 'Kimpo'], name: 'Gimpo Intl', lat: 37.5583, lon: 126.7906, elev: 59, tacan: '083X', ils: '109.90', rwyHdg: 140, rwyLabel: '14L / 32R', rwyLenFt: 11800, tower: '240.900', towerVhf: '118.050', ground: '236.700', ops: '317.800', atis: '126.350', dep: '363.800' },
  { icao: 'RKTN', chartKey: 'Daegu', aliases: ['Daegu', 'Taegu'], name: 'Daegu AB (Taegu)', lat: 35.8941, lon: 128.6589, elev: 116, tacan: '125X', ils: '111.90', rwyHdg: 130, rwyLabel: '13R / 31L', rwyLenFt: 9000, tower: '365.000', towerVhf: '126.200', ground: '275.800', ops: '240.600', atis: '127.650', dep: '346.300' },
  { icao: 'RKNN', chartKey: 'Gangneung', aliases: ['Gangneung', 'Kangnung'], name: 'Gangneung AB', lat: 37.7535, lon: 128.9439, elev: 21, tacan: '056X', ils: '111.50', rwyHdg: 80, rwyLabel: '08 / 26', rwyLenFt: 9000, tower: '334.900', towerVhf: '126.200', ground: '275.800', ops: '226.175', atis: '132.050', dep: '304.000' },
  { icao: 'RKTU', chartKey: 'Cheongju', aliases: ['Cheongju', 'Chongju'], name: 'Cheongju Intl', lat: 36.7166, lon: 127.4991, elev: 191, tacan: '042X', ils: '111.70', rwyHdg: 60, rwyLabel: '06R / 24L', rwyLenFt: 9000, tower: '250.200', towerVhf: '118.700', ground: '275.800', ops: '305.500', atis: '128.850', dep: '292.900' },
  { icao: 'RKJJ', chartKey: 'Gwangju', aliases: ['Gwangju', 'Kwangju'], name: 'Gwangju AB', lat: 35.1264, lon: 126.8089, elev: 39, tacan: '091X', ils: '111.10', rwyHdg: 40, rwyLabel: '04R / 22L', rwyLenFt: 9000, tower: '254.600', towerVhf: '126.200', ground: '275.800', ops: '234.700', atis: '128.875', dep: '268.000' },
  { icao: 'RKTH', chartKey: 'Pohang', aliases: ['Pohang'], name: 'Pohang AB', lat: 35.9879, lon: 129.4205, elev: 70, tacan: '072X', ils: '110.90', rwyHdg: 100, rwyLabel: '10 / 28', rwyLenFt: 7000, tower: '236.600', towerVhf: '118.050', ground: '275.400', ops: '317.375', atis: '127.400', dep: '232.400' },
  { icao: 'RKTI', chartKey: 'Jungwon', aliases: ['Jungwon', 'Chungju'], name: 'Jungwon AB', lat: 37.0308, lon: 127.8861, elev: 282, tacan: '005X', ils: '111.30', rwyHdg: 10, rwyLabel: '01L / 19R', rwyLenFt: 9000, tower: '230.150', towerVhf: '126.200', ground: '275.900', ops: '234.950', atis: '135.600', dep: '306.700' },
  { icao: 'RKPS', chartKey: 'Sacheon', aliases: ['Sacheon', 'Sachon'], name: 'Sacheon AB', lat: 35.0885, lon: 128.0703, elev: 25, tacan: '037X', ils: '108.10', rwyHdg: 60, rwyLabel: '06L / 24R', rwyLenFt: 9000, tower: '305.400', towerVhf: '130.200', ground: '275.800', ops: '225.475', atis: '126.625', dep: '317.425' },
  { icao: 'RKSM', chartKey: 'Seoul', aliases: ['Seoul', 'K-16'], name: 'Seoul AB (K-16)', lat: 37.4458, lon: 127.1139, elev: 92, tacan: '046X', ils: '108.95', rwyHdg: 10, rwyLabel: '01 / 19', rwyLenFt: 9000, tower: '237.100', towerVhf: '126.200', ground: '276.200', ops: '225.775', atis: '126.400', dep: '363.900' },
  { icao: 'RKPK', chartKey: 'Gimhae', aliases: ['Gimhae', 'Kimhae'], name: 'Gimhae Intl', lat: 35.1795, lon: 128.9382, elev: 6, tacan: '117X', ils: '109.50', rwyHdg: 180, rwyLabel: '18L / 36R', rwyLenFt: 10500, tower: '233.300', towerVhf: '118.100', ground: '274.800', ops: '235.100', atis: '126.650', dep: '225.100' },
  { icao: 'RKTY', chartKey: 'Yecheon', aliases: ['Yecheon', 'Yechon'], name: 'Yecheon AB', lat: 36.6319, lon: 128.3549, elev: 355, tacan: '096X', ils: '109.70', rwyHdg: 110, rwyLabel: '11 / 29', rwyLenFt: 9000, tower: '250.800', towerVhf: '126.200', ground: '275.800', ops: '235.000', atis: '128.000', dep: '292.000' },
  { icao: 'RKNW', chartKey: 'Wonju', aliases: ['Wonju', 'Hoengsong', 'Hoengseong'], name: 'Wonju AB (Hoengseong)', lat: 37.4381, lon: 127.9604, elev: 329, tacan: '040X', ils: '109.10', rwyHdg: 30, rwyLabel: '03 / 21', rwyLenFt: 9000, tower: '251.400', towerVhf: '126.200', ground: '275.800', ops: '235.200', atis: '127.800', dep: '306.000' },
];

const THREAT_CATALOG = {
  'SA-10': { name: 'SA-10 Grumble (S-300)', rwr: '10', rangeNm: 45, ceilFt: 90000, risk: 'high', tactics: 'Stay below radar horizon; use terrain masking & HARM POS/EOM from standoff.' },
  'SA-2': { name: 'SA-2 Guideline', rwr: '2', rangeNm: 24, ceilFt: 80000, risk: 'high', tactics: 'High-G split-S / beam maneuver at launch; dispense chaff bursts.' },
  'SA-3': { name: 'SA-3 Goa', rwr: '3', rangeNm: 14, ceilFt: 50000, risk: 'high', tactics: 'Beam low-alt engagement; HARM HAS or JDAM from FL250.' },
  'SA-5': { name: 'SA-5 Gammon', rwr: '5', rangeNm: 110, ceilFt: 100000, risk: 'high', tactics: 'Long-range high-altitude threat; remain low or notch early.' },
  'SA-6': { name: 'SA-6 Gainful', rwr: '6', rangeNm: 15, ceilFt: 40000, risk: 'high', tactics: 'Mobile threat; beam + chaff + terrain; prioritize SEAD suppression.' },
  'SA-8': { name: 'SA-8 Gecko', rwr: '8', rangeNm: 7, ceilFt: 18000, risk: 'med', tactics: 'Maintain > 18,000 ft AGL over target area.' },
  'SA-11': { name: 'SA-11 Gadfly (Buk)', rwr: '11', rangeNm: 22, ceilFt: 72000, risk: 'high', tactics: 'Active TELAR radar; lethal fast missile. Use HARM + hard beam.' },
  'SA-15': { name: 'SA-15 Gauntlet (Tor)', rwr: '15', rangeNm: 8, ceilFt: 20000, risk: 'med', tactics: 'Point-defense SAM (can shoot down PGMs); stay > 20k ft or saturate.' },
  'SA-17': { name: 'SA-17 Grizzly', rwr: '17', rangeNm: 28, ceilFt: 82000, risk: 'high', tactics: 'High lethality medium-range SAM; standoff SEAD required.' },
  'SA-19': { name: 'SA-19 Grison (Tunguska)', rwr: '19', rangeNm: 6, ceilFt: 12000, risk: 'med', tactics: 'Stay above 12,000 ft AGL; avoid low-level strafing passes.' },
  'ZSU-23': { name: 'ZSU-23-4 Shilka AAA', rwr: 'A', rangeNm: 2.5, ceilFt: 8000, risk: 'low', tactics: 'Maintain > 8,500 ft AGL; jink in terminal dive.' },
  'MIG-29': { name: 'MiG-29A/S Fulcrum CAP', rwr: '29', rangeNm: 35, ceilFt: 55000, risk: 'high', tactics: 'BVR AIM-120C crank & skate; respect R-73 HMS inside WVR.' },
  'SU-27': { name: 'Su-27 Flanker CAP', rwr: '27', rangeNm: 45, ceilFt: 58000, risk: 'high', tactics: 'Long-range R-27ER threat; commit with datalink support & BVR timeline.' },
};

export function createDemoBriefing() {
  const dep = KTO_AIRBASES[1]; // Gunsan AB
  return {
    isDemo: true,
    sourceLabel: 'DEMO MISSION · Click PRINT in BMS Briefing to sync',
    overview: {
      missionTitle: 'DEAD / Strike — Haeju Airbase & SA-10 Battery',
      packageNum: 'PKG 2145',
      callsign: 'VIPER 1-1',
      aircraft: '4× F-16CM-50',
      task: 'SEAD / DEAD',
      takeoff: '06:15:00Z',
      tot: '06:42:00Z',
      departure: `${dep.name} (${dep.icao})`,
      recovery: `${dep.name} (${dep.icao})`,
      alternate: 'Osan AB (RKSO)',
      bullseye: 'N 38°00.0\' E 126°40.0\'',
    },
    weather: {
      condition: 'FAIR / SCT 14,000 FT',
      wind: '280° / 12 KTS',
      qnh: '29.92 inHg (1013 hPa)',
      temp: '14°C',
      vis: '10+ NM',
      conLayer: '28,000 FT',
    },
    target: {
      name: 'Haeju SA-10 Radar & Munitions Depot',
      dmpi: 'SA-10 Flap Lid FCR / Bunker #2',
      lat: 38.038,
      lon: 125.778,
      elev: '145 FT MSL',
      tot: '06:42:00Z',
      ingress: '315° MAG / FL240',
      egress: '145° MAG / MIL-AB',
      notes: 'Engage SA-10 with AGM-88 HARM in POS mode at 35 NM, then deliver GBU-38 JDAM on primary bunker.',
    },
    packageFlights: [
      { callsign: 'VIPER 1', ac: '4× F-16CM-50', role: 'SEAD / DEAD', task: 'Suppress SA-10 & Strike Depot', uhf: '305.000 (CH 6)', tacan: '29Y / 92Y' },
      { callsign: 'COWBOY 2', ac: '4× F-15C', role: 'ESCORT / TARCAP', task: 'Sweep MiG-29 CAP North of FLOT', uhf: '305.000 (CH 6)', tacan: '31Y / 94Y' },
      { callsign: 'CHALICE 1', ac: '1× E-3A AWACS', role: 'AEW&C', task: 'Picture & Declare', uhf: '292.300 (CH 4)', tacan: '—' },
      { callsign: 'TEXACO 1', ac: '1× KC-135R', role: 'TANKER', task: 'AAR Track South of Osan', uhf: '276.400 (CH 12)', tacan: '044Y' },
    ],
    ordnance: [
      { ship: 'VIPER 1-1', load: '2× AIM-120C, 2× AIM-9X, 2× AGM-88 HARM, 2× GBU-38, 2× 370G Tank, Sniper TGP, HTS' },
      { ship: 'VIPER 1-2', load: '2× AIM-120C, 2× AIM-9X, 2× AGM-88 HARM, 2× GBU-38, 2× 370G Tank, HTS' },
    ],
    commsLadder: [
      { step: 1, phase: 'START', agency: `ATIS (${dep.name})`, uhf: '—', vhf: dep.atis, preset: 'VHF 1', notes: `Weather & Active RWY ${dep.rwyLabel}` },
      { step: 2, phase: 'TAXI', agency: `GROUND (${dep.name})`, uhf: dep.ground, vhf: '—', preset: 'UHF 2', notes: 'Taxi Clearance to EOR' },
      { step: 3, phase: 'T/O', agency: `TOWER (${dep.name})`, uhf: dep.tower, vhf: dep.towerVhf, preset: 'UHF 3', notes: `Takeoff / Landing · ILS ${dep.ils}` },
      { step: 4, phase: 'CLIMB', agency: 'DEPARTURE / APP', uhf: dep.dep, vhf: '—', preset: 'UHF 4', notes: `TCN ${dep.tacan} · Climb FL220` },
      { step: 5, phase: 'PUSH', agency: 'AWACS (Chalice)', uhf: '292.300', vhf: '—', preset: 'UHF 5', notes: 'Check-In & Air Picture' },
      { step: 6, phase: 'COMBAT', agency: 'PACKAGE COMMON', uhf: '305.000', vhf: '138.100', preset: 'UHF 6', notes: 'Strike & Escort Tactical' },
      { step: 7, phase: 'INTRA', agency: 'FLIGHT INTRA', uhf: '—', vhf: '127.400', preset: 'VHF 2', notes: 'Viper 1-1..1-4 Tactical' },
      { step: 8, phase: 'AAR', agency: 'TANKER (Texaco 1)', uhf: '276.400', vhf: '—', preset: 'UHF 12', notes: 'TCN 044Y · FL200 · 310 KT' },
      { step: 9, phase: 'EMER', agency: 'GUARD', uhf: '243.000', vhf: '121.500', preset: 'GRD', notes: 'Emergency / CSAR' },
    ],
    steerpoints: [
      { num: 1, desc: 'Takeoff Gunsan AB', time: '06:15:00', dist: 0, hdg: 180, alt: '0 FT', ias: '—', action: 'TAKEOFF', lat: 35.9038, lon: 126.6158 },
      { num: 2, desc: 'Climb / Push Pt', time: '06:24:00', dist: 58, hdg: 352, alt: '22000 FT', ias: '380 KT', action: 'CLIMB', lat: 36.86, lon: 126.45 },
      { num: 3, desc: 'FLOT Fence In', time: '06:33:00', dist: 56, hdg: 342, alt: '24000 FT', ias: '430 KT', action: 'NAV', lat: 37.74, lon: 126.10 },
      { num: 4, desc: 'Target — Haeju', time: '06:42:00', dist: 24, hdg: 315, alt: '24000 FT', ias: '460 KT', action: 'TARGET', lat: 38.038, lon: 125.778 },
      { num: 5, desc: 'Egress South', time: '06:51:00', dist: 62, hdg: 162, alt: '20000 FT', ias: '450 KT', action: 'NAV', lat: 37.06, lon: 126.15 },
      { num: 6, desc: 'Initial Gunsan RWY 18', time: '07:05:00', dist: 72, hdg: 165, alt: '3000 FT', ias: '250 KT', action: 'LAND', lat: 35.9038, lon: 126.6158 },
    ],
    threats: [
      { id: 'th-1', code: 'SA-10', ...THREAT_CATALOG['SA-10'], lat: 38.04, lon: 125.79, location: 'Haeju Sector' },
      { id: 'th-2', code: 'SA-6', ...THREAT_CATALOG['SA-6'], lat: 37.92, lon: 126.35, location: 'Kaesong FLOT' },
      { id: 'th-3', code: 'SA-2', ...THREAT_CATALOG['SA-2'], lat: 38.28, lon: 126.18, location: 'Sariwon Site' },
      { id: 'th-4', code: 'MIG-29', ...THREAT_CATALOG['MIG-29'], lat: 38.45, lon: 125.95, location: 'Pyongyang CAP' },
    ],
    rawText: 'No live BMS briefing.txt received yet.\nIn Falcon BMS 4.37/4.38, open the Mission Briefing screen and click PRINT to export User\\Briefings\\briefing.txt.\nViperPad automatically loads your exact route, comms ladder, ordnance, weather, and threats here.',
    departureAirbase: dep,
  };
}

function parseDmsCoord(str) {
  // Matches formats like: N37°05.42' E127°01.78' or N 37 05.42 E 127 01.78 or N37 05 25 E127 01 47
  const m = str.match(/([NS])\s*(\d{2})[°\s]+(\d{1,2}(?:\.\d+)?)(?:['\s]+(\d{1,2}(?:\.\d+)?))?["']?\s*[,\s]+([EW])\s*(\d{2,3})[°\s]+(\d{1,2}(?:\.\d+)?)(?:['\s]+(\d{1,2}(?:\.\d+)?))?/i);
  if (!m) return null;
  let lat = parseInt(m[2], 10) + parseFloat(m[3]) / 60 + (m[4] ? parseFloat(m[4]) / 3600 : 0);
  let lon = parseInt(m[6], 10) + parseFloat(m[7]) / 60 + (m[8] ? parseFloat(m[8]) / 3600 : 0);
  if (m[1].toUpperCase() === 'S') lat = -lat;
  if (m[5].toUpperCase() === 'W') lon = -lon;
  if (lat > 30 && lat < 45 && lon > 120 && lon < 135) {
    return { lat: Number(lat.toFixed(5)), lon: Number(lon.toFixed(5)) };
  }
  return null;
}

/**
 * Hardened Falcon BMS 4.37 / 4.38 `User\Briefings\briefing.txt` parser
 * @param {string} rawText
 * @param {object} meta
 * @param {{lat: number, lon: number}|null} anchorLatLon Optional exact live BMS home airbase coordinates
 */
export function parseBmsBriefingText(rawText, meta = {}, anchorLatLon = null) {
  if (!rawText || !rawText.trim()) {
    return createDemoBriefing();
  }

  const text = rawText.replace(/\r\n/g, '\n').replace(/\f/g, '\n');
  const lines = text.split('\n');
  const demo = createDemoBriefing();

  const result = {
    isDemo: false,
    sourceLabel: `LIVE BMS BRIEFING · ${meta.updatedAt || 'SYNCED'}`,
    overview: { ...demo.overview, missionTitle: 'Falcon BMS Combat Sortie' },
    weather: { ...demo.weather },
    target: { ...demo.target },
    packageFlights: [],
    ordnance: [],
    commsLadder: [],
    steerpoints: [],
    threats: [],
    rawText: text,
    departureAirbase: KTO_AIRBASES[1],
  };

  const grabLine = (rx) => {
    for (const ln of lines) {
      const m = ln.match(rx);
      if (m && m[1]) {
        const cleaned = m[1].trim();
        if (cleaned && !/^(Aircraft|Task|Callsign|Pilot|Time)\s*:?$/i.test(cleaned)) {
          return cleaned;
        }
      }
    }
    return '';
  };

  const pkg = grabLine(/Package\s*#?\s*[:\-]?\s*(\d{2,6})/i);
  if (pkg) result.overview.packageNum = `PKG ${pkg}`;

  const missionRole = grabLine(/(?:Mission\s*Type|Primary\s*Task|Role)\s*[:\-]\s*([A-Za-z0-9\/\-\s]{2,40})/i);
  if (missionRole && !/Aircraft/i.test(missionRole)) {
    result.overview.task = missionRole;
  }

  const cs = grabLine(/(?:Callsign|Your\s+Flight|Flight)\s*[:\-]\s*([A-Za-z]+\s*\d+(?:-\d+)?)/i);
  if (cs) result.overview.callsign = cs.toUpperCase();

  const tko = grabLine(/(?:Takeoff|T\/O|Ramp)\s*[:\-]?\s*(\d{2}:\d{2}:\d{2}z?)/i);
  if (tko) result.overview.takeoff = tko.toUpperCase();

  const tot = grabLine(/(?:Time\s*on\s*Target|TOT)\s*[:\-]?\s*(\d{2}:\d{2}:\d{2}z?)/i);
  if (tot) {
    result.overview.tot = tot.toUpperCase();
    result.target.tot = tot.toUpperCase();
  }

  const tgt = grabLine(/(?:Target|Objective)\s*[:\-]\s*([A-Za-z][A-Za-z0-9\s\-\/\(\)]{3,56})/i);
  if (tgt && !/^\d{2}:\d{2}/.test(tgt)) {
    result.target.name = tgt;
    result.overview.missionTitle = `${result.overview.callsign} · ${tgt}`;
  } else {
    result.overview.missionTitle = `${result.overview.callsign} · ${result.overview.packageNum} ${result.overview.task}`;
  }

  const windMatch = text.match(/(\d{3}\s*deg\s*@\s*\d+\s*kts|\d{3}°?\s*\/\s*\d+\s*kts)/i);
  if (windMatch) result.weather.wind = windMatch[1].toUpperCase();
  const qnhMatch = text.match(/(2[89]\.\d{2}|30\.\d{2})\s*(?:inHg)?/i);
  if (qnhMatch) result.weather.qnh = `${qnhMatch[1]} inHg`;
  const wxCond = grabLine(/(?:Condition|Weather)\s*[:\-]\s*([A-Za-z0-9,\s\/\-]{4,48})/i);
  if (wxCond && !/Be advised/i.test(wxCond)) result.weather.condition = wxCond;

  // Match departure airbase: prefer live BMS airbase anchor first if provided, else briefing lines
  let matchedBase = null;
  if (anchorLatLon && anchorLatLon.lat > 33 && anchorLatLon.lat < 43) {
    matchedBase = findNearestAirbase(anchorLatLon.lat, anchorLatLon.lon);
  }
  if (!matchedBase) {
    const depLine = grabLine(/(?:Departure|Takeoff|Home\s*Base|Airbase|From)\s*[:\-]?\s*([^\n]+)/i);
    for (const ab of KTO_AIRBASES) {
      const tokens = [ab.icao, ab.chartKey, ...(ab.aliases || [])];
      const rx = new RegExp(`\\b(${tokens.join('|')})\\b`, 'i');
      if (depLine && rx.test(depLine)) {
        matchedBase = ab;
        break;
      }
    }
  }
  if (!matchedBase) {
    for (const ab of KTO_AIRBASES) {
      const tokens = [ab.icao, ab.chartKey, ...(ab.aliases || [])];
      if (new RegExp(`\\b(${tokens.join('|')})\\b`, 'i').test(text)) {
        matchedBase = ab;
        break;
      }
    }
  }
  matchedBase = matchedBase || KTO_AIRBASES[1];
  result.departureAirbase = matchedBase;
  result.overview.departure = `${matchedBase.name} (${matchedBase.icao})`;
  result.overview.recovery = `${matchedBase.name} (${matchedBase.icao})`;

  // ======================== ROBUST BMS 4.37 / 4.38 STEERPOINTS PARSER ========================
  // Handles:
  //   "1  Takeoff     06:25:00z   -     -    -      -    Takeoff"
  //   "2  Climb       06:31:15z  34.2  345  22000  380   Nav"
  //   "3  Target      06:46:54z  48.5  312  24,000 450   SEAD Strike"
  //   "4  Land        07:10:00z  62.0  150  -      -     Land"
  //   Also handles tab-delimited columns, missing 'z', optional units (nm/ft/kts), and DMS coords!
  let curLat = anchorLatLon?.lat || matchedBase.lat;
  let curLon = anchorLatLon?.lon || matchedBase.lon;

  const stptFlexRe = /^\s*(\d{1,2})[.)]?\s+([A-Za-z0-9\/\-\s_()]{2,28}?)\s+(\d{2}:\d{2}:\d{2}[zZ]?)\s+([\d.]+|-+)\s*(?:nm)?\s+(\d{1,3}|-+)\s*°?\s+([\d,]+|-+)\s*(?:ft)?\s+([\d,]+|-+)?\s*(?:kts?|kt)?\s*(.*)$/i;
  // Secondary fallback: line starts with steerpoint # and contains HH:MM:SS[z] + Dist + Hdg anywhere
  const stptLooseRe = /^\s*(\d{1,2})[.)]?\s+(.+?)\s+(\d{2}:\d{2}:\d{2}[zZ]?)\s+(.+)$/;

  const seenNums = new Set();

  for (const rawLine of lines) {
    const line = rawLine.replace(/\t+/g, '  ').trimEnd();
    if (!line.trim()) continue;
    // Skip header lines
    if (/^\s*#\s+Desc/i.test(line) || /Steerpoint\s+Desc/i.test(line)) continue;

    let num = 0;
    let desc = '';
    let time = '';
    let dist = 0;
    let hdg = 0;
    let alt = '—';
    let ias = '—';
    let action = '';

    const m = line.match(stptFlexRe);
    if (m) {
      num = parseInt(m[1], 10);
      desc = m[2].trim();
      time = m[3].toUpperCase();
      dist = /^-+$/.test(m[4]) ? 0 : parseFloat(m[4]) || 0;
      hdg = /^-+$/.test(m[5]) ? 0 : parseInt(m[5], 10) || 0;
      alt = /^-+$/.test(m[6]) ? '0 FT' : `${m[6].replace(/,/g, '')} FT`;
      ias = !m[7] || /^-+$/.test(m[7]) ? '—' : `${m[7].replace(/,/g, '')} KT`;
      action = (m[8] || desc).trim().slice(0, 26) || 'NAV';
    } else {
      const ml = line.match(stptLooseRe);
      if (!ml) continue;
      num = parseInt(ml[1], 10);
      if (num < 1 || num > 30) continue;
      desc = ml[2].trim().slice(0, 28);
      time = ml[3].toUpperCase();
      const tailTokens = ml[4].trim().split(/\s+/);
      if (tailTokens.length < 2) continue;
      dist = /^-+$/.test(tailTokens[0]) ? 0 : parseFloat(tailTokens[0]) || 0;
      hdg = /^-+$/.test(tailTokens[1]) ? 0 : parseInt(tailTokens[1], 10) || 0;
      alt = tailTokens[2] && !/^-+$/.test(tailTokens[2]) ? `${tailTokens[2].replace(/,/g, '')} FT` : '0 FT';
      ias = tailTokens[3] && !/^-+$/.test(tailTokens[3]) ? `${tailTokens[3].replace(/,/g, '')} KT` : '—';
      action = (tailTokens.slice(4).join(' ') || desc).trim().slice(0, 26) || 'NAV';
    }

    if (num < 1 || num > 30 || seenNums.has(num)) continue;
    // Sanity check: steerpoint #1 usually has takeoff/ramp/nav, avoid matching non-steerpoint lines
    if (dist > 600 || hdg > 360) continue;
    seenNums.add(num);

    const explicitCoord = parseDmsCoord(line);
    if (explicitCoord) {
      curLat = explicitCoord.lat;
      curLon = explicitCoord.lon;
    } else if (result.steerpoints.length > 0 && dist > 0) {
      const rad = (hdg * Math.PI) / 180;
      curLat += (dist * Math.cos(rad)) / 60.0;
      curLon += (dist * Math.sin(rad)) / (60.0 * Math.cos((curLat * Math.PI) / 180));
    }

    const stptObj = {
      num,
      desc,
      time,
      dist: Number(dist.toFixed(1)),
      hdg,
      alt,
      ias,
      action: action.toUpperCase(),
      lat: Number(curLat.toFixed(5)),
      lon: Number(curLon.toFixed(5)),
    };
    result.steerpoints.push(stptObj);

    if (/target|strike|sead|dead|attack|bomb|dmpi|sweep|patrol|cap|cas|interdict|oca/i.test(desc + ' ' + action)) {
      result.target.lat = stptObj.lat;
      result.target.lon = stptObj.lon;
      result.target.tot = time;
      result.target.ingress = `${String(hdg).padStart(3, '0')}° MAG / ${alt}`;
    }
  }

  // Build Comms Step-Ladder using matched base real Stations+Ils frequencies
  result.commsLadder = [
    { step: 1, phase: 'START', agency: `ATIS (${matchedBase.name})`, uhf: '—', vhf: matchedBase.atis, preset: 'VHF 1', notes: `RWY ${matchedBase.rwyLabel}` },
    { step: 2, phase: 'TAXI', agency: `GROUND (${matchedBase.name})`, uhf: matchedBase.ground, vhf: '—', preset: 'UHF 2', notes: 'Taxi & EOR Clearance' },
    { step: 3, phase: 'T/O', agency: `TOWER (${matchedBase.name})`, uhf: matchedBase.tower, vhf: matchedBase.towerVhf, preset: 'UHF 3', notes: `ILS ${matchedBase.ils} · TCN ${matchedBase.tacan}` },
    { step: 4, phase: 'CLIMB', agency: `DEP / APP (${matchedBase.icao})`, uhf: matchedBase.dep, vhf: '—', preset: 'UHF 4', notes: 'Departure Control' },
    { step: 5, phase: 'PUSH', agency: 'AWACS (Chalice)', uhf: '292.300', vhf: '—', preset: 'UHF 5', notes: 'Check-In / Picture' },
    { step: 6, phase: 'COMBAT', agency: `PACKAGE (${result.overview.packageNum})`, uhf: '305.000', vhf: '138.100', preset: 'UHF 6', notes: 'Primary Package Tactical' },
    { step: 7, phase: 'INTRA', agency: `FLIGHT (${result.overview.callsign})`, uhf: '—', vhf: '127.400', preset: 'VHF 2', notes: 'Intra-Flight Tactical' },
    { step: 8, phase: 'AAR', agency: 'TANKER', uhf: '276.400', vhf: '—', preset: 'UHF 12', notes: 'AAR Track' },
    { step: 9, phase: 'EMER', agency: 'GUARD', uhf: '243.000', vhf: '121.500', preset: 'GRD', notes: 'Emergency / CSAR' },
  ];

  // Parse Ordnance
  const ordRe = /(AIM-\d+[A-Z]*|AGM-\d+[A-Z]*|GBU-\d+[A-Z]*|MK-\d+[A-Z]*|CBU-\d+[A-Z]*|JDAM|HARM|TGP|HTS|ALQ-\d+|370G|300G)/gi;
  const foundStores = Array.from(new Set((text.match(ordRe) || []).map((s) => s.toUpperCase())));
  result.ordnance = foundStores.length > 0
    ? [{ ship: result.overview.callsign, load: foundStores.join(', ') }]
    : demo.ordnance;

  // Parse Package Flights
  const fltRe = /\b([A-Z][a-z]+\s?\d+)\s+(?:\d+x\s*)?(F-16[A-Z0-9\-]*|F-15[A-Z0-9]*|F\/A-18[A-Z]*|A-10[A-Z]*|E-3[A-Z]*|KC-135[A-Z]*|B-\d+[A-Z]*)/gi;
  const seenFlights = new Set();
  for (const m of text.matchAll(fltRe)) {
    const key = m[1].toUpperCase();
    if (seenFlights.has(key)) continue;
    seenFlights.add(key);
    result.packageFlights.push({
      callsign: key,
      ac: m[2].toUpperCase(),
      role: 'PACKAGE',
      task: result.overview.task,
      uhf: '305.000',
      tacan: matchedBase.tacan,
    });
  }
  if (result.packageFlights.length === 0) {
    result.packageFlights = demo.packageFlights;
  }

  // Parse Threats (anchored around actual parsed target coordinate!)
  let tIdx = 0;
  for (const [code, spec] of Object.entries(THREAT_CATALOG)) {
    const rx = new RegExp(`\\b${code.replace('-', '[-\\s]?')}\\b`, 'i');
    if (rx.test(text)) {
      const angle = (tIdx * 75 * Math.PI) / 180;
      const offsetDeg = 0.14 + (tIdx % 3) * 0.08;
      result.threats.push({
        id: `th-parsed-${tIdx}`,
        code,
        ...spec,
        lat: Number((result.target.lat + Math.cos(angle) * offsetDeg).toFixed(4)),
        lon: Number((result.target.lon + Math.sin(angle) * offsetDeg * 1.2).toFixed(4)),
        location: 'Briefed Threat Zone',
      });
      tIdx += 1;
    }
  }

  return result;
}

export function findNearestAirbase(lat, lon) {
  let best = KTO_AIRBASES[0];
  let bestDist = Infinity;
  for (const ab of KTO_AIRBASES) {
    const d = Math.hypot(ab.lat - lat, ab.lon - lon);
    if (d < bestDist) {
      bestDist = d;
      best = ab;
    }
  }
  return best;
}
