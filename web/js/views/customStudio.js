// ============================================================================
// ViperPad 4.37 — Custom Dashboard Builder (12-Column Drag & Resize Studio)
// ============================================================================

import { store, WIDGET_CATALOG } from '../store.js';
import { el } from '../components/controls.js';
import { createDedComponent, createIcpComponent } from '../components/dedIcp.js';
import { createMfdBezel } from '../components/mfdBezel.js';
import { createRwrComponent } from '../components/rwrPanel.js';
import { createElecFuelPanel } from './leftConsole.js';
import { createAvionicsInsPanel, createCautionLightsPanel } from './rightConsole.js';
import {
  createCmdsPanel,
  createMiscArmPanel,
  createGearStoresPanel,
  createEngineStripPanel,
  createGlareAoaPanel,
} from './centerGlare.js';

function instantiateWidget(type) {
  switch (type) {
    case 'ded':
      return createDedComponent();
    case 'icp':
      return createIcpComponent();
    case 'rwr':
      return createRwrComponent();
    case 'mfd_l':
      return createMfdBezel('L');
    case 'mfd_r':
      return createMfdBezel('R');
    case 'cmds':
      return createCmdsPanel();
    case 'misc_arm':
      return createMiscArmPanel();
    case 'gear_stores':
      return createGearStoresPanel();
    case 'elec_fuel':
      return createElecFuelPanel();
    case 'avionics_ins':
      return createAvionicsInsPanel();
    case 'caution_lights':
      return createCautionLightsPanel();
    case 'engine_strip':
      return createEngineStripPanel();
    case 'glare_aoa':
      return createGlareAoaPanel();
    default: {
      const fallback = el('div', 'panel-body', `Unknown widget: ${type}`);
      return { element: fallback, update() {} };
    }
  }
}

export function createCustomStudioView(showToast) {
  const root = el('div', 'studio-shell');
  let drawerOpen = true;
  let activeWidgetInstances = [];
  let draggedWidgetId = null;

  const toolbar = el('div', 'studio-toolbar');
  const pageTabs = el('div', 'studio-page-tabs');
  const actions = el('div', 'studio-actions');
  toolbar.appendChild(pageTabs);
  toolbar.appendChild(actions);
  root.appendChild(toolbar);

  const workspace = el('div', 'studio-workspace drawer-open');
  const drawer = el('aside', 'studio-drawer');
  const grid = el('div', 'studio-grid-12');
  workspace.appendChild(drawer);
  workspace.appendChild(grid);
  root.appendChild(workspace);

  // Hidden file input for JSON import
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = '.json,application/json';
  fileInput.className = 'hidden';
  fileInput.addEventListener('change', async (ev) => {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    try {
      const txt = await file.text();
      store.importProfilesJson(txt);
      showToast('Imported custom dashboard profiles');
    } catch (err) {
      showToast(`Import failed: ${err.message}`);
    }
    fileInput.value = '';
  });
  root.appendChild(fileInput);

  // Build static Widget Catalog drawer once
  drawer.appendChild(el('div', 'panel-title', 'WIDGET CATALOG'));
  drawer.appendChild(el('span', 'panel-subtag', 'Tap any module to add to active page'));
  WIDGET_CATALOG.forEach((item) => {
    const btn = el('button', 'catalog-item');
    btn.type = 'button';
    const left = el('div');
    left.appendChild(el('div', 'ctrl-label', item.title));
    left.appendChild(el('div', 'panel-subtag', `${item.category} • ${item.defaultCol} col`));
    btn.appendChild(left);
    btn.appendChild(el('span', 'ctrl-state-tag on', '+ ADD'));
    btn.addEventListener('click', () => {
      store.addWidgetToProfile(item.type);
      showToast(`Added ${item.title}`);
    });
    drawer.appendChild(btn);
  });

  function rebuildStudio() {
    const state = store.state;
    const profile = store.getActiveProfile();
    if (!profile) return;

    // 1. Page Tabs
    pageTabs.innerHTML = '';
    state.customProfiles.forEach((p) => {
      const tab = el('button', `studio-page-btn${p.id === profile.id ? ' active' : ''}`, p.name);
      tab.type = 'button';
      tab.addEventListener('click', () => store.selectCustomProfile(p.id));
      pageTabs.appendChild(tab);
    });

    const addPageBtn = el('button', 'studio-btn primary', '+ NEW PAGE');
    addPageBtn.type = 'button';
    addPageBtn.addEventListener('click', () => {
      const name = window.prompt('New Dashboard Page Name:', `Combat Deck ${state.customProfiles.length + 1}`);
      if (name && name.trim()) {
        store.createCustomProfile(name.trim());
        showToast(`Created page "${name.trim()}"`);
      }
    });
    pageTabs.appendChild(addPageBtn);

    // 2. Toolbar Actions
    actions.innerHTML = '';

    const lockBtn = el(
      'button',
      `studio-btn${profile.locked ? ' locked-on' : ''}`,
      profile.locked ? '🔒 LAYOUT LOCKED' : '🔓 UNLOCKED (EDIT)'
    );
    lockBtn.type = 'button';
    lockBtn.addEventListener('click', () => {
      store.toggleProfileLock();
      showToast(store.getActiveProfile().locked ? 'Flight Lock Enabled' : 'Edit Mode Unlocked');
    });
    actions.appendChild(lockBtn);

    if (!profile.locked) {
      const drawerBtn = el('button', 'studio-btn', drawerOpen ? 'HIDE CATALOG' : '+ WIDGET CATALOG');
      drawerBtn.type = 'button';
      drawerBtn.addEventListener('click', () => {
        drawerOpen = !drawerOpen;
        syncDrawerVisibility(profile);
        drawerBtn.textContent = drawerOpen ? 'HIDE CATALOG' : '+ WIDGET CATALOG';
      });
      actions.appendChild(drawerBtn);

      const renameBtn = el('button', 'studio-btn', 'RENAME');
      renameBtn.type = 'button';
      renameBtn.addEventListener('click', () => {
        const next = window.prompt('Rename Dashboard Page:', profile.name);
        if (next && next.trim()) store.renameActiveProfile(next.trim());
      });
      actions.appendChild(renameBtn);

      if (state.customProfiles.length > 1) {
        const delBtn = el('button', 'studio-btn danger', 'DELETE PAGE');
        delBtn.type = 'button';
        delBtn.addEventListener('click', () => {
          if (window.confirm(`Delete page "${profile.name}"?`)) {
            store.deleteActiveProfile();
            showToast('Deleted custom page');
          }
        });
        actions.appendChild(delBtn);
      }
    }

    const expBtn = el('button', 'studio-btn', 'EXPORT JSON');
    expBtn.type = 'button';
    expBtn.addEventListener('click', () => {
      const blob = new Blob([store.exportProfilesJson()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'viperpad_437_profiles.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Exported viperpad_437_profiles.json');
    });
    actions.appendChild(expBtn);

    const impBtn = el('button', 'studio-btn', 'IMPORT JSON');
    impBtn.type = 'button';
    impBtn.addEventListener('click', () => fileInput.click());
    actions.appendChild(impBtn);

    if (!profile.locked) {
      const resetBtn = el('button', 'studio-btn', 'RESET');
      resetBtn.type = 'button';
      resetBtn.addEventListener('click', () => {
        if (window.confirm('Restore default Custom Studio pages?')) {
          store.resetDefaultProfiles();
          showToast('Restored default custom pages');
        }
      });
      actions.appendChild(resetBtn);
    }

    syncDrawerVisibility(profile);

    // 3. Render 12-Column Widgets
    grid.innerHTML = '';
    activeWidgetInstances = [];

    if (profile.widgets.length === 0) {
      const empty = el('div', 'panel-plate');
      empty.style.gridColumn = 'span 12';
      const emptyBody = el('div', 'panel-body');
      emptyBody.appendChild(el('div', 'panel-title', 'EMPTY CUSTOM PAGE'));
      emptyBody.appendChild(
        el('p', 'panel-subtag', 'Select any F-16 panel from the Widget Catalog on the left to build your cockpit layout.')
      );
      empty.appendChild(emptyBody);
      grid.appendChild(empty);
      return;
    }

    profile.widgets.forEach((w, idx) => {
      const card = el('div', `studio-widget col-${w.colSpan || 6}${w.rowSpan === 2 ? ' row-2' : ''}`);
      card.dataset.widgetId = w.id;

      if (!profile.locked) {
        card.draggable = true;
        card.addEventListener('dragstart', () => {
          draggedWidgetId = w.id;
          card.classList.add('dragging');
        });
        card.addEventListener('dragend', () => {
          draggedWidgetId = null;
          card.classList.remove('dragging');
        });
        card.addEventListener('dragover', (e) => e.preventDefault());
        card.addEventListener('drop', (e) => {
          e.preventDefault();
          if (draggedWidgetId && draggedWidgetId !== w.id) {
            store.reorderWidgetsById(draggedWidgetId, w.id);
          }
        });

        const editBar = el('div', 'widget-edit-bar');
        const spec = WIDGET_CATALOG.find((c) => c.type === w.type);
        editBar.appendChild(el('span', 'ctrl-label', `⠿ ${spec ? spec.title : w.type}`));

        const ctrls = el('div', 'widget-edit-controls');

        const mkMini = (txt, title, active, onClick, extraCls = '') => {
          const b = el('button', `widget-mini-btn${active ? ' active' : ''}${extraCls ? ' ' + extraCls : ''}`, txt);
          b.type = 'button';
          b.title = title;
          b.addEventListener('click', onClick);
          return b;
        };

        // Reorder buttons (great for touch tablets)
        ctrls.appendChild(mkMini('◀', 'Move Earlier', false, () => store.moveWidget(w.id, -1)));
        ctrls.appendChild(mkMini('▶', 'Move Later', false, () => store.moveWidget(w.id, 1)));

        // Width buttons: 4, 6, 8, 12
        [4, 6, 8, 12].forEach((cols) => {
          ctrls.appendChild(
            mkMini(`${cols}C`, `${cols}/12 Columns`, (w.colSpan || 6) === cols, () =>
              store.updateWidgetLayout(w.id, { colSpan: cols })
            )
          );
        });

        // Row span toggle
        ctrls.appendChild(
          mkMini(w.rowSpan === 2 ? '2H' : '1H', 'Toggle Row Height', w.rowSpan === 2, () =>
            store.updateWidgetLayout(w.id, { rowSpan: w.rowSpan === 2 ? 1 : 2 })
          )
        );

        // Remove
        ctrls.appendChild(
          mkMini('✕', 'Remove Widget', false, () => store.removeWidgetFromProfile(w.id), 'del')
        );

        editBar.appendChild(ctrls);
        card.appendChild(editBar);
      }

      const bodyWrap = el('div', 'studio-widget-body');
      const instance = instantiateWidget(w.type);
      bodyWrap.appendChild(instance.element);
      card.appendChild(bodyWrap);
      grid.appendChild(card);

      activeWidgetInstances.push({ type: w.type, instance });
    });

    update(store.state, performance.now() / 1000);
  }

  function syncDrawerVisibility(profile) {
    const show = !profile.locked && drawerOpen;
    drawer.classList.toggle('hidden', !show);
    workspace.className = `studio-workspace${show ? ' drawer-open' : ''}`;
  }

  function updateRttOnly(state) {
    activeWidgetInstances.forEach(({ instance }) => {
      if (instance && instance.updateRttOnly) instance.updateRttOnly(state);
    });
  }

  function update(state, timeSec = performance.now() / 1000) {
    activeWidgetInstances.forEach(({ instance }) => {
      if (instance && instance.update) instance.update(state, timeSec);
    });
  }

  rebuildStudio();

  return {
    element: root,
    update,
    updateRttOnly,
    onChannel(channel) {
      if (channel === 'studio') {
        rebuildStudio();
      }
    },
    needsAnimationLoop: true,
  };
}
