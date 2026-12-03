/**
 * Shell chrome: the bottom power dock and the lock screen.
 *
 * Everything here is pointer- and keyboard-first: the dock opens after a short
 * intent delay and survive the trip from the button into the card, the dock
 * slides in from the bottom edge and closes with the same spring, and the lock
 * screen is a real re-authentication, not a curtain.
 */

import { api, applyTheme, esc, icon, readTheme, state, toast } from './core.js';

let deps = null;
let inited = false;
let card = null;
let hoverTrigger = null;
let openTimer = 0;
let closeTimer = 0;
let dock = null;
let hotzone = null;
let dockCloseTimer = 0;
let lockEl = null;
let idleTimer = 0;
let lastActivity = Date.now();

const INTENT_MS = 140;
const GRACE_MS = 260;

/* ------------------------------- previews -------------------------------- */

function appFor(tab) {
  return state.apps?.find((app) => app.id === tab.app || app.id === `cc:${tab.app}`) || null;
}

function previewFor(trigger) {
  const tabId = trigger.dataset.tab;
  if (tabId) {
    const tab = state.tabs.find((item) => item.id === tabId);
    if (!tab) return null;
    const app = appFor(tab);
    return {
      icon: tab.icon || app?.icon || 'fa-solid fa-window-maximize',
      title: tab.title,
      sub: app?.name || tab.app,
      desc: app?.description || 'This app is open in a tab. Preview it, focus it, or close it.',
      actions: [
        { label: 'Open', icon: 'fa-solid fa-arrow-up-right-from-square', act: 'focus' },
        { label: 'Close', icon: 'fa-solid fa-xmark', act: 'close' }
      ],
      rows: []
    };
  }

  if (trigger.id === 'search-btn') {
    return {
      icon: 'fa-solid fa-magnifying-glass',
      title: 'Search everything',
      sub: 'Ctrl K',
      desc: 'Files, mail, contacts, tasks, messages and documents in one result list.',
      actions: [{ label: 'Search', icon: 'fa-solid fa-magnifying-glass', act: 'search' }],
      rows: [
        { icon: 'fa-solid fa-file', label: 'Files and versions' },
        { icon: 'fa-regular fa-envelope', label: 'Mail and threads' },
        { icon: 'fa-regular fa-comments', label: 'Connect messages' }
      ]
    };
  }

  if (trigger.id === 'new-tab') {
    return {
      icon: 'fa-solid fa-grip',
      title: 'All apps',
      sub: `${state.apps?.length || 0} installed`,
      desc: 'Jump into any app. Pages remember where you left off.',
      actions: [{ label: 'Open launcher', icon: 'fa-solid fa-grip', act: 'apps' }],
      apps: (state.apps || []).slice(0, 8)
    };
  }

  if (trigger.id === 'quick-connect') {
    return {
      icon: 'fa-solid fa-comment-dots',
      title: 'Connect',
      sub: 'Quick messages',
      desc: 'Channels, direct messages and customer threads without leaving what you are doing.',
      actions: [{ label: 'Open Connect', icon: 'fa-solid fa-arrow-right', act: 'quick' }],
      rows: [
        { icon: 'fa-solid fa-hashtag', label: 'Hover again to see unread channels' },
        { icon: 'fa-solid fa-keyboard', label: 'Type / for commands' }
      ]
    };
  }

  if (trigger.id === 'bell-btn') {
    return {
      icon: 'fa-regular fa-bell',
      title: 'Activity',
      sub: 'Notifications',
      desc: 'Mentions, shares, approvals and calls land here, with sound for the ones that matter.',
      actions: [{ label: 'Open activity', icon: 'fa-solid fa-arrow-right', act: 'bell' }],
      rows: []
    };
  }

  if (trigger.id === 'tab-home') {
    return {
      icon: 'fa-solid fa-house',
      title: 'Home',
      sub: 'Dashboard',
      desc: 'Widgets, recent files and today’s schedule. Pin the widgets you actually use.',
      actions: [{ label: 'Go home', icon: 'fa-solid fa-house', act: 'home' }],
      rows: [
        { icon: 'fa-solid fa-grip', label: 'Customize widgets from Home' },
        { icon: 'fa-solid fa-moon', label: 'Theme and density live in the power dock' }
      ]
    };
  }

  return null;
}

function ensureCard() {
  if (card) return card;
  card = document.createElement('div');
  card.className = 'hover-card';
  card.id = 'cc-hover-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Preview');
  document.body.appendChild(card);
  card.addEventListener('pointerenter', () => clearTimeout(closeTimer));
  card.addEventListener('pointerleave', scheduleClose);
  card.addEventListener('click', (event) => {
    const target = event.target.closest('[data-hc-app]');
    if (target) {
      deps.openTab(target.dataset.hcApp);
      closeCard(true);
      return;
    }
    const action = event.target.closest('[data-hc-act]');
    if (action) runAction(action.dataset.hcAct);
  });
  return card;
}

function runAction(act) {
  const trigger = hoverTrigger;
  closeCard(true);
  if (act === 'focus' && trigger?.dataset.tab) deps.activateTab(trigger.dataset.tab);
  else if (act === 'close' && trigger?.dataset.tab) deps.closeTab(trigger.dataset.tab);
  else if (act === 'search') document.getElementById('search-btn')?.click();
  else if (act === 'apps') document.getElementById('new-tab')?.click();
  else if (act === 'quick') document.getElementById('quick-connect')?.click();
  else if (act === 'bell') document.getElementById('bell-btn')?.click();
  else if (act === 'home') deps.openTab('home');
}

function renderCard(data) {
  const rows = (data.rows || [])
    .map(
      (row) =>
        `<div class="hc-row"><i class="${esc(row.icon)}"></i><span class="grow truncate">${esc(row.label)}</span></div>`
    )
    .join('');
  const apps = (data.apps || [])
    .map(
      (app) =>
        `<button class="hc-row" data-hc-app="${esc(app.id)}"><i class="${esc(app.icon || 'fa-solid fa-cube')}"></i><span class="grow truncate">${esc(
          app.name
        )}</span></button>`
    )
    .join('');
  return `<div class="hc-head">
      <span class="hc-icon"><i class="${esc(data.icon)}"></i></span>
      <div class="grow" style="min-width:0"><div class="hc-title truncate">${esc(data.title)}</div><div class="hc-sub truncate">${esc(
        data.sub || ''
      )}</div></div>
    </div>
    <p class="hc-desc">${esc(data.desc || '')}</p>
    ${apps ? `<div class="hc-section"><div class="hc-label">Quick launch</div>${apps}</div>` : ''}
    ${rows ? `<div class="hc-section">${rows}</div>` : ''}
    <div class="hc-actions">
      ${(data.actions || [])
        .map(
          (action, index) =>
            `<button class="btn ${index === 0 ? 'primary' : 'quiet'} sm" data-hc-act="${esc(action.act)}"><i class="${esc(
              action.icon
            )}"></i> ${esc(action.label)}</button>`
        )
        .join('')}
    </div>`;
}

function placeCard(trigger) {
  const rect = trigger.getBoundingClientRect();
  const node = ensureCard();
  node.style.visibility = 'hidden';
  node.classList.remove('in');
  const width = Math.min(300, window.innerWidth - 24);
  node.style.width = `${width}px`;
  node.style.left = '0px';
  node.style.top = '0px';
  const height = node.offsetHeight;
  let left = Math.min(Math.max(8, rect.left + rect.width / 2 - width / 2), window.innerWidth - width - 8);
  let top = rect.bottom + 8;
  if (top + height > window.innerHeight - 12) top = Math.max(8, rect.top - height - 8);
  node.style.left = `${left}px`;
  node.style.top = `${top}px`;
  node.style.visibility = '';
}

function openCard(trigger) {
  const data = previewFor(trigger);
  if (!data) return;
  hoverTrigger = trigger;
  const node = ensureCard();
  node.innerHTML = renderCard(data);
  placeCard(trigger);
  /* Force layout, then show: no rAF dependency (some embedded views
     throttle animation frames while still rendering). */
  void node.offsetWidth;
  node.classList.add('in');
}

function scheduleClose() {
  clearTimeout(closeTimer);
  closeTimer = setTimeout(() => closeCard(), GRACE_MS);
}

function closeCard(force = false) {
  clearTimeout(openTimer);
  clearTimeout(closeTimer);
  if (!card) return;
  card.classList.remove('in');
  hoverTrigger = null;
}

function wirePreviews() {
  const area = document.querySelector('.topbar');
  if (!area) return;
  area.addEventListener('pointerover', (event) => {
    const trigger = event.target.closest('[data-tab], #search-btn, #new-tab, #quick-connect, #bell-btn, #tab-home');
    if (!trigger) return;
    if (trigger === hoverTrigger && card?.classList.contains('in')) return;
    clearTimeout(closeTimer);
    clearTimeout(openTimer);
    hoverTrigger = trigger;
    openTimer = setTimeout(() => {
      if (hoverTrigger === trigger) openCard(trigger);
    }, INTENT_MS);
  });
  area.addEventListener('pointerout', (event) => {
    const trigger = event.target.closest('[data-tab], #search-btn, #new-tab, #quick-connect, #bell-btn, #tab-home');
    if (!trigger) return;
    if (event.relatedTarget && trigger.contains(event.relatedTarget)) return;
    scheduleClose();
  });
  document.addEventListener('pointerdown', () => closeCard(true), true);
  window.addEventListener('scroll', () => closeCard(true), true);
  window.addEventListener('resize', () => closeCard(true));
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeCard(true);
  });
}

/* ------------------------------- power dock ------------------------------ */

function dockButton({ act, iconClass, label, pressed = false }) {
  return `<button class="dock-btn" data-dock-act="${act}" aria-label="${esc(label)}" ${
    pressed ? 'aria-pressed="true"' : ''
  }><i class="${iconClass}"></i><span class="dock-tip">${esc(label)}</span></button>`;
}

function buildDock() {
  if (dock) return;
  hotzone = document.createElement('div');
  hotzone.className = 'dock-hotzone';
  hotzone.setAttribute('aria-hidden', 'true');
  document.body.appendChild(hotzone);

  dock = document.createElement('div');
  dock.className = 'power-dock';
  dock.id = 'cc-power-dock';
  dock.setAttribute('role', 'toolbar');
  dock.setAttribute('aria-label', 'Quick settings and power menu');
  document.body.appendChild(dock);

  const open = () => {
    clearTimeout(dockCloseTimer);
    refreshDock();
    dock.classList.add('open');
    document.body.classList.add('dock-open');
  };
  const scheduleClose = () => {
    clearTimeout(dockCloseTimer);
    dockCloseTimer = setTimeout(() => {
      dock.classList.remove('open');
      document.body.classList.remove('dock-open');
    }, GRACE_MS);
  };

  hotzone.addEventListener('pointerenter', open);
  hotzone.addEventListener('pointerleave', scheduleClose);
  dock.addEventListener('pointerenter', () => clearTimeout(dockCloseTimer));
  dock.addEventListener('pointerleave', scheduleClose);

  dock.addEventListener('click', async (event) => {
    const chip = event.target.closest('[data-dock-tab]');
    if (chip) {
      deps.activateTab(chip.dataset.dockTab);
      scheduleClose();
      return;
    }
    const button = event.target.closest('[data-dock-act]');
    if (!button) return;
    const act = button.dataset.dockAct;
    if (act === 'apps') document.getElementById('new-tab')?.click();
    else if (act === 'search') document.getElementById('search-btn')?.click();
    else if (act === 'connect') document.getElementById('quick-connect')?.click();
    else if (act === 'bell') document.getElementById('bell-btn')?.click();
    else if (act === 'theme') {
      const next = (document.documentElement.dataset.theme || 'light') === 'dark' ? 'light' : 'dark';
      deps.applyTheme(next);
      refreshDock();
    } else if (act === 'density') {
      const root = document.documentElement;
      const next = root.dataset.density === 'compact' ? 'cozy' : 'compact';
      root.dataset.density = next;
      try {
        localStorage.setItem('cc:density', next);
      } catch {
        /* private mode */
      }
      toast(next === 'compact' ? 'Compact density' : 'Cozy density');
      refreshDock();
    } else if (act === 'focus') {
      document.getElementById('shell')?.classList.toggle('focus-mode');
      button.setAttribute('aria-pressed', String(document.getElementById('shell')?.classList.contains('focus-mode')));
      refreshDock();
    } else if (act === 'security') openControlCenter('security');
    else if (act === 'customize') openControlCenter('appearance');
    else if (act === 'lock') lockScreen();
    else if (act === 'signout') document.querySelector('[data-logout]')?.click();
    else if (act === 'home') deps.openTab('home');
  });

  dock.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      dock.classList.remove('open');
      document.body.classList.remove('dock-open');
    }
  });
}

function refreshDock() {
  if (!dock) return;
  const tabs = state.tabs.filter((tab) => tab.app !== 'home').slice(-4);
  const chips = tabs
    .map(
      (tab) => `<button class="dock-chip ${state.active === tab.id ? 'active' : ''}" data-dock-tab="${tab.id}" title="${esc(
        tab.title
      )}" aria-label="${esc(tab.title)}"><i class="${esc(tab.icon)}"></i></button>`
    )
    .join('');
  const focusOn = document.getElementById('shell')?.classList.contains('focus-mode');
  const dark = (document.documentElement.dataset.theme || 'light') === 'dark';
  dock.innerHTML = `
    <div class="dock-brand"><span class="dot"></span><span>Power</span></div>
    <div class="dock-sep"></div>
    ${chips ? `<div class="dock-group">${chips}</div><div class="dock-sep"></div>` : ''}
    <div class="dock-group">
      ${dockButton({ act: 'apps', iconClass: 'fa-solid fa-grip', label: 'All apps' })}
      ${dockButton({ act: 'search', iconClass: 'fa-solid fa-magnifying-glass', label: 'Search (Ctrl K)' })}
      ${dockButton({ act: 'connect', iconClass: 'fa-solid fa-comment-dots', label: 'Quick Connect' })}
      ${dockButton({ act: 'bell', iconClass: 'fa-regular fa-bell', label: 'Activity' })}
    </div>
    <div class="dock-sep"></div>
    <div class="dock-group">
      ${dockButton({ act: 'theme', iconClass: dark ? 'fa-solid fa-sun' : 'fa-solid fa-moon', label: dark ? 'Light theme' : 'Dark theme' })}
      ${dockButton({
        act: 'density',
        iconClass: 'fa-solid fa-table-cells-large',
        label: 'Density',
        pressed: document.documentElement.dataset.density === 'cozy'
      })}
      ${dockButton({ act: 'focus', iconClass: 'fa-solid fa-expand', label: 'Focus mode', pressed: focusOn })}
      ${dockButton({ act: 'security', iconClass: 'fa-solid fa-shield-halved', label: 'Security posture' })}
      ${dockButton({ act: 'customize', iconClass: 'fa-solid fa-sliders', label: 'Customize CoolCloud' })}
    </div>
    <div class="dock-sep"></div>
    <div class="dock-group">
      ${dockButton({ act: 'lock', iconClass: 'fa-solid fa-lock', label: 'Lock screen' })}
      ${dockButton({ act: 'signout', iconClass: 'fa-solid fa-arrow-right-from-bracket', label: 'Sign out' })}
    </div>`;
}

/* ------------------------------- lock screen ----------------------------- */

function minutesIdle() {
  const stored = Number(localStorage.getItem('cc:lockAfter'));
  return Number.isFinite(stored) && stored >= 1 ? stored : 15;
}

/* Activity is shared across tabs. The old page kept one in-memory clock and
   skipped the check while the tab was hidden, so a different tab was never
   locked; a stored timestamp makes every tab agree on the last real input. */
function lastSeen() {
  let shared = 0;
  try {
    shared = Number(localStorage.getItem('cc:lastActivity')) || 0;
  } catch {
    shared = 0;
  }
  return Math.max(lastActivity, shared);
}

export function lockScreen() {
  if (lockEl) return;
  document.querySelectorAll('.power-dock.open').forEach((node) => node.classList.remove('open'));
  document.body.classList.remove('dock-open');
  closeCard(true);
  const user = state.user || {};
  lockEl = document.createElement('div');
  lockEl.className = 'lock-screen';
  lockEl.setAttribute('role', 'dialog');
  lockEl.setAttribute('aria-modal', 'true');
  lockEl.setAttribute('aria-label', 'Locked');
  lockEl.innerHTML = `<form class="lock-card" id="cc-lock-form" autocomplete="off">
      <div class="lock-avatar">${esc(
        String(user.name || user.username || '?')
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => part[0] || '')
          .join('')
          .toUpperCase()
      )}</div>
      <h2>Locked</h2>
      <p>${esc(user.name || user.username || 'Signed in')} · re-enter your password to continue</p>
      <input class="input" id="cc-lock-pass" type="password" placeholder="Password" autocomplete="current-password" required />
      <input class="input" id="cc-lock-totp" placeholder="6-digit code" inputmode="numeric" autocomplete="one-time-code" hidden style="margin-top:6px" />
      <div class="lock-err" id="cc-lock-err" role="alert"></div>
      <div class="lock-actions">
        <button class="btn primary" type="submit"><i class="fa-solid fa-unlock"></i> Unlock</button>
        <button class="btn quiet" type="button" data-lock-signout>Sign out</button>
      </div>
      <p class="lock-hint">Auto-locks after ${minutesIdle()} minutes of inactivity</p>
    </form>`;
  document.body.appendChild(lockEl);
  const input = lockEl.querySelector('#cc-lock-pass');
  setTimeout(() => input.focus(), 50);
  lockEl.querySelector('[data-lock-signout]').addEventListener('click', () => {
    document.querySelector('[data-logout]')?.click();
  });
  lockEl.querySelector('#cc-lock-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const error = lockEl.querySelector('#cc-lock-err');
    const button = event.target.querySelector('button[type=submit]');
    error.textContent = '';
    button.disabled = true;
    try {
      const body = { username: user.username, password: input.value };
      const totp = lockEl.querySelector('#cc-lock-totp');
      if (totp && !totp.hidden && totp.value.trim()) body.totp = totp.value.trim();
      /* Raw fetch: a wrong password here must not trip the shell's global
         "session ended" handler and throw the user back to the login page. */
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(body)
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(payload?.error || (response.status === 401 ? 'Wrong password' : 'Could not unlock'));
        error.code = payload?.code || '';
        throw error;
      }
      unlock();
      toast('Unlocked');
    } catch (err) {
      if (/code|totp|two-factor/i.test(err.message || '')) {
        const totp = lockEl.querySelector('#cc-lock-totp');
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

export function unlock() {
  lockEl?.remove();
  lockEl = null;
  bumpActivity();
}

function bumpActivity() {
  lastActivity = Date.now();
  try {
    localStorage.setItem('cc:lastActivity', String(lastActivity));
  } catch {
    /* private mode */
  }
}

function checkIdle() {
  if (lockEl || !state.user) return;
  if (Date.now() - lastSeen() >= minutesIdle() * 60_000) lockScreen();
}

function watchIdle() {
  ['pointerdown', 'keydown', 'wheel', 'touchstart', 'pointermove'].forEach((name) =>
    window.addEventListener(name, bumpActivity, { passive: true, capture: true })
  );
  /* Runs even while the tab is in the background: the lock is decided by the
     shared timestamp, not by whether this page is visible. */
  setInterval(checkIdle, 5000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - lastSeen() >= minutesIdle() * 60_000) lockScreen();
    else bumpActivity();
  });
  window.addEventListener('storage', (event) => {
    if (event.key !== 'cc:lastActivity') return;
    const value = Number(event.newValue);
    if (Number.isFinite(value) && value > lastActivity) lastActivity = value;
  });
  checkIdle();
}


/* --------------------------- shadcn control center ---------------------- */

let ccuiPromise = null;

/* The React/shadcn bundle is loaded on first use so it costs the initial page
   nothing. If it cannot load, the vanilla dialog below is still a fallback. */
function loadControlCenter() {
  if (window.CCUI) return Promise.resolve(window.CCUI);
  if (ccuiPromise) return ccuiPromise;
  ccuiPromise = new Promise((resolve, reject) => {
    if (!document.querySelector('link[data-cc-ui]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = '/ui/cc-ui.css';
      link.dataset.ccUi = '';
      document.head.appendChild(link);
    }
    const script = document.createElement('script');
    script.src = '/ui/cc-ui.js';
    script.async = true;
    script.onload = () => {
      if (window.CCUI) resolve(window.CCUI);
      else reject(new Error('The interface bundle did not start'));
    };
    script.onerror = () => {
      ccuiPromise = null;
      reject(new Error('Could not load the interface bundle'));
    };
    document.head.appendChild(script);
  });
  return ccuiPromise;
}

function openControlCenter(tab = 'appearance') {
  loadControlCenter()
    .then((ui) => ui.open(tab))
    .catch((error) => {
      toast(error.message, 'error');
      if (tab === 'security') openSecurity();
    });
}

/* --------------------------- security posture ---------------------------- */

function securityRow(check) {
  return `<li class="sec-check ${check.ok ? 'ok' : 'bad'}">
    <span class="sec-dot"><i class="fa-solid ${check.ok ? 'fa-check' : 'fa-exclamation'}"></i></span>
    <span class="grow"><b>${esc(check.label)}</b><span>${esc(check.detail)}</span>${
      check.ok ? '' : `<em>${esc(check.hint || '')}</em>`
    }</span>
  </li>`;
}

async function paintSecurity(panel) {
  const body = panel.querySelector('#sec-body');
  try {
    const response = await fetch('/api/defender/posture', { credentials: 'same-origin', cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Security posture is unavailable');
    const band = data.score >= 85 ? 'ok' : data.score >= 60 ? 'warn' : 'bad';
    const sessions = data.sessions || [];
    body.innerHTML = `
      <div class="sec-scoreband ${band}">
        <div class="sec-score"><b>${data.score}</b><span>/100</span></div>
        <div class="grow">
          <b>${data.score >= 85 ? 'Hardened' : data.score >= 60 ? 'Needs attention' : 'At risk'}</b>
          <span>${esc(data.edition === 'enterprise' ? 'Enterprise' : 'Community')} · ${esc(data.ip || '')} · ${
            data.failedAttempts24 || 0
          } failed sign-in${data.failedAttempts24 === 1 ? '' : 's'} in 24h</span>
        </div>
      </div>
      <ul class="sec-checks">${(data.checks || []).map(securityRow).join('')}</ul>
      <div class="sec-sessions">
        <div class="hc-label">Active sessions</div>
        ${
          sessions.length
            ? sessions
                .map(
                  (session) => `<div class="sec-session">
                    <i class="fa-solid fa-laptop"></i>
                    <span class="grow"><b>${esc(session.label)}${session.current ? ' · this device' : ''}</b>
                    <span>${esc(session.ip || 'unknown address')} · started ${esc(
                      new Date(session.created).toLocaleDateString()
                    )}</span></span>
                    ${session.current ? '<span class="badge ok">Current</span>' : ''}
                  </div>`
                )
                .join('')
            : '<p class="hc-empty">No active sessions.</p>'
        }
      </div>`;
    const revoke = panel.querySelector('[data-sec-revoke]');
    if (revoke) revoke.disabled = sessions.filter((session) => !session.current).length === 0;
  } catch (error) {
    body.innerHTML = `<p class="sec-error"><i class="fa-solid fa-triangle-exclamation"></i> ${esc(error.message)}</p>`;
  }
}

function openSecurity() {
  document.querySelector('#cc-security-modal')?.remove();
  const panel = document.createElement('div');
  panel.className = 'modal-backdrop';
  panel.id = 'cc-security-modal';
  panel.innerHTML = `<div class="modal-content sec-panel" role="dialog" aria-modal="true" aria-label="Security posture">
    <header class="sec-head">
      <span class="sec-shield"><i class="fa-solid fa-shield-halved"></i></span>
      <div class="grow"><h2>Security</h2><p>Live checks for this instance and your account.</p></div>
      <button class="icon-btn" data-sec-close aria-label="Close"><i class="fa-solid fa-xmark"></i></button>
    </header>
    <div id="sec-body" class="sec-body"><div class="sec-loading"><span class="spinner"></span> Checking posture…</div></div>
    <footer class="sec-foot">
      <button class="btn ghost sm" data-sec-defender><i class="fa-solid fa-sliders"></i> Defender settings</button>
      <span class="grow"></span>
      <button class="btn sm" data-sec-revoke disabled><i class="fa-solid fa-arrow-right-from-bracket"></i> Revoke other sessions</button>
    </footer>
  </div>`;
  document.body.appendChild(panel);
  const close = () => panel.remove();
  panel.addEventListener('click', (event) => {
    if (event.target === panel || event.target.closest('[data-sec-close]')) close();
    if (event.target.closest('[data-sec-defender]')) {
      close();
      deps.openTab('admin');
    }
  });
  panel.querySelector('[data-sec-revoke]').addEventListener('click', async () => {
    try {
      const response = await fetch('/api/defender/sessions/revoke-others', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: '{}'
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not revoke sessions');
      toast(data.revoked ? `Signed out ${data.revoked} other session${data.revoked === 1 ? '' : 's'}` : 'No other sessions');
      paintSecurity(panel);
    } catch (error) {
      toast(error.message, 'error');
    }
  });
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape' && document.body.contains(panel)) close();
    },
    { once: true }
  );
  paintSecurity(panel);
}

/* --------------------------------- init ---------------------------------- */

export function initChrome(bindings) {
  if (inited) return;
  deps = bindings;
  inited = true;
  /* v3 removed the hover preview cards and the bottom power dock: the tab bar
     and the sidebar rail are the only chrome. Clear any dock an older shell
     left behind so a reload cannot bring it back. */
  document.getElementById('cc-power-dock')?.remove();
  document.querySelector('.dock-hotzone')?.remove();
  document.body.classList.remove('dock-open');
  watchIdle();
  window.addEventListener('cc-lock', () => lockScreen());
  window.addEventListener('resize', () => {
    if (dock?.classList.contains('open')) refreshDock();
  });
}
