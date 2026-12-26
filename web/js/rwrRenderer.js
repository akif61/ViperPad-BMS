// ============================================================================
// ViperPad 4.37 — Authentic ALR-56M RWR Scope Renderer (Canvas)
// No fake radar sweep — true F-16 symbolic RWR with lethality rings, diamond
// priority marker, airborne hat chevron, and missile launch flash.
// ============================================================================

export function getDemoRwrContacts(timeSec) {
  return [
    {
      symbol: '29',
      bearingDeg: (35 + Math.sin(timeSec * 0.15) * 8 + 360) % 360,
      lethality: 0.72,
      airborne: true,
      selected: true,
      launch: Math.sin(timeSec * 0.45) > 0.78,
      newDetection: false,
    },
    {
      symbol: '10',
      bearingDeg: 138,
      lethality: 0.56,
      airborne: false,
      selected: false,
      launch: false,
      newDetection: false,
    },
    {
      symbol: '6',
      bearingDeg: 248,
      lethality: 0.42,
      airborne: false,
      selected: false,
      launch: false,
      newDetection: true,
    },
    {
      symbol: 'S',
      bearingDeg: 312,
      lethality: 0.30,
      airborne: false,
      selected: false,
      launch: false,
      newDetection: false,
    },
  ];
}

export function drawRwrScope(canvas, contacts, rwrState, theme, timeSec) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const size = canvas.clientWidth || 180;
  if (canvas.width !== Math.floor(size * dpr) || canvas.height !== Math.floor(size * dpr)) {
    canvas.width = Math.floor(size * dpr);
    canvas.height = Math.floor(size * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const isNvg = theme === 'nvg';
  const colBg = isNvg ? '#020603' : '#030905';
  const colFg = isNvg ? '#10B981' : '#22C55E';
  const colRing = isNvg ? 'rgba(16, 185, 129, 0.30)' : 'rgba(34, 197, 94, 0.32)';
  const colLaunch = isNvg ? '#6EE7B7' : '#EF4444';
  const colAmber = isNvg ? '#34D399' : '#EAB308';

  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.46;

  ctx.fillStyle = colBg;
  ctx.fillRect(0, 0, size, size);

  if (!rwrState.power) {
    ctx.fillStyle = colRing;
    ctx.font = '700 11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RWR OFF', cx, cy);
    return;
  }

  // Outer & inner lethality rings
  ctx.strokeStyle = colRing;
  ctx.lineWidth = 1;
  [1.0, 0.62, 0.25].forEach((f) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r * f, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Cardinal tick marks (30 deg increments)
  for (let deg = 0; deg < 360; deg += 30) {
    const rad = ((deg - 90) * Math.PI) / 180;
    const len = deg % 90 === 0 ? 7 : 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * (r - len), cy + Math.sin(rad) * (r - len));
    ctx.lineTo(cx + Math.cos(rad) * r, cy + Math.sin(rad) * r);
    ctx.stroke();
  }

  // Center ownship cross
  ctx.strokeStyle = colFg;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - 6, cy);
  ctx.lineTo(cx + 6, cy);
  ctx.moveTo(cx, cy - 6);
  ctx.lineTo(cx, cy + 6);
  ctx.stroke();

  // Mode indicator top-left inside perimeter
  ctx.fillStyle = colFg;
  ctx.font = '700 9px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (rwrState.sysTest) {
    ctx.fillText('SYS TEST OK', cx, cy - r * 0.55);
  }

  // Filter contacts if PRIORITY mode or UNKNOWN disabled
  let visible = contacts || [];
  if (!rwrState.unknown) {
    visible = visible.filter((c) => c.symbol !== 'U');
  }
  if (!rwrState.search) {
    visible = visible.filter((c) => c.symbol !== 'S');
  }
  if (rwrState.priority) {
    visible = visible.slice(0, 5);
  }

  const blink = Math.floor(timeSec * 4) % 2 === 0;

  visible.forEach((ct) => {
    // Higher lethality = closer to center (true ALR-56M behavior)
    const clamped = Math.max(0.1, Math.min(1.0, ct.lethality ?? 0.5));
    const dist = r * (1.02 - clamped * 0.78);
    const rad = ((ct.bearingDeg - 90) * Math.PI) / 180;
    const x = cx + Math.cos(rad) * dist;
    const y = cy + Math.sin(rad) * dist;

    // Threat symbol
    ctx.fillStyle = ct.launch ? (blink ? colLaunch : colAmber) : colFg;
    ctx.font = '700 12px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(ct.symbol), x, y);

    // Airborne chevron hat (^)
    if (ct.airborne) {
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 7);
      ctx.lineTo(x, y - 12);
      ctx.lineTo(x + 6, y - 7);
      ctx.stroke();
    }

    // Priority Diamond around primary threat
    if (ct.selected) {
      ctx.strokeStyle = ct.launch ? colLaunch : colFg;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x, y - 13);
      ctx.lineTo(x + 13, y);
      ctx.lineTo(x, y + 13);
      ctx.lineTo(x - 13, y);
      ctx.closePath();
      ctx.stroke();
    }

    // Missile launch flashing circle
    if (ct.launch && blink) {
      ctx.strokeStyle = colLaunch;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
}
