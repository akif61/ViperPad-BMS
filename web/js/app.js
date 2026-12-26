// ============================================================================
// ViperPad 4.37 — Modern Vertical-Rail Controller, Zero-Lag 30 FPS RTT Path,
// UTC Mission Clock & Full Tactical Workspace Router
// ============================================================================

import { store } from './store.js';
import { createMainFlightView } from './views/mainFlight.js';
import { createLeftConsoleView } from './views/leftConsole.js';
import { createRightConsoleView } from './views/rightConsole.js';
import { createCenterGlareView } from './views/centerGlare.js';
import { createCustomStudioView } from './views/customStudio.js';
import { createConnectHubView } from './views/connectHub.js';
import { createBriefingHubView } from './views/briefingHub.js';
import { createTacticalMapView } from './views/tacticalMap.js';
import { createTaxiHubView } from './views/taxiHub.js';
import { createPhotoCockpitView } from './views/photoCockpit.js';
import { createRadioDrawer } from './components/radioDrawer.js';

const stage = document.getElementById('cockpit-stage');
const navTabs = document.getElementById('nav-tabs');
const topbarTitle = document.getElementById('topbar-title');
const topbarSubnav = document.getElementById('topbar-subnav');
const topbarUtc = document.getElementById('topbar-utc');
const btnRadioDrawer = document.getElementById('btn-radio-drawer');
const btnRadioRail = document.getElementById('btn-radio-rail');
const btnSyncMode = document.getElementById('btn-sync-mode');
const syncLabel = document.getElementById('sync-label');
const topMasterCaution = document.getElementById('top-master-caution');
const topConnBadge = document.getElementById('top-conn-badge');
const topConnText = document.getElementById('top-conn-text');
const topConnMeta = document.getElementById('top-conn-meta');
const btnTheme = document.getElementById('btn-theme');
const themeLabel = document.getElementById('theme-label');
const btnSfx = document.getElementById('btn-sfx');
const sfxLabel = document.getElementById('sfx-label');
const btnFullscreen = document.getElementById('btn-fullscreen');
const fsLabel = document.getElementById('fs-label');
const btnPwaInstall = document.getElementById('btn-pwa-install');
const toastRack = document.getElementById('toast-rack');

let activeViewInstance = null;
let activePitSub = 'left'; // tactile sub-tab: left | center | right
let pitRenderStyle = 'photo'; // photo (Full HD Interactive F-16) | tactile
let pendingMapFocus = null;
let deferredInstallPrompt = null;
let lastAnimDraw = 0;

function showToast(message) {
  const item = document.createElement('div');
  item.className = 'toast-item';
  item.textContent = message;
  toastRack.appendChild(item);
  setTimeout(() => item.remove(), 2600);
}

function renderTopbarSubnav(viewName) {
  const titles = {
    main: 'FLY · MAIN DECK',
    pit: 'COCKPIT CONSOLES',
    briefing: 'MISSION BRIEFING',
    map: '4K TACTICAL MAP',
    taxi: 'AIRPORT TAXI & CHARTS',
    custom: 'MISSION DECKS & STUDIO',
    connect: 'BRIDGE LINK',
  };
  topbarTitle.textContent = titles[viewName] || 'VIPERPAD 4.37';
  topbarSubnav.innerHTML = '';

  if (viewName === 'pit') {
    if (pitRenderStyle === 'tactile') {
      [
        { id: 'left', label: 'LEFT CONSOLE' },
        { id: 'center', label: 'CENTER / GLARE' },
        { id: 'right', label: 'RIGHT CONSOLE' },
      ].forEach((sub) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `subnav-pill${activePitSub === sub.id ? ' active' : ''}`;
        btn.textContent = sub.label;
        btn.addEventListener('click', () => {
          activePitSub = sub.id;
          mountView('pit');
        });
        topbarSubnav.appendChild(btn);
      });
    } else {
      const hint = document.createElement('span');
      hint.className = 'subnav-pill active';
      hint.textContent = 'HD FULL COCKPIT · PINCH ZOOM';
      topbarSubnav.appendChild(hint);
    }

    const modeBtn = document.createElement('button');
    modeBtn.type = 'button';
    modeBtn.className = 'subnav-pill active';
    modeBtn.style.marginLeft = '8px';
    modeBtn.style.borderColor = 'rgba(56,189,248,0.45)';
    modeBtn.style.color = 'var(--status-info)';
    modeBtn.textContent = pitRenderStyle === 'photo' ? '⇄ TACTILE CARDS' : '⇄ HD PHOTO PIT';
    modeBtn.addEventListener('click', () => {
      pitRenderStyle = pitRenderStyle === 'photo' ? 'tactile' : 'photo';
      activePitSub = 'left';
      mountView('pit');
    });
    topbarSubnav.appendChild(modeBtn);
  }
}

function mountView(viewName) {
  stage.innerHTML = '';
  renderTopbarSubnav(viewName);

  switch (viewName) {
    case 'pit':
      if (pitRenderStyle === 'photo') {
        activeViewInstance = createPhotoCockpitView('overview', showToast);
      } else {
        if (activePitSub === 'right') activeViewInstance = createRightConsoleView();
        else if (activePitSub === 'center') activeViewInstance = createCenterGlareView();
        else activeViewInstance = createLeftConsoleView();
      }
      break;
    case 'briefing':
      activeViewInstance = createBriefingHubView(
        showToast,
        (focus) => {
          pendingMapFocus = focus || null;
          store.setView('map');
        },
        () => store.setView('taxi')
      );
      break;
    case 'map':
      activeViewInstance = createTacticalMapView(showToast, pendingMapFocus);
      pendingMapFocus = null;
      break;
    case 'taxi':
      activeViewInstance = createTaxiHubView(showToast);
      break;
    case 'custom':
      activeViewInstance = createCustomStudioView(showToast);
      break;
    case 'connect':
      activeViewInstance = createConnectHubView(showToast);
      break;
    case 'main':
    default:
      activeViewInstance = createMainFlightView();
      break;
  }

  stage.appendChild(activeViewInstance.element);
  activeViewInstance.update(store.state, performance.now() / 1000);
  syncFlightBar(store.state);
}

function syncFlightBar(state) {
  navTabs.querySelectorAll('.rail-btn[data-view]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === state.activeView);
  });

  const mcLit = state.telemetry.masterCaution || state.telemetry.lampTestActive;
  topMasterCaution.classList.toggle('lit', mcLit);

  const c = state.connection;
  topConnBadge.className = `bar-pill conn-pill ${c.status}`;
  if (c.status === 'live') {
    topConnText.textContent = 'BMS 3D';
    topConnMeta.textContent = `${c.latencyMs}ms · ${c.mfdFps}FPS`;
  } else if (c.status === 'connecting') {
    topConnText.textContent = 'LINKING';
    topConnMeta.textContent = 'WS...';
  } else {
    topConnText.textContent = 'DEMO';
    topConnMeta.textContent = 'OFFLINE';
  }

  themeLabel.textContent = state.theme.toUpperCase();
  sfxLabel.textContent = state.sfxEnabled ? 'SFX' : 'MUTE';
  btnSfx.classList.toggle('active', state.sfxEnabled);

  if (btnSyncMode && syncLabel) {
    btnSyncMode.classList.toggle('sync-active', state.localSyncMode);
    syncLabel.textContent = state.localSyncMode ? 'SYNC ON' : 'SYNC UI';
  }
}

// Live UTC Clock
function tickClock() {
  if (!topbarUtc) return;
  const d = new Date();
  topbarUtc.textContent = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}:${String(d.getUTCSeconds()).padStart(2, '0')}Z`;
}
setInterval(tickClock, 1000);
tickClock();

// Rail & Topbar listeners
navTabs.addEventListener('click', (ev) => {
  const tab = ev.target.closest('.rail-btn');
  if (!tab || !tab.dataset.view) return;
  store.setView(tab.dataset.view);
});

const radioDrawer = createRadioDrawer(showToast);
document.body.appendChild(radioDrawer.element);
const toggleRadio = () => {
  radioDrawer.toggle();
  const isOpen = !radioDrawer.element.classList.contains('hidden');
  btnRadioRail?.classList.toggle('active', isOpen);
  btnRadioDrawer?.classList.toggle('active', isOpen);
};
if (btnRadioDrawer) btnRadioDrawer.addEventListener('click', toggleRadio);
if (btnRadioRail) btnRadioRail.addEventListener('click', toggleRadio);

if (btnSyncMode) {
  btnSyncMode.addEventListener('click', () => {
    store.toggleLocalSyncMode();
    showToast(
      store.state.localSyncMode
        ? 'SYNC UI ON: Tap switches locally without sending keys to BMS'
        : 'SYNC UI OFF: Live BMS control active'
    );
  });
}

topMasterCaution.addEventListener('click', () => {
  if (store.state.telemetry.masterCaution) {
    store.triggerMasterCautionReset();
    showToast('Master Caution Reset');
  } else {
    store.toggleDemoCaution();
  }
});

topConnBadge.addEventListener('click', () => store.setView('connect'));

btnTheme.addEventListener('click', () => {
  store.cycleTheme();
  showToast(`Lighting: ${store.state.theme.toUpperCase()}`);
});

btnSfx.addEventListener('click', () => store.toggleSfx());

btnFullscreen.addEventListener('click', async () => {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    else await document.exitFullscreen();
  } catch {
    showToast('Fullscreen unavailable in this browser');
  }
});

document.addEventListener('fullscreenchange', () => {
  fsLabel.textContent = document.fullscreenElement ? 'EXIT' : 'FULL';
});

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  btnPwaInstall.classList.remove('hidden');
});

btnPwaInstall.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  btnPwaInstall.classList.add('hidden');
});

if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// Store subscriptions with ZERO-LAG 30 FPS RTT FAST PATH!
store.subscribe((state, channel) => {
  if (channel === 'rtt') {
    if (activeViewInstance && activeViewInstance.updateRttOnly) {
      activeViewInstance.updateRttOnly(state);
    }
    return;
  }

  if (channel === 'view') {
    mountView(state.activeView);
    return;
  }

  syncFlightBar(state);

  if (activeViewInstance) {
    if (activeViewInstance.onChannel) {
      activeViewInstance.onChannel(channel);
    }
    activeViewInstance.update(state, performance.now() / 1000);
  }
});

// Animation loop for offline canvas displays & smooth moving map
function animationLoop(ts) {
  if (activeViewInstance && activeViewInstance.needsAnimationLoop && ts - lastAnimDraw >= 55) {
    lastAnimDraw = ts;
    // When live RTT is streaming on Main Flight, skip redundant canvas redraws!
    if (!(store.state.activeView === 'main' && store.state.connection.status === 'live' && store.state.rttFrames.left)) {
      activeViewInstance.update(store.state, ts / 1000);
    }
  }
  requestAnimationFrame(animationLoop);
}

mountView(store.state.activeView);
requestAnimationFrame(animationLoop);
