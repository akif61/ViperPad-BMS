// ============================================================================
// ViperPad 4.37 — Official Falcon BMS 4.37 Airport Diagrams & Approach Plates
// Clean, zero-dummy-UI viewer for ALL 24+ BMS KTO Charts (`Docs\03 KTO Charts`)
// + exact `Stations+Ils.dat` frequencies, Night-Invert, Pinch/Drag Zoom & MY JET
// ============================================================================

import { store } from '../store.js';
import { el, createPanelPlate } from '../components/controls.js';
import { KTO_AIRBASES, findNearestAirbase } from '../briefingParser.js';

export function createTaxiHubView(showToast) {
  const root = el('div', 'taxi-shell');

  let chartsIndex = {};
  let stations = [];
  let selectedAirbase = findNearestAirbase(store.state.telemetry.lat, store.state.telemetry.lon);
  let selectedChartRel = null;
  let nightInvert = true;

  const pan = { x: 0, y: 0, scale: 0.92 };

  // ======================== LEFT: OFFICIAL BMS AIRPORT CHART VIEWER ========================
  const stage = el('div', 'taxi-chart-stage');

  const chartImg = document.createElement('img');
  chartImg.className = 'taxi-chart-img night-invert';
  chartImg.alt = 'Official Falcon BMS 4.37 Airport Diagram';
  stage.appendChild(chartImg);

  const emptyNote = el('div', 'panel-subtag hidden', 'Loading official Falcon BMS 4.37 Airport Diagram...');
  stage.appendChild(emptyNote);

  const floatTop = el('div', 'map-float-top');
  const leftPills = el('div', 'glass-pill-group');

  const baseSelect = document.createElement('select');
  baseSelect.className = 'glass-btn active';
  baseSelect.style.background = '#111824';
  KTO_AIRBASES.forEach((ab) => {
    const opt = document.createElement('option');
    opt.value = ab.icao;
    opt.textContent = `${ab.icao} · ${ab.name}`;
    if (ab.icao === selectedAirbase.icao) opt.selected = true;
    baseSelect.appendChild(opt);
  });
  baseSelect.addEventListener('change', () => {
    const found = KTO_AIRBASES.find((b) => b.icao === baseSelect.value);
    if (found) {
      selectedAirbase = found;
      resetPan();
      selectDefaultChartForBase();
      rebuildSidebar();
    }
  });

  const btnNight = el('button', 'glass-btn active', 'NIGHT CHART');
  btnNight.type = 'button';
  btnNight.addEventListener('click', () => {
    nightInvert = !nightInvert;
    btnNight.classList.toggle('active', nightInvert);
    chartImg.classList.toggle('night-invert', nightInvert);
  });

  const btnMyJet = el('button', 'glass-btn green', '⌖ NEAREST BASE (MY JET)');
  btnMyJet.type = 'button';
  btnMyJet.addEventListener('click', () => {
    const nearest = findNearestAirbase(store.state.telemetry.lat, store.state.telemetry.lon);
    selectedAirbase = nearest;
    baseSelect.value = nearest.icao;
    resetPan();
    selectDefaultChartForBase();
    rebuildSidebar();
    showToast(`Nearest BMS airbase: ${nearest.icao} ${nearest.name}`);
  });

  leftPills.appendChild(baseSelect);
  leftPills.appendChild(btnNight);
  leftPills.appendChild(btnMyJet);
  floatTop.appendChild(leftPills);
  stage.appendChild(floatTop);

  const jetHud = el('div', 'map-legend-overlay');
  jetHud.style.fontSize = '11px';
  jetHud.style.padding = '6px 10px';
  stage.appendChild(jetHud);

  const rightTools = el('div', 'map-float-right-tools');
  const mkTool = (txt, title, fn) => {
    const b = el('button', 'map-tool-sq', txt);
    b.type = 'button';
    b.title = title;
    b.addEventListener('click', fn);
    return b;
  };
  rightTools.appendChild(mkTool('+', 'Zoom In', () => { pan.scale = Math.min(4.5, pan.scale * 1.25); applyTransform(); }));
  rightTools.appendChild(mkTool('−', 'Zoom Out', () => { pan.scale = Math.max(0.35, pan.scale / 1.25); applyTransform(); }));
  rightTools.appendChild(mkTool('⤢', 'Fit Chart', () => fitChartToViewport()));
  stage.appendChild(rightTools);

  // Smooth touch drag + pinch zoom + mouse wheel
  const activePointers = new Map();
  let lastPinchDist = null;
  let dragLast = null;

  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, select')) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    stage.setPointerCapture?.(e.pointerId);
    if (activePointers.size === 1) {
      dragLast = { x: e.clientX, y: e.clientY };
      lastPinchDist = null;
    } else if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  });

  stage.addEventListener('pointermove', (e) => {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 1 && dragLast) {
      pan.x += e.clientX - dragLast.x;
      pan.y += e.clientY - dragLast.y;
      dragLast = { x: e.clientX, y: e.clientY };
      applyTransform();
    } else if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinchDist && dist > 10) {
        pan.scale = Math.max(0.35, Math.min(4.5, pan.scale * (dist / lastPinchDist)));
        applyTransform();
      }
      lastPinchDist = dist;
    }
  });

  const endPtr = (e) => {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) lastPinchDist = null;
    if (activePointers.size === 1) {
      const only = Array.from(activePointers.values())[0];
      dragLast = { x: only.x, y: only.y };
    } else {
      dragLast = null;
    }
  };
  stage.addEventListener('pointerup', endPtr);
  stage.addEventListener('pointercancel', endPtr);
  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    pan.scale = Math.max(0.35, Math.min(4.5, pan.scale * (e.deltaY < 0 ? 1.16 : 1 / 1.16)));
    applyTransform();
  }, { passive: false });

  root.appendChild(stage);

  // ======================== RIGHT SIDEBAR: AIRFIELD COMMS & OFFICIAL PLATES ========================
  const side = el('div', 'map-side-drawer');

  const infoPanel = createPanelPlate('AIRFIELD COMMS & NAV', 'BMS STATIONS+ILS.DAT');
  const infoBody = infoPanel.body;
  side.appendChild(infoPanel.plate);

  const platesPanel = createPanelPlate('OFFICIAL BMS PLATES', 'AIRPORT / EOR / ILS / SID');
  const platesList = el('div', 'chart-chip-list');
  platesPanel.body.appendChild(platesList);
  side.appendChild(platesPanel.plate);

  root.appendChild(side);

  function resetPan() {
    pan.x = 0;
    pan.y = 0;
    pan.scale = 0.85;
    applyTransform();
  }

  function fitChartToViewport() {
    const sw = stage.clientWidth || 720;
    const sh = stage.clientHeight || 560;
    const fit = Math.min((sw * 0.94) / (chartImg.naturalWidth || 1000), (sh * 0.92) / (chartImg.naturalHeight || 1400));
    pan.x = 0;
    pan.y = 0;
    pan.scale = Math.max(0.35, Math.min(1.6, fit));
    applyTransform();
  }

  function applyTransform() {
    chartImg.style.transform = `translate(${pan.x}px, ${pan.y}px) scale(${pan.scale})`;
  }

  function findChartsForBase(ab) {
    if (chartsIndex[ab.chartKey]) return chartsIndex[ab.chartKey].charts || [];
    const lower = ab.chartKey.toLowerCase();
    for (const [k, v] of Object.entries(chartsIndex)) {
      if (k.toLowerCase().includes(lower) || lower.includes(k.toLowerCase())) {
        return v.charts || [];
      }
    }
    return [];
  }

  function findStationForBase(ab) {
    return stations.find((s) => s.icao === ab.icao) || null;
  }

  function selectDefaultChartForBase() {
    const list = findChartsForBase(selectedAirbase);
    if (list.length > 0) {
      const airportChart = list.find((c) => c.kind === 'AIRPORT') || list[0];
      loadChartRel(airportChart.rel);
    } else {
      selectedChartRel = null;
      chartImg.classList.add('hidden');
      emptyNote.classList.remove('hidden');
      emptyNote.textContent = `Official chart PNGs load automatically when served by bms437_bridge.py on your BMS PC.`;
    }
  }

  function loadChartRel(rel) {
    selectedChartRel = rel;
    chartImg.classList.remove('hidden');
    emptyNote.classList.add('hidden');
    chartImg.src = `./api/charts/file?rel=${encodeURIComponent(rel)}`;
    chartImg.onload = () => fitChartToViewport();
  }

  function rebuildSidebar() {
    const ab = selectedAirbase;
    const st = findStationForBase(ab);

    infoBody.innerHTML = '';
    const kv = el('div', 'briefing-kv-grid');
    [
      ['AIRFIELD', `${ab.icao} · ${ab.name}`],
      ['ELEV / RWY', `${ab.elev} FT · ${ab.rwyLabel}`],
      ['RWY LENGTH', `${ab.rwyLenFt} FT`],
      ['TACAN / ILS', `${st?.tacan || ab.tacan} · ${(st?.ils?.[0]) || ab.ils}`],
      ['ATIS', st?.atis || ab.atis],
      ['GROUND', st?.ground || ab.ground],
      ['TOWER UHF', st?.towerUhf || ab.tower],
      ['TOWER VHF', st?.towerVhf || ab.towerVhf],
      ['BASE OPS', st?.ops || ab.ops],
      ['APP / DEP', st?.approach || ab.dep],
    ].forEach(([k, v]) => {
      const c = el('div', 'stat-card');
      c.appendChild(el('span', 'stat-lbl', k));
      const val = el('span', 'mono', v);
      val.style.fontSize = '12px';
      val.style.fontWeight = '700';
      val.style.color = 'var(--status-ok)';
      c.appendChild(val);
      kv.appendChild(c);
    });
    infoBody.appendChild(kv);

    platesList.innerHTML = '';
    const charts = findChartsForBase(ab);
    if (charts.length === 0) {
      platesList.appendChild(el('span', 'panel-subtag', 'Start bms437_bridge.py to load all BMS KTO PNG charts.'));
    } else {
      charts.forEach((ch) => {
        const chip = el('button', `chart-chip${ch.rel === selectedChartRel ? ' active' : ''}`, ch.name.replace(ab.chartKey + ' ', ''));
        chip.type = 'button';
        chip.addEventListener('click', () => {
          loadChartRel(ch.rel);
          rebuildSidebar();
        });
        platesList.appendChild(chip);
      });
    }
  }

  function update(state) {
    const tel = state.telemetry;
    const distNm = Math.hypot(
      (tel.lat - selectedAirbase.lat) * 60,
      (tel.lon - selectedAirbase.lon) * 60 * Math.cos((selectedAirbase.lat * Math.PI) / 180)
    ).toFixed(1);
    jetHud.innerHTML =
      `<span style="color:#00F5FF">MY JET: ${tel.onGround ? 'ON GROUND' : 'AIRBORNE'}</span>` +
      `<span style="color:#F59E0B">HDG ${String(Math.round(tel.heading || 0)).padStart(3, '0')}°</span>` +
      `<span style="color:#22C55E">GS ${Math.round(tel.kias || 0)} KT</span>` +
      `<span>DIST TO ${selectedAirbase.icao}: ${distNm} NM</span>`;
  }

  fetch('./api/charts/index')
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data) {
        chartsIndex = data.airbases || {};
        stations = data.stations || [];
        selectDefaultChartForBase();
        rebuildSidebar();
      }
    })
    .catch(() => {
      selectDefaultChartForBase();
      rebuildSidebar();
    });

  rebuildSidebar();
  update(store.state);

  return { element: root, update };
}
