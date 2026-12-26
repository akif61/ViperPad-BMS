// ============================================================================
// ViperPad 4.37 — Tactical Radio Comms Slide-Over Deck
// Full BMS 4.37 / 4.38 Radio Menu Control:
// TOWER (ATC) · AWACS · TANKER · WINGMAN · ELEMENT · FLIGHT
// Works via direct BMS .key callbacks OR automatic [Menu Key -> Item #] macros
// plus a live manual 1-9 / Next Page / Close keypad for any theater menu!
// ============================================================================

import { store } from '../store.js';
import { el } from './controls.js';

const RADIO_AGENCIES = [
  {
    id: 'tower',
    label: 'TOWER / ATC',
    hotkey: 'T',
    menuCb: 'RadioTowerCommand',
    groups: [
      {
        title: 'GROUND & DEPARTURE',
        items: [
          { label: 'Req Taxi for Departure', hint: 'T → 2', directCb: 'ATCRequestDeparture', page: 1, item: 2, tone: 'ok' },
          { label: 'Request Takeoff', hint: 'T → 3', directCb: 'ATCRequestTakeoff', page: 1, item: 3, tone: 'ok' },
        ],
      },
      {
        title: 'RECOVERY & APPROACH',
        items: [
          { label: 'Inbound for Landing', hint: 'T → 1', directCb: 'ATCRequestClearance', page: 1, item: 1, tone: 'amber' },
          { label: 'Abort Approach', hint: 'T → 5', directCb: 'ATCAbortApproach', page: 1, item: 5, tone: 'amber' },
          { label: 'Declare Emergency', hint: 'T → 4', directCb: 'ATCRequestEmergencyClearance', page: 1, item: 4, tone: 'danger' },
        ],
      },
    ],
  },
  {
    id: 'awacs',
    label: 'AWACS',
    hotkey: 'Q',
    menuCb: 'RadioAWACSCommand',
    groups: [
      {
        title: 'TACTICAL PICTURE & DECLARE',
        items: [
          { label: 'Request Picture', hint: 'Q → 1', directCb: 'AWACSRequestPicture', page: 1, item: 1, tone: 'ok' },
          { label: 'Declare Bogey', hint: 'Q → 2', directCb: 'AWACSDeclare', page: 1, item: 2, tone: 'amber' },
          { label: 'Request Help', hint: 'Q → 3', directCb: 'AWACSRequestHelp', page: 1, item: 3, tone: 'danger' },
          { label: 'Wilco', hint: 'Q → 4', directCb: 'AWACSWilco', page: 1, item: 4 },
          { label: 'Unable', hint: 'Q → 5', directCb: 'AWACSUnable', page: 1, item: 5 },
          { label: 'Request Relief', hint: 'Q → 6', directCb: 'AWACSRequestRelief', page: 1, item: 6 },
        ],
      },
      {
        title: 'VECTORS (PAGE 2)',
        items: [
          { label: 'Vector Nearest Threat', hint: 'Q×2 → 2', directCb: 'AWACSVectorToThreat', page: 2, item: 2, tone: 'danger' },
          { label: 'Vector to Tanker', hint: 'Q×2 → 3', directCb: 'AWACSRequestTanker', page: 2, item: 3, tone: 'amber' },
          { label: 'Vector to Homeplate', hint: 'Q×2 → 4', directCb: '', page: 2, item: 4, tone: 'ok' },
          { label: 'Vector to Carrier', hint: 'Q×2 → 5', directCb: 'AWACSRequestCarrier', page: 2, item: 5 },
        ],
      },
    ],
  },
  {
    id: 'tanker',
    label: 'TANKER',
    hotkey: 'Y',
    menuCb: 'RadioTankerCommand',
    groups: [
      {
        title: 'AERIAL REFUELING (AAR)',
        items: [
          { label: 'Request Fuel', hint: 'Y → 1', directCb: 'TankerRequestFuel', page: 1, item: 1, tone: 'ok' },
          { label: 'Ready Pre-Contact', hint: 'Y → 2', directCb: 'TankerReadyForGas', page: 1, item: 2, tone: 'amber' },
          { label: 'Done Refueling', hint: 'Y → 3', directCb: 'TankerDoneRefueling', page: 1, item: 3, tone: 'ok' },
          { label: 'Breakaway', hint: 'Y → 4', directCb: 'TankerBreakaway', page: 1, item: 4, tone: 'danger' },
        ],
      },
    ],
  },
  {
    id: 'wingman',
    label: 'WINGMAN',
    hotkey: 'W',
    menuCb: 'RadioWingCommand',
    groups: [
      {
        title: 'COMBAT COMMANDS',
        items: [
          { label: 'Attack My Target', hint: 'W → 1', directCb: 'WingmanDesignateTarget', page: 1, item: 1, tone: 'danger' },
          { label: 'Weapons Free A-A', hint: 'W → 2', directCb: 'WingmanWeaponsFree_AA', page: 1, item: 2, tone: 'amber' },
          { label: 'Weapons Free A-G', hint: 'W → 3', directCb: 'WingmanWeaponsFree_AG', page: 1, item: 3, tone: 'amber' },
          { label: 'Weapons Hold', hint: 'W → 4', directCb: 'WingmanWeaponsHold', page: 1, item: 4 },
          { label: 'Clear My Six!', hint: 'W → 6', directCb: 'WingmanClearSix', page: 1, item: 6, tone: 'danger' },
          { label: 'Attack Targets', hint: 'W → 7', directCb: 'WingmanDesignateGroup', page: 1, item: 7, tone: 'amber' },
        ],
      },
      {
        title: 'MANAGEMENT & FORMATION',
        items: [
          { label: 'Rejoin', hint: 'W×2 → 1', directCb: 'WingmanRejoin', page: 2, item: 1, tone: 'ok' },
          { label: 'Resume Mission', hint: 'W×2 → 7', directCb: 'WingmanResumeNormal', page: 2, item: 7, tone: 'ok' },
          { label: 'Return to Base (RTB)', hint: 'W×2 → 8', directCb: 'WingmanRTB', page: 2, item: 8 },
          { label: 'Say Fuel', hint: 'W×3 → 4', directCb: 'WingmanGiveFuelState', page: 3, item: 4 },
          { label: 'Say Weapons', hint: 'W×3 → 5', directCb: 'WingmanGiveWeaponsCheck', page: 3, item: 5 },
          { label: 'Go Spread', hint: 'W×5 → 6', directCb: 'WingmanSpread', page: 5, item: 6 },
        ],
      },
    ],
  },
  {
    id: 'element',
    label: 'ELEMENT',
    hotkey: 'E',
    menuCb: 'RadioElementCommand',
    groups: [
      {
        title: 'ELEMENT COMBAT',
        items: [
          { label: 'Attack My Target', hint: 'E → 1', directCb: 'ElementDesignateTarget', page: 1, item: 1, tone: 'danger' },
          { label: 'Weapons Free A-A', hint: 'E → 2', directCb: 'ElementWeaponsFree_AA', page: 1, item: 2, tone: 'amber' },
          { label: 'Weapons Free A-G', hint: 'E → 3', directCb: 'ElementWeaponsFree_AG', page: 1, item: 3, tone: 'amber' },
          { label: 'Weapons Hold', hint: 'E → 4', directCb: 'ElementWeaponsHold', page: 1, item: 4 },
          { label: 'Clear My Six!', hint: 'E → 6', directCb: 'ElementClearSix', page: 1, item: 6, tone: 'danger' },
          { label: 'Rejoin', hint: 'E×2 → 1', directCb: 'ElementRejoin', page: 2, item: 1, tone: 'ok' },
          { label: 'Resume Mission', hint: 'E×2 → 7', directCb: 'ElementResumeNormal', page: 2, item: 7, tone: 'ok' },
          { label: 'Return to Base', hint: 'E×2 → 8', directCb: 'ElementRTB', page: 2, item: 8 },
        ],
      },
    ],
  },
  {
    id: 'flight',
    label: 'FLIGHT',
    hotkey: 'R',
    menuCb: 'RadioFlightCommand',
    groups: [
      {
        title: 'FLIGHT COMMANDS',
        items: [
          { label: 'Attack My Target', hint: 'R → 1', directCb: 'FlightDesignateTarget', page: 1, item: 1, tone: 'danger' },
          { label: 'Weapons Free A-A', hint: 'R → 2', directCb: 'FlightWeaponsFree_AA', page: 1, item: 2, tone: 'amber' },
          { label: 'Weapons Free A-G', hint: 'R → 3', directCb: 'FlightWeaponsFree_AG', page: 1, item: 3, tone: 'amber' },
          { label: 'Weapons Hold', hint: 'R → 4', directCb: 'FlightWeaponsHold', page: 1, item: 4 },
          { label: 'Rejoin', hint: 'R×2 → 1', directCb: 'FlightRejoin', page: 2, item: 1, tone: 'ok' },
          { label: 'Resume Mission', hint: 'R×2 → 7', directCb: 'FlightResumeNormal', page: 2, item: 7, tone: 'ok' },
          { label: 'Return to Base (RTB)', hint: 'R×2 → 8', directCb: 'FlightRTB', page: 2, item: 8 },
          { label: 'Say Status / Fuel', hint: 'R×3 → 4', directCb: 'FlightGiveFuelState', page: 3, item: 4 },
        ],
      },
      {
        title: 'FORMATIONS',
        items: [
          { label: 'Finger Four', hint: 'R×6 → 4', directCb: 'FlightFinger4', page: 6, item: 4, tone: 'ok' },
          { label: 'Go Spread', hint: 'R×5 → 6', directCb: 'FlightSpread', page: 5, item: 6 },
          { label: 'Go Wedge', hint: 'R×5 → 1', directCb: 'FlightWedge', page: 5, item: 1 },
          { label: 'Go Trail', hint: 'R×5 → 2', directCb: 'FlightTrail', page: 5, item: 2 },
        ],
      },
    ],
  },
];

export function createRadioDrawer(showToast) {
  const backdrop = el('div', 'radio-drawer-backdrop hidden');
  const drawer = el('aside', 'radio-drawer');
  drawer.setAttribute('aria-label', 'BMS Radio Comms Deck');

  let activeAgencyId = 'tower';

  // Header
  const head = el('div', 'radio-drawer-head');
  const titleWrap = el('div');
  titleWrap.appendChild(el('div', 'radio-drawer-title', 'TACTICAL RADIO COMMS'));
  titleWrap.appendChild(el('div', 'radio-drawer-sub mono', 'ATC · AWACS · TANKER · INTRAFLIGHT'));
  const btnClose = el('button', 'radio-close-btn', '✕');
  btnClose.type = 'button';
  btnClose.addEventListener('click', () => setOpen(false));
  head.appendChild(titleWrap);
  head.appendChild(btnClose);
  drawer.appendChild(head);

  // Agency Selector Grid
  const agencyBar = el('div', 'radio-agency-grid');
  const agencyBtns = {};
  RADIO_AGENCIES.forEach((ag) => {
    const b = el('button', `radio-agency-btn${ag.id === activeAgencyId ? ' active' : ''}`);
    b.type = 'button';
    b.innerHTML = `<span class="radio-ag-key mono">${ag.hotkey}</span><span class="radio-ag-lbl">${ag.label}</span>`;
    b.addEventListener('click', () => {
      activeAgencyId = ag.id;
      Object.entries(agencyBtns).forEach(([k, node]) => node.classList.toggle('active', k === activeAgencyId));
      renderAgencyBody();
    });
    agencyBtns[ag.id] = b;
    agencyBar.appendChild(b);
  });
  drawer.appendChild(agencyBar);

  // Live Manual BMS Menu Bar (Open Menu / Step Page / 1-9 Keypad / Close 0)
  const manualBox = el('div', 'radio-manual-box');
  const manualTop = el('div', 'radio-manual-top');
  const btnOpenMenu = el('button', 'radio-open-btn', 'OPEN TOWER MENU (T)');
  btnOpenMenu.type = 'button';
  btnOpenMenu.addEventListener('click', () => {
    const ag = RADIO_AGENCIES.find((a) => a.id === activeAgencyId);
    if (!ag) return;
    store.dispatchCallback(ag.menuCb, 'key');
    showToast?.(`Opened BMS ${ag.label} Menu (${ag.hotkey})`);
  });

  const btnClearMenu = el('button', 'radio-clear-btn', 'CLOSE (0)');
  btnClearMenu.type = 'button';
  btnClearMenu.addEventListener('click', () => {
    store.sendRadioDigit(0);
    showToast?.('Closed BMS Radio Menu');
  });

  manualTop.appendChild(btnOpenMenu);
  manualTop.appendChild(btnClearMenu);
  manualBox.appendChild(manualTop);

  const numPad = el('div', 'radio-numpad');
  for (let d = 1; d <= 9; d++) {
    const nb = el('button', 'radio-num-btn mono', String(d));
    nb.type = 'button';
    nb.addEventListener('click', () => {
      store.sendRadioDigit(d);
      showToast?.(`Radio Menu → #${d}`);
    });
    numPad.appendChild(nb);
  }
  manualBox.appendChild(numPad);
  drawer.appendChild(manualBox);

  // Dynamic Quick-Calls Body
  const body = el('div', 'radio-drawer-body');
  drawer.appendChild(body);

  // Footer PTT & Subtitles Helpers
  const foot = el('div', 'radio-drawer-foot');
  const mkFootBtn = (txt, cb) => {
    const b = el('button', 'radio-foot-btn mono', txt);
    b.type = 'button';
    b.addEventListener('click', () => {
      store.dispatchCallback(cb, 'key');
      showToast?.(txt);
    });
    return b;
  };
  foot.appendChild(mkFootBtn('UHF PTT (COM1)', 'SimTransmitCom1'));
  foot.appendChild(mkFootBtn('VHF PTT (COM2)', 'SimTransmitCom2'));
  foot.appendChild(mkFootBtn('SUBTITLES', 'ToggleSubTitles'));
  drawer.appendChild(foot);

  backdrop.appendChild(drawer);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) setOpen(false);
  });

  function renderAgencyBody() {
    const ag = RADIO_AGENCIES.find((a) => a.id === activeAgencyId) || RADIO_AGENCIES[0];
    btnOpenMenu.textContent = `OPEN / NEXT PAGE: ${ag.label} (${ag.hotkey})`;
    body.innerHTML = '';

    ag.groups.forEach((grp) => {
      const sec = el('div', 'radio-group');
      sec.appendChild(el('div', 'radio-group-title', grp.title));
      const list = el('div', 'radio-call-grid');
      grp.items.forEach((it) => {
        const btn = el('button', `radio-call-btn${it.tone ? ' tone-' + it.tone : ''}`);
        btn.type = 'button';
        btn.innerHTML = `<span class="radio-call-lbl">${it.label}</span><span class="radio-call-hint mono">${it.hint}</span>`;
        btn.addEventListener('click', () => {
          store.sendRadioMacro({
            menuCb: ag.menuCb,
            page: it.page,
            item: it.item,
            directCb: it.directCb,
            label: `${ag.label}: ${it.label}`,
          });
          showToast?.(`TX ${ag.label}: ${it.label}`);
        });
        list.appendChild(btn);
      });
      sec.appendChild(list);
      body.appendChild(sec);
    });
  }

  let isOpen = false;
  function setOpen(next) {
    isOpen = !!next;
    backdrop.classList.toggle('hidden', !isOpen);
  }

  renderAgencyBody();

  return {
    element: backdrop,
    toggle: () => setOpen(!isOpen),
    open: () => setOpen(true),
    close: () => setOpen(false),
  };
}
