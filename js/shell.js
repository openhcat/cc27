import {
  api,
  applyBranding,
  applyDefaultWallpaper,
  applyTheme,
  applyUserPrefs,
  appIcon,
  brandLockup,
  debounce,
  esc,
  fileIcon,
  fmtDate,
  icon,
  initials,
  notificationPrefs,
  parseRoute,
  playSound,
  readTheme,
  state,
  timeAgo,
  toast,
  unlockAudio
} from './core.js';
import { renderLogin } from './apps/login.js';
import { initChrome } from './chrome.js';
import { createFile } from './spotlight.js';
import { PHASE1_APPS } from './apps/suite-phase1.js';

/* Apps call into the 26 shell for navigation. The 27 beta installs its own
   host here so the same modules work under either chrome. */
let shellHost = null;

export function setShellHost(host) {
  shellHost = host || null;
}

const MODULES = {
  home: () => import('./apps/home.js'),
  search: () => import('./apps/search.js'),
  'cc:workspace': () => import('./apps/workspace.js'),
  me: () => import('./apps/me.js'),
  admin: () => import('./apps/admin.js'),
  store: () => import('./apps/store.js'),
  viewer: () => import('./apps/viewer.js'),
  'cc:files': () => import('./apps/files.js'),
  'cc:calendar': () => import('./apps/calendar.js'),
  'cc:mail': () => import('./apps/mail.js'),
  'cc:contacts': () => import('./apps/contacts.js'),
  'cc:editor': () => import('./apps/editor.js'),
  'cc:projects': () => import('./apps/workspace.js'),
  'cc:tasks': () => import('./apps/workspace.js'),
  'cc:sprints': () => import('./apps/workspace.js'),
  'cc:docs': () => import('./apps/workspace.js'),
  'cc:connect': () => import('./apps/connect.js'),
  'cc:media': () => import('./apps/media.js'),
  'cc:assistant': () => import('./apps/assistant.js'),
  'cc:goals': () => import('./apps/workspace.js'),
  'cc:time': () => import('./apps/suite.js'),
  'cc:forms': () => import('./apps/suite.js'),
  'cc:automations': () => import('./apps/suite.js'),
  'cc:dashboards': () => import('./apps/suite.js'),
  'cc:booking': () => import('./apps/suite.js'),
  'cc:templates': () => import('./apps/suite.js'),
  'cc:whiteboards': () => import('./apps/whiteboards.js'),
  'cc:notes': () => import('./apps/suite.js'),
  'cc:eng-tracker': () => import('./apps/suite.js'),
  'cc:backlog': () => import('./apps/suite.js'),
  'cc:issues': () => import('./apps/suite.js'),
  'cc:code-review': () => import('./apps/suite.js'),
  'cc:release-manager': () => import('./apps/suite.js'),
  'cc:api-catalog': () => import('./apps/suite.js'),
  'cc:adr': () => import('./apps/suite.js'),
  'cc:dev-portal': () => import('./apps/suite.js'),
  'cc:oncall': () => import('./apps/suite.js'),
  'cc:feature-flags': () => import('./apps/suite.js'),
  'cc:tech-debt': () => import('./apps/suite.js'),
  'cc:eng-capacity': () => import('./apps/suite.js'),
  'cc:meet': () => import('./apps/meet.js'),
  'cc:uem': () => import('./apps/uem.js'),
  advisor: () => import('./apps/advisor.js'),
  meet: () => import('./apps/meet.js'),
  uem: () => import('./apps/uem.js')
};

const ROUTE_TITLES = {
  home: 'Home',
  search: 'Search',
  me: 'Me',
  admin: 'Admin',
  store: 'App Store',
  viewer: 'Preview',
  advisor: 'Defender',
  meet: 'Meet',
  uem: 'Devices',
  'cc:goals': 'Goals',
  'cc:projects': 'Projects',
  'cc:tasks': 'Tasks',
  'cc:sprints': 'Sprints',
  'cc:docs': 'Docs',
  'cc:time': 'Time tracking',
  'cc:forms': 'Intake forms',
  'cc:automations': 'Automations',
  'cc:dashboards': 'Dashboards',
  'cc:booking': 'Booking',
  'cc:templates': 'Templates',
  'cc:whiteboards': 'Whiteboards',
  'cc:notes': 'Notepad',
  'cc:eng-tracker': 'Engineering projects',
  'cc:backlog': 'Backlog & sprint planning',
  'cc:issues': 'Bug & incident tracker',
  'cc:code-review': 'Code review hub',
  'cc:release-manager': 'Release manager',
  'cc:api-catalog': 'API catalog',
  'cc:adr': 'Architecture decisions',
  'cc:dev-portal': 'Developer portal',
  'cc:oncall': 'On-call handoff',
  'cc:feature-flags': 'Feature flags & rollouts',
  'cc:tech-debt': 'Technical debt',
  'cc:eng-capacity': 'Engineering capacity',
  'cc:meet': 'Meet',
  'cc:uem': 'Devices',
  'cc:workspace': 'Workspace'
};

/* Phase 1 catalogue apps all mount the advanced suite collection surface. */
for (const app of PHASE1_APPS) {
  MODULES[app.id] = () => import('./apps/suite.js');
  ROUTE_TITLES[app.id] = app.title;
}

/** Apps that own the whole content area instead of the padded page grid. */
const FULL_BLEED = new Set(['viewer', 'cc:connect', 'cc:meet', 'meet']);
const POLL_MS = 20000;

let rootEl = null;
let activeCleanup = null;
let drawerEl = null;
let activityEl = null;
let paletteEl = null;
let pollTimer = null;
let lastUnread = 0;
let notifySocket = null;
let notifyRetry = null;
let quickEl = null;
let quickState = { rooms: [], unread: 0, room: '', people: [] };

const DEFAULT_PINS = ['cc:files', 'cc:calendar', 'cc:mail', 'cc:tasks', 'cc:goals', 'cc:sprints', 'cc:whiteboards', 'cc:connect'];
let pinned = [];

function brandInner() {
  const branding = state.branding || {};
  return brandLockup({
    word: branding.logoWord,
    logo: branding.logo,
    title: state.server?.name || 'CoolCloud'
  });
}

const RECENT_KEY = 'cc:recentApps';

function recentApps() {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(list) ? list.filter((id) => typeof id === 'string').slice(0, 8) : [];
  } catch {
    return [];
  }
}

function rememberApp(id) {
  if (!id || id === 'home' || id === 'viewer') return;
  const next = [id, ...recentApps().filter((item) => item !== id)].slice(0, 8);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

/** Split installed apps from widgets, which render on Home instead of in a tab. */
function applySessionApps(session) {
  const all = session.apps || [];
  state.allApps = all;
  state.apps = all.filter((app) => app.type !== 'widget');
  state.widgets = all.filter((app) => app.type === 'widget');
}

function loadPins() {
  const saved = state.user?.prefs?.pinnedApps;
  const ids = Array.isArray(saved) && saved.length ? saved : DEFAULT_PINS;
  return ids.filter((id) => state.apps.some((app) => app.id === id));
}

function pinnedRows() {
  if (!pinned.length) return '<span class="rail-hint" title="Pin apps from All apps">·</span>';
  return pinned
    .map((id) => {
      const app = state.apps.find((item) => item.id === id);
      if (!app) return '';
      return `<div class="nav-item-wrap">
        <button class="nav-item" data-nav="${esc(app.id)}" title="${esc(app.name)}" aria-label="${esc(
        app.name
      )}" aria-current="false">
          ${icon(app.icon)}
          <span class="nav-text">${esc(app.name)}</span>
        </button>
        <button class="nav-unpin" data-unpin="${esc(app.id)}" title="Unpin ${esc(app.name)}" aria-label="Unpin ${esc(
          app.name
        )}">${icon('fa-solid fa-xmark')}</button>
      </div>`;
    })
    .join('');
}

function renderPinned() {
  const nav = document.getElementById('pinned-nav');
  if (nav) nav.innerHTML = pinnedRows();
  document.querySelectorAll('[data-pin]').forEach((node) => {
    node.setAttribute('aria-pressed', String(pinned.includes(node.dataset.pin)));
  });
}

async function togglePin(id) {
  const next = new Set(pinned);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  pinned = [...next];
  renderPinned();
  try {
    const { user } = await api('/api/me', { method: 'PATCH', body: { prefs: { pinnedApps: pinned } } });
    state.user = user;
  } catch (err) {
    toast(err.message, 'error');
  }
}

export function shellMarkup() {
  const user = state.user;
  return `<div class="shell" id="shell">
    <aside class="sidebar" id="sidebar">
      <button class="brand" id="brand" type="button" title="Home">${brandInner()}</button>
      ${
        state.user?.prefs?.editionBadge === false
          ? ''
          : `<a class="edition-badge" id="edition-badge" href="${esc(state.server?.website || 'https://openhcat.github.io/cc-appregistry/')}" target="_blank" rel="noopener noreferrer" title="Get Enterprise for more apps">
              <i class="fa-solid fa-cloud"></i>
              <span>${state.server?.edition === 'enterprise' ? 'Enterprise' : 'Community'} <b>v${esc(state.server?.release || '2.0.0')}</b></span>
            </a>`
      }
      <div class="sidebar-scroll">
        <nav class="nav" aria-label="Main">
          <button class="nav-item" data-nav="search" title="Search" aria-current="false">${icon(
            'fa-solid fa-magnifying-glass'
          )}<span class="nav-text">Search</span><span class="kbd">Ctrl K</span></button>
          <button class="nav-item" data-nav="activity" title="Activity" aria-current="false">${icon(
            'fa-regular fa-bell'
          )}<span class="nav-text">Activity</span><span class="nav-badge hidden" id="bell-count">0</span></button>
          <button class="nav-item" data-nav="drawer" title="All apps" aria-current="false">${icon(
            'fa-solid fa-table-cells-large'
          )}<span class="nav-text">All apps</span><span class="kbd">A</span></button>
        </nav>

        <div class="nav-label-row">
          <span class="nav-label">Pinned</span>
          <button data-drawer title="Pin an app" aria-label="Pin an app">${icon('fa-solid fa-plus')}</button>
        </div>
        <nav class="nav" aria-label="Pinned apps" id="pinned-nav">${pinnedRows()}</nav>
      </div>

      <div class="sidebar-foot">
        <div class="side-links">
          <a class="side-link" href="${esc(state.server?.website || 'https://openhcat.github.io/cc-appregistry/')}" target="_blank" rel="noopener noreferrer" title="CoolCloud website" aria-label="CoolCloud website">${icon(
            'fa-solid fa-globe'
          )}</a>
          ${
            user.role === 'admin'
              ? `<button class="side-link" data-nav="admin" title="Admin">${icon('fa-solid fa-sliders')}</button>`
              : ''
          }
          <button class="side-link" data-theme-toggle title="Switch theme">${icon('fa-regular fa-moon')}</button>
          <button class="side-link" data-logout title="Sign out">${icon('fa-solid fa-arrow-right-from-bracket')}</button>
        </div>
        <button class="side-user" data-nav="me" title="${esc(user.name || user.username)}">
          <span class="avatar">${esc(initials(user.name || user.username))}</span>
          <span class="side-user-text grow" style="min-width:0">
            <span class="side-user-name truncate">${esc(user.name || user.username)}</span>
            <span class="side-user-meta truncate">${user.role === 'admin' ? 'Administrator' : 'Member'}</span>
          </span>
        </button>
      </div>
    </aside>

    <div class="main">
      <header class="topbar">
        <button class="icon-btn menu-btn" id="menu-btn" title="Menu" aria-label="Menu">${icon('fa-solid fa-bars')}</button>
        <button class="icon-btn collapse-btn" id="collapse" title="Collapse sidebar" aria-label="Collapse sidebar">${icon(
          'fa-solid fa-angles-left'
        )}</button>
        <div class="topbar-actions">
          <button class="icon-btn" id="search-btn" title="Search (Ctrl K)" aria-label="Search">${icon(
            'fa-solid fa-magnifying-glass'
          )}</button>
          <button class="icon-btn quick-connect-btn" id="quick-connect" title="Connect (quick messages)" aria-label="Connect">
            ${icon('fa-solid fa-comment-dots')}
            <span class="topbar-count hidden" id="quick-unread">0</span>
          </button>
          <button class="icon-btn" id="bell-btn" title="Activity" aria-label="Activity">
            ${icon('fa-regular fa-bell')}
            <span class="topbar-count hidden" id="bell-badge">0</span>
          </button>
          <button class="icon-btn" id="new-tab" title="All apps" aria-label="All apps">${icon(
            'fa-solid fa-grip'
          )}</button>
        </div>
      </header>
      <main class="content" id="view"></main>
    </div>
  </div>`;
}

/* --------------------------- SecureConnect gate --------------------------- */

function secureConnectGateMarkup(info) {
  const host = info.serverHost || 'your Enterprise SecureConnect server';
  const downloads = info.downloadUrl
    ? `<a class="btn primary" href="${esc(info.downloadUrl)}" target="_blank" rel="noopener"><i class="fa-solid fa-download"></i> Download SecureConnect</a>`
    : `<a class="btn primary" href="/secureconnect/" target="_blank" rel="noopener"><i class="fa-solid fa-book"></i> SecureConnect setup</a>`;
  return `<div class="sc-gate">
    <div class="sc-gate-card" role="dialog" aria-modal="true" aria-label="SecureConnect required">
      <img class="sc-gate-logo" src="/cc27/brand/mark.webp" alt="" />
      <div class="sc-gate-kicker">CoolCloud SecureConnect · Network policy</div>
      <h1>IP NOT AUTHORIZED</h1>
      <p>This browser is outside your organization's Enterprise network. Install CoolCloud SecureConnect, sign in with your Enterprise account and start the tunnel before using CoolCloud.</p>
      <div class="sc-ip"><i class="fa-solid fa-location-crosshairs"></i> ${esc(info.ip || 'unknown address')} · not in the allowed network</div>
      <div class="sc-steps">
        <div class="sc-step"><b>1</b><span>Install <strong>CoolCloud SecureConnect</strong> for Windows, macOS or Linux.</span></div>
        <div class="sc-step"><b>2</b><span>Enter <strong>${esc(host)}</strong>, your admin's enrollment code and a PIN you choose.</span></div>
        <div class="sc-step"><b>3</b><span>Start the tunnel, then come back here. Your address becomes the Enterprise IP.</span></div>
      </div>
      <div class="sc-actions">
        ${downloads}
        <button class="btn quiet" id="sc-retry"><i class="fa-solid fa-rotate"></i> Check again</button>
      </div>
      <div class="sc-gate-foot">
        <span>Enforced by ${esc(state.server?.organization?.name || state.server?.name || 'your administrator')}.</span>
        <span>Need help? Contact your CoolCloud admin.</span>
      </div>
    </div>
  </div>`;
}

async function showSecureConnectGate(info) {
  const root = document.getElementById('root');
  root.innerHTML = secureConnectGateMarkup(info);
  document.getElementById('sc-retry')?.addEventListener('click', () => location.reload());
  /* Once the tunnel is up the page heals itself without a manual reload. */
  const tick = setInterval(async () => {
    try {
      const next = await api('/api/secureconnect/status');
      if (!next.required) {
        clearInterval(tick);
        location.reload();
      }
    } catch {
      /* stay on the gate */
    }
  }, 10000);
}

async function secureConnectBlocks() {
  try {
    const info = await api('/api/secureconnect/status');
    if (!info.required) return false;
    await showSecureConnectGate(info);
    return true;
  } catch {
    return false;
  }
}

/* ------------------------------ v3 shell ---------------------------------- */

const BETA_BANNER_KEY = 'cc:beta27Banner';

/* One slim, dismissible invitation to the 27 beta. 26 stays the client this
   shell renders; the banner only points at /v27/. */
function betaBannerMarkup() {
  try {
    if (localStorage.getItem(BETA_BANNER_KEY) === 'off') return '';
  } catch {
    /* private mode still shows the banner */
  }
  return `<aside class="beta-banner" id="beta-banner" role="region" aria-label="CoolCloud 27 beta">
      <span class="badge accent">Beta</span>
      <p class="beta-text"><b>CoolCloud 27</b> is ready to try: eight app spaces, an autohiding topbar and Cody, one assistant for the whole workspace.</p>
      <a class="beta-cta" href="/v27/">Try 27 beta ${icon('fa-solid fa-arrow-right')}</a>
      <button class="beta-x" id="beta-dismiss" type="button" title="Hide this" aria-label="Hide this">${icon(
        'fa-solid fa-xmark'
      )}</button>
    </aside>`;
}

function wireBetaBanner() {
  const bar = document.getElementById('beta-banner');
  if (!bar) return;
  bar.querySelector('#beta-dismiss')?.addEventListener('click', () => {
    try {
      localStorage.setItem(BETA_BANNER_KEY, 'off');
    } catch {
      /* private mode: the banner returns on reload */
    }
    bar.remove();
  });
}

function shellMarkupV3() {
  const user = state.user;
  const branding = state.branding || {};
  const word = state.server?.name || 'CoolCloud';
  const mark = branding.logo || '/cc27/brand/mark.webp';
  return `<div class="shell v3 rail" id="shell">
    <aside class="sidebar" id="sidebar" aria-label="Sidebar">
      <button class="brand brand-icon" id="brand" type="button" title="${esc(word)} · Home" aria-label="${esc(
        word
      )} home">
        <img class="brand-mark" src="${esc(mark)}" alt="" />
      </button>

      <div class="sidebar-scroll">
        <nav class="nav rail-nav" aria-label="Main">
          <button class="nav-item" data-nav="home" title="Home" aria-label="Home" aria-current="false">${icon(
            'fa-solid fa-house'
          )}<span class="nav-text">Home</span></button>
          <button class="nav-item" data-nav="cc:workspace" title="Workspace" aria-label="Workspace" aria-current="false">${icon(
            'fa-solid fa-layer-group'
          )}<span class="nav-text">Workspace</span></button>
          <button class="nav-item" data-nav="cc:files" title="Files" aria-label="Files" aria-current="false">${icon(
            'fa-regular fa-folder-open'
          )}<span class="nav-text">Files</span></button>
          <button class="nav-item" data-nav="meet" title="Meet" aria-label="Meet" aria-current="false">${icon(
            'fa-solid fa-video'
          )}<span class="nav-text">Meet</span></button>
          <button class="nav-item" data-nav="search" title="Search" aria-label="Search" aria-current="false">${icon(
            'fa-solid fa-magnifying-glass'
          )}<span class="nav-text">Search</span></button>
          <button class="nav-item" data-drawer title="All apps" aria-label="All apps" aria-current="false">${icon(
            'fa-solid fa-grip'
          )}<span class="nav-text">All apps</span></button>
          <button class="nav-item nav-bell" data-nav="activity" title="Activity" aria-label="Activity" aria-current="false">
            ${icon('fa-regular fa-bell')}
            <span class="nav-text">Activity</span>
            <span class="nav-badge hidden" id="bell-count">0</span>
          </button>
        </nav>

        <div class="rail-sep" aria-hidden="true"></div>
        <nav class="nav rail-nav rail-pins" aria-label="Pinned apps" id="pinned-nav">${pinnedRows()}</nav>
      </div>

      <div class="side-foot rail-foot">
        <a class="nav-item rail-new" href="/v27/" title="CoolCloud 27 beta" aria-label="Open CoolCloud 27 beta">${icon(
          'fa-solid fa-rocket'
        )}</a>
        ${
          user.role === 'admin'
            ? `<button class="nav-item rail-admin" data-nav="admin" title="Admin" aria-label="Admin">${icon(
                'fa-solid fa-sliders'
              )}</button>`
            : ''
        }
        <button class="side-user rail-user" data-nav="me" title="${esc(
          (user.name || user.username) + ' · profile, theme and sign out'
        )}" aria-label="Your profile">
          <span class="avatar">${esc(initials(user.name || user.username))}</span>
        </button>
      </div>
    </aside>

    <div class="main">
      ${betaBannerMarkup()}
      <main class="content" id="view"></main>
    </div>
  </div>`;
}

export async function init() {
  applyTheme(readTheme());
  document.addEventListener('pointerdown', unlockAudio, { once: true });
  rootEl = document.getElementById('root');
  window.addEventListener('cc:unauthorized', () => renderLogin(rootEl, afterLogin));
  window.addEventListener('hashchange', () => {
    const route = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    if (route) {
      const found = state.tabs.find((tab) => tab.route === route);
      if (found) activateTab(found.id, { silent: true });
      else openTab(route);
    }
  });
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
    /* an older server without /api/branding still works */
  }
  if (await secureConnectBlocks()) return;
  try {
    const session = await api('/api/auth/session');
    afterLogin(session);
  } catch {
    renderLogin(rootEl, afterLogin);
  }
}

function startChrome() {
  try {
    const density = localStorage.getItem('cc:density');
    if (density === 'compact' || density === 'cozy') document.documentElement.dataset.density = density;
  } catch {
    /* private mode */
  }
  initChrome({ openTab, closeTab, activateTab, applyTheme });
}

function afterLogin(session) {
  state.user = session.user;
  applySessionApps(session);
  state.server = session.server || {};
  applyBranding(state.server.branding, state.server.name);
  pinned = loadPins();
  applyUserPrefs(session.user);
  rootEl = document.getElementById('root');
  rootEl.innerHTML = shellMarkupV3();
  wireShell();
  wireBetaBanner();
  startChrome();
  applySidebarPrefs();
  refreshNotifications({ silent: true });
  refreshQuickBadge();
  startPolling();
  connectNotifications();
  // Home is a permanent view behind the home icon, never a closable tab.
  openTab('home', { focus: false });
  const last = decodeURIComponent(location.hash.replace(/^#\/?/, '')) || sessionStorage.getItem('cc:lastRoute') || 'home';
  openTab(last === 'home' ? 'home' : last, { focus: true });
  maybeShowGuide();
}

/* ------------------------------- first run -------------------------------- */

function openMeeting() {
  try {
    sessionStorage.setItem('cc:startMeeting', 'video');
  } catch {
    /* private mode */
  }
  openTab('meet');
}

export function openGuide(force = false) {
  if (document.getElementById('cc-guide')) return;
  const seen = (() => {
    try {
      return localStorage.getItem('cc:guideSeen') === '1';
    } catch {
      return false;
    }
  })();
  if (!force && seen && state.user?.prefs?.onboarded === true) return;
  const el = document.createElement('div');
  el.id = 'cc-guide';
  el.className = 'guide-scrim';
  el.innerHTML = `<div class="guide" role="dialog" aria-modal="true" aria-labelledby="guide-title">
    <div class="guide-art">
      <img src="/cc27/brand/mark.webp" alt="" />
      <span class="guide-kicker">Welcome to ${esc(state.server?.organization?.name || state.server?.name || 'CoolCloud')}</span>
      <h1 id="guide-title">A calmer place to get work done.</h1>
      <p>One workspace for files, meetings, docs and the work between them. Here are the four things worth knowing first.</p>
      <div class="guide-pager"><i class="active"></i><i></i><i></i><i></i></div>
    </div>
    <div class="guide-steps">
      <div class="guide-top"><span class="guide-count">Quick start · 1 of 4</span><button class="icon-btn" id="guide-close" aria-label="Close guide">${icon('fa-solid fa-xmark')}</button></div>
      <div class="guide-step"><span class="guide-ico">${icon('fa-solid fa-grip')}</span><div><b>Everything lives in Apps</b><p>The sidebar keeps Home, Files and Meet close. Open <b>All apps</b> from the sidebar and pin what you use to the drawer.</p></div></div>
      <div class="guide-step"><span class="guide-ico">${icon('fa-solid fa-magnifying-glass')}</span><div><b>Find anything</b><p><span class="kbd">Ctrl K</span> opens Search. Jump to a file, a person, a meeting or a message without leaving the keyboard.</p></div></div>
      <div class="guide-step"><span class="guide-ico">${icon('fa-solid fa-video')}</span><div><b>Meet is a room, not a link</b><p>Start a call, schedule events and run webinars from the Meet app. Recordings stay in your files.</p></div></div>
      <div class="guide-step"><span class="guide-ico">${icon('fa-solid fa-shield-halved')}</span><div><b>Defender has your back</b><p>Uploads and downloads are scanned before they reach you. Open Defender for your Trusted Advisor score, scans and policy.</p></div></div>
      <div class="guide-actions"><button class="btn quiet sm" id="guide-later">Explore on my own</button><button class="btn primary sm" id="guide-done">Start working</button></div>
      <div class="guide-foot">${icon('fa-regular fa-circle-question')} Reopen this anytime from the question mark in the sidebar.</div>
    </div>
  </div>`;
  document.body.appendChild(el);
  const close = async (mark = true) => {
    el.remove();
    if (!mark) return;
    try {
      localStorage.setItem('cc:guideSeen', '1');
    } catch {
      /* private mode */
    }
    if (state.user && state.user.prefs?.onboarded !== true) {
      try {
        const { user } = await api('/api/me', { method: 'PATCH', body: { prefs: { onboarded: true } } });
        state.user = user;
      } catch {
        /* non-fatal */
      }
    }
  };
  el.addEventListener('mousedown', (event) => {
    if (event.target === el) close();
  });
  el.querySelector('#guide-close').addEventListener('click', () => close());
  el.querySelector('#guide-later').addEventListener('click', () => close(true));
  el.querySelector('#guide-done').addEventListener('click', () => close(true));
}

function maybeShowGuide() {
  if (state.user?.prefs?.onboarded === true) return;
  let seen = false;
  try {
    seen = localStorage.getItem('cc:guideSeen') === '1';
  } catch {
    seen = false;
  }
  if (!seen) setTimeout(() => openGuide(), 700);
}

/* --------------------------------- chrome -------------------------------- */

export function applySidebarPrefs() {
  /* v3 folds the whole sidebar away, so there is no persistent rail state. */
  if (document.getElementById('shell')?.classList.contains('v3')) return;
  const prefs = state.user?.prefs || {};
  const badge = document.getElementById('edition-badge');
  if (badge) badge.style.display = prefs.editionBadge === false ? 'none' : '';
  let stored = null;
  try {
    stored = localStorage.getItem('cc:rail');
  } catch {
    stored = null;
  }
  const wantRail = prefs.railDefault === undefined ? stored === null || stored === '1' : Boolean(prefs.railDefault);
  setRail(wantRail, { persist: false });
}

function setRail(on, { persist = true } = {}) {
  const shell = document.getElementById('shell');
  if (!shell) return;
  shell.classList.toggle('rail', Boolean(on));
  const button = document.getElementById('collapse');
  if (button) {
    button.innerHTML = icon(on ? 'fa-solid fa-angles-right' : 'fa-solid fa-angles-left');
    button.title = on ? 'Expand sidebar' : 'Collapse sidebar';
    button.setAttribute('aria-label', button.title);
  }
  if (persist) {
    try {
      localStorage.setItem('cc:rail', on ? '1' : '0');
    } catch {
      /* ignore */
    }
  }
}

/** Re-paint the brand after Admin -> Personalization changes it. */
export function refreshBrand() {
  applyBranding(state.server?.branding, state.server?.name);
  const brand = document.getElementById('brand');
  if (brand) {
    if (document.getElementById('shell')?.classList.contains('v3')) {
      const logo = state.branding?.logo || '/cc27/brand/mark.webp';
      const image = brand.querySelector('img');
      const title = brand.querySelector('b');
      if (image) image.src = logo;
      if (title) title.textContent = state.server?.name || 'CoolCloud';
    } else {
      brand.innerHTML = brandInner();
    }
  }
  renderPinned();
  renderTabstrip();
}

function wireShell() {
  const shell = document.getElementById('shell');
  shell.addEventListener('click', (event) => {
    const unpin = event.target.closest('[data-unpin]');
    if (unpin) {
      event.preventDefault();
      return togglePin(unpin.dataset.unpin);
    }
    if (event.target.closest('[data-drawer]')) return openDrawer();
    if (event.target.closest('#brand')) return openTab('home');
    const panelButton = event.target.closest('[data-rail-panel]');
    if (panelButton) {
      event.preventDefault();
      return toggleRailPanel(panelButton.dataset.railPanel, panelButton);
    }
    const nav = event.target.closest('[data-nav]');
    if (nav) {
      const target = nav.dataset.nav;
      if (target === 'drawer') return openDrawer();
      if (target === 'activity') {
        closeNav();
        return openActivity();
      }
      openTab(target);
      closeNav();
      return;
    }
    if (event.target.closest('[data-theme-toggle]')) {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      const button = shell.querySelector('[data-theme-toggle]');
      button.innerHTML = icon(next === 'dark' ? 'fa-regular fa-sun' : 'fa-regular fa-moon');
      return;
    }
    if (event.target.closest('[data-logout]')) {
      api('/api/auth/logout', { method: 'POST' }).finally(() => {
        state.user = null;
        state.tabs = [];
        stopPolling();
        sessionStorage.removeItem('cc:lastRoute');
        renderLogin(document.getElementById('root'), afterLogin);
      });
    }
  });

  /* The rail is docked: no hover, no edge grip, nothing that can move the page
     while the pointer travels past the sidebar. The drawer's own scrim opens
     and closes the <761px overlay below. */
  /* A click anywhere off the rail or its panel puts the panel away. */
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (!railPanel) return;
      if (event.target.closest('.rail-panel') || event.target.closest('[data-rail-panel]')) return;
      closeRailPanel();
    },
    true
  );
  window.addEventListener('resize', () => {
    if (railPanel) placeRailPanel();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (railPanel) {
      closeRailPanel();
      return;
    }
    const shell = document.getElementById('shell');
    if (!shell?.classList.contains('rail-open')) return;
    shell.classList.remove('rail-open');
    const handle = document.getElementById('rail-handle');
    handle?.setAttribute('aria-expanded', 'false');
    handle?.setAttribute('aria-label', 'Show navigation');
  });

  document.getElementById('collapse')?.addEventListener('click', () => {
    const shell = document.getElementById('shell');
    if (shell.classList.contains('v3')) return;
    shell.dataset.railHover = '';
    setRail(!shell.classList.contains('rail'));
  });

  /* A minimized sidebar opens on hover so the edition badge and labels can be
     read without turning the rail off for good. */
  const sidebar = document.getElementById('sidebar');
  sidebar.addEventListener('mouseenter', () => {
    const shell = document.getElementById('shell');
    if (shell.classList.contains('v3') || !shell.classList.contains('rail') || state.user?.prefs?.railHover === false) return;
    shell.dataset.railHover = '1';
    setRail(false, { persist: false });
  });
  sidebar.addEventListener('mouseleave', () => {
    const shell = document.getElementById('shell');
    if (shell.dataset.railHover !== '1') return;
    shell.dataset.railHover = '';
    setRail(true, { persist: false });
  });
  sidebar.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'touch') return;
    nudgeRail(true);
  });
  sidebar.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'touch') return;
    if (document.querySelector('.rail-panel:hover')) return;
    nudgeRail(false, 280);
  });
  document.getElementById('search-btn')?.addEventListener('click', () => openTab('search'));
  document.getElementById('side-search-btn')?.addEventListener('click', () => openTab('search'));
  document.getElementById('guide-btn')?.addEventListener('click', () => openGuide());
  document.getElementById('new-file-btn')?.addEventListener('click', () => createFile());
  document.getElementById('meeting-btn')?.addEventListener('click', () => openMeeting());
  document.getElementById('quick-connect')?.addEventListener('click', () => toggleQuickConnect());
  document.getElementById('bell-btn')?.addEventListener('click', () => openActivity());
  document.getElementById('new-tab')?.addEventListener('click', openDrawer);
  document.getElementById('tab-home')?.addEventListener('click', () => openTab('home'));
  document.getElementById('menu-btn')?.addEventListener('click', () => {
    shell.classList.toggle('nav-open');
    if (shell.classList.contains('nav-open')) {
      const scrim = document.createElement('div');
      scrim.className = 'nav-scrim';
      scrim.addEventListener('click', closeNav);
      shell.appendChild(scrim);
    } else {
      shell.querySelector('.nav-scrim')?.remove();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closePalette();
      closeDrawer();
      closeActivity();
      closeQuickConnect();
      closeNav();
      document.getElementById('shell')?.classList.remove('top-open');
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openTab('search');
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'w') {
      if (!state.active) return;
      // Home has no tab to close, but the browser window must not close either.
      event.preventDefault();
      const activeTab = state.tabs.find((tab) => tab.id === state.active);
      if (activeTab?.app !== 'home') closeTab(state.active);
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 940) closeNav();
  });
}

function closeNav() {
  const shell = document.getElementById('shell');
  shell?.classList.remove('nav-open', 'side-open');
  shell?.querySelector('.nav-scrim')?.remove();
}

/* --------------------------------- tabs ---------------------------------- */

function tabTitle(app, params, meta) {
  if (app === 'viewer') {
    const path = params.get('path') || '';
    return path.split('/').pop() || 'Preview';
  }
  if (app === 'cc:editor') {
    const file = params.get('file') || '';
    if (file) return file.split('/').pop();
  }
  if (app === 'cc:connect') {
    const room = params.get('room') || '';
    return room ? `#${room.replace(/^dm-/, '')}` : 'Connect';
  }
  if (meta) return meta.name;
  return ROUTE_TITLES[app] || app.replace(/^cc:/, '');
}

export function openTab(route, { focus = true, title = null } = {}) {
  const { app, params } = parseRoute(route);
  if (!app) return;
  if (shellHost?.openTab) return shellHost.openTab(route);
  rememberApp(app);
  const meta = state.apps.find((item) => item.id === app || item.id === `cc:${app}`) || null;
  /* The web client is a single view. Desktop and mobile clients own their own
     tab stacks; the browser opens one app at a time and replaces the view. */
  const current = state.tabs.find((tab) => tab.id === state.active) || state.tabs[state.tabs.length - 1] || null;
  if (current) {
    if (current.route !== route) {
      if (current.cleanup) {
        try {
          current.cleanup();
        } catch {
          /* a broken cleanup must not strand the shell */
        }
        current.cleanup = null;
      }
      activeCleanup = null;
      current.route = route;
      current.app = app;
      current.params = params;
      current.title = title || tabTitle(app, params, meta);
      current.icon = meta?.icon || appIcon(app);
      current.dirty = false;
    }
    renderTabstrip();
    if (focus) activateTab(current.id);
    return current.id;
  }
  const tab = {
    id: `${app}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    route,
    app,
    params,
    title: title || tabTitle(app, params, meta),
    icon: meta?.icon || appIcon(app),
    cleanup: null
  };
  state.tabs.push(tab);
  renderTabstrip();
  if (focus) activateTab(tab.id);
  return tab.id;
}

export function setTabTitle(id, title) {
  const tab = state.tabs.find((item) => item.id === id);
  if (!tab) return;
  tab.title = title;
  renderTabstrip();
}

export function setTabDirty(id, dirty) {
  const tab = state.tabs.find((item) => item.id === id);
  if (!tab) return;
  tab.dirty = dirty;
  renderTabstrip();
}

export function closeTab(id) {
  const tab = state.tabs.find((item) => item.id === id);
  if (!tab || tab.app === 'home') return;
  if (tab.cleanup) {
    try {
      tab.cleanup();
    } catch {
      /* ignore cleanup failures */
    }
    tab.cleanup = null;
  }
  activeCleanup = null;
  if (state.active === id) openTab('home');
  else {
    state.tabs = state.tabs.filter((item) => item.id !== id);
    renderTabstrip();
  }
}

function renderTabstrip() {
  /* The browser client is a single view. Tab stacks live in the desktop and
     mobile clients, which own their own navigation chrome. */
}

/* ----------------------------- rail popovers ----------------------------- */

let railPanel = null;
let railPanelTrigger = null;
let railPanelPinnedRail = false;

function railPanelAppName(tab) {
  if (tab.app === 'home') return 'Dashboard';
  const app = state.apps.find((item) => item.id === tab.app);
  return app?.name || ROUTE_TITLES[tab.app] || tab.app.replace(/^cc:/, '');
}

/** The rail's own tab switcher and create menu: compact, and no top bar. */
function renderRailPanel() {
  if (!railPanel) return;
  const head = (label, extra = '') => `<div class="rail-panel-head">
      <span>${esc(label)}</span>${extra}
      <span class="grow"></span>
      <button class="icon-btn sm" data-rp-close aria-label="Close">${icon('fa-solid fa-xmark')}</button>
    </div>`;

  if (railPanel.dataset.kind === 'tabs') {
    const closable = state.tabs.filter((tab) => tab.app !== 'home').length;
    const rows = state.tabs
      .map(
        (tab) => `<button class="rail-panel-row ${tab.id === state.active ? 'active' : ''}" data-rp-tab="${esc(
          tab.id
        )}" role="tab" aria-selected="${tab.id === state.active}">
          <i class="${esc(tab.icon)}" aria-hidden="true"></i>
          <span class="rail-panel-text"><b>${esc(tab.title)}</b><small>${esc(railPanelAppName(tab))}</small></span>
          ${
            tab.app === 'home'
              ? ''
              : `<span class="rail-panel-x" data-rp-close-tab="${esc(tab.id)}" role="button" aria-label="Close ${esc(
                  tab.title
                )}">${icon('fa-solid fa-xmark')}</span>`
          }
        </button>`
      )
      .join('');
    railPanel.innerHTML = `${head('Open tabs', `<span class="rail-panel-count">${closable}</span>`)}
      <div class="rail-panel-list" role="tablist" aria-label="Open tabs">
        ${rows || `<p class="rail-panel-empty">Nothing open yet.</p>`}
      </div>
      <div class="rail-panel-foot">
        <button class="btn quiet sm" data-rp-act="new-file">${icon('fa-regular fa-file-lines')} New file</button>
        <button class="btn quiet sm" data-rp-act="meeting">${icon('fa-solid fa-video')} Meeting</button>
        <button class="btn quiet sm" data-rp-act="connect">${icon('fa-solid fa-comment-dots')} Connect</button>
      </div>`;
  } else {
    railPanel.innerHTML = `${head('Create')}
      <div class="rail-panel-list">
        <button class="rail-panel-row" data-rp-act="new-file"><i class="fa-regular fa-file-lines" aria-hidden="true"></i><span class="rail-panel-text"><b>New file</b><small>Start a document in Files</small></span></button>
        <button class="rail-panel-row" data-rp-act="meeting"><i class="fa-solid fa-video" aria-hidden="true"></i><span class="rail-panel-text"><b>New meeting</b><small>Open a Meet room</small></span></button>
        <button class="rail-panel-row" data-rp-act="connect"><i class="fa-solid fa-comment-dots" aria-hidden="true"></i><span class="rail-panel-text"><b>Connect</b><small>Quick messages and channels</small></span></button>
        <button class="rail-panel-row" data-rp-act="apps"><i class="fa-solid fa-grip" aria-hidden="true"></i><span class="rail-panel-text"><b>All apps</b><small>Every installed app</small></span></button>
      </div>`;
  }

  railPanel.querySelector('[data-rp-close]')?.addEventListener('click', closeRailPanel);
  railPanel.querySelectorAll('[data-rp-tab]').forEach((node) => {
    node.addEventListener('click', (event) => {
      if (event.target.closest('[data-rp-close-tab]')) return;
      closeRailPanel();
      activateTab(node.dataset.rpTab);
    });
  });
  railPanel.querySelectorAll('[data-rp-close-tab]').forEach((node) => {
    node.addEventListener('click', (event) => {
      event.stopPropagation();
      closeTab(node.dataset.rpCloseTab);
      renderRailPanel();
    });
  });
  railPanel.querySelectorAll('[data-rp-act]').forEach((node) => {
    node.addEventListener('click', () => {
      const act = node.dataset.rpAct;
      closeRailPanel();
      if (act === 'new-file') createFile();
      else if (act === 'meeting') openMeeting();
      else if (act === 'connect') openQuickConnect();
      else if (act === 'apps') openDrawer();
    });
  });
  placeRailPanel();
}

function placeRailPanel() {
  if (!railPanel || !railPanelTrigger) return;
  const rect = railPanelTrigger.getBoundingClientRect();
  const top = Math.max(10, Math.min(window.innerHeight - railPanel.offsetHeight - 10, rect.top - 8));
  railPanel.style.top = `${top}px`;
}

function toggleRailPanel(kind, trigger) {
  if (railPanel && railPanel.dataset.kind === kind && railPanelTrigger === trigger) return closeRailPanel();
  closeRailPanel();
  railPanelTrigger = trigger;
  railPanel = document.createElement('div');
  railPanel.className = 'rail-panel';
  railPanel.dataset.kind = kind;
  railPanel.setAttribute('role', 'dialog');
  railPanel.setAttribute('aria-label', kind === 'tabs' ? 'Open tabs' : 'Create');
  document.body.appendChild(railPanel);
  trigger?.setAttribute('aria-expanded', 'true');
  /* Keep the rail out while the pointer is in the panel beside it. */
  const shell = document.getElementById('shell');
  railPanelPinnedRail = !shell?.classList.contains('rail-open');
  if (railPanelPinnedRail) {
    shell?.classList.add('rail-open');
    const handle = document.getElementById('rail-handle');
    handle?.setAttribute('aria-expanded', 'true');
    handle?.setAttribute('aria-label', 'Hide navigation');
  }
  renderRailPanel();
}

export function closeRailPanel() {
  if (!railPanel) return;
  railPanelTrigger?.setAttribute('aria-expanded', 'false');
  railPanel.remove();
  railPanel = null;
  railPanelTrigger = null;
  if (railPanelPinnedRail) {
    document.getElementById('shell')?.classList.remove('rail-open');
    const handle = document.getElementById('rail-handle');
    handle?.setAttribute('aria-expanded', 'false');
    handle?.setAttribute('aria-label', 'Show navigation');
  }
  railPanelPinnedRail = false;
}

async function activateTab(id, { silent = false } = {}) {
  const tab = state.tabs.find((item) => item.id === id);
  if (!tab) return;
  if (activeCleanup) {
    try {
      activeCleanup();
    } catch {
      /* ignore */
    }
    activeCleanup = null;
  }
  state.active = id;
  renderTabstrip();
  document.querySelectorAll('[data-nav]').forEach((node) => {
    node.setAttribute('aria-current', node.dataset.nav === tab.app ? 'true' : 'false');
  });
  if (!silent) history.replaceState(null, '', `#/${tab.route}`);
  sessionStorage.setItem('cc:lastRoute', tab.route);

  const view = document.getElementById('view');
  view.innerHTML = '';
  view.scrollTop = 0;

  const ctx = {
    user: state.user,
    server: state.server,
    apps: state.apps,
    route: tab.route,
    params: tab.params,
    tabId: tab.id,
    openTab,
    closeTab,
    setTabTitle,
    setTabDirty,
    openDrawer,
    openActivity
  };

  const meta = state.apps.find((app) => app.id === tab.app);
  view.classList.toggle('flush', FULL_BLEED.has(tab.app) || Boolean(meta && meta.kind === 'external'));

  if (MODULES[tab.app]) {
    try {
      const module = await MODULES[tab.app]();
      if (state.active !== id) return;
      const cleanup = await module.default(view, ctx);
      tab.cleanup = typeof cleanup === 'function' ? cleanup : null;
      activeCleanup = tab.cleanup;
    } catch (err) {
      console.error(err);
      view.classList.remove('flush');
      view.innerHTML = `<div class="page"><div class="empty">${icon(
        'fa-solid fa-triangle-exclamation'
      )}<p>${esc(err.message || 'This app failed to load')}</p></div></div>`;
    }
    return;
  }

  if (meta && meta.kind === 'external') {
    const frame = document.createElement('iframe');
    frame.className = 'ext-app';
    frame.src = `/app-assets/${encodeURIComponent(meta.developer)}/${encodeURIComponent(
      meta.shortName || meta.id.split(':')[1]
    )}/${meta.entry || 'web/index.html'}`;
    frame.title = meta.name;
    view.appendChild(frame);
    return;
  }

  view.innerHTML = `<div class="page"><div class="empty">${icon(
    'fa-solid fa-cube'
  )}<p>This app is not available on this server.</p></div></div>`;
}

/* ------------------------------- activity -------------------------------- */

/* ------------------------------- palette --------------------------------- */

function paletteCommands() {
  const commands = [
    { name: 'Home', meta: 'Dashboard and widgets', icon: 'fa-solid fa-house', run: () => openTab('home') },
    { name: 'Search everything', meta: 'Files, people, events, tasks and mail', icon: 'fa-solid fa-magnifying-glass', run: () => openTab('search') },
    ...state.apps.map((app) => ({
      name: app.name,
      meta: app.description || 'App',
      icon: app.icon,
      run: () => openTab(app.id)
    })),
    { name: 'Me', meta: 'Profile, security and appearance', icon: 'fa-regular fa-circle-user', run: () => openTab('me') },
    { name: 'First-time guide', meta: 'How CoolCloud fits together', icon: 'fa-regular fa-circle-question', run: () => openGuide(true) },
    {
      name: 'Switch theme',
      meta: 'Light and dark',
      icon: 'fa-regular fa-moon',
      run: () => {
        const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        const button = document.querySelector('[data-theme-toggle]');
        if (button) button.innerHTML = icon(next === 'dark' ? 'fa-regular fa-sun' : 'fa-regular fa-moon');
      }
    }
  ];
  if (state.user?.role === 'admin') {
    commands.push(
      { name: 'Admin', meta: 'Users, server, backups and logs', icon: 'fa-solid fa-sliders', run: () => openTab('admin') },
      { name: 'App Store', meta: 'Install apps and widgets', icon: 'fa-solid fa-store', run: () => openTab('store') }
    );
  }
  return commands;
}

export function openPalette() {
  closePalette();
  paletteEl = document.createElement('div');
  paletteEl.className = 'palette-backdrop';
  paletteEl.innerHTML = `<div class="palette" role="dialog" aria-modal="true" aria-label="Command palette">
    <div class="palette-input">${icon('fa-solid fa-magnifying-glass')}<input id="palette-q" placeholder="Jump to an app, file or action…" autocomplete="off" aria-label="Command palette" /><span class="kbd">Esc</span></div>
    <div class="palette-list" id="palette-list"></div>
    <div class="palette-foot"><span><span class="kbd">↑</span><span class="kbd">↓</span> move</span><span><span class="kbd">Enter</span> open</span><span class="grow"></span><span>Files, people, events, tasks and mail</span></div>
  </div>`;
  document.body.appendChild(paletteEl);
  const input = paletteEl.querySelector('#palette-q');
  const list = paletteEl.querySelector('#palette-list');
  let results = [];
  let active = 0;
  let seq = 0;

  const close = () => closePalette();
  paletteEl.addEventListener('mousedown', (event) => {
    if (event.target === paletteEl) close();
  });

  const paint = (groups) => {
    results = groups.flatMap((group) => group.items);
    active = Math.min(active, Math.max(0, results.length - 1));
    list.innerHTML = groups.length
      ? groups
          .filter((group) => group.items.length)
          .map(
            (group) => `<section class="palette-group"><p>${esc(group.title)}</p>${group.items
              .map((item, itemIndex) => {
                const index = results.indexOf(item);
                return `<button class="palette-result ${index === active ? 'active' : ''}" data-palette="${index}">
                  <span class="file-ico">${icon(item.icon)}</span>
                  <span class="grow" style="min-width:0"><span class="palette-name truncate" style="display:block">${esc(item.name)}</span>
                  <span class="palette-meta truncate" style="display:block">${esc(item.meta || '')}</span></span>
                  ${item.hint ? `<span class="badge">${esc(item.hint)}</span>` : ''}
                </button>`;
              })
              .join('')}</section>`
          )
          .join('')
      : `<div class="empty compact">${icon('fa-regular fa-face-meh')}<p>Nothing matched.</p></div>`;
    list.querySelectorAll('[data-palette]').forEach((node) => {
      node.addEventListener('click', () => run(Number(node.dataset.palette)));
      node.addEventListener('mousemove', () => {
        active = Number(node.dataset.palette);
        list.querySelectorAll('.palette-result').forEach((other, index) => other.classList.toggle('active', index === active));
      });
    });
  };

  const run = (index) => {
    const item = results[index];
    if (!item) return;
    closePalette();
    item.run();
  };

  const local = (query) => {
    const needle = query.trim().toLowerCase();
    const commands = paletteCommands().filter((item) => !needle || `${item.name} ${item.meta}`.toLowerCase().includes(needle));
    return commands.map((item) => ({ ...item, hint: 'Action' }));
  };

  const search = debounce(async (query) => {
    const token = ++seq;
    if (query.trim().length < 2) return;
    let data;
    try {
      data = await api(`/api/search?q=${encodeURIComponent(query.trim())}`);
    } catch {
      return;
    }
    if (token !== seq || !paletteEl) return;
    const groups = [{ title: 'Results', items: resultsFromSearch(data) }];
    paint(groups);
  }, 220);

  const refresh = () => {
    const query = input.value;
    active = 0;
    paint([{ title: query.trim() ? 'Commands' : 'Go to', items: local(query) }]);
    search(query);
  };

  input.addEventListener('input', refresh);
  paletteEl.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!results.length) return;
      active = (active + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
      list.querySelectorAll('.palette-result').forEach((node, index) => {
        node.classList.toggle('active', index === active);
        if (index === active) node.scrollIntoView({ block: 'nearest' });
      });
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      run(active);
    }
  });
  refresh();
  setTimeout(() => input.focus(), 30);
}

function resultsFromSearch(data) {
  const items = [];
  for (const file of (data.files || []).slice(0, 8)) {
    items.push({
      name: file.name,
      meta: file.path,
      icon: fileIcon(file.kind, file.name),
      hint: file.snippet ? 'content' : 'file',
      run: () => {
        if (file.kind === 'text') openTab(`cc:editor?file=${encodeURIComponent(file.path)}`);
        else openTab(`viewer?path=${encodeURIComponent(file.path)}`);
      }
    });
  }
  for (const tag of data.tags || []) {
    items.push({
      name: tag.name,
      meta: `Tagged ${tag.tags}`,
      icon: 'fa-solid fa-tag',
      hint: 'tag',
      run: () => openTab(`cc:files?path=${encodeURIComponent(tag.path.split('/').slice(0, -1).join('/'))}`)
    });
  }
  for (const person of (data.people || []).slice(0, 4)) {
    items.push({ name: person.name, meta: person.email || person.organization || 'Contact', icon: 'fa-regular fa-address-book', hint: 'person', run: () => openTab('cc:contacts') });
  }
  for (const event of (data.events || []).slice(0, 4)) {
    items.push({ name: event.title, meta: fmtDate(event.start, { time: true }), icon: 'fa-regular fa-calendar', hint: 'event', run: () => openTab('cc:calendar') });
  }
  for (const task of (data.tasks || []).slice(0, 4)) {
    items.push({ name: task.title, meta: task.due ? `Due ${fmtDate(task.due)}` : 'Task', icon: 'fa-solid fa-list-check', hint: 'task', run: () => openTab('cc:tasks') });
  }
  for (const mail of (data.mail || []).slice(0, 3)) {
    items.push({ name: mail.subject || '(no subject)', meta: `Mail to ${mail.to}`, icon: 'fa-regular fa-envelope', hint: 'mail', run: () => openTab('cc:mail') });
  }
  return items;
}

export function closePalette() {
  if (paletteEl) {
    paletteEl.remove();
    paletteEl = null;
  }
}

const NOTICE_ICONS = {
  invite: 'fa-solid fa-user-plus',
  call: 'fa-solid fa-phone',
  message: 'fa-regular fa-comment',
  notice: 'fa-regular fa-bell'
};

function startPolling() {
  stopPolling();
  pollTimer = setInterval(() => refreshNotifications(), POLL_MS);
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('cc:notifications-changed', () => refreshNotifications());
}

function stopPolling() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
  document.removeEventListener('visibilitychange', onVisible);
}

function onVisible() {
  if (document.visibilityState === 'visible') refreshNotifications();
}

export async function refreshNotifications({ silent = false } = {}) {
  if (!state.user) return;
  let data;
  try {
    data = await api('/api/notifications');
  } catch {
    return;
  }
  const previous = lastUnread;
  state.notifications = data;
  lastUnread = data.unread || 0;
  const badge = document.getElementById('bell-count');
  if (badge) {
    badge.textContent = String(data.unread || 0);
    badge.classList.toggle('hidden', !data.unread);
  }
  const bell = document.querySelector('[data-nav="activity"]');
  if (bell) bell.classList.toggle('has-unread', Boolean(data.unread));
  const topBadge = document.getElementById('bell-badge');
  if (topBadge) {
    topBadge.textContent = String(data.unread || 0);
    topBadge.classList.toggle('hidden', !data.unread);
  }
  if (!silent && lastUnread > previous) {
    playSound(notificationPrefs().sound);
    const latest = (data.items || []).find((item) => !item.read);
    if (latest) attentionToast(latest.title, notificationPrefs().preview ? latest.body : '', latest.link);
  }
  if (activityEl) renderActivityList();
}

function renderActivityList() {
  const list = activityEl?.querySelector('#activity-list');
  if (!list) return;
  const items = state.notifications.items || [];
  if (!items.length) {
    list.innerHTML = `<div class="empty">${icon(
      'fa-regular fa-bell-slash'
    )}<p>Nothing yet. Invites, calls and mentions land here.</p></div>`;
    return;
  }
  list.innerHTML = items
    .map(
      (item) => `<div class="activity-item ${item.read ? '' : 'unread'}" data-notice="${item.id}" role="button" tabindex="0">
        <span class="activity-glyph">${icon(NOTICE_ICONS[item.kind] || NOTICE_ICONS.notice)}</span>
        <span class="grow" style="min-width:0">
          <span class="activity-title" style="display:block">${esc(item.title)}</span>
          ${item.body ? `<span class="activity-body" style="display:block">${esc(item.body)}</span>` : ''}
          <span class="activity-when" style="display:block">${esc(timeAgo(item.createdAt))}${
            item.link ? ' · open' : ''
          }</span>
        </span>
        <button class="icon-btn sm" data-dismiss="${item.id}" title="Dismiss">${icon('fa-solid fa-xmark')}</button>
      </div>`
    )
    .join('');

  list.querySelectorAll('[data-notice]').forEach((node) => {
    node.addEventListener('click', async (event) => {
      if (event.target.closest('[data-dismiss]')) return;
      const id = Number(node.dataset.notice);
      const item = items.find((entry) => entry.id === id);
      node.classList.remove('unread');
      closeActivity();
      try {
        await api('/api/notifications/read', { method: 'POST', body: { ids: [id] } });
      } catch {
        /* non-fatal */
      }
      refreshNotifications({ silent: true });
      if (item?.link) openTab(item.link);
    });
  });
  list.querySelectorAll('[data-dismiss]').forEach((node) => {
    node.addEventListener('click', async (event) => {
      event.stopPropagation();
      try {
        await api(`/api/notifications/${node.dataset.dismiss}`, { method: 'DELETE' });
      } catch {
        /* non-fatal */
      }
      refreshNotifications({ silent: true });
    });
  });
}

export function openActivity() {
  if (shellHost?.openActivity) return shellHost.openActivity();
  closeActivity();
  refreshNotifications({ silent: true });
  activityEl = document.createElement('div');
  activityEl.className = 'activity-scrim';
  activityEl.innerHTML = `<div class="activity-panel" role="dialog" aria-modal="true" aria-label="Activity">
    <div class="activity-head">
      <h2>Activity</h2>
      <span class="badge" id="activity-unread"></span>
      <span class="grow"></span>
      <button class="btn ghost sm" id="activity-read">Mark all read</button>
      <button class="icon-btn" id="activity-close" aria-label="Close">${icon('fa-solid fa-xmark')}</button>
    </div>
    <div class="activity-list" id="activity-list"></div>
    <div class="activity-foot">${icon('fa-regular fa-bell')} Invites and calls keep ringing until you read them.</div>
  </div>`;
  document.body.appendChild(activityEl);
  activityEl.addEventListener('mousedown', (event) => {
    if (event.target === activityEl) closeActivity();
  });
  activityEl.querySelector('#activity-close').addEventListener('click', closeActivity);
  activityEl.querySelector('#activity-read').addEventListener('click', async () => {
    try {
      await api('/api/notifications/read', { method: 'POST', body: { all: true } });
    } catch {
      /* non-fatal */
    }
    refreshNotifications({ silent: true });
    renderActivityList();
  });
  const unread = activityEl.querySelector('#activity-unread');
  if (unread) {
    unread.textContent = `${state.notifications.unread || 0} new`;
    unread.classList.toggle('accent', Boolean(state.notifications.unread));
  }
  renderActivityList();
}

export function closeActivity() {
  if (activityEl) {
    activityEl.remove();
    activityEl = null;
  }
}

/* ------------------------------- app drawer ------------------------------ */

function openWidgetLibrary(attempt = 0) {
  const button = document.getElementById('add-widget');
  if (button) return button.click();
  if (attempt < 12) setTimeout(() => openWidgetLibrary(attempt + 1), 70);
}

export function openDrawer() {
  closeDrawer();
  const builtins = [
    { id: 'home', name: 'Home', icon: 'fa-solid fa-house', accent: 'files', description: 'Your dashboard' },
    { id: 'search', name: 'Search', icon: 'fa-solid fa-magnifying-glass', accent: 'files', description: 'Everything, everywhere' },
    { id: 'advisor', name: 'Trusted Advisor', icon: 'fa-solid fa-shield-halved', accent: 'files', description: 'Protection score, scans and SecureConnect' },
    { id: 'me', name: 'Me', icon: 'fa-regular fa-circle-user', accent: 'contacts', description: 'Profile and preferences' }
  ];
  const apps = state.apps.map((app) => ({
    id: app.id,
    name: app.name,
    icon: app.icon,
    accent: (app.id.split(':')[1] || 'files').toLowerCase(),
    description: app.description || 'Installed app',
    pinnable: true
  }));
  const widgets = (state.widgets || []).map((app) => ({
    id: app.id,
    name: app.name,
    icon: app.icon,
    accent: (app.id.split(':')[1] || 'files').toLowerCase(),
    description: app.description || 'Home widget',
    widget: true
  }));
  const admin = state.user.role === 'admin'
    ? [
        { id: 'admin', name: 'Admin', icon: 'fa-solid fa-sliders', accent: 'mail', description: 'Users, server and apps' },
        { id: 'store', name: 'App Store', icon: 'fa-solid fa-store', accent: 'editor', description: 'Apps and widgets from registries' }
      ]
    : [];
  const everything = [...builtins, ...apps, ...widgets, ...admin];
  const byId = new Map(everything.map((item) => [item.id, item]));
  const pinnedItems = pinned.map((id) => byId.get(id)).filter(Boolean);
  const pinnedIds = new Set(pinnedItems.map((item) => item.id));
  const recentItems = recentApps()
    .map((id) => byId.get(id))
    .filter((item) => item && !item.widget && !pinnedIds.has(item.id))
    .slice(0, 5);
  const recentIds = new Set(recentItems.map((item) => item.id));

  const sections = [];
  if (pinnedItems.length) sections.push({ title: 'Pinned', items: pinnedItems });
  if (recentItems.length) sections.push({ title: 'Recent', items: recentItems });
  sections.push({
    title: 'Apps',
    items: apps.filter((item) => !pinnedIds.has(item.id) && !recentIds.has(item.id))
  });
  if (widgets.length) sections.push({ title: 'Widgets', items: widgets, note: 'Live on your home' });
  sections.push({
    title: 'Go to',
    items: builtins.filter((item) => !pinnedIds.has(item.id) && !recentIds.has(item.id))
  });
  if (admin.length) sections.push({ title: 'Administration', items: admin });

  drawerEl = document.createElement('div');
  drawerEl.className = 'drawer-backdrop';
  drawerEl.innerHTML = `<div class="drawer-panel" role="dialog" aria-modal="true" aria-label="App drawer">
    <div class="drawer-head">
      <div class="input-group drawer-search">
        ${icon('fa-solid fa-magnifying-glass')}
        <input id="drawer-q" placeholder="Search apps, widgets and actions" aria-label="Search apps" autocomplete="off" />
      </div>
      <span class="drawer-count" id="drawer-count"></span>
      <button class="icon-btn" id="drawer-close" aria-label="Close">${icon('fa-solid fa-xmark')}</button>
    </div>
    <div class="drawer-body" id="drawer-body"></div>
    <div class="drawer-foot">
      <span>${icon('fa-solid fa-arrow-down-up-across-line')} Arrow keys move, Enter opens</span>
      <span class="grow"></span>
      <span><span class="kbd">A</span> opens this menu</span>
    </div>
  </div>`;

  document.body.appendChild(drawerEl);
  drawerEl.addEventListener('mousedown', (event) => {
    if (event.target === drawerEl) closeDrawer();
  });
  drawerEl.querySelector('#drawer-close').addEventListener('click', closeDrawer);

  const body = drawerEl.querySelector('#drawer-body');
  const countEl = drawerEl.querySelector('#drawer-count');
  let tiles = [];

  const renderGrid = (filter = '') => {
    const needle = filter.trim().toLowerCase();
    const matches = (item) => !needle || `${item.name} ${item.description}`.toLowerCase().includes(needle);
    let total = 0;
    const blocks = sections
      .map((section) => {
        const items = section.items.filter(matches);
        if (!items.length) return '';
        total += items.length;
        return `<section class="drawer-section">
          <div class="drawer-section-head">
            <span>${esc(section.title)}</span>
            <span class="drawer-section-meta">${section.note ? esc(section.note) : `${items.length}`}</span>
          </div>
          <div class="app-grid">
            ${items
              .map(
                (item) => `<div class="app-tile-wrap">
                  <button class="app-tile" data-app="${esc(item.id)}" ${
                  item.widget ? 'data-widget-tile="1"' : ''
                }>
                    <span class="app-icon lg" style="--app:var(--app-${esc(item.accent)})">${icon(item.icon)}</span>
                    <span class="app-tile-name">${esc(item.name)}${
                  item.widget ? ' <span class="badge">widget</span>' : ''
                }</span>
                    <span class="app-tile-desc">${esc(item.description)}</span>
                  </button>
                  ${
                    item.pinnable
                      ? `<button class="app-pin" data-pin="${esc(item.id)}" aria-pressed="${
                          pinned.includes(item.id)
                        }" title="Pin to sidebar" aria-label="Pin ${esc(item.name)}">${icon(
                          'fa-solid fa-thumbtack'
                        )}</button>`
                      : ''
                  }
                </div>`
              )
              .join('')}
          </div>
        </section>`;
      })
      .filter(Boolean);
    countEl.textContent = total ? `${total} item${total === 1 ? '' : 's'}` : '';
    body.innerHTML = blocks.length
      ? blocks.join('')
      : `<div class="drawer-empty">${icon('fa-solid fa-magnifying-glass')}<p>Nothing matches “${esc(
          filter.trim()
        )}”.</p></div>`;
    tiles = [...body.querySelectorAll('[data-app]')];
    tiles.forEach((node) => {
      node.addEventListener('click', () => {
        if (node.dataset.widgetTile) {
          openTab('home');
          closeDrawer();
          openWidgetLibrary();
          return;
        }
        openTab(node.dataset.app);
        closeDrawer();
      });
    });
    body.querySelectorAll('[data-pin]').forEach((node) => {
      node.addEventListener('click', (event) => {
        event.stopPropagation();
        togglePin(node.dataset.pin);
      });
    });
  };

  renderGrid();
  const input = drawerEl.querySelector('#drawer-q');
  input.addEventListener('input', () => renderGrid(input.value));
  drawerEl.addEventListener('keydown', (event) => {
    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    const index = tiles.indexOf(document.activeElement);
    if (index === -1) {
      if (event.target === input) {
        event.preventDefault();
        tiles[0]?.focus();
      }
      return;
    }
    event.preventDefault();
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const columns = getComputedStyle(body.querySelector('.app-grid') || body).gridTemplateColumns.split(' ').filter(Boolean).length || 1;
      const step = event.key === 'ArrowDown' ? columns : -columns;
      tiles[Math.min(tiles.length - 1, Math.max(0, index + step))]?.focus();
    } else {
      const step = event.key === 'ArrowRight' ? 1 : -1;
      tiles[Math.min(tiles.length - 1, Math.max(0, index + step))]?.focus();
    }
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && input.value.trim()) {
      event.preventDefault();
      tiles[0]?.click();
    }
  });
  setTimeout(() => input.focus(), 30);
}

export function closeDrawer() {
  if (drawerEl) {
    drawerEl.remove();
    drawerEl = null;
  }
}

export function refreshSession() {
  return api('/api/auth/session').then((session) => {
    state.user = session.user;
    applySessionApps(session);
    state.server = session.server || {};
    applyBranding(state.server.branding, state.server.name);
    return session;
  });
}
/* ----------------------------- quick connect ----------------------------- */

async function refreshQuickBadge() {
  if (!state.user) return;
  try {
    const data = await api('/api/connect/unread');
    const badge = document.getElementById('quick-unread');
    if (badge) {
      badge.textContent = String(data.total || 0);
      badge.classList.toggle('hidden', !data.total);
    }
    const total = (state.notifications.unread || 0) + (data.total || 0);
    document.title = total ? `(${total}) ${state.server?.name || 'CoolCloud'}` : state.server?.name || 'CoolCloud';
  } catch {
    /* community installs without Connect simply have no badge */
  }
}

function desktopNotify(title, body, link) {
  const prefs = notificationPrefs();
  if (!prefs.desktop || !('Notification' in window) || Notification.permission !== 'granted' || !document.hidden) return;
  try {
    const note = new Notification(title, { body, tag: link || title });
    note.onclick = () => {
      window.focus();
      if (link) openTab(link);
      note.close();
    };
  } catch {
    /* notifications are optional */
  }
}

function attentionToast(title, body, link, { urgent = false } = {}) {
  const host = document.getElementById('toast-root');
  if (!host) return;
  const node = document.createElement('div');
  node.className = `toast attention${urgent ? ' urgent' : ''}`;
  node.innerHTML = `<i class="fa-solid ${urgent ? 'fa-phone-volume' : 'fa-regular fa-comment'}" aria-hidden="true"></i>
    <span class="grow" style="min-width:0"><b style="display:block;font-size:12.5px">${esc(title)}</b>${
      body ? `<span style="display:block;font-size:11.5px;opacity:.8" class="truncate">${esc(body)}</span>` : ''
    }</span>
    ${link ? '<button class="btn quiet sm" data-open>Open</button>' : ''}`;
  host.appendChild(node);
  const remove = () => node.remove();
  node.querySelector('[data-open]')?.addEventListener('click', () => {
    remove();
    if (link) openTab(link);
  });
  setTimeout(remove, urgent ? 14000 : 6500);
}

export function connectNotifications() {
  if (notifySocket && notifySocket.readyState <= WebSocket.OPEN) return;
  const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
  try {
    notifySocket = new WebSocket(`${protocol}://${location.host}/ws?quiet=1`);
  } catch {
    return;
  }
  notifySocket.addEventListener('message', (event) => {
    let payload;
    try {
      payload = JSON.parse(event.data);
    } catch {
      return;
    }
    handleRealtime(payload);
  });
  notifySocket.addEventListener('close', () => {
    notifySocket = null;
    clearTimeout(notifyRetry);
    notifyRetry = setTimeout(() => {
      if (state.user) connectNotifications();
    }, 5000);
  });
  notifySocket.addEventListener('error', () => notifySocket?.close());
}

function handleRealtime(payload) {
  if (!payload || typeof payload !== 'object') return;
  const prefs = notificationPrefs();
  const activeTab = state.tabs.find((tab) => tab.id === state.active);
  const sameRoom = activeTab?.app === 'cc:connect' && payload.room && activeTab.params.get('room') === payload.room;
  if (payload.type === 'notify') {
    const isRing = payload.sound === 'ring';
    if (!sameRoom || isRing) {
      playSound(isRing ? 'ring' : payload.room ? prefs.messageSound : prefs.sound);
      if (!sameRoom) attentionToast(payload.title || 'New activity', prefs.preview ? payload.body : '', payload.link, { urgent: isRing });
      desktopNotify(payload.title || 'CoolCloud', prefs.preview ? payload.body || '' : '', payload.link);
    }
    refreshQuickBadge();
    refreshNotifications({ silent: true });
    if (quickEl) loadQuickRooms();
    return;
  }
  if (payload.type === 'connect') {
    if (quickEl) loadQuickRooms();
    refreshQuickBadge();
    return;
  }
  if (payload.type === 'dialer') refreshQuickBadge();
}

function quickRoomLabel(room) {
  return room.dm ? room.pretty || room.name : `#${room.room}`;
}

export async function openQuickConnect() {
  closeQuickConnect();
  quickEl = document.createElement('div');
  quickEl.className = 'quick-connect';
  quickEl.setAttribute('role', 'dialog');
  quickEl.setAttribute('aria-label', 'Quick Connect');
  quickEl.innerHTML = `<div class="qc-head">
      <span class="qc-title">${icon('fa-solid fa-comment-dots')} Connect</span>
      <span class="badge" id="qc-unread"></span>
      <span class="grow"></span>
      <button class="btn quiet sm" data-full>${icon('fa-solid fa-up-right-and-down-left-from-center')} Open</button>
      <button class="icon-btn sm" data-close aria-label="Close">${icon('fa-solid fa-xmark')}</button>
    </div>
    <div class="qc-search">${icon('fa-solid fa-magnifying-glass')}<input id="qc-filter" placeholder="Jump to a channel or person" aria-label="Filter conversations" autocomplete="off" /></div>
    <div class="qc-list" id="qc-list"><div class="qc-empty">Loading…</div></div>`;
  document.body.appendChild(quickEl);
  quickEl.querySelector('[data-close]').addEventListener('click', closeQuickConnect);
  quickEl.querySelector('[data-full]').addEventListener('click', () => {
    closeQuickConnect();
    openTab(quickState.room ? `cc:connect?room=${encodeURIComponent(quickState.room)}` : 'cc:connect');
  });
  quickEl.querySelector('#qc-filter').addEventListener('input', () => renderQuickList());
  setTimeout(() => quickEl?.querySelector('#qc-filter')?.focus(), 40);
  loadQuickRooms();
}

export function closeQuickConnect() {
  if (quickEl) {
    quickEl.remove();
    quickEl = null;
  }
}

async function loadQuickRooms() {
  if (!quickEl) return;
  try {
    const data = await api('/api/connect/channels');
    const rooms = Array.isArray(data.rooms) ? [...data.rooms] : [];
    /* Before the first message there are no rooms yet; still offer #general. */
    if (!rooms.length) {
      rooms.push({ room: 'general', name: 'general', dm: false, private: false, archived: false, topic: 'Company-wide', lastBody: '', lastAt: '', unread: 0 });
    }
    quickState = { ...quickState, rooms, unread: data.unread || 0, people: data.people || [] };
    const badge = document.getElementById('qc-unread');
    if (badge) {
      badge.textContent = `${data.unread || 0} unread`;
      badge.classList.toggle('accent', Boolean(data.unread));
    }
    renderQuickList();
  } catch (err) {
    const list = quickEl?.querySelector('#qc-list');
    if (list) list.innerHTML = `<div class="qc-empty">${esc(err.message)}</div>`;
  }
}

function renderQuickList() {
  const list = quickEl?.querySelector('#qc-list');
  if (!list) return;
  const needle = (quickEl.querySelector('#qc-filter')?.value || '').trim().toLowerCase();
  const rooms = quickState.rooms
    .filter((room) => !room.archived)
    .filter((room) => !needle || quickRoomLabel(room).toLowerCase().includes(needle) || room.lastBody.toLowerCase().includes(needle))
    .sort((a, b) => (b.unread ? 1 : 0) - (a.unread ? 1 : 0) || (b.lastAt || '').localeCompare(a.lastAt || ''))
    .slice(0, 12);
  list.innerHTML = rooms.length
    ? rooms
        .map(
          (room) => `<button class="qc-room ${room.room === quickState.room ? 'active' : ''}" data-room="${esc(room.room)}">
            <span class="qc-avatar">${room.dm ? esc(initials(room.name)) : icon('fa-solid fa-hashtag')}</span>
            <span class="grow" style="min-width:0">
              <span class="qc-room-name truncate">${esc(quickRoomLabel(room))}${room.private ? ' ' + icon('fa-solid fa-lock', 'font-size:9px') : ''}</span>
              <span class="qc-room-sub truncate">${esc(room.lastSender ? `${room.lastSender}: ${room.lastBody}` : room.topic || 'No messages yet')}</span>
            </span>
            ${room.unread ? `<span class="qc-badge">${room.unread}</span>` : ''}
          </button>`
        )
        .join('')
    : `<div class="qc-empty">Nothing here yet.</div>`;
  list.querySelectorAll('[data-room]').forEach((node) => {
    node.addEventListener('click', () => openQuickThread(node.dataset.room));
  });
}

async function openQuickThread(room) {
  quickState.room = room;
  renderQuickList();
  const host = quickEl?.querySelector('#qc-list');
  const target = quickState.rooms.find((item) => item.room === room);
  if (!host || !target) return;
  host.innerHTML = `<div class="qc-thread">
      <div class="qc-thread-head">
        <button class="icon-btn sm" data-back aria-label="Back">${icon('fa-solid fa-arrow-left')}</button>
        <b class="truncate">${esc(quickRoomLabel(target))}</b>
        <span class="grow"></span>
        <button class="icon-btn sm" data-call title="Call">${icon('fa-solid fa-phone')}</button>
      </div>
      <div class="qc-messages" id="qc-messages"><div class="qc-empty">Loading…</div></div>
      <form class="qc-compose" id="qc-compose">
        <textarea id="qc-text" rows="1" placeholder="Message ${esc(quickRoomLabel(target))}" aria-label="Message"></textarea>
        <button class="btn primary sm" type="submit" aria-label="Send">${icon('fa-solid fa-paper-plane')}</button>
      </form>
    </div>`;
  host.querySelector('[data-back]').addEventListener('click', () => {
    quickState.room = '';
    renderQuickList();
  });
  host.querySelector('[data-call]').addEventListener('click', () => {
    closeQuickConnect();
    openTab(`cc:connect?room=${encodeURIComponent(room)}`);
  });
  host.querySelector('#qc-compose').addEventListener('submit', async (event) => {
    event.preventDefault();
    const text = host.querySelector('#qc-text').value.trim();
    if (!text) return;
    const button = host.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await api('/api/connect/messages', { method: 'POST', body: { room, body: text } });
      host.querySelector('#qc-text').value = '';
      await openQuickThread(room);
      refreshQuickBadge();
    } catch (err) {
      toast(err.message, 'error');
      button.disabled = false;
    }
  });
  try {
    const data = await api(`/api/connect/messages?room=${encodeURIComponent(room)}`);
    const log = host.querySelector('#qc-messages');
    if (!log) return;
    const messages = (data.messages || []).slice(-7);
    log.innerHTML = messages.length
      ? messages
          .map(
            (message) => `<div class="qc-msg ${Number(message.senderId) === Number(state.user.id) ? 'mine' : ''}">
              <span class="qc-msg-name">${esc(message.senderName)}</span>
              <span class="qc-msg-text">${esc(message.deleted ? '(deleted)' : message.body)}</span>
            </div>`
          )
          .join('')
      : '<div class="qc-empty">Say hello.</div>';
    log.scrollTop = log.scrollHeight;
    setTimeout(() => host.querySelector('#qc-text')?.focus(), 20);
  } catch (err) {
    const log = host.querySelector('#qc-messages');
    if (log) log.innerHTML = `<div class="qc-empty">${esc(err.message)}</div>`;
  }
}

export function toggleQuickConnect() {
  if (quickEl) closeQuickConnect();
  else openQuickConnect();
}
