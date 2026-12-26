// ============================================================================
// ViperPad 4.37 — Connect & Python Bridge Hub
// WebSocket config, live telemetry stats, 1-click bms437_bridge.py &
// requirements.txt downloads, BMS 4.37 Setup Guide, and Live Callback Monitor.
// ============================================================================

import { store } from '../store.js';
import { el, createPanelPlate } from '../components/controls.js';

const REQUIREMENTS_TXT = `websockets>=12.0\nPillow>=10.0.0\n`;

export function createConnectHubView(showToast) {
  const root = el('div', 'connect-grid');

  // ======================== LEFT COLUMN ========================
  const leftCol = el('div', 'panel-body');
  leftCol.style.padding = '0';

  // 1. Bridge Connection Card
  const connPanel = createPanelPlate('BMS 4.37 BRIDGE CONNECTION', 'LOCAL LAN WEBSOCKET');

  const urlRow = el('div', 'field-row');
  const urlInput = document.createElement('input');
  urlInput.type = 'text';
  urlInput.className = 'mil-input';
  urlInput.placeholder = 'ws://192.168.1.100:8765';
  urlInput.value = store.state.bridgeUrl;
  urlInput.addEventListener('change', () => store.setBridgeUrl(urlInput.value));

  const connectBtn = el('button', 'studio-btn primary', 'CONNECT');
  connectBtn.type = 'button';
  connectBtn.style.minWidth = '112px';
  connectBtn.addEventListener('click', () => {
    store.setBridgeUrl(urlInput.value);
    if (store.state.connection.status === 'live' || store.state.connection.status === 'connecting') {
      store.disconnectBridge(true);
      showToast('Disconnected from Python bridge (Offline Sim active)');
    } else {
      store.connectBridge();
      showToast(`Connecting to ${urlInput.value}...`);
    }
  });

  urlRow.appendChild(urlInput);
  urlRow.appendChild(connectBtn);
  connPanel.body.appendChild(urlRow);

  // Auto-reconnect toggle + error banner
  const optRow = el('div', 'flight-bar-right');
  optRow.style.justifyContent = 'space-between';
  const reconnLabel = el('label', 'panel-subtag');
  reconnLabel.style.display = 'flex';
  reconnLabel.style.alignItems = 'center';
  reconnLabel.style.gap = '6px';
  reconnLabel.style.cursor = 'pointer';
  const reconnChk = document.createElement('input');
  reconnChk.type = 'checkbox';
  reconnChk.checked = store.state.autoReconnect;
  reconnChk.addEventListener('change', () => store.setAutoReconnect(reconnChk.checked));
  reconnLabel.appendChild(reconnChk);
  reconnLabel.appendChild(document.createTextNode('Auto-reconnect on disconnect'));
  optRow.appendChild(reconnLabel);

  const errBadge = el('span', 'ctrl-state-tag danger hidden');
  optRow.appendChild(errBadge);
  connPanel.body.appendChild(optRow);

  // Telemetry stats grid
  const statsGrid = el('div', 'telemetry-stat-grid');
  const mkStat = (lbl) => {
    const c = el('div', 'stat-card');
    c.appendChild(el('span', 'stat-lbl', lbl));
    const v = el('span', 'stat-val mono', '--');
    c.appendChild(v);
    statsGrid.appendChild(c);
    return v;
  };
  const stMode = mkStat('LINK STATUS');
  const stBms = mkStat('DATA SOURCE');
  const stLat = mkStat('LATENCY');
  const stHz = mkStat('TELEMETRY / MFD');
  connPanel.body.appendChild(statsGrid);
  leftCol.appendChild(connPanel.plate);

  // 2. Python Bridge Download & BMS 4.37 Setup Guide
  const dlPanel = createPanelPlate('PC PYTHON BRIDGE & SETUP', 'SINGLE-FILE INSTALL');

  const dlRow = el('div', 'download-row');
  const btnDlBridge = el('button', 'mil-push-btn lit-green');
  btnDlBridge.type = 'button';
  btnDlBridge.appendChild(el('span', '', 'DOWNLOAD bms437_bridge.py'));
  btnDlBridge.appendChild(el('span', 'rwr-btn-state', 'SHARED MEM + RTT + SENDINPUT'));
  btnDlBridge.addEventListener('click', () => downloadBridgeScript(showToast));

  const btnDlReq = el('button', 'mil-push-btn');
  btnDlReq.type = 'button';
  btnDlReq.appendChild(el('span', '', 'DOWNLOAD requirements.txt'));
  btnDlReq.appendChild(el('span', 'rwr-btn-state', 'WEBSOCKETS + PILLOW'));
  btnDlReq.addEventListener('click', () => {
    triggerBlobDownload('requirements.txt', REQUIREMENTS_TXT, 'text/plain');
    showToast('Downloaded requirements.txt');
  });

  dlRow.appendChild(btnDlBridge);
  dlRow.appendChild(btnDlReq);
  dlPanel.body.appendChild(dlRow);

  const cmdBlock = el(
    'div',
    'code-block',
    `pip install -r requirements.txt\npython bms437_bridge.py\n# Or test live WebSocket streaming without BMS running:\npython bms437_bridge.py --demo`
  );
  dlPanel.body.appendChild(cmdBlock);

  const steps = document.createElement('ol');
  steps.className = 'setup-steps';
  const stepTexts = [
    '<strong>Install Python Dependencies:</strong> Run <code>pip install -r requirements.txt</code> on your Flight Sim PC (Python 3.10+).',
    '<strong>Enable BMS 4.37 RTT & Shared Memory:</strong> Shared Memory (<code>FalconSharedMemoryArea</code> & <code>FlightData2</code>) is enabled by default in BMS 4.37. For live MFD screen streaming, enable <strong>Shared Memory Textures</strong> (<code>g_bExportRTTTextures 1</code> in <code>Falcon BMS User.cfg</code>) or launch BMS RTTServer.',
    '<strong>Keyfile Mapping:</strong> The bridge auto-detects your BMS 4.37 <code>BMS - Full.key</code> file to translate every callback (<code>SimICPCom1</code>, <code>SimCBEOSB_1L</code>) into DirectInput scancodes. You can also specify <code>--keyfile "C:\\path\\to\\your.key"</code>.',
    '<strong>Windows Firewall & Tablet Wi-Fi:</strong> Allow inbound TCP ports <strong>8080</strong> (Tablet PWA) and <strong>8765</strong> (Bridge WebSocket) on your private LAN. Open the printed <code>http://&lt;PC-IP&gt;:8080</code> URL on your iPad/Android tablet and tap <strong>Add to Home Screen</strong>.',
  ];
  stepTexts.forEach((html) => {
    const li = document.createElement('li');
    li.innerHTML = html;
    steps.appendChild(li);
  });
  dlPanel.body.appendChild(steps);
  leftCol.appendChild(dlPanel.plate);

  root.appendChild(leftCol);

  // ======================== RIGHT COLUMN (CALLBACK MONITOR) ========================
  const logPanel = createPanelPlate('LIVE BMS CALLBACK MONITOR', 'REAL-TIME DISPATCH VERIFIER');
  const logBtns = el('div', 'flight-bar-right');
  const testCbBtn = el('button', 'studio-btn primary', 'FIRE TEST CALLBACK');
  testCbBtn.type = 'button';
  testCbBtn.addEventListener('click', () => {
    store.dispatchCallback('SimICPCom1', 'key');
    showToast('Dispatched SimICPCom1');
  });
  const clearBtn = el('button', 'studio-btn', 'CLEAR LOG');
  clearBtn.type = 'button';
  clearBtn.addEventListener('click', () => store.clearCallbackLog());
  logBtns.appendChild(testCbBtn);
  logBtns.appendChild(clearBtn);
  logPanel.body.appendChild(logBtns);

  const logBox = el('div', 'callback-log');
  logPanel.body.appendChild(logBox);

  const hint = el(
    'p',
    'panel-subtag',
    'Every ICP key, MFD OSB, RWR button, and cockpit switch you tap across ViperPad appears here with its exact Falcon BMS 4.37 callback name.'
  );
  logPanel.body.appendChild(hint);

  root.appendChild(logPanel.plate);

  function update(state) {
    const c = state.connection;
    const isLive = c.status === 'live';
    const isConn = c.status === 'connecting';

    connectBtn.textContent = isLive ? 'DISCONNECT' : isConn ? 'CANCEL' : 'CONNECT';
    connectBtn.className = `studio-btn${isLive ? ' danger' : ' primary'}`;

    stMode.textContent = isLive ? 'LIVE' : isConn ? 'CONNECTING' : 'DEMO / SIM';
    stMode.style.color = isLive ? 'var(--status-ok)' : isConn ? 'var(--status-caution)' : 'var(--status-amber)';
    stBms.textContent = c.bmsVersion || 'OFFLINE SIM';
    stLat.textContent = isLive ? `${c.latencyMs} ms` : 'OFFLINE';
    stHz.textContent = isLive ? `${c.telemetryHz} Hz / ${c.mfdFps} FPS` : 'LOCAL 30 FPS';

    if (c.lastError) {
      errBadge.textContent = c.lastError;
      errBadge.classList.remove('hidden');
    } else {
      errBadge.classList.add('hidden');
    }

    // Render callback log
    logBox.innerHTML = '';
    if (state.callbackLog.length === 0) {
      logBox.appendChild(el('div', 'panel-subtag', 'No callbacks dispatched yet. Tap any cockpit control or press FIRE TEST CALLBACK.'));
    } else {
      state.callbackLog.forEach((entry) => {
        const row = el('div', 'cb-row');
        row.appendChild(el('span', 'cb-time', entry.time));
        row.appendChild(el('span', 'cb-name', entry.name));
        row.appendChild(el('span', `cb-badge ${entry.mode === 'LIVE' ? 'live' : 'sim'}`, entry.mode));
        logBox.appendChild(row);
      });
    }
  }

  update(store.state);
  return { element: root, update };
}

async function downloadBridgeScript(showToast) {
  try {
    const res = await fetch('./bridge/bms437_bridge.py');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const code = await res.text();
    triggerBlobDownload('bms437_bridge.py', code, 'text/x-python');
    showToast('Downloaded bms437_bridge.py');
  } catch {
    showToast('Run ViperPad via start_viperpad.bat or copy bms437_bridge.py from the project folder.');
  }
}

function triggerBlobDownload(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
