// ============================================================================
// ViperPad 4.37 — Interactive Offline F-16C MFD Simulator Renderer
// Pages: FCR (CRM/RWS/TWS/GM), HSD (Tactical Map), SMS (Stores), TGP, TEST, BLANK
// ============================================================================

export function createInitialMfdState(side) {
  return {
    side,
    page: side === 'L' ? 'FCR' : 'HSD',
    fcrMode: 'CRM',
    fcrSubmode: 'RWS', // RWS | TWS | GM | SEA
    rangeNm: 40,
    azimuth: 'A6', // A6 | A3 | A1
    bars: '4B', // 4B | 2B | 1B
    lockedTargetIdx: 0,
    hsdRange: 60,
    hsdDep: 'NORM', // NORM | DEP
    smsMode: 'A-A', // A-A | A-G
    smsWeaponIdx: 0,
    tgpPolarity: 'WHOT', // WHOT | BHOT | TV
    tgpZoom: 'WIDE', // WIDE | NAR | EXP
    tgpLaserCode: '1688',
    tgpTrack: 'AREA', // AREA | POINT | INR
    brightness: 100,
    contrast: 100,
    gain: 50,
    sym: 100,
  };
}

export const MFD_BOTTOM_TABS = {
  12: 'FCR',
  13: 'HSD',
  14: 'SMS',
};

export function handleMfdOsb(mfd, osbNum, masterMode) {
  const next = { ...mfd };

  // Bottom bar standard F-16 MFD page selection (OSB 12, 13, 14, plus 11=TEST, 15=TGP)
  if (osbNum === 11) {
    next.page = next.page === 'TEST' ? 'BLANK' : 'TEST';
    return next;
  }
  if (osbNum === 12) {
    next.page = 'FCR';
    return next;
  }
  if (osbNum === 13) {
    next.page = 'HSD';
    return next;
  }
  if (osbNum === 14) {
    next.page = 'SMS';
    return next;
  }
  if (osbNum === 15) {
    next.page = 'TGP';
    return next;
  }

  // Page-specific OSB interactions
  if (next.page === 'FCR') {
    if (osbNum === 1) {
      next.fcrMode = next.fcrMode === 'CRM' ? 'A-G' : 'CRM';
      next.fcrSubmode = next.fcrMode === 'CRM' ? 'RWS' : 'GM';
    } else if (osbNum === 2) {
      const sub = next.fcrMode === 'CRM' ? ['RWS', 'TWS', 'VS'] : ['GM', 'GMT', 'SEA'];
      next.fcrSubmode = sub[(sub.indexOf(next.fcrSubmode) + 1) % sub.length];
    } else if (osbNum === 18) {
      const az = ['A6', 'A3', 'A1'];
      next.azimuth = az[(az.indexOf(next.azimuth) + 1) % az.length];
    } else if (osbNum === 17) {
      const bars = ['4B', '2B', '1B'];
      next.bars = bars[(bars.indexOf(next.bars) + 1) % bars.length];
    } else if (osbNum === 20) {
      const ranges = [10, 20, 40, 80, 160];
      const idx = ranges.indexOf(next.rangeNm);
      next.rangeNm = ranges[Math.min(ranges.length - 1, idx + 1)];
    } else if (osbNum === 19) {
      const ranges = [10, 20, 40, 80, 160];
      const idx = ranges.indexOf(next.rangeNm);
      next.rangeNm = ranges[Math.max(0, idx - 1)];
    } else if (osbNum === 6 || osbNum === 7) {
      next.lockedTargetIdx = (next.lockedTargetIdx + 1) % 3;
    }
  } else if (next.page === 'HSD') {
    if (osbNum === 1) {
      next.hsdDep = next.hsdDep === 'NORM' ? 'DEP' : 'NORM';
    } else if (osbNum === 20) {
      const r = [15, 30, 60, 120, 240];
      next.hsdRange = r[Math.min(r.length - 1, r.indexOf(next.hsdRange) + 1)];
    } else if (osbNum === 19) {
      const r = [15, 30, 60, 120, 240];
      next.hsdRange = r[Math.max(0, r.indexOf(next.hsdRange) - 1)];
    }
  } else if (next.page === 'SMS') {
    if (osbNum === 1) {
      next.smsMode = next.smsMode === 'A-A' ? 'A-G' : 'A-A';
      next.smsWeaponIdx = 0;
    } else if (osbNum === 6 || osbNum === 7) {
      next.smsWeaponIdx = (next.smsWeaponIdx + 1) % 3;
    }
  } else if (next.page === 'TGP') {
    if (osbNum === 3) {
      const z = ['WIDE', 'NAR', 'EXP'];
      next.tgpZoom = z[(z.indexOf(next.tgpZoom) + 1) % z.length];
    } else if (osbNum === 6) {
      const p = ['WHOT', 'BHOT', 'TV'];
      next.tgpPolarity = p[(p.indexOf(next.tgpPolarity) + 1) % p.length];
    } else if (osbNum === 18) {
      const tr = ['AREA', 'POINT', 'INR'];
      next.tgpTrack = tr[(tr.indexOf(next.tgpTrack) + 1) % tr.length];
    }
  }

  return next;
}

export function getMfdOsbLabels(mfd) {
  // Returns map 1..20 -> short label printed inside screen edges
  const base = {
    11: 'TEST',
    12: 'FCR',
    13: 'HSD',
    14: 'SMS',
    15: 'TGP',
  };

  if (mfd.page === 'FCR') {
    return {
      ...base,
      1: mfd.fcrMode,
      2: mfd.fcrSubmode,
      4: 'NORM',
      5: 'CNTL',
      6: 'BUG',
      17: mfd.bars,
      18: mfd.azimuth,
      19: 'RNG-',
      20: 'RNG+',
    };
  }
  if (mfd.page === 'HSD') {
    return {
      ...base,
      1: mfd.hsdDep,
      2: 'CEN',
      3: 'CPL',
      5: 'CNTL',
      19: 'RNG-',
      20: 'RNG+',
    };
  }
  if (mfd.page === 'SMS') {
    return {
      ...base,
      1: mfd.smsMode,
      2: 'INV',
      4: 'S-J',
      5: 'CNTL',
      6: 'NEXT',
      7: 'PAIR',
      18: 'RP 1',
      20: 'PROF1',
    };
  }
  if (mfd.page === 'TGP') {
    return {
      ...base,
      1: 'A-G',
      2: 'STBY',
      3: mfd.tgpZoom,
      4: 'OVRD',
      5: 'CNTL',
      6: mfd.tgpPolarity,
      18: mfd.tgpTrack,
      20: 'LSR',
    };
  }
  if (mfd.page === 'TEST') {
    return { ...base, 1: 'BIT', 2: 'CLR', 4: 'FLCS', 5: 'DTE' };
  }
  return base;
}

export function drawMfdCanvas(canvas, mfd, telemetry, switches, theme, timeSec) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth || 320;
  const h = canvas.clientHeight || 320;
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const isNvg = theme === 'nvg';
  const colBg = isNvg ? '#020603' : '#030A05';
  const colGreen = isNvg ? '#10B981' : '#22C55E';
  const colDim = isNvg ? '#065F46' : '#14532D';
  const colAmber = isNvg ? '#34D399' : '#F59E0B';
  const colCyan = isNvg ? '#6EE7B7' : '#38BDF8';
  const colRed = isNvg ? '#34D399' : '#EF4444';
  const colWhite = isNvg ? '#6EE7B7' : '#E2E8F0';

  ctx.fillStyle = colBg;
  ctx.fillRect(0, 0, w, h);

  // Subtle CRT scanline texture
  ctx.fillStyle = 'rgba(255,255,255,0.018)';
  for (let y = 0; y < h; y += 3) {
    ctx.fillRect(0, y, w, 1);
  }

  const pad = 26;
  const cx = w / 2;
  const cy = h / 2;

  // Draw page content
  if (mfd.page === 'FCR') {
    drawFcrPage(ctx, w, h, pad, mfd, telemetry, switches, timeSec, { colGreen, colDim, colAmber, colCyan, colRed, colWhite });
  } else if (mfd.page === 'HSD') {
    drawHsdPage(ctx, w, h, pad, mfd, telemetry, timeSec, { colGreen, colDim, colAmber, colCyan, colRed, colWhite });
  } else if (mfd.page === 'SMS') {
    drawSmsPage(ctx, w, h, pad, mfd, switches, { colGreen, colDim, colAmber, colCyan, colRed, colWhite });
  } else if (mfd.page === 'TGP') {
    drawTgpPage(ctx, w, h, pad, mfd, switches, timeSec, { colGreen, colDim, colAmber, colCyan, colRed, colWhite });
  } else if (mfd.page === 'TEST') {
    drawTestPage(ctx, w, h, pad, switches, { colGreen, colDim, colAmber, colWhite });
  } else {
    ctx.fillStyle = colDim;
    ctx.font = '600 13px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BLANK PAGE', cx, cy);
  }

  // Draw OSB edge legends around perimeter
  drawOsbLegends(ctx, w, h, mfd, { colGreen, colBg, colAmber });
}

function drawOsbLegends(ctx, w, h, mfd, c) {
  const labels = getMfdOsbLabels(mfd);
  ctx.font = '700 10px "IBM Plex Mono", monospace';
  ctx.textBaseline = 'middle';

  // Top 1..5
  for (let i = 1; i <= 5; i++) {
    if (!labels[i]) continue;
    const x = (w / 5) * (i - 0.5);
    ctx.textAlign = 'center';
    ctx.fillStyle = c.colGreen;
    ctx.fillText(labels[i], x, 11);
  }
  // Bottom 15..11 (real F-16C clockwise order: 15 left -> 11 right)
  for (let i = 15; i >= 11; i--) {
    if (!labels[i]) continue;
    const idx = 15 - i;
    const x = (w / 5) * (idx + 0.5);
    const active = labels[i] === mfd.page;
    ctx.textAlign = 'center';
    if (active) {
      ctx.fillStyle = c.colGreen;
      ctx.fillRect(x - 19, h - 18, 38, 14);
      ctx.fillStyle = c.colBg;
      ctx.fillText(labels[i], x, h - 11);
    } else {
      ctx.fillStyle = c.colGreen;
      ctx.fillText(labels[i], x, h - 11);
    }
  }
  // Right 6..10
  for (let i = 6; i <= 10; i++) {
    if (!labels[i]) continue;
    const y = (h / 5) * (i - 6 + 0.5);
    ctx.textAlign = 'right';
    ctx.fillStyle = c.colGreen;
    ctx.fillText(labels[i], w - 5, y);
  }
  // Left 20..16 (top to bottom: 20, 19, 18, 17, 16)
  for (let i = 20; i >= 16; i--) {
    if (!labels[i]) continue;
    const idx = 20 - i;
    const y = (h / 5) * (idx + 0.5);
    ctx.textAlign = 'left';
    ctx.fillStyle = c.colGreen;
    ctx.fillText(labels[i], 5, y);
  }
}

function drawFcrPage(ctx, w, h, pad, mfd, telemetry, switches, t, c) {
  const innerW = w - pad * 2;
  const innerH = h - pad * 2;
  const left = pad;
  const top = pad;
  const bottom = h - pad;
  const cx = w / 2;

  // Range grid lines (4x4 tactical B-scope grid)
  ctx.strokeStyle = c.colDim;
  ctx.lineWidth = 1;
  for (let i = 1; i <= 3; i++) {
    const gx = left + (innerW / 4) * i;
    const gy = top + (innerH / 4) * i;
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx, bottom);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(left, gy);
    ctx.lineTo(w - pad, gy);
    ctx.stroke();
  }

  // Range scale readout on left
  ctx.fillStyle = c.colGreen;
  ctx.font = '700 11px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(String(mfd.rangeNm), left + 4, top + 14);

  // Horizon / ownship symbol
  ctx.strokeStyle = c.colCyan;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 32, h / 2);
  ctx.lineTo(cx - 10, h / 2);
  ctx.moveTo(cx + 10, h / 2);
  ctx.lineTo(cx + 32, h / 2);
  ctx.stroke();

  // Antenna scan bar at bottom
  const sweepPhase = (Math.sin(t * 1.9) + 1) / 2;
  const sweepX = left + sweepPhase * innerW;
  ctx.strokeStyle = c.colGreen;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sweepX, bottom - 6);
  ctx.lineTo(sweepX, bottom - 15);
  ctx.stroke();

  // Radar contacts
  const contacts = [
    { x: 0.34, y: 0.32, alt: '24', hdg: 210, hostile: true, mach: '0.9' },
    { x: 0.66, y: 0.44, alt: '18', hdg: 245, hostile: true, mach: '0.8' },
    { x: 0.52, y: 0.65, alt: '15', hdg: 0, hostile: false, mach: '0.7' },
  ];

  contacts.forEach((ct, idx) => {
    const px = left + ct.x * innerW + Math.sin(t * 0.25 + idx) * 4;
    const py = top + ct.y * innerH + Math.cos(t * 0.2 + idx) * 3;
    const isBugged = idx === mfd.lockedTargetIdx;

    ctx.strokeStyle = ct.hostile ? (isBugged ? c.colAmber : c.colRed) : c.colCyan;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = 1.6;

    if (isBugged) {
      // Bugged target circle + velocity vector
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - 8, py + 14);
      ctx.stroke();
    } else {
      ctx.fillRect(px - 3, py - 3, 6, 6);
    }

    ctx.font = '600 9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(ct.alt, px + 8, py + 3);
  });

  // Acquisition cursor (two vertical bars)
  const curX = left + contacts[mfd.lockedTargetIdx].x * innerW;
  const curY = top + contacts[mfd.lockedTargetIdx].y * innerH;
  ctx.strokeStyle = c.colWhite;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(curX - 9, curY - 9);
  ctx.lineTo(curX - 9, curY + 9);
  ctx.moveTo(curX + 9, curY - 9);
  ctx.lineTo(curX + 9, curY + 9);
  ctx.stroke();

  // Bullseye & Master Arm tag
  ctx.fillStyle = c.colCyan;
  ctx.font = '600 10px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('B/E 245/38', left + 4, bottom - 20);

  const armState = switches.masterArm || 'OFF';
  ctx.fillStyle = armState === 'ARM' ? c.colAmber : c.colGreen;
  ctx.textAlign = 'right';
  ctx.fillText(armState === 'ARM' ? 'ARM' : armState === 'SIM' ? 'SIM' : 'SAFE', w - pad - 4, top + 14);
}

function drawHsdPage(ctx, w, h, pad, mfd, telemetry, t, c) {
  const cx = w / 2;
  const cy = mfd.hsdDep === 'DEP' ? h * 0.68 : h * 0.54;
  const rMax = Math.min(w, h) * 0.34;

  // Range rings
  ctx.strokeStyle = c.colDim;
  ctx.lineWidth = 1;
  [0.5, 1.0].forEach((frac) => {
    ctx.beginPath();
    ctx.arc(cx, cy, rMax * frac, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Compass ticks
  for (let deg = 0; deg < 360; deg += 30) {
    const rad = ((deg - 90) * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * (rMax - 5), cy + Math.sin(rad) * (rMax - 5));
    ctx.lineTo(cx + Math.cos(rad) * rMax, cy + Math.sin(rad) * rMax);
    ctx.stroke();
  }

  // Steerpoint route polyline
  const pts = [
    [cx - 38, cy + 28],
    [cx - 10, cy - 18],
    [cx + 28, cy - 42],
    [cx + 62, cy - 20],
  ];
  ctx.strokeStyle = c.colWhite;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();

  pts.forEach(([x, y], i) => {
    ctx.strokeStyle = i === 1 ? c.colAmber : c.colWhite;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.font = '600 9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(String(i + 3), x + 6, y + 3);
  });

  // SAM threat ring (SA-10)
  const samX = cx + 42;
  const samY = cy - 34;
  ctx.strokeStyle = c.colRed;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(samX, samY, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = c.colRed;
  ctx.font = '700 10px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('10', samX, samY + 3);

  // Ownship F-16 cross
  ctx.strokeStyle = c.colCyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 9);
  ctx.lineTo(cx, cy + 9);
  ctx.moveTo(cx - 8, cy - 1);
  ctx.lineTo(cx + 8, cy - 1);
  ctx.moveTo(cx - 4, cy + 7);
  ctx.lineTo(cx + 4, cy + 7);
  ctx.stroke();

  // Range & Scale readout
  ctx.fillStyle = c.colGreen;
  ctx.font = '700 11px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${mfd.hsdRange} NM`, pad + 4, pad + 14);
  ctx.fillStyle = c.colCyan;
  ctx.fillText('LINK16 ON', pad + 4, h - pad - 14);
}

function drawSmsPage(ctx, w, h, pad, mfd, switches, c) {
  const cx = w / 2;
  const arm = switches.masterArm || 'OFF';
  const weapons =
    mfd.smsMode === 'A-A'
      ? [
          { name: '4 AIM-120C', code: 'A120', stas: '1,2,8,9' },
          { name: '2 AIM-9X', code: 'A9X', stas: '3,7' },
          { name: '510 20MM GUN', code: 'GUN', stas: 'INT' },
        ]
      : [
          { name: '4 GBU-38 JDAM', code: 'GB38', stas: '3,7' },
          { name: '2 AGM-88 HARM', code: 'HARM', stas: '4,6' },
          { name: '2 370G TANK', code: 'TANK', stas: '4,6' },
        ];

  const sel = weapons[mfd.smsWeaponIdx % weapons.length];

  // Header status
  ctx.fillStyle = arm === 'ARM' ? c.colAmber : c.colGreen;
  ctx.font = '700 13px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`MASTER ARM: ${arm}`, cx, pad + 20);

  // Selected weapon highlight box
  ctx.strokeStyle = c.colGreen;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pad + 18, pad + 36, w - (pad + 18) * 2, 46);
  ctx.fillStyle = c.colWhite;
  ctx.font = '700 14px "IBM Plex Mono", monospace';
  ctx.fillText(sel.name, cx, pad + 56);
  ctx.fillStyle = c.colGreen;
  ctx.font = '600 10px "IBM Plex Mono", monospace';
  ctx.fillText(`RDY   STATIONS: ${sel.stas}`, cx, pad + 73);

  // Wing pylon schematic
  const wingY = h * 0.58;
  ctx.strokeStyle = c.colDim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad + 16, wingY);
  ctx.lineTo(w - pad - 16, wingY);
  ctx.stroke();

  const stations = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  stations.forEach((s, i) => {
    const sx = pad + 22 + ((w - (pad + 22) * 2) / 8) * i;
    const isSel = sel.stas.includes(s);
    ctx.fillStyle = isSel ? c.colAmber : c.colGreen;
    ctx.font = '700 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(s, sx, wingY - 8);
    ctx.fillRect(sx - 2, wingY + 4, 4, isSel ? 18 : 11);
  });

  // Inventory list
  ctx.font = '600 10px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  weapons.forEach((wp, idx) => {
    ctx.fillStyle = idx === mfd.smsWeaponIdx % weapons.length ? c.colAmber : c.colGreen;
    ctx.fillText(`${idx === mfd.smsWeaponIdx % weapons.length ? '>' : ' '} ${wp.name}`, pad + 20, h * 0.72 + idx * 15);
  });
}

function drawTgpPage(ctx, w, h, pad, mfd, switches, t, c) {
  const cx = w / 2;
  const cy = h / 2;

  // Simulated FLIR ground noise grid
  const bg = mfd.tgpPolarity === 'BHOT' ? '#0B1710' : '#040B06';
  ctx.fillStyle = bg;
  ctx.fillRect(pad, pad, w - pad * 2, h - pad * 2);

  // Simulated target compound thermal blob
  const driftX = Math.sin(t * 0.4) * 4;
  const driftY = Math.cos(t * 0.35) * 3;
  ctx.fillStyle = mfd.tgpPolarity === 'BHOT' ? '#020403' : 'rgba(34, 197, 94, 0.25)';
  ctx.fillRect(cx - 20 + driftX, cy - 10 + driftY, 40, 20);
  ctx.fillStyle = mfd.tgpPolarity === 'BHOT' ? '#010201' : 'rgba(226, 232, 240, 0.38)';
  ctx.fillRect(cx - 8 + driftX, cy - 5 + driftY, 16, 10);

  // TGP Crosshair & Tracking Gate
  ctx.strokeStyle = c.colWhite;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - 48, cy);
  ctx.lineTo(cx - 12, cy);
  ctx.moveTo(cx + 12, cy);
  ctx.lineTo(cx + 48, cy);
  ctx.moveTo(cx, cy - 48);
  ctx.lineTo(cx, cy - 12);
  ctx.moveTo(cx, cy + 12);
  ctx.lineTo(cx, cy + 48);
  ctx.stroke();

  const gate = mfd.tgpZoom === 'EXP' ? 22 : mfd.tgpZoom === 'NAR' ? 16 : 12;
  ctx.strokeStyle = c.colGreen;
  ctx.strokeRect(cx - gate, cy - gate, gate * 2, gate * 2);

  // Telemetry overlays
  ctx.fillStyle = c.colGreen;
  ctx.font = '700 10px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`MODE: ${mfd.tgpTrack}`, pad + 6, pad + 16);
  ctx.fillText(`POL : ${mfd.tgpPolarity}`, pad + 6, pad + 30);
  ctx.fillText(`LSR : ${switches.laserArm === 'ARM' ? 'ARM ' + mfd.tgpLaserCode : 'SAFE'}`, pad + 6, h - pad - 24);
  ctx.textAlign = 'right';
  ctx.fillText('L 12.4 NM', w - pad - 6, h - pad - 24);
  ctx.fillText('N 37°31.4\'', w - pad - 6, h - pad - 10);
}

function drawTestPage(ctx, w, h, pad, switches, c) {
  ctx.fillStyle = c.colWhite;
  ctx.font = '700 12px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('BIT / SYSTEM STATUS', w / 2, pad + 20);

  const items = [
    ['FLCS', 'PASS'],
    ['MMC', switches.avMmc === 'OFF' ? 'OFF' : 'PASS'],
    ['FCR', switches.fcrPwr === 'OFF' ? 'OFF' : 'PASS'],
    ['TGP', switches.rightHdpt === 'OFF' ? 'OFF' : 'RDY'],
    ['RWR', 'PASS'],
    ['CMDS', switches.cmdsMode === 'OFF' ? 'OFF' : 'GO'],
    ['INS', switches.insKnob === 'OFF' ? 'OFF' : 'ALIGN'],
    ['DTE', 'LOADED'],
  ];

  ctx.font = '600 11px "IBM Plex Mono", monospace';
  items.forEach(([sys, st], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = pad + 16 + col * ((w - pad * 2) / 2);
    const y = pad + 50 + row * 28;
    ctx.textAlign = 'left';
    ctx.fillStyle = c.colGreen;
    ctx.fillText(sys.padEnd(6, ' '), x, y);
    ctx.fillStyle = st === 'OFF' ? c.colAmber : c.colWhite;
    ctx.fillText(st, x + 52, y);
  });
}
