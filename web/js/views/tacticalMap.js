// ============================================================================
// ViperPad 4.37 — 4K Official Falcon BMS Korea Tactical Moving Map
// Supports: BMS TACTICAL 4K | DARK NIGHT 4K | ELEVATION 4K | RNAV AIRWAYS
// High-contrast F-16 Ownship & Bullseye + Only plots REAL mission route/threats!
// ============================================================================

import { store } from '../store.js';
import { el, createPanelPlate } from '../components/controls.js';
import { KTO_AIRBASES, createDemoBriefing, parseBmsBriefingText } from '../briefingParser.js';

const KTO_SIZE_FT = 3359580.05;
const KTO_SIZE_KM = 1024.0;
// Calibrated Falcon BMS Korea KTO projection (verified against Korea_UI_Map_4k.png,
// Korea_Airbases.png & live BMS FlightData2 lat/lon vs x/y telemetry):
// Convergent meridians centered on 127.85°E (1024 x 1024 km theater)
const KTO_LAT_MIN = 33.84375;
const KTO_LAT_SPAN = 9.2116; // 1024 km / 111.164 km per deg -> top = 43.055°N
const KTO_CENTER_LON = 127.85;

function latLonToKtoUV(lat, lon) {
  const v = 1.0 - (lat - KTO_LAT_MIN) / KTO_LAT_SPAN;
  const cosLat = Math.cos((lat * Math.PI) / 180);
  const kmEastFromCenter = (lon - KTO_CENTER_LON) * 111.32 * cosLat;
  const u = 0.5 + kmEastFromCenter / KTO_SIZE_KM;
  return [u, v];
}

function ktoXYToLatLon(xFt, yFt) {
  const v = 1.0 - xFt / KTO_SIZE_FT;
  const u = yFt / KTO_SIZE_FT;
  const lat = KTO_LAT_MIN + (1.0 - v) * KTO_LAT_SPAN;
  const cosLat = Math.cos((lat * Math.PI) / 180);
  const lon = KTO_CENTER_LON + ((u - 0.5) * KTO_SIZE_KM) / (111.32 * cosLat);
  return { lat: Number(lat.toFixed(5)), lon: Number(lon.toFixed(5)) };
}

export function createTacticalMapView(showToast, focusTarget = null) {
  const root = el('div', 'fullmap-shell');

  let lastAnchorKey = '';
  let briefing = getActiveBriefing();
  let activeLayer = 'dark'; // dark | ui | elev | rnav (default DARK NIGHT 4K for crisp cockpit visibility!)
  let showThreats = true;
  let showBullseye = true;
  let showRoute = true;
  let followOwnship = false;
  let highlightedThreatId = focusTarget?.threatId || null;

  const cam = { u: 0.39, v: 0.64, scale: 1.75 };

  const mapImages = { ui: null, airbases: null, elev: null, rnav: null };

  function getLiveAirbaseAnchor(state) {
    const t = state?.telemetry;
    if (!t) return null;
    if (t.airbaseX > 10000 && t.airbaseY > 10000 && t.airbaseX < KTO_SIZE_FT && t.airbaseY < KTO_SIZE_FT) {
      return ktoXYToLatLon(t.airbaseX, t.airbaseY);
    }
    return null;
  }

  function getActiveBriefing() {
    if (store.state.briefingRaw) {
      const anchor = getLiveAirbaseAnchor(store.state);
      lastAnchorKey = anchor ? `${anchor.lat.toFixed(2)},${anchor.lon.toFixed(2)}` : '';
      return parseBmsBriefingText(store.state.briefingRaw, store.state.briefingMeta, anchor);
    }
    // When connected LIVE to BMS without a printed briefing, do NOT draw fake Gunsan->Haeju demo route/threats!
    if (store.state.connection.status === 'live') {
      const empty = createDemoBriefing();
      empty.steerpoints = [];
      empty.threats = [];
      empty.sourceLabel = 'LIVE BMS (Click PRINT in BMS Briefing to plot mission route)';
      return empty;
    }
    return createDemoBriefing();
  }

  function loadMapLayer(layer) {
    const imgKey = layer === 'dark' ? 'ui' : layer;
    if (mapImages[imgKey]) return;
    const img = new Image();
    img.onload = () => {
      mapImages[imgKey] = img;
      renderMap(store.state);
    };
    img.onerror = () => renderMap(store.state);
    img.src = `./api/maps/${imgKey}`;
  }

  loadMapLayer('ui');

  // ======================== LEFT: FULL-BLEED 4K MAP STAGE ========================
  const stage = el('div', 'fullmap-stage');
  const canvas = el('canvas', 'map-canvas');
  stage.appendChild(canvas);

  const floatTop = el('div', 'map-float-top');

  const layerGrp = el('div', 'glass-pill-group');
  const layerBtns = {};
  [
    { id: 'dark', label: 'DARK NIGHT 4K' },
    { id: 'ui', label: 'TACTICAL 4K' },
    { id: 'airbases', label: 'AIRBASES 4K' },
    { id: 'elev', label: 'ELEVATION 4K' },
    { id: 'rnav', label: 'RNAV 4K' },
  ].forEach((ld) => {
    const b = el('button', `glass-btn${ld.id === activeLayer ? ' active' : ''}`, ld.label);
    b.type = 'button';
    b.addEventListener('click', () => {
      activeLayer = ld.id;
      loadMapLayer(ld.id);
      Object.entries(layerBtns).forEach(([k, n]) => n.classList.toggle('active', k === activeLayer));
      renderMap(store.state);
    });
    layerBtns[ld.id] = b;
    layerGrp.appendChild(b);
  });

  const toggleGrp = el('div', 'glass-pill-group');
  const btnRoute = el('button', 'glass-btn active', 'ROUTE');
  btnRoute.type = 'button';
  btnRoute.addEventListener('click', () => {
    showRoute = !showRoute;
    btnRoute.classList.toggle('active', showRoute);
    renderMap(store.state);
  });

  const btnThreats = el('button', 'glass-btn active', 'SAM RINGS');
  btnThreats.type = 'button';
  btnThreats.addEventListener('click', () => {
    showThreats = !showThreats;
    btnThreats.classList.toggle('active', showThreats);
    renderMap(store.state);
  });

  const btnBulls = el('button', 'glass-btn active', 'BULLSEYE');
  btnBulls.type = 'button';
  btnBulls.addEventListener('click', () => {
    showBullseye = !showBullseye;
    btnBulls.classList.toggle('active', showBullseye);
    renderMap(store.state);
  });

  const btnFollow = el('button', 'glass-btn', 'FOLLOW F-16');
  btnFollow.type = 'button';
  btnFollow.addEventListener('click', () => {
    followOwnship = !followOwnship;
    btnFollow.classList.toggle('green', followOwnship);
    if (followOwnship) centerOnOwnship(store.state);
    renderMap(store.state);
  });

  const btnPullBrf = el('button', 'glass-btn', '↻ BRIEF');
  btnPullBrf.type = 'button';
  btnPullBrf.title = 'Pull latest BMS PRINT briefing.txt steerpoints & threats';
  btnPullBrf.addEventListener('click', async () => {
    const ok = await store.fetchBridgeBriefing();
    briefing = getActiveBriefing();
    rebuildSidebar();
    fitRouteOrOwnship(store.state);
    renderMap(store.state);
    showToast?.(
      briefing.steerpoints?.length
        ? `Loaded ${briefing.steerpoints.length} mission steerpoints`
        : ok
          ? 'Briefing synced (no steerpoint table found in briefing.txt)'
          : 'Click PRINT in BMS Briefing first'
    );
  });

  toggleGrp.appendChild(btnRoute);
  toggleGrp.appendChild(btnThreats);
  toggleGrp.appendChild(btnBulls);
  toggleGrp.appendChild(btnFollow);
  toggleGrp.appendChild(btnPullBrf);

  floatTop.appendChild(layerGrp);
  floatTop.appendChild(toggleGrp);
  stage.appendChild(floatTop);

  const hudBox = el('div', 'map-legend-overlay');
  hudBox.style.fontSize = '11px';
  hudBox.style.padding = '6px 10px';
  stage.appendChild(hudBox);

  const rightTools = el('div', 'map-float-right-tools');
  const mkTool = (txt, title, onClick) => {
    const b = el('button', 'map-tool-sq', txt);
    b.type = 'button';
    b.title = title;
    b.addEventListener('click', onClick);
    return b;
  };
  rightTools.appendChild(mkTool('+', 'Zoom In', () => { cam.scale = Math.min(16, cam.scale * 1.4); renderMap(store.state); }));
  rightTools.appendChild(mkTool('−', 'Zoom Out', () => { cam.scale = Math.max(0.75, cam.scale / 1.4); renderMap(store.state); }));
  rightTools.appendChild(mkTool('⌖', 'Center Ownship F-16', () => { centerOnOwnship(store.state); cam.scale = Math.max(cam.scale, 3.2); renderMap(store.state); }));
  rightTools.appendChild(mkTool('⤢', 'Fit Mission / Ownship', () => { followOwnship = false; btnFollow.classList.remove('green'); fitRouteOrOwnship(store.state); renderMap(store.state); }));
  stage.appendChild(rightTools);

  // Multi-touch Pinch-to-Zoom + Pan + Wheel Zoom on 4K Map
  const mapPtrs = new Map();
  let lastPinchDist = null;
  let drag = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    mapPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    followOwnship = false;
    btnFollow.classList.remove('green');
    if (mapPtrs.size === 1) {
      drag = { x: e.clientX, y: e.clientY };
      lastPinchDist = null;
    } else if (mapPtrs.size === 2) {
      drag = null;
      const pts = Array.from(mapPtrs.values());
      lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  });
  stage.addEventListener('pointermove', (e) => {
    if (!mapPtrs.has(e.pointerId)) return;
    mapPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (mapPtrs.size === 1 && drag) {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag = { x: e.clientX, y: e.clientY };
      const mapPx = Math.min(canvas.clientWidth || 600, canvas.clientHeight || 500) * cam.scale;
      cam.u = Math.max(0.02, Math.min(0.98, cam.u - dx / mapPx));
      cam.v = Math.max(0.02, Math.min(0.98, cam.v - dy / mapPx));
      renderMap(store.state);
    } else if (mapPtrs.size === 2) {
      const pts = Array.from(mapPtrs.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinchDist && dist > 12) {
        cam.scale = Math.max(0.75, Math.min(16, cam.scale * (dist / lastPinchDist)));
        renderMap(store.state);
      }
      lastPinchDist = dist;
    }
  });
  const endMapPtr = (e) => {
    mapPtrs.delete(e.pointerId);
    if (mapPtrs.size < 2) lastPinchDist = null;
    if (mapPtrs.size === 1) {
      const only = Array.from(mapPtrs.values())[0];
      drag = { x: only.x, y: only.y };
    } else {
      drag = null;
    }
  };
  stage.addEventListener('pointerup', endMapPtr);
  stage.addEventListener('pointercancel', endMapPtr);
  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    cam.scale = Math.max(0.75, Math.min(16, cam.scale * (e.deltaY < 0 ? 1.2 : 1 / 1.2)));
    renderMap(store.state);
  }, { passive: false });

  root.appendChild(stage);

  // ======================== RIGHT SIDEBAR ========================
  const side = el('div', 'map-side-drawer');

  const ownPanel = createPanelPlate('OWNSHIP TELEMETRY', 'LIVE BMS 4.37');
  const ownKv = el('div', 'briefing-kv-grid');
  const mkOwnStat = (lbl) => {
    const c = el('div', 'stat-card');
    c.appendChild(el('span', 'stat-lbl', lbl));
    const v = el('span', 'stat-val mono', '--');
    v.style.fontSize = '13px';
    c.appendChild(v);
    ownKv.appendChild(c);
    return v;
  };
  const vHdg = mkOwnStat('HEADING');
  const vSpd = mkOwnStat('IAS / GS');
  const vAlt = mkOwnStat('ALTITUDE');
  const vBulls = mkOwnStat('BULLSEYE');
  ownPanel.body.appendChild(ownKv);
  side.appendChild(ownPanel.plate);

  const stptPanel = createPanelPlate('MISSION STEERPOINTS', 'FROM BMS PRINT');
  const stptList = el('div', 'comms-ladder-stack');
  stptPanel.body.appendChild(stptList);
  side.appendChild(stptPanel.plate);

  const thPanel = createPanelPlate('BRIEFED THREATS', 'FROM BMS PRINT');
  const thList = el('div', 'comms-ladder-stack');
  thPanel.body.appendChild(thList);
  side.appendChild(thPanel.plate);

  root.appendChild(side);

  function latLonToUV(lat, lon) {
    return latLonToKtoUV(lat, lon);
  }

  function ownshipToUV(tel) {
    if (tel.x > 10000 && tel.y > 10000 && tel.x < KTO_SIZE_FT && tel.y < KTO_SIZE_FT) {
      return [tel.y / KTO_SIZE_FT, 1.0 - tel.x / KTO_SIZE_FT];
    }
    return latLonToUV(tel.lat || 37.09, tel.lon || 127.03);
  }

  function centerOnOwnship(state) {
    const [u, v] = ownshipToUV(state.telemetry);
    cam.u = u;
    cam.v = v;
  }

  function fitRouteOrOwnship(state) {
    const pts = briefing.steerpoints || [];
    if (pts.length > 0) {
      let sumU = 0, sumV = 0;
      pts.forEach((p) => {
        const [u, v] = latLonToUV(p.lat, p.lon);
        sumU += u;
        sumV += v;
      });
      cam.u = sumU / pts.length;
      cam.v = sumV / pts.length;
      cam.scale = 2.4;
    } else {
      centerOnOwnship(state);
      cam.scale = 2.2;
    }
  }

  function rebuildSidebar() {
    stptList.innerHTML = '';
    if (!briefing.steerpoints || briefing.steerpoints.length === 0) {
      stptList.appendChild(el('div', 'panel-subtag', 'No mission steerpoints loaded. Click PRINT in BMS Briefing to plot your real flight plan.'));
    } else {
      briefing.steerpoints.forEach((sp) => {
        const btn = el('button', 'comm-rung');
        btn.type = 'button';
        btn.style.padding = '6px 8px';
        btn.innerHTML =
          `<span class="comm-step-badge">${sp.num}</span>` +
          `<div><div style="font-weight:700;font-size:12px">${sp.desc}</div><div style="font-size:10px;color:var(--text-muted)">${sp.time} · ${sp.alt} · ${String(sp.hdg).padStart(3, '0')}°</div></div>` +
          `<span class="ctrl-state-tag ${/TARGET/i.test(sp.action) ? 'danger' : 'warn'}">${sp.dist}NM</span>`;
        btn.addEventListener('click', () => {
          const [u, v] = latLonToUV(sp.lat, sp.lon);
          cam.u = u;
          cam.v = v;
          cam.scale = Math.max(cam.scale, 3.2);
          renderMap(store.state);
        });
        stptList.appendChild(btn);
      });
    }

    thList.innerHTML = '';
    if (!briefing.threats || briefing.threats.length === 0) {
      thList.appendChild(el('div', 'panel-subtag', 'No threat rings in current briefing.'));
    } else {
      briefing.threats.forEach((t) => {
        const btn = el('button', `comm-rung${highlightedThreatId === t.id ? ' active-rung' : ''}`);
        btn.type = 'button';
        btn.style.padding = '6px 8px';
        btn.innerHTML =
          `<span class="threat-rwr-chip" style="width:28px;height:28px;font-size:11px">${t.rwr}</span>` +
          `<div><div style="font-weight:700;font-size:12px">${t.code}</div><div style="font-size:10px;color:var(--text-muted)">${t.location}</div></div>` +
          `<span class="threat-badge ${t.risk}">${t.rangeNm}NM</span>`;
        btn.addEventListener('click', () => {
          highlightedThreatId = t.id;
          showThreats = true;
          btnThreats.classList.add('active');
          const [u, v] = latLonToUV(t.lat, t.lon);
          cam.u = u;
          cam.v = v;
          cam.scale = Math.max(cam.scale, 3.0);
          rebuildSidebar();
          renderMap(store.state);
        });
        thList.appendChild(btn);
      });
    }
  }

  function renderMap(state) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 720;
    const h = canvas.clientHeight || 520;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const tel = state.telemetry;
    if (followOwnship) centerOnOwnship(state);

    const isNvg = state.theme === 'nvg';
    ctx.fillStyle = isNvg ? '#020704' : '#060A10';
    ctx.fillRect(0, 0, w, h);

    const mapPx = Math.min(w, h) * cam.scale;
    const cx = w / 2;
    const cy = h / 2;
    const uvToScreen = (u, v) => [cx + (u - cam.u) * mapPx, cy + (v - cam.v) * mapPx];

    // 1. Draw Crisp Full 4096x4096 BMS Korea Map
    const imgKey = activeLayer === 'dark' ? 'ui' : activeLayer;
    const img = mapImages[imgKey];
    const [x0, y0] = uvToScreen(0, 0);
    if (img) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (isNvg) {
        ctx.filter = 'invert(0.88) hue-rotate(95deg) saturate(1.4) brightness(0.55)';
      } else if (activeLayer === 'dark' || state.theme === 'night') {
        ctx.filter = 'invert(0.90) hue-rotate(195deg) saturate(0.85) brightness(0.76) contrast(1.18)';
      }
      ctx.drawImage(img, x0, y0, mapPx, mapPx);
      ctx.restore();
    } else {
      ctx.strokeStyle = 'rgba(56,189,248,0.12)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 16; i++) {
        const [gx] = uvToScreen(i / 16, 0);
        const [, gy] = uvToScreen(0, i / 16);
        ctx.beginPath();
        ctx.moveTo(gx, y0);
        ctx.lineTo(gx, y0 + mapPx);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x0, gy);
        ctx.lineTo(x0 + mapPx, gy);
        ctx.stroke();
      }
    }

    const pxPerNm = mapPx / 552.9;

    // 2. HIGH-CONTRAST BULLSEYE (Dark halo + Electric Magenta rings & crosshairs)
    if (showBullseye) {
      const [bu, bv] =
        tel.bullseyeX > 10000 && tel.bullseyeY > 10000
          ? [tel.bullseyeY / KTO_SIZE_FT, 1.0 - tel.bullseyeX / KTO_SIZE_FT]
          : latLonToUV(38.0, 126.67);
      const [bx, by] = uvToScreen(bu, bv);
      const bCol = isNvg ? '#34D399' : '#FF2E93';

      ctx.save();
      [30, 60, 90, 120].forEach((nm) => {
        const r = nm * pxPerNm;
        // Dark contrast halo
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.78)';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.stroke();

        // Electric magenta ring
        ctx.strokeStyle = bCol;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.stroke();

        // Range pill label at top of each ring
        const lbl = `${nm}NM`;
        ctx.font = '700 10px "JetBrains Mono", monospace';
        const tw = ctx.measureText(lbl).width + 8;
        ctx.fillStyle = 'rgba(5, 8, 13, 0.88)';
        ctx.fillRect(bx - tw / 2, by - r - 8, tw, 15);
        ctx.fillStyle = bCol;
        ctx.textAlign = 'center';
        ctx.fillText(lbl, bx, by - r + 3);
      });

      // Center Bullseye Cross + Badge
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bx - 12, by); ctx.lineTo(bx + 12, by);
      ctx.moveTo(bx, by - 12); ctx.lineTo(bx, by + 12);
      ctx.stroke();

      ctx.strokeStyle = bCol;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(bx - 12, by); ctx.lineTo(bx + 12, by);
      ctx.moveTo(bx, by - 12); ctx.lineTo(bx, by + 12);
      ctx.stroke();

      ctx.fillStyle = 'rgba(5, 8, 13, 0.92)';
      ctx.fillRect(bx - 34, by + 10, 68, 16);
      ctx.strokeStyle = bCol;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx - 34, by + 10, 68, 16);
      ctx.fillStyle = bCol;
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('BULLSEYE', bx, by + 22);
      ctx.restore();
    }

    // 3. SAM Threat Rings (only real briefed threats!)
    if (showThreats && briefing.threats && briefing.threats.length > 0) {
      briefing.threats.forEach((t) => {
        const [tu, tv] = latLonToUV(t.lat, t.lon);
        const [tx, ty] = uvToScreen(tu, tv);
        const rPx = t.rangeNm * pxPerNm;
        const isHi = highlightedThreatId === t.id;
        ctx.beginPath();
        ctx.arc(tx, ty, rPx, 0, Math.PI * 2);
        ctx.fillStyle = isHi ? 'rgba(239, 68, 68, 0.30)' : 'rgba(239, 68, 68, 0.14)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.7)';
        ctx.lineWidth = isHi ? 4.5 : 3.2;
        ctx.stroke();
        ctx.strokeStyle = isNvg ? '#34D399' : '#EF4444';
        ctx.lineWidth = isHi ? 2.6 : 1.8;
        ctx.stroke();

        ctx.fillStyle = 'rgba(8,10,14,0.88)';
        ctx.fillRect(tx - 40, ty - 8, 80, 16);
        ctx.fillStyle = '#FCA5A5';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${t.code} ${t.rangeNm}NM`, tx, ty + 3);
      });
    }

    // 4. Steerpoint Route Polyline (only real briefed steerpoints!)
    const pts = briefing.steerpoints || [];
    if (showRoute && pts.length > 0) {
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      pts.forEach((sp, i) => {
        const [u, v] = latLonToUV(sp.lat, sp.lon);
        const [x, y] = uvToScreen(u, v);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      ctx.strokeStyle = isNvg ? '#6EE7B7' : '#FACC15';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      pts.forEach((sp) => {
        const [u, v] = latLonToUV(sp.lat, sp.lon);
        const [x, y] = uvToScreen(u, v);
        const isTgt = /TARGET|STRIKE/i.test(sp.action + sp.desc);
        ctx.fillStyle = isTgt ? '#EF4444' : '#0B0F15';
        ctx.strokeStyle = isTgt ? '#FFFFFF' : '#FACC15';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(x, y, isTgt ? 7.5 : 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(5,8,13,0.85)';
        ctx.fillRect(x + 9, y - 7, 56, 15);
        ctx.fillStyle = isTgt ? '#FCA5A5' : '#FDE047';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`STPT ${sp.num}`, x + 12, y + 4);
      });
    }

    // 5. HIGH-CONTRAST LIVE OWNSHIP F-16 (Thick black halo + blazing neon cyan + outer ring!)
    const [ou, ov] = ownshipToUV(tel);
    const [ox, oy] = uvToScreen(ou, ov);
    const jetCol = isNvg ? '#6EE7B7' : '#00F5FF';

    ctx.save();
    ctx.translate(ox, oy);

    // Pulsing visibility beacon ring around ownship
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.82)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = jetCol;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(((tel.heading || 0) * Math.PI) / 180);

    // Bold heading vector line with black halo
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(0, -56);
    ctx.stroke();
    ctx.strokeStyle = jetCol;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(0, -56);
    ctx.stroke();

    // Large F-16 Silhouette with thick black outline for 100% visibility on ANY terrain!
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(3.5, -4);
    ctx.lineTo(14, 3);
    ctx.lineTo(14, 7.5);
    ctx.lineTo(3.5, 6);
    ctx.lineTo(3.5, 12);
    ctx.lineTo(8, 14.5);
    ctx.lineTo(8, 17);
    ctx.lineTo(0, 14.5);
    ctx.lineTo(-8, 17);
    ctx.lineTo(-8, 14.5);
    ctx.lineTo(-3.5, 12);
    ctx.lineTo(-3.5, 6);
    ctx.lineTo(-14, 7.5);
    ctx.lineTo(-14, 3);
    ctx.lineTo(-3.5, -4);
    ctx.closePath();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.fillStyle = jetCol;
    ctx.fill();
    ctx.restore();

    // Ownship callout tag below aircraft
    ctx.fillStyle = 'rgba(5, 8, 13, 0.92)';
    ctx.fillRect(ox - 44, oy + 26, 88, 17);
    ctx.strokeStyle = jetCol;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(ox - 44, oy + 26, 88, 17);
    ctx.fillStyle = jetCol;
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`F-16 ${Math.round(tel.kias || 0)}KT`, ox, oy + 38);

    // Update Telemetry Sidebar & HUD
    vHdg.textContent = `${String(Math.round(tel.heading || 0)).padStart(3, '0')}°`;
    vSpd.textContent = `${Math.round(tel.kias || 0)} KT`;
    vAlt.textContent = `${Math.round(tel.altFt || 0)} FT`;

    let bullsStr = '—';
    if (tel.bullseyeX > 1000 && tel.x > 1000) {
      const dx = tel.x - tel.bullseyeX;
      const dy = tel.y - tel.bullseyeY;
      const distNm = Math.round(Math.hypot(dx, dy) / 6076.12);
      const brg = Math.round(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360);
      bullsStr = `${String(brg).padStart(3, '0')}° / ${distNm} NM`;
    }
    vBulls.textContent = bullsStr;

    hudBox.innerHTML =
      `<span style="color:#00F5FF">F-16: ${(tel.lat || 0).toFixed(4)}N ${(tel.lon || 0).toFixed(4)}E</span>` +
      `<span style="color:#FF2E93">BULLS: ${bullsStr}</span>` +
      `<span style="color:#22C55E">LAYER: ${activeLayer.toUpperCase()} 4K</span>`;
  }

  if (focusTarget && typeof focusTarget.lat === 'number' && typeof focusTarget.lon === 'number') {
    const [u, v] = latLonToUV(focusTarget.lat, focusTarget.lon);
    cam.u = u;
    cam.v = v;
    cam.scale = 3.6;
  } else {
    fitRouteOrOwnship(store.state);
  }

  rebuildSidebar();

  return {
    element: root,
    update(state) {
      if (state.briefingRaw) {
        const anchor = getLiveAirbaseAnchor(state);
        const key = anchor ? `${anchor.lat.toFixed(2)},${anchor.lon.toFixed(2)}` : '';
        if (key && key !== lastAnchorKey) {
          briefing = getActiveBriefing();
          rebuildSidebar();
        }
      }
      renderMap(state);
    },
    onChannel(channel) {
      if (channel === 'briefing' || channel === 'connection') {
        briefing = getActiveBriefing();
        rebuildSidebar();
        renderMap(store.state);
      }
    },
    needsAnimationLoop: true,
  };
}
