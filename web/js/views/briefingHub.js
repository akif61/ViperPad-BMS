// ============================================================================
// ViperPad 4.37 — Creative Modern Mission Briefing Dossier & Comms Step-Ladder
// Zero boring spreadsheet tabs: Hero Mission Banner, Visual Route Ribbon,
// Interactive Vertical Comms Step-Ladder, Target DMPI Card & Threat Intel Deck!
// ============================================================================

import { store } from '../store.js';
import { el, createPanelPlate } from '../components/controls.js';
import { createDemoBriefing, parseBmsBriefingText } from '../briefingParser.js';

export function createBriefingHubView(showToast, onJumpToMap, onJumpToTaxi) {
  const root = el('div', 'dossier-shell');

  let briefing = store.state.briefingRaw
    ? parseBmsBriefingText(store.state.briefingRaw, store.state.briefingMeta)
    : createDemoBriefing();

  let activeCommStep = 1;
  let showRawDrawer = false;

  // Hidden upload input for manual briefing.txt
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = '.txt,text/plain';
  fileInput.className = 'hidden';
  fileInput.addEventListener('change', async (ev) => {
    const f = ev.target.files && ev.target.files[0];
    if (!f) return;
    const txt = await f.text();
    store.setBriefingRaw(txt, { path: f.name });
    showToast(`Loaded ${f.name}`);
    fileInput.value = '';
  });

  function render() {
    root.innerHTML = '';
    root.appendChild(fileInput);

    // 1. HERO MISSION HEADER
    const hero = el('section', 'dossier-hero');
    const titleGrp = el('div', 'hero-title-group');
    const eyebrow = el('div', 'hero-eyebrow');
    eyebrow.innerHTML =
      `<span>${briefing.overview.packageNum}</span>` +
      `<span>·</span><span>${briefing.overview.callsign}</span>` +
      `<span>·</span><span>${briefing.overview.aircraft}</span>` +
      `<span>·</span><span style="color:${briefing.isDemo ? 'var(--status-amber)' : 'var(--status-ok)'}">${briefing.sourceLabel}</span>`;
    titleGrp.appendChild(eyebrow);
    titleGrp.appendChild(el('div', 'hero-mission-name', briefing.overview.missionTitle));

    const metaRow = el('div', 'map-mode-group');
    [
      `T/O ${briefing.overview.takeoff}`,
      `TOT ${briefing.overview.tot}`,
      `DEP ${briefing.overview.departure}`,
      `WX ${briefing.weather.wind} · ${briefing.weather.qnh}`,
    ].forEach((txt) => metaRow.appendChild(el('span', 'ctrl-state-tag mono', txt)));
    titleGrp.appendChild(metaRow);
    hero.appendChild(titleGrp);

    const heroBtns = el('div', 'map-mode-group');
    const btnPull = el('button', 'studio-btn primary', '↻ SYNC BMS PRINT');
    btnPull.type = 'button';
    btnPull.addEventListener('click', async () => {
      const ok = await store.fetchBridgeBriefing();
      showToast(ok ? 'Synced live BMS briefing.txt!' : 'Click PRINT in BMS Briefing first to export briefing.txt.');
    });

    const btnUpload = el('button', 'studio-btn', 'LOAD .TXT');
    btnUpload.type = 'button';
    btnUpload.addEventListener('click', () => fileInput.click());

    const btnOpenMap = el('button', 'studio-btn', '🗺 4K MAP');
    btnOpenMap.type = 'button';
    btnOpenMap.addEventListener('click', () => onJumpToMap?.());

    const btnOpenTaxi = el('button', 'studio-btn', '🛫 TAXI CHART');
    btnOpenTaxi.type = 'button';
    btnOpenTaxi.addEventListener('click', () => onJumpToTaxi?.());

    heroBtns.appendChild(btnPull);
    heroBtns.appendChild(btnUpload);
    heroBtns.appendChild(btnOpenMap);
    heroBtns.appendChild(btnOpenTaxi);
    hero.appendChild(heroBtns);
    root.appendChild(hero);

    // 2. VISUAL FLIGHT ROUTE RIBBON (Tap any Steerpoint -> Jump directly to 4K Map!)
    const ribbon = el('section', 'route-ribbon');
    briefing.steerpoints.forEach((sp) => {
      const isTgt = /TARGET|STRIKE/i.test(sp.action + sp.desc);
      const node = el('button', `route-node${isTgt ? ' target-node' : ''}`);
      node.type = 'button';
      node.innerHTML =
        `<div style="display:flex;justify-content:space-between;align-items:center">` +
        `<span class="mono" style="font-size:11px;font-weight:700;color:${isTgt ? '#EF4444' : 'var(--status-amber)'}">STPT ${sp.num}</span>` +
        `<span class="mono" style="font-size:10px;color:var(--text-muted)">${sp.time}</span></div>` +
        `<div style="font-weight:700;font-size:12.5px;color:var(--text-primary)">${sp.desc}</div>` +
        `<div class="mono" style="font-size:10px;color:var(--text-secondary)">${String(sp.hdg).padStart(3, '0')}° · ${sp.dist}NM · ${sp.alt}</div>`;
      node.addEventListener('click', () => onJumpToMap?.({ lat: sp.lat, lon: sp.lon }));
      ribbon.appendChild(node);
    });
    root.appendChild(ribbon);

    // 3. THREE-COLUMN TACTICAL DOSSIER GRID
    const grid = el('div', 'dossier-grid');

    // COL 1: INTERACTIVE VISUAL VERTICAL COMMS STEP-LADDER
    const commPanel = createPanelPlate('COMMS STEP-LADDER', 'TAP RUNG TO STEP RADIO PHASE');
    const ladder = el('div', 'comms-ladder-stack');
    briefing.commsLadder.forEach((c, idx) => {
      const stepNum = c.step || idx + 1;
      const isActive = stepNum === activeCommStep;
      const isDone = stepNum < activeCommStep;
      const rung = el('button', `comm-rung${isActive ? ' active-rung' : ''}${isDone ? ' done-rung' : ''}`);
      rung.type = 'button';

      const freqMain = c.uhf !== '—' ? c.uhf : c.vhf;
      const freqSub = c.uhf !== '—' && c.vhf !== '—' ? `VHF ${c.vhf}` : c.preset;

      rung.innerHTML =
        `<span class="comm-step-badge">${isDone ? '✓' : stepNum}</span>` +
        `<div>` +
        `<div style="display:flex;align-items:center;gap:6px"><span style="font-size:9px;font-weight:700;padding:1px 5px;border-radius:3px;background:rgba(245,158,11,0.14);color:var(--status-amber)">${c.phase || c.preset}</span><span style="font-weight:700;font-size:12.5px">${c.agency}</span></div>` +
        `<div style="font-size:10.5px;color:var(--text-muted);margin-top:2px">${c.notes}</div>` +
        `</div>` +
        `<div><div class="comm-freq-pill">${freqMain}</div><div class="mono" style="font-size:9.5px;color:var(--text-muted);text-align:right">${freqSub}</div></div>`;

      rung.addEventListener('click', () => {
        activeCommStep = stepNum;
        render();
      });
      ladder.appendChild(rung);
    });
    commPanel.body.appendChild(ladder);
    grid.appendChild(commPanel.plate);

    // COL 2: TARGET ANALYSIS + PACKAGE & ORDNANCE
    const col2 = el('div', 'f16-console-bank');

    const tgtPanel = createPanelPlate('TARGET & DMPI INTEL', 'STRIKE PACKAGE');
    const tgtKv = el('div', 'briefing-kv-grid');
    [
      ['PRIMARY TARGET', briefing.target.name],
      ['DMPI', briefing.target.dmpi],
      ['TOT', briefing.target.tot],
      ['ELEVATION', briefing.target.elev],
      ['INGRESS', briefing.target.ingress],
      ['EGRESS', briefing.target.egress],
    ].forEach(([k, v]) => {
      const c = el('div', 'stat-card');
      c.appendChild(el('span', 'stat-lbl', k));
      const val = el('span', 'mono', v);
      val.style.fontSize = '11.5px';
      val.style.fontWeight = '700';
      c.appendChild(val);
      tgtKv.appendChild(c);
    });
    tgtPanel.body.appendChild(tgtKv);
    tgtPanel.body.appendChild(el('div', 'panel-subtag', `TACTICS: ${briefing.target.notes}`));
    const jumpTgt = el('button', 'studio-btn primary', '⌖ SHOW TARGET ON 4K MAP');
    jumpTgt.type = 'button';
    jumpTgt.addEventListener('click', () => onJumpToMap?.({ lat: briefing.target.lat, lon: briefing.target.lon }));
    tgtPanel.body.appendChild(jumpTgt);
    col2.appendChild(tgtPanel.plate);

    const pkgPanel = createPanelPlate('PACKAGE FLIGHTS & STORES', `${briefing.packageFlights.length} ELEMENTS`);
    briefing.packageFlights.forEach((f) => {
      const card = el('div', 'stat-card');
      card.innerHTML =
        `<div style="display:flex;justify-content:space-between"><span style="font-weight:700;color:var(--status-amber)">${f.callsign}</span><span class="mono" style="font-size:10.5px;color:var(--status-ok)">${f.ac}</span></div>` +
        `<div style="font-size:11px;color:var(--text-secondary)">${f.role} · ${f.task}</div>` +
        `<div class="mono" style="font-size:10px;color:var(--text-muted)">UHF ${f.uhf} · TCN ${f.tacan}</div>`;
      pkgPanel.body.appendChild(card);
    });
    briefing.ordnance.forEach((o) => {
      const ord = el('div', 'stat-card');
      ord.innerHTML = `<span class="stat-lbl">ORDNANCE — ${o.ship}</span><span class="mono" style="font-size:11px;color:var(--status-ok)">${o.load}</span>`;
      pkgPanel.body.appendChild(ord);
    });
    col2.appendChild(pkgPanel.plate);
    grid.appendChild(col2);

    // COL 3: VISUAL THREAT INTEL DECK + RAW PRINT ACCORDION
    const col3 = el('div', 'f16-console-bank');
    const thPanel = createPanelPlate('THREAT ANALYSIS DECK', 'TAP TO PLOT RING ON MAP');
    briefing.threats.forEach((t) => {
      const card = el('div', 'threat-card');
      const head = el('div', 'threat-card-head');
      head.innerHTML =
        `<div style="display:flex;align-items:center;gap:8px">` +
        `<span class="threat-rwr-chip">${t.rwr}</span>` +
        `<div><div style="font-weight:700;font-size:13px">${t.name}</div><div class="mono" style="font-size:10px;color:var(--text-muted)">RNG ${t.rangeNm} NM · CEIL ${t.ceilFt} FT</div></div>` +
        `</div>` +
        `<span class="threat-badge ${t.risk}">${t.risk.toUpperCase()}</span>`;
      card.appendChild(head);
      card.appendChild(el('div', 'panel-subtag', t.tactics));

      const mapBtn = el('button', 'studio-btn', `◎ SHOW ${t.code} RING ON MAP`);
      mapBtn.type = 'button';
      mapBtn.addEventListener('click', () => onJumpToMap?.({ lat: t.lat, lon: t.lon, threatId: t.id }));
      card.appendChild(mapBtn);
      thPanel.body.appendChild(card);
    });
    col3.appendChild(thPanel.plate);

    // Raw BMS Briefing.txt collapsible drawer
    const rawPanel = createPanelPlate('RAW BMS PRINT DATA', store.state.briefingMeta.path || 'briefing.txt');
    const rawToggle = el('button', 'studio-btn', showRawDrawer ? '▲ HIDE RAW BRIEFING.TXT' : '▼ EXPAND RAW BRIEFING.TXT');
    rawToggle.type = 'button';
    rawToggle.addEventListener('click', () => {
      showRawDrawer = !showRawDrawer;
      render();
    });
    rawPanel.body.appendChild(rawToggle);
    if (showRawDrawer) {
      rawPanel.body.appendChild(el('pre', 'briefing-raw-pre', briefing.rawText));
    }
    col3.appendChild(rawPanel.plate);

    grid.appendChild(col3);
    root.appendChild(grid);
  }

  render();
  store.fetchBridgeBriefing().catch(() => {});

  return {
    element: root,
    update() {},
    onChannel(channel) {
      if (channel === 'briefing') {
        briefing = store.state.briefingRaw
          ? parseBmsBriefingText(store.state.briefingRaw, store.state.briefingMeta)
          : createDemoBriefing();
        render();
      }
    },
  };
}
