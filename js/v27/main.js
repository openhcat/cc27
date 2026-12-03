/**
 * CoolCloud 27 (2027 beta) shell.
 *
 * One docked sidebar, one autohiding topbar, one app space at a time and Cody.
 * The 26 shell lives on at /; this entry only ever paints the 27 chrome and
 * mounts the same app modules into it.
 */

import {
  api,
  applyBranding,
  applyDefaultWallpaper,
  applyTheme,
  applyUserPrefs,
  esc,
  initials,
  parseRoute,
  readTheme,
  state,
  toast
} from '../core.js';
import { renderLogin } from '../apps/login.js';
import { setShellHost } from '../shell.js';
import { MODULES, FULL_BLEED, titleFor } from './modules.js';
import {
  BASIC_APPS,
  HIDDEN_APPS,
  SPACES,
  STARTER_SPACES,
  accentFor,
  iconFor,
  isHidden,
  spaceForApp
} from './registry.js';
import { codyAvailable, loadCody, openCody, closeCody, toggleCody } from './cody.js';
import mountSetup, { setupComplete, setupProgress } from './setup.js';

const LOCK_ACTIVITY = 'cc:v27:active';
const PIN_KEY = 'cc:v27:pins';
const RAIL_KEY = 'cc:v27:rail';

let rootEl = null;
let viewEl = null;
let cleanup = null;
let menuEl = null;
let accountEl = null;
let notifyEl = null;
let lockEl = null;
let lastActivity = Date.now();
let lastTouch = 0;
let pollTimer = 0;
let currentSpace = null;

const ui = {
  app: 'home',
  route: 'home',
  params: new URLSearchParams(),
  navId: 'nav-home'
};

let pinned = [];

/* --------------------------------- helpers ------------------------------- */

function appMeta(id) {
  return state.apps.find((app) => app.id === id) || null;
}

function initialsOf(user) {
  return initials(user?.name || user?.username || '?');
}

function lockMinutes() {
  const stored = Number(localStorage.getItem('cc:lockAfter'));
  return Number.isFinite(stored) && stored >= 1 ? stored : 15;
}

function loadPins() {
  const saved = state.user?.prefs?.pinnedApps;
  let local = [];
  try {
    const stored = JSON.parse(localStorage.getItem(PIN_KEY) || '[]');
    if (Array.isArray(stored)) local = stored;
  } catch {
    local = [];
  }
  const ids = Array.isArray(saved) && saved.length ? saved : local.length ? local : ['cc:files', 'cc:mail', 'cc:calendar', 'cc:tasks', 'cc:connect'];
  return ids.filter((id) => id && !HIDDEN_APPS.has(id));
}

async function savePins() {
  try {
    localStorage.setItem(PIN_KEY, JSON.stringify(pinned));
  } catch {
    /* private mode */
  }
  try {
    const { user } = await api('/api/me', { method: 'PATCH', body: { prefs: { pinnedApps: pinned } } });
    state.user = user;
  } catch {
    /* the local pin still applies */
  }
}

async function togglePin(id) {
  const next = new Set(pinned);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  pinned = [...next];
  renderSidebar();
  document.querySelectorAll('[data-pin-app]').forEach((node) => {
    const on = pinned.includes(node.dataset.pinApp);
    node.classList.toggle('on', on);
    node.title = on ? 'Unpin from the drawer' : 'Pin to the drawer';
    node.innerHTML = `<i class="${on ? 'ri-pushpin-2-fill' : 'ri-pushpin-2-line'}"></i>`;
  });
  await savePins();
}

function closeOverlays() {
  menuEl?.remove();
  menuEl = null;
  accountEl?.remove();
  accountEl = null;
  notifyEl?.remove();
  notifyEl = null;
  document.getElementById('v27')?.classList.remove('mobile-nav');
}

/* -------------------------------- topbar --------------------------------- */

function showTop() {
  document.getElementById('v27-top')?.classList.remove('is-hidden');
}

function wireAutohide() {
  const top = document.getElementById('v27-top');
  const zone = document.getElementById('v27-topzone');
  let previous = 0;
  viewEl?.addEventListener(
    'scroll',
    () => {
      const top_ = viewEl.scrollTop;
      if (top_ > previous + 6 && top_ > 90) top.classList.add('is-hidden');
      else if (top_ < previous - 4) top.classList.remove('is-hidden');
      previous = top_;
    },
    { passive: true }
  );
  zone?.addEventListener('pointerenter', showTop);
  top?.addEventListener('focusin', showTop);
  document.addEventListener('pointermove', (event) => {
    if (event.clientY < 58) showTop();
  });
}

/* ------------------------------- sidebar --------------------------------- */

function globalNav() {
  const rows = [
    { id: 'home', label: 'Home', icon: 'ri-home-5-line', route: 'home' },
    { id: 'apps', label: 'All apps', icon: 'ri-apps-2-line', route: 'apps' }
  ];
  const pinnedRows = pinned
    .map((id) => {
      const meta = appMeta(id);
      const space = spaceForApp(id);
      const label = meta?.name || space?.name || String(id).replace(/^cc:/, '');
      return { id: `pin-${id}`, label, icon: iconFor(id), route: id, pinned: true };
    })
    .filter(Boolean);
  return { heading: 'Workspace', rows, pinned: pinnedRows };
}

function spaceNav(space, app) {
  const rows = space.nav.map((entry) => ({
    id: entry.id,
    label: entry.label,
    icon: entry.icon,
    route: entry.route || app,
    click: entry.click || '',
    action: entry.action || ''
  }));
  if (!rows.some((row) => row.route === app)) {
    rows.unshift({ id: 'overview', label: space.name, icon: iconFor(app), route: app });
  }
  return { heading: space.name, rows, pinned: [] };
}

function sidebarModel() {
  if (ui.app === 'home' || ui.app === 'apps' || ui.app === 'setup') return globalNav();
  if (ui.app === 'search') return globalNav();
  if (ui.app === 'admin' || ui.app === 'store' || ui.app === 'me') {
    return {
      heading: 'Administration',
      rows: [
        { id: 'admin', label: 'Admin', icon: 'ri-settings-5-line', route: 'admin' },
        { id: 'store', label: 'App Store', icon: 'ri-store-3-line', route: 'store' },
        { id: 'defender', label: 'Defender', icon: 'ri-shield-check-line', route: 'advisor' },
        { id: 'setup', label: 'Setup guide', icon: 'ri-route-line', route: 'setup' },
        { id: 'me', label: 'Account', icon: 'ri-user-settings-line', route: 'me' }
      ],
      pinned: []
    };
  }
  const space = spaceForApp(ui.app);
  if (space) return spaceNav(space, ui.app);
  return globalNav();
}

function navRow(row) {
  const active = row.route === ui.app && (!row.click || ui.app === row.route);
  return `<button class="v27-nav-item ${active ? 'active' : ''}" data-route="${esc(row.route)}" data-click="${esc(
    row.click || ''
  )}" data-action="${esc(row.action || '')}" title="${esc(row.label)}">
      <i class="${esc(row.icon)}"></i><span>${esc(row.label)}</span>
      ${row.badge ? `<span class="v27-badge">${esc(row.badge)}</span>` : ''}
    </button>`;
}

function renderSidebar() {
  const nav = document.getElementById('v27-nav');
  if (!nav) return;
  const model = sidebarModel();
  nav.innerHTML = `<div class="v27-nav-label">${esc(model.heading)}</div>
    ${model.rows.map(navRow).join('')}
    ${model.pinned.length ? `<div class="v27-nav-label">Pinned</div>${model.pinned.map(navRow).join('')}` : ''}`;
  const foot = document.getElementById('v27-foot');
  if (foot) {
    const storage = state.server?.storage || {};
    const cap = storage.mode === 'unlimited' || !storage.totalGb ? 'Unlimited storage' : `${storage.totalGb} GB plan`;
    foot.innerHTML = `${ui.app !== 'apps' ? navRow({ id: 'apps', label: 'All apps', icon: 'ri-apps-2-line', route: 'apps' }) : ''}
      ${navRow({ id: 'setup', label: 'Setup guide', icon: 'ri-route-line', route: 'setup' })}
      ${state.user?.role === 'admin' ? navRow({ id: 'admin', label: 'Admin', icon: 'ri-settings-5-line', route: 'admin' }) : ''}
      <div class="v27-storage"><div>${esc(cap)}</div><div class="v27-storage-bar"><i></i></div></div>
      <div class="v27-version">${esc(state.server?.name || 'CoolCloud')} <b>27 beta</b></div>`;
  }
  nav.querySelectorAll('[data-route]').forEach((node) => node.addEventListener('click', () => onNav(node)));
  foot?.querySelectorAll('[data-route]').forEach((node) => node.addEventListener('click', () => onNav(node)));
  paintSpaceChip();
}

function onNav(node) {
  const route = node.dataset.route;
  const click = node.dataset.click;
  const action = node.dataset.action;
  if (action) {
    runAction(action);
    return;
  }
  go(route, { click });
}

function paintSpaceChip() {
  const chip = document.getElementById('v27-space');
  if (!chip) return;
  const space = spaceForApp(ui.app);
  const name =
    ui.app === 'home'
      ? 'Home'
      : ui.app === 'apps'
        ? 'All apps'
        : ui.app === 'setup'
          ? 'Setup'
          : space?.name || appMeta(ui.app)?.name || titleFor(ui.app, ui.params, state.apps);
  const icon = space?.icon || iconFor(ui.app);
  const accent = space?.accent || accentFor(ui.app);
  chip.style.setProperty('--v27-space-accent', accent);
  chip.innerHTML = `<span class="v27-space-icon"><i class="${esc(icon)}"></i></span>
    <span class="v27-space-name">${esc(name)}</span>
    <i class="ri-arrow-down-s-line v27-caret"></i>`;
}

/* -------------------------------- crumbs --------------------------------- */

function renderCrumbs() {
  const host = document.getElementById('v27-crumbs');
  if (!host) return;
  const space = spaceForApp(ui.app);
  const spaceName =
    ui.app === 'home'
      ? 'CoolCloud'
      : ui.app === 'apps'
        ? 'CoolCloud'
        : ui.app === 'setup'
          ? 'CoolCloud'
          : space?.name || appMeta(ui.app)?.name || titleFor(ui.app, ui.params, state.apps);
  let section = 'Home';
  if (ui.app === 'apps') section = 'All apps';
  else if (ui.app === 'setup') section = 'Setup';
  else if (ui.app === 'home') section = 'Home';
  else {
    const model = sidebarModel();
    const row = model.rows.find((entry) => entry.route === ui.app);
    section = row?.label || titleFor(ui.app, ui.params, state.apps);
  }
  host.innerHTML = `<button class="v27-crumb" data-crumb-home>${esc(spaceName)}</button>
    <i class="ri-arrow-right-s-line"></i><b>${esc(section)}</b>`;
  host.querySelector('[data-crumb-home]')?.addEventListener('click', () => openAppMenu());
}

/* ------------------------------- app menu -------------------------------- */

function basicRoute(id) {
  if (id === 'cc:assistant') return 'cody';
  return id;
}

function openAppMenu() {
  const opening = !menuEl;
  closeOverlays();
  if (!opening) return;
  showTop();
  const rect = document.getElementById('v27-mark')?.getBoundingClientRect() || { left: 12, bottom: 52 };
  menuEl = document.createElement('div');
  menuEl.className = 'v27-menu';
  menuEl.setAttribute('role', 'dialog');
  menuEl.setAttribute('aria-label', 'Apps');
  menuEl.innerHTML = `<div class="v27-menu-head">
      <img src="${esc(state.branding?.logo || '/cc27/brand/mark.webp')}" alt="" />
      <div class="grow" style="min-width:0"><b>${esc(state.server?.name || 'CoolCloud')}</b><span>27 beta · ${state.apps.length} apps installed</span></div>
      <span class="v27-tag new">2027</span>
    </div>
    <div class="v27-menu-label">Basic apps</div>
    <div class="v27-menu-grid">
      ${BASIC_APPS.map((id) => {
        const meta = appMeta(id);
        const space = spaceForApp(id);
        const name = id === 'cc:assistant' ? 'Cody' : meta?.name || space?.name || String(id).replace(/^cc:/, '');
        const accent = space?.accent || accentFor(id);
        const disabled = id === 'cc:assistant' && !codyAvailable();
        return `<button class="v27-menu-app" data-app="${esc(id)}" ${disabled ? 'data-needs-ai="1"' : ''} style="--v27-app-accent:${accent}">
            <span class="ico soft"><i class="${esc(iconFor(id))}"></i></span><span>${esc(name)}</span>
          </button>`;
      }).join('')}
    </div>
    ${pinned.length ? `<div class="v27-menu-label">Pinned</div>
      <div class="v27-menu-rows">${pinned
        .map((id) => {
          const meta = appMeta(id);
          return `<button class="v27-menu-row" data-app="${esc(id)}"><i class="${esc(iconFor(id))}"></i><span class="grow">${esc(meta?.name || String(id).replace(/^cc:/, ''))}</span><i class="ri-arrow-right-s-line"></i></button>`;
        })
        .join('')}</div>` : ''}
    <div class="v27-menu-rows">
      <button class="v27-menu-row" data-app="apps"><i class="ri-apps-2-line"></i><span class="grow">All apps</span><span class="v27-kbd">Pin anything</span></button>
      <button class="v27-menu-row" data-app="setup"><i class="ri-route-line"></i><span class="grow">Setup guide</span></button>
    </div>
    <div class="v27-menu-foot">
      <button class="v27-btn" data-menu-act="store"><i class="ri-store-3-line"></i> App Store</button>
      <button class="v27-btn" data-menu-act="lock"><i class="ri-lock-2-line"></i> Lock</button>
    </div>`;
  menuEl.style.left = `${Math.max(8, rect.left)}px`;
  menuEl.style.top = `${Math.max(52, Math.min(window.innerHeight - 480, rect.bottom + 8))}px`;
  document.body.appendChild(menuEl);
  menuEl.querySelectorAll('[data-app]').forEach((node) =>
    node.addEventListener('click', () => {
      const id = node.dataset.app;
      closeOverlays();
      if (id === 'cody') {
        if (codyAvailable()) openCody();
        else toast('Enable AI in Setup to use Cody', 'error');
        return;
      }
      if (id === 'apps') return go('apps');
      if (id === 'setup') return go('setup');
      if (node.dataset.needsAi) return go('setup');
      go(basicRoute(id));
    })
  );
  menuEl.querySelector('[data-menu-act="store"]')?.addEventListener('click', () => {
    closeOverlays();
    go('store');
  });
  menuEl.querySelector('[data-menu-act="lock"]')?.addEventListener('click', () => {
    closeOverlays();
    lockScreen();
  });
  document.addEventListener('pointerdown', outsideMenu, true);
}

function outsideMenu(event) {
  if (menuEl && !menuEl.contains(event.target) && !event.target.closest('#v27-mark') && !event.target.closest('#v27-space')) {
    menuEl.remove();
    menuEl = null;
    document.removeEventListener('pointerdown', outsideMenu, true);
  }
}

/* ------------------------------ account menu ----------------------------- */

function openAccount() {
  const opening = !accountEl;
  closeOverlays();
  if (!opening) return;
  showTop();
  const rect = document.getElementById('v27-avatar')?.getBoundingClientRect() || { right: window.innerWidth - 12, bottom: 52 };
  const user = state.user || {};
  const dark = (document.documentElement.dataset.theme || 'light') === 'dark';
  accountEl = document.createElement('div');
  accountEl.className = 'v27-account';
  accountEl.setAttribute('role', 'menu');
  accountEl.innerHTML = `<div class="v27-account-head">
      <span class="avatar">${esc(initialsOf(user))}</span>
      <div class="grow" style="min-width:0"><b>${esc(user.name || user.username || 'Signed in')}</b><span>${esc(user.role === 'admin' ? 'Administrator' : 'Member')} · ${esc(user.username || '')}</span></div>
    </div>
    <button class="v27-account-item" data-acc="me"><i class="ri-user-settings-line"></i> Account settings</button>
    <button class="v27-account-item" data-acc="setup"><i class="ri-route-line"></i> Setup guide</button>
    ${user.role === 'admin' ? '<button class="v27-account-item" data-acc="admin"><i class="ri-settings-5-line"></i> Admin</button>' : ''}
    <button class="v27-account-item" data-acc="theme"><i class="${dark ? 'ri-sun-line' : 'ri-moon-line'}"></i> ${dark ? 'Light' : 'Dark'} theme</button>
    <div class="v27-account-sep"></div>
    <button class="v27-account-item" data-acc="classic"><i class="ri-history-line"></i> Switch to CoolCloud 26</button>
    <button class="v27-account-item" data-acc="lock"><i class="ri-lock-2-line"></i> Lock now</button>
    <button class="v27-account-item danger" data-acc="signout"><i class="ri-logout-box-r-line"></i> Sign out</button>`;
  accountEl.style.right = `${Math.max(8, window.innerWidth - rect.right)}px`;
  accountEl.style.top = `${Math.max(52, rect.bottom + 8)}px`;
  document.body.appendChild(accountEl);
  accountEl.querySelectorAll('[data-acc]').forEach((node) =>
    node.addEventListener('click', () => {
      const acc = node.dataset.acc;
      closeOverlays();
      if (acc === 'me') go('me');
      else if (acc === 'setup') go('setup');
      else if (acc === 'admin') go('admin');
      else if (acc === 'classic') location.href = '/';
      else if (acc === 'lock') lockScreen();
      else if (acc === 'signout') signOut();
      else if (acc === 'theme') {
        applyTheme(dark ? 'light' : 'dark');
        showTop();
      }
    })
  );
  document.addEventListener('pointerdown', closeAccountOutside, true);
}

function closeAccountOutside(event) {
  if (accountEl && !accountEl.contains(event.target) && !event.target.closest('#v27-avatar')) {
    accountEl.remove();
    accountEl = null;
    document.removeEventListener('pointerdown', closeAccountOutside, true);
  }
}

/* ----------------------------- notifications ----------------------------- */

async function openNotifications() {
  const opening = !notifyEl;
  closeOverlays();
  if (!opening) return;
  showTop();
  const rect = document.getElementById('v27-bell')?.getBoundingClientRect() || { right: window.innerWidth - 60, bottom: 52 };
  notifyEl = document.createElement('div');
  notifyEl.className = 'v27-account';
  notifyEl.style.width = '320px';
  notifyEl.innerHTML = `<div class="v27-nav-label" style="padding:8px 10px 6px">Activity</div><div id="v27-notify-list"><div class="v27-empty" style="border:0">Loading…</div></div>`;
  notifyEl.style.right = `${Math.max(8, window.innerWidth - rect.right)}px`;
  notifyEl.style.top = `${Math.max(52, rect.bottom + 8)}px`;
  document.body.appendChild(notifyEl);
  try {
    const data = await api('/api/notifications?limit=20');
    const list = notifyEl.querySelector('#v27-notify-list');
    list.innerHTML = (data.items || []).length
      ? data.items
          .map(
            (item) => `<button class="v27-account-item" data-note="${esc(item.link || '')}" style="align-items:flex-start">
              <i class="${item.read ? 'ri-notification-3-line' : 'ri-notification-badge-line'}"></i>
              <span class="grow" style="min-width:0"><b style="display:block;font-size:12px">${esc(item.title || 'Activity')}</b>
              <span style="display:block;font-size:11px;color:var(--v27-ink-3);line-height:1.45">${esc(item.body || '')}</span></span>
            </button>`
          )
          .join('')
      : '<div class="v27-empty" style="border:0">Nothing new.</div>';
    list.querySelectorAll('[data-note]').forEach((node) =>
      node.addEventListener('click', () => {
        const link = node.dataset.note;
        closeOverlays();
        if (link) location.hash = link.startsWith('#') ? link : `#/${link}`;
      })
    );
    api('/api/notifications/read', { method: 'POST', body: {} }).then(refreshBadge).catch(() => {});
  } catch {
    notifyEl.querySelector('#v27-notify-list').innerHTML = '<div class="v27-empty" style="border:0">Activity is unavailable.</div>';
  }
  document.addEventListener('pointerdown', closeNotifyOutside, true);
}

function closeNotifyOutside(event) {
  if (notifyEl && !notifyEl.contains(event.target) && !event.target.closest('#v27-bell')) {
    notifyEl.remove();
    notifyEl = null;
    document.removeEventListener('pointerdown', closeNotifyOutside, true);
  }
}

async function refreshBadge() {
  try {
    const data = await api('/api/notifications?limit=1');
    const dot = document.getElementById('v27-bell-dot');
    if (!dot) return;
    dot.textContent = String(data.unread || 0);
    dot.classList.toggle('hidden', !data.unread);
  } catch {
    /* no badge without a server answer */
  }
}

/* ------------------------------- navigation ------------------------------ */

function runAction(action) {
  if (action === 'blocked') {
    openBlocked();
    return;
  }
  if (action === 'files:trash') {
    go('cc:files');
    setTimeout(() => window.dispatchEvent(new CustomEvent('cc:v27-files', { detail: { action: 'trash' } })), 500);
  }
}

async function openBlocked() {
  const { openModal } = await import('../core.js');
  openModal({
    title: 'Blocked traffic',
    sub: 'CC Defender',
    body: `<p class="small" style="line-height:1.65">Addresses and countries that Defender refuses are listed in Admin → Security. Loopback stays allowed for the local desktop client.</p>
      <p class="small" style="line-height:1.65">Every block is logged with the address, the reason and the window that triggered it. Nothing on this page can lift a block: that needs an administrator.</p>`,
    actions: [{ label: 'Open Defender', kind: 'primary', onClick: () => go('advisor') }, { label: 'Close', kind: 'ghost' }]
  });
}

function setActive(app, params, route) {
  ui.app = app;
  ui.params = params;
  ui.route = route;
  const nav = document.getElementById('v27-nav');
  nav?.querySelectorAll('[data-route]').forEach((node) => {
    node.classList.toggle('active', node.dataset.route === app && !node.dataset.click);
    node.setAttribute('aria-current', node.dataset.route === app ? 'page' : 'false');
  });
  renderSidebar();
  renderCrumbs();
}

function go(route, { click = '', replace = false } = {}) {
  const { app, params } = parseRoute(route);
  if (!app) return;
  if (app === 'store' && state.user?.role !== 'admin') {
    go('apps');
    return;
  }
  closeOverlays();
  if (cleanup) {
    try {
      cleanup();
    } catch {
      /* a broken cleanup must not strand the shell */
    }
    cleanup = null;
  }
  state.active = 'v27';
  setActive(app, params, route);
  if (!replace) history.replaceState(null, '', `#/${route}`);
  try {
    sessionStorage.setItem('cc:lastRoute', route);
  } catch {
    /* private mode */
  }
  viewEl.scrollTop = 0;
  showTop();

  if (app === 'home') {
    paintHome();
    return;
  }
  if (app === 'apps') {
    paintAllApps();
    return;
  }
  if (app === 'setup') {
    cleanup = mountSetup(viewEl, {
      server: state.server,
      user: state.user,
      openTab: (target) => go(target),
      openHome: () => go('home'),
      refreshCody: () => loadCody().then(paintCodyButton)
    });
    return;
  }
  mountApp(app, params, click);
}

function appContext(route, params) {
  return {
    user: state.user,
    server: state.server,
    apps: state.apps,
    route,
    params,
    tabId: 'v27',
    openTab: (target) => go(target),
    closeTab: () => {},
    setTabTitle: () => {},
    setTabDirty: () => {},
    openDrawer: openAppMenu,
    openActivity: openNotifications
  };
}

async function mountApp(app, params, click) {
  viewEl = document.getElementById('v27-view');
  const meta = appMeta(app);
  viewEl.classList.toggle('flush', FULL_BLEED.has(app) || Boolean(meta && meta.kind === 'external'));
  viewEl.innerHTML = '';

  if (MODULES[app]) {
    try {
      const module = await MODULES[app]();
      if (ui.app !== app) return;
      cleanup = await module.default(viewEl, appContext(ui.route, params));
      if (typeof cleanup !== 'function') cleanup = null;
      if (click) runClick(click);
    } catch (err) {
      console.error(err);
      viewEl.classList.remove('flush');
      viewEl.innerHTML = `<div class="page"><div class="empty"><i class="ri-error-warning-line"></i><p>${esc(
        err.message || 'This app failed to load'
      )}</p></div></div>`;
    }
    return;
  }

  if (meta && meta.kind === 'external') {
    const frame = document.createElement('iframe');
    frame.className = 'ext-app';
    frame.src = `/app-assets/${encodeURIComponent(meta.developer)}/${encodeURIComponent(meta.shortName || meta.id.split(':')[1])}/${meta.entry || 'web/index.html'}`;
    frame.title = meta.name;
    viewEl.appendChild(frame);
    return;
  }

  viewEl.innerHTML = `<div class="page"><div class="empty"><i class="ri-cube-line"></i><p>This app is not available on this server.</p></div></div>`;
}

function runClick(selector) {
  let tries = 0;
  const timer = setInterval(() => {
    tries += 1;
    const node = viewEl?.querySelector(selector);
    if (node) {
      node.click();
      clearInterval(timer);
    } else if (tries > 24) clearInterval(timer);
  }, 120);
}

/* -------------------------------- home ----------------------------------- */

function greeting() {
  const hour = new Date().getHours();
  if (hour < 5) return 'Still up';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function paintHome() {
  ui.app = 'home';
  viewEl = document.getElementById('v27-view');
  viewEl.classList.remove('flush');
  const user = state.user || {};
  const first = String(user.name || user.username || '').split(/\s+/)[0] || 'there';
  const progress = setupProgress();
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  viewEl.innerHTML = `<div class="page v27-home">
    <header class="v27-home-head">
      <div>
        <p class="v27-date">${esc(today)} · CoolCloud 27 beta</p>
        <h1>${esc(greeting())}, ${esc(first)}.</h1>
        <p class="v27-sub">Eight spaces, one workspace. Everything else is in All apps.</p>
      </div>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        ${codyAvailable() ? `<button class="v27-btn primary" id="home-cody"><i class="ri-sparkling-2-fill"></i> Ask Cody</button>` : `<button class="v27-btn" id="home-setup"><i class="ri-sparkling-2-fill"></i> Enable Cody</button>`}
        <button class="v27-btn" id="home-apps"><i class="ri-apps-2-line"></i> All apps</button>
      </div>
    </header>

    <section class="v27-home-grid">
      ${STARTER_SPACES.map(
        (space) => `<button class="v27-tile" data-space="${esc(space.id)}" style="--v27-app-accent:${space.accent}">
          <span class="ico"><i class="${esc(space.icon)}"></i></span>
          <b>${esc(space.name)}</b>
          <small>${esc(space.blurb)}</small>
        </button>`
      ).join('')}
    </section>

    <div class="v27-home-split">
      <section class="v27-panel">
        <div class="v27-panel-head"><b>Recent files</b><button class="v27-btn quiet" data-open="files">Open Files</button></div>
        <div id="home-files" class="v27-list"><div class="v27-skeleton"></div><div class="v27-skeleton"></div></div>
      </section>
      <section class="v27-panel">
        <div class="v27-panel-head"><b>${progress.complete ? 'Workspace health' : 'Finish setup'}</b><button class="v27-btn quiet" data-open="setup">${progress.count}/${progress.total}</button></div>
        <div class="v27-progress"><i style="width:${Math.round((progress.count / progress.total) * 100)}%"></i></div>
        <ul class="v27-checks">
          ${['identity', 'apps', 'storage', 'security', 'ai']
            .map(
              (key) => `<li class="${progress.done[key] ? 'ok' : ''}"><i class="${progress.done[key] ? 'ri-checkbox-circle-fill' : 'ri-checkbox-blank-circle-line'}"></i> ${
                { identity: 'Workspace identity', apps: 'Starter apps', storage: 'Storage and backups', security: 'Lock and two-factor', ai: 'Cody' }[key]
              }</li>`
            )
            .join('')}
        </ul>
      </section>
    </div>
  </div>`;

  viewEl.querySelectorAll('[data-space]').forEach((node) =>
    node.addEventListener('click', () => {
      const space = STARTER_SPACES.find((entry) => entry.id === node.dataset.space);
      if (!space) return;
      const target = space.nav.find((entry) => entry.route && !entry.action)?.route || space.apps[0];
      go(target);
    })
  );
  viewEl.querySelector('#home-apps')?.addEventListener('click', () => go('apps'));
  viewEl.querySelector('#home-cody')?.addEventListener('click', () => openCody());
  viewEl.querySelector('#home-setup')?.addEventListener('click', () => go('setup'));
  viewEl.querySelectorAll('[data-open]').forEach((node) =>
    node.addEventListener('click', () => go(node.dataset.open === 'files' ? 'cc:files' : 'setup'))
  );

  api('/api/assistant/context')
    .then((data) => {
      const host = viewEl.querySelector('#home-files');
      if (!host) return;
      const files = (data.recentFiles || []).slice(0, 7);
      host.innerHTML = files.length
        ? files
            .map(
              (file) => `<button class="v27-list-row" data-file="${esc(file.path)}">
                <i class="ri-file-3-line"></i>
                <span class="grow"><b>${esc(file.path.split('/').pop())}</b><small>${esc(file.path.split('/').slice(0, -1).join('/') || 'Files')}</small></span>
                <i class="ri-arrow-right-s-line"></i>
              </button>`
            )
            .join('')
        : '<div class="v27-empty" style="border:0">No files yet. Drop one into Files.</div>';
      host.querySelectorAll('[data-file]').forEach((node) =>
        node.addEventListener('click', () => go(`viewer?path=${encodeURIComponent(node.dataset.file)}`))
      );
    })
    .catch(() => {
      const host = viewEl.querySelector('#home-files');
      if (host) host.innerHTML = '<div class="v27-empty" style="border:0">Recent files are unavailable.</div>';
    });
  renderSidebar();
  renderCrumbs();
}

/* ------------------------------- all apps -------------------------------- */

let catalogue = null;
let appsQuery = '';
let appsFilter = 'All';

function spaceCard(space) {
  const appId = space.apps[0];
  const pinnedOn = pinned.includes(appId);
  return `<button class="v27-app-card" data-open-app="${esc(appId)}" style="--v27-app-accent:${space.accent}">
      <span class="ico soft"><i class="${esc(space.icon)}"></i></span>
      <span class="body">
        <b>${esc(space.name)} ${BASIC_APPS.includes(space.apps[0]) ? '<span class="v27-tag new">Starter</span>' : ''}</b>
        <p>${esc(space.blurb)}</p>
        <span class="meta"><span class="v27-tag">${space.apps.length} apps</span><span class="v27-tag">Combined</span></span>
      </span>
      <span class="v27-pin ${pinnedOn ? 'on' : ''}" data-pin-app="${esc(appId)}" role="button" aria-label="Pin ${esc(space.name)}"><i class="${pinnedOn ? 'ri-pushpin-2-fill' : 'ri-pushpin-2-line'}"></i></span>
    </button>`;
}

function appCard(app) {
  const name = app.name || String(app.id).replace(/^cc:/, '');
  const pinnedOn = pinned.includes(app.id);
  return `<button class="v27-app-card" data-open-app="${esc(app.id)}" style="--v27-app-accent:${accentFor(app.id)}">
      <span class="ico soft"><i class="${esc(iconFor(app.id))}"></i></span>
      <span class="body">
        <b>${esc(name)}</b>
        <p>${esc(app.description || 'Installed on this workspace.')}</p>
        <span class="meta">${app.category ? `<span class="v27-tag">${esc(app.category)}</span>` : ''}</span>
      </span>
      <span class="v27-pin ${pinnedOn ? 'on' : ''}" data-pin-app="${esc(app.id)}" role="button" aria-label="Pin ${esc(name)}"><i class="${pinnedOn ? 'ri-pushpin-2-fill' : 'ri-pushpin-2-line'}"></i></span>
    </button>`;
}

function paintAllApps() {
  ui.app = 'apps';
  viewEl = document.getElementById('v27-view');
  viewEl.classList.remove('flush');
  const spaceApps = new Set(SPACES.flatMap((space) => space.apps));
  const others = state.apps.filter((app) => !isHidden(app) && !spaceApps.has(app.id) && app.id !== 'cc:assistant');
  const planned = (catalogue || []).filter((app) => !app.installed && !isHidden(app));
  const query = appsQuery.trim().toLowerCase();
  const matches = (name, blurb) => !query || `${name} ${blurb}`.toLowerCase().includes(query);
  const spaces = STARTER_SPACES.filter((space) => matches(space.name, space.blurb));
  const rest = others.filter((app) => matches(app.name, app.description));

  viewEl.innerHTML = `<div class="v27-apps">
    <header class="v27-apps-head">
      <div><h1>All apps</h1><p>${state.apps.length} installed · ${STARTER_SPACES.length} starter spaces · pin what you use to the drawer.</p></div>
      <div class="v27-apps-tools">
        <label class="v27-apps-search"><i class="ri-search-line"></i><input id="apps-q" placeholder="Search apps" value="${esc(appsQuery)}" autocomplete="off" /></label>
        ${state.user?.role === 'admin' ? '<button class="v27-btn" data-apps-store><i class="ri-store-3-line"></i> App Store</button>' : ''}
      </div>
    </header>
    <div class="v27-chips">
      ${['All', ...STARTER_SPACES.map((space) => space.name)].map(
        (name) => `<button class="v27-chip ${appsFilter === name ? 'active' : ''}" data-filter-apps="${esc(name)}">${esc(name)}</button>`
      ).join('')}
    </div>
    <section class="v27-app-section">
      <h2>Starter apps <span>Eight spaces that combine the catalogue</span></h2>
      <div class="v27-app-grid">${spaces.map(spaceCard).join('') || '<div class="v27-empty">No spaces match.</div>'}</div>
    </section>
    ${rest.length ? `<section class="v27-app-section"><h2>More installed <span>${rest.length}</span></h2><div class="v27-app-grid">${rest.map(appCard).join('')}</div></section>` : ''}
    ${planned.length ? `<section class="v27-app-section"><h2>From the registry <span>${planned.length} available</span></h2><div class="v27-app-grid">${planned
      .slice(0, 12)
      .map(
        (app) => `<button class="v27-app-card" data-planned="${esc(app.id)}" style="--v27-app-accent:#7a5b3f">
          <span class="ico soft"><i class="ri-cloud-line"></i></span>
          <span class="body"><b>${esc(app.name || app.id)} ${app.enterpriseOnly ? '<span class="v27-tag ent">Enterprise only</span>' : ''}</b>
          <p>${esc(app.description || 'Available from the registry.')}</p>
          <span class="meta"><span class="v27-tag">${esc(app.category || 'Registry')}</span></span></span>
        </button>`
      )
      .join('')}</div></section>` : ''}
  </div>`;

  const input = viewEl.querySelector('#apps-q');
  input?.addEventListener('input', () => {
    appsQuery = input.value;
    const position = input.selectionStart;
    paintAllApps();
    const next = viewEl.querySelector('#apps-q');
    if (next) {
      next.focus();
      next.setSelectionRange(position, position);
    }
  });
  viewEl.querySelectorAll('[data-filter-apps]').forEach((node) =>
    node.addEventListener('click', () => {
      appsFilter = node.dataset.filterApps;
      paintAllApps();
    })
  );
  viewEl.querySelectorAll('[data-open-app]').forEach((node) =>
    node.addEventListener('click', (event) => {
      if (event.target.closest('[data-pin-app]')) return;
      go(node.dataset.openApp);
    })
  );
  viewEl.querySelectorAll('[data-pin-app]').forEach((node) =>
    node.addEventListener('click', (event) => {
      event.stopPropagation();
      togglePin(node.dataset.pinApp);
    })
  );
  viewEl.querySelector('[data-apps-store]')?.addEventListener('click', () => go('store'));
  viewEl.querySelectorAll('[data-planned]').forEach((node) => node.addEventListener('click', () => go('store')));

  if (state.user?.role === 'admin' && !catalogue) {
    api('/api/admin/store')
      .then((data) => {
        const seen = new Set();
        const rows = [];
        for (const registry of data.registries || []) {
          for (const app of registry.apps || []) {
            if (seen.has(app.id) || app.installed) continue;
            seen.add(app.id);
            rows.push({ ...app, category: app.category || registry.name });
          }
        }
        catalogue = rows;
        if (ui.app === 'apps') paintAllApps();
      })
      .catch(() => {
        catalogue = [];
      });
  }
}

/* --------------------------------- lock ---------------------------------- */

function touchActivity() {
  const now = Date.now();
  lastActivity = now;
  if (now - lastTouch < 4000) return;
  lastTouch = now;
  try {
    localStorage.setItem(LOCK_ACTIVITY, String(now));
  } catch {
    /* private mode */
  }
}

function idleCheck() {
  if (lockEl || !state.user) return;
  let shared = lastActivity;
  try {
    shared = Math.max(shared, Number(localStorage.getItem(LOCK_ACTIVITY)) || 0);
  } catch {
    /* private mode */
  }
  if (Date.now() - shared >= lockMinutes() * 60_000) lockScreen();
}

function lockScreen() {
  if (lockEl) return;
  closeOverlays();
  closeCody();
  const user = state.user || {};
  lockEl = document.createElement('div');
  lockEl.className = 'v27-lock';
  lockEl.setAttribute('role', 'dialog');
  lockEl.setAttribute('aria-modal', 'true');
  lockEl.setAttribute('aria-label', 'Locked');
  lockEl.innerHTML = `<form class="v27-lock-card" id="v27-lock-form" autocomplete="off">
      <div class="v27-lock-avatar">${esc(initialsOf(user))}</div>
      <h2>Locked</h2>
      <p>${esc(user.name || user.username || 'Signed in')} · re-enter your password. Sessions lock after ${lockMinutes()} minutes, in any tab.</p>
      <input id="v27-lock-pass" type="password" placeholder="Password" autocomplete="current-password" required />
      <input id="v27-lock-totp" placeholder="6-digit code" inputmode="numeric" autocomplete="one-time-code" hidden />
      <div class="v27-lock-err" id="v27-lock-err" role="alert"></div>
      <button class="v27-btn primary" type="submit"><i class="ri-lock-unlock-line"></i> Unlock</button>
      <button class="v27-btn quiet" type="button" data-lock-signout>Sign out</button>
      <p class="v27-lock-hint">The lock is a re-authentication, not a curtain: the server checks your password again.</p>
    </form>`;
  document.body.appendChild(lockEl);
  const input = lockEl.querySelector('#v27-lock-pass');
  setTimeout(() => input.focus(), 60);
  lockEl.querySelector('[data-lock-signout]')?.addEventListener('click', signOut);
  lockEl.querySelector('#v27-lock-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const error = lockEl.querySelector('#v27-lock-err');
    const button = event.target.querySelector('button[type=submit]');
    error.textContent = '';
    button.disabled = true;
    try {
      const body = { username: user.username, password: input.value };
      const totp = lockEl.querySelector('#v27-lock-totp');
      if (totp && !totp.hidden && totp.value.trim()) body.totp = totp.value.trim();
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(body)
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const failure = new Error(payload?.error || (response.status === 401 ? 'Wrong password' : 'Could not unlock'));
        failure.code = payload?.code || '';
        throw failure;
      }
      lockEl.remove();
      lockEl = null;
      touchActivity();
      toast('Unlocked');
    } catch (err) {
      if (/code|totp|two-factor/i.test(err.message || '')) {
        const totp = lockEl?.querySelector('#v27-lock-totp');
        if (totp) {
          totp.hidden = false;
          totp.focus();
        }
      }
      error.textContent = err.message || 'Could not unlock';
      input.select();
    } finally {
      button.disabled = false;
    }
  });
}

function watchIdle() {
  ['pointerdown', 'keydown', 'wheel', 'touchstart', 'pointermove'].forEach((name) =>
    window.addEventListener(name, touchActivity, { passive: true, capture: true })
  );
  pollTimer = window.setInterval(idleCheck, 5000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      touchActivity();
      idleCheck();
    }
  });
  window.addEventListener('storage', (event) => {
    if (event.key !== LOCK_ACTIVITY) return;
    const value = Number(event.newValue);
    if (Number.isFinite(value) && value > lastActivity) lastActivity = value;
  });
}

/* ------------------------------- sign out -------------------------------- */

async function signOut() {
  try {
    await api('/api/auth/logout', { method: 'POST' });
  } catch {
    /* the session is going away either way */
  }
  state.user = null;
  state.tabs = [];
  state.active = null;
  lockEl?.remove();
  lockEl = null;
  window.clearInterval(pollTimer);
  try {
    sessionStorage.removeItem('cc:lastRoute');
  } catch {
    /* private mode */
  }
  renderLogin(rootEl, start);
}

/* --------------------------------- shell --------------------------------- */

function shellMarkup() {
  const user = state.user || {};
  const logo = state.branding?.logo || '/cc27/brand/mark.webp';
  return `<div class="v27" id="v27">
    <aside class="v27-side" aria-label="App navigation">
      <div class="v27-brandrow">
        <button class="v27-mark" id="v27-mark" aria-label="${esc(state.server?.name || 'CoolCloud')} apps" aria-haspopup="dialog">
          <img src="${esc(logo)}" alt="" />
        </button>
        <button class="v27-space" id="v27-space" aria-haspopup="dialog" title="Switch app or open All apps"></button>
      </div>
      <nav class="v27-nav" id="v27-nav" aria-label="This app"></nav>
      <div class="v27-side-foot" id="v27-foot"></div>
    </aside>
    <div class="v27-main">
      <div class="v27-topzone" id="v27-topzone" aria-hidden="true"></div>
      <header class="v27-top" id="v27-top">
        <button class="v27-side-toggle" id="v27-collapse" title="Collapse sidebar" aria-label="Collapse sidebar"><i class="ri-menu-2-line"></i></button>
        <div class="v27-crumbs" id="v27-crumbs"></div>
        <div class="v27-actions">
          <label class="v27-search" title="Search">
            <i class="ri-search-line"></i>
            <input id="v27-search-input" placeholder="Search files, mail, people…" autocomplete="off" aria-label="Search CoolCloud" />
            <span class="v27-kbd">Ctrl K</span>
          </label>
          <span id="v27-cody-slot"></span>
          <button class="v27-iconbtn" id="v27-bell" title="Activity" aria-label="Activity">
            <i class="ri-notification-3-line"></i>
            <span class="dot hidden" id="v27-bell-dot">0</span>
          </button>
          <button class="v27-avatar" id="v27-avatar" title="Account settings" aria-label="Account settings">${esc(initialsOf(user))}</button>
        </div>
      </header>
      <main class="content v27-view" id="v27-view"></main>
    </div>
  </div>`;
}

function paintCodyButton() {
  const slot = document.getElementById('v27-cody-slot');
  if (!slot) return;
  slot.innerHTML = codyAvailable()
    ? `<button class="v27-cody-btn" id="v27-cody" title="Cody — one assistant for the whole workspace"><i class="ri-sparkling-2-fill"></i><span>Cody</span></button>`
    : '';
  document.getElementById('v27-cody')?.addEventListener('click', toggleCody);
}

function wireShell() {
  document.getElementById('v27-mark')?.addEventListener('click', openAppMenu);
  document.getElementById('v27-space')?.addEventListener('click', openAppMenu);
  document.getElementById('v27-avatar')?.addEventListener('click', openAccount);
  document.getElementById('v27-bell')?.addEventListener('click', openNotifications);

  document.getElementById('v27-collapse')?.addEventListener('click', () => {
    const shell = document.getElementById('v27');
    const rail = !shell.classList.contains('rail');
    shell.classList.toggle('rail', rail);
    try {
      localStorage.setItem(RAIL_KEY, rail ? '1' : '0');
    } catch {
      /* private mode */
    }
  });
  /* Narrow screens get the sidebar as an overlay; a tap in the page closes it. */
  document.getElementById('v27-collapse')?.addEventListener('click', () => {
    if (window.innerWidth <= 640) document.getElementById('v27')?.classList.toggle('mobile-nav');
  });
  viewEl?.addEventListener('pointerdown', () => {
    if (window.innerWidth <= 640) document.getElementById('v27')?.classList.remove('mobile-nav');
  });

  const search = document.getElementById('v27-search-input');
  const submitSearch = () => {
    const query = String(search.value || '').trim();
    go(query ? `search?q=${encodeURIComponent(query)}` : 'search');
  };
  search?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      submitSearch();
    }
  });
  search?.addEventListener('click', () => {
    if (window.innerWidth <= 900) go('search');
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeOverlays();
      closeCody();
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      showTop();
      search?.focus();
    }
  });

  window.addEventListener('click', (event) => {
    const cody = event.target.closest('#v27-cody');
    if (cody) toggleCody();
  });

  wireAutohide();
}

/* --------------------------------- boot ---------------------------------- */

function start(session) {
  state.user = session.user;
  const all = session.apps || [];
  state.allApps = all;
  state.apps = all.filter((app) => app.type !== 'widget');
  state.widgets = all.filter((app) => app.type === 'widget');
  state.server = session.server || {};
  applyBranding(state.server.branding, state.server.name);
  applyUserPrefs(session.user);
  pinned = loadPins();

  rootEl = document.getElementById('root');
  rootEl.innerHTML = shellMarkup();
  viewEl = document.getElementById('v27-view');

  try {
    if (localStorage.getItem(RAIL_KEY) === '1') document.getElementById('v27')?.classList.add('rail');
  } catch {
    /* private mode */
  }

  renderSidebar();
  renderCrumbs();
  paintCodyButton();
  wireShell();
  watchIdle();
  touchActivity();
  window.addEventListener('cc-lock', () => lockScreen());
  refreshBadge();
  loadCody().then(paintCodyButton);

  setShellHost({
    openTab: (route) => {
      go(route);
      return 'v27';
    },
    openActivity: openNotifications
  });

  let initial = 'home';
  try {
    initial = decodeURIComponent(location.hash.replace(/^#\/?/, '')) || sessionStorage.getItem('cc:lastRoute') || 'home';
  } catch {
    initial = 'home';
  }
  go(initial === 'store' ? 'apps' : initial, { replace: true });

  if (!setupComplete() && !sessionStorage.getItem('cc:v27:setup-offer')) {
    try {
      sessionStorage.setItem('cc:v27:setup-offer', '1');
    } catch {
      /* private mode */
    }
    setTimeout(() => toast('Setup guide is ready in the sidebar'), 900);
  }
}

async function boot() {
  applyTheme(readTheme());
  rootEl = document.getElementById('root');
  window.addEventListener('cc:unauthorized', () => {
    if (rootEl) renderLogin(rootEl, start);
  });
  window.addEventListener('hashchange', () => {
    const route = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    if (route && state.user) go(route, { replace: true });
  });
  ['pointerdown', 'keydown'].forEach((name) => window.addEventListener(name, () => {}, { once: true }));
  try {
    const identity = await api('/api/branding');
    state.server = {
      name: identity.name,
      organization: identity.organization || {},
      website: identity.website,
      edition: identity.edition,
      release: identity.release || '',
      sso: identity.sso || {}
    };
    applyBranding(identity.branding, identity.name);
    applyDefaultWallpaper();
  } catch {
    /* an older server still works */
  }
  try {
    const session = await api('/api/auth/session');
    start(session);
  } catch {
    renderLogin(rootEl, start);
  }
}

boot().catch((err) => {
  console.error(err);
  const root = document.getElementById('root');
  if (root) {
    root.innerHTML = `<div class="empty" style="min-height:100vh"><i class="ri-error-warning-line"></i><p>CoolCloud 27 could not start: ${String(
      err.message || err
    ).replace(/</g, '&lt;')}</p></div>`;
  }
});
