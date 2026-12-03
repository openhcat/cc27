import {
  DEFAULT_BRANDING,
  api,
  applyBranding,
  applyUserPrefs,
  confirmDialog,
  esc,
  fmtBytes,
  fmtDate,
  fmtDuration,
  icon,
  brandLockup,
  shade,
  openModal,
  wallpaperFileData,
  state,
  toast
} from '../core.js';
import { openTab, refreshBrand, refreshSession } from '../shell.js';

const ACCENTS = [
  ['#0b5fb0', 'Blue'],
  ['#0079c1', 'Sky'],
  ['#1f4e79', 'Navy'],
  ['#0b3a5c', 'Midnight'],
  ['#2f6f9f', 'Steel'],
  ['#4a7fb5', 'Mist'],
  ['#0f2437', 'Ink']
];


export default function mount(root, ctx) {
  let section = 'overview';
  let overview = null;
  let users = [];
  let apps = [];
  let workspaces = [];
  let look = { accent: DEFAULT_BRANDING.accent, logo: '' };

  root.innerHTML = `<div class="page">
    <header class="page-head">
      <div>
        <h1 class="page-title">Admin</h1>
        <p class="page-sub">Users, server health, applications and configuration.</p>
      </div>
      <div class="page-actions">
        <button class="btn quiet sm" id="to-store">${icon('fa-solid fa-store')} App Store</button>
        <button class="btn quiet sm" id="refresh">${icon('fa-solid fa-rotate')} Refresh</button>
      </div>
    </header>

    <div class="admin-shell">
      <nav class="admin-nav" id="admin-nav">
        <button data-section="overview" aria-current="true">${icon('fa-solid fa-chart-line')} Overview</button>
        <button data-section="appearance">${icon('fa-solid fa-palette')} Personalization</button>
        <button data-section="security">${icon('fa-solid fa-shield-halved')} Security</button>
        <button data-section="defender">${icon('fa-solid fa-shield-virus')} CC Defender</button>
        <button data-section="secureconnect">${icon('fa-solid fa-network-wired')} SecureConnect</button>
        <button data-section="users">${icon('fa-solid fa-users')} Users</button>
        <button data-section="teams">${icon('fa-solid fa-user-group')} Teams</button>
        <button data-section="apps">${icon('fa-solid fa-cubes')} Apps</button>
        <button data-section="config">${icon('fa-solid fa-sliders')} Config</button>
        <button data-section="backup">${icon('fa-solid fa-database')} Backup</button>
        <button data-section="audit">${icon('fa-solid fa-clipboard-list')} Audit</button>
        <button data-section="logs">${icon('fa-solid fa-terminal')} Logs</button>
        <button data-section="beta">${icon('fa-solid fa-rocket')} CoolCloud 27</button>
      </nav>
      <section id="admin-panel"><div class="skeleton" style="height:280px"></div></section>
    </div>
  </div>`;

  const panel = root.querySelector('#admin-panel');

  root.querySelector('#admin-nav').addEventListener('click', (event) => {
    const button = event.target.closest('[data-section]');
    if (!button) return;
    section = button.dataset.section;
    root.querySelectorAll('[data-section]').forEach((node) => node.setAttribute('aria-current', node === button ? 'true' : 'false'));
    render();
  });
  root.querySelector('#to-store').addEventListener('click', () => openTab('store'));
  root.querySelector('#refresh').addEventListener('click', () => render(true));

  async function load() {
    try {
      const [ov, us, ap, ws] = await Promise.all([
        api('/api/admin/overview'),
        api('/api/admin/users'),
        api('/api/admin/apps'),
        api('/api/connect/workspaces').catch(() => ({ workspaces: [] }))
      ]);
      overview = ov;
      users = us.users;
      apps = ap.apps;
      workspaces = ws.workspaces || [];
    } catch (err) {
      toast(err.message, 'error');
      panel.innerHTML = `<div class="note error">${icon('fa-solid fa-triangle-exclamation')} ${esc(err.message)}</div>`;
      return;
    }
    render();
  }

  function render(showSkeleton = false) {
    if (showSkeleton) panel.innerHTML = '<div class="skeleton" style="height:280px"></div>';
    if (section === 'overview') return renderOverview();
    if (section === 'appearance') return renderAppearance();
    if (section === 'security') return renderSecurity();
    if (section === 'defender') return renderDefender();
    if (section === 'secureconnect') return renderSecureConnect();
    if (section === 'users') return renderUsers();
    if (section === 'teams') return renderTeams();
    if (section === 'apps') return renderApps();
    if (section === 'config') return renderConfig();
    if (section === 'backup') return renderBackup();
    if (section === 'audit') return renderAudit();
    if (section === 'logs') return renderLogs();
    if (section === 'beta') return renderBeta();
  }

  /* ----------------------------- 27 beta ---------------------------------- */

  const BETA_BANNER_KEY = 'cc:beta27Banner';
  function bannerHidden() {
    try {
      return localStorage.getItem(BETA_BANNER_KEY) === 'off';
    } catch {
      return false;
    }
  }

  function renderBeta() {
    const hidden = bannerHidden();
    panel.innerHTML = `<div class="stack-4" style="max-width:900px">
      <div class="note">${icon(
        'fa-solid fa-rocket'
      )}<span><strong>CoolCloud 27</strong> is the 2027 client: the same accounts, files, mail and calendar, in a new shell with eight app spaces, an autohiding topbar, contextual sidebars and <strong>Cody</strong>, one assistant for the whole workspace. It runs beside 26 at <code>/v27/</code>, so nobody who stays here loses anything.</span></div>

      <section class="widget">
        <div class="widget-head"><span class="widget-title">${icon(
          'fa-solid fa-rocket'
        )} Try the 27 beta</span><span class="badge accent">Beta</span></div>
        <div class="stack-3">
          <p class="small" style="margin:0">Sign in with your own account and it opens the same workspace with the new interface. Switching back is one click in 27's account menu (<em>Switch to CoolCloud 26</em>).</p>
          <ul class="small" style="margin:0;padding-left:18px;line-height:1.7">
            <li>Files, Mail, Calendar, Work, Connect, Customers, Developer and Cody instead of 86 loose entries.</li>
            <li>A docked sidebar that never moves and a topbar that hides while you work.</li>
            <li>The app menu behind the logo, with <strong>All apps</strong> and pinning.</li>
            <li>The setup guide inside CoolCloud, no terminal needed.</li>
          </ul>
          <div class="row" style="gap:8px;flex-wrap:wrap">
            <a class="btn primary sm" href="/v27/">${icon('fa-solid fa-arrow-up-right-from-square')} Open 27 beta</a>
            <button class="btn quiet sm" id="beta-show">${icon(
              'fa-solid fa-bullhorn'
            )} Show the banner again</button>
            ${
              hidden
                ? ''
                : `<button class="btn quiet sm" id="beta-hide">${icon('fa-solid fa-xmark')} Hide the banner</button>`
            }
          </div>
          <span class="hint">The banner above the workspace invites everyone to try 27 and remembers being dismissed per browser. These buttons change the banner on this browser only.</span>
        </div>
      </section>
    </div>`;
    panel.querySelector('#beta-show')?.addEventListener('click', () => {
      try {
        localStorage.removeItem(BETA_BANNER_KEY);
      } catch {
        /* private mode */
      }
      toast('The 27 beta banner will show the next time the workspace loads.');
      renderBeta();
    });
    panel.querySelector('#beta-hide')?.addEventListener('click', () => {
      try {
        localStorage.setItem(BETA_BANNER_KEY, 'off');
      } catch {
        /* private mode */
      }
      document.getElementById('beta-banner')?.remove();
      toast('The 27 beta banner is hidden on this browser.');
      renderBeta();
    });
  }

  /* ------------------------------- overview ------------------------------- */
  function renderOverview() {
    const s = overview.server;
    const c = overview.counts;
    const storage = overview.storage;
    const percent = storage.limit ? Math.min(100, Math.round((storage.used / storage.limit) * 100)) : null;
    panel.innerHTML = `<div class="stack-4">
      <div class="stat-grid">
        <div class="stat-card"><div class="k">Users</div><div class="v">${c.users}</div><div class="s">${c.admins} admin${c.admins === 1 ? '' : 's'} · ${c.activeUsers} active</div></div>
        <div class="stat-card"><div class="k">Storage used</div><div class="v">${fmtBytes(storage.used)}</div><div class="s">${
          storage.limit ? `of ${fmtBytes(storage.limit)}` : 'Unlimited'
        }</div></div>
        <div class="stat-card"><div class="k">Uptime</div><div class="v">${fmtDuration(s.uptime)}</div><div class="s">since ${fmtDate(s.startedAt, { time: true })}</div></div>
        <div class="stat-card"><div class="k">Sessions</div><div class="v">${c.sessions}</div><div class="s">${c.enabledApps} of ${c.apps} apps enabled</div></div>
      </div>

      <div class="bento" style="gap:14px">
        <div class="widget b-span-5">
          <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-server')} Server</span></div>
          <div class="kv-list">
            <div class="kv"><span class="k">Node</span><span class="v">${esc(s.node)}</span></div>
            <div class="kv"><span class="k">Platform</span><span class="v">${esc(s.platform)} ${esc(s.arch)}</span></div>
            <div class="kv"><span class="k">CPUs</span><span class="v">${s.cpus}</span></div>
            <div class="kv"><span class="k">Load</span><span class="v">${s.load.join(' / ')}</span></div>
            <div class="kv"><span class="k">Memory (RSS)</span><span class="v">${fmtBytes(s.memory.rss)}</span></div>
            <div class="kv"><span class="k">Database</span><span class="v">${fmtBytes(storage.dbSize)}</span></div>
            <div class="kv"><span class="k">Public URL</span><span class="v">${esc(overview.config.publicUrl || '—')}</span></div>
          </div>
        </div>

        <div class="widget b-span-4">
          <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-hard-drive')} Storage</span></div>
          <p class="mini-stat-value" style="font-size:26px">${fmtBytes(storage.used)}</p>
          ${
            storage.limit
              ? `<div class="progress"><span style="width:${percent}%"></span></div><p class="hint">${percent}% of ${fmtBytes(
                  storage.limit
                )} used</p>`
              : `<p class="hint">Unlimited — CoolCloud takes what the machine allows.</p>`
          }
          <div class="kv-list">
            <div class="kv"><span class="k">Mode</span><span class="v">${esc(storage.mode)}</span></div>
            <div class="kv"><span class="k">Default quota</span><span class="v">${
              storage.userQuotaMb ? `${storage.userQuotaMb} MB` : 'None'
            }</span></div>
            <div class="kv"><span class="k">Account limit</span><span class="v">${
              overview.config.limits.maxUsers || 'Unlimited'
            }</span></div>
          </div>
        </div>

        <div class="widget b-span-3">
          <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-clock-rotate-left')} Activity</span></div>
          <div class="stack-2">${
            overview.audit.length
              ? overview.audit
                  .slice(0, 6)
                  .map(
                    (item) => `<div class="task-line" style="border-top:0;padding:3px 0">
                      <div class="grow"><div class="tiny strong">${esc(item.action)}</div>
                      <div class="tiny dim">${esc(item.detail || '')} · ${fmtDate(item.created_at, { time: true })}</div></div>
                    </div>`
                  )
                  .join('')
              : '<p class="hint">No activity yet.</p>'
          }</div>
        </div>
      </div>

      <div class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-triangle-exclamation')} Recent errors</span>
          <button class="widget-link" data-goto-logs>Open logs</button></div>
        <pre class="log-box" style="max-height:200px">${esc(overview.errors || 'No errors logged.')}</pre>
      </div>
    </div>`;
    panel.querySelector('[data-goto-logs]').addEventListener('click', () => {
      section = 'logs';
      root.querySelectorAll('[data-section]').forEach((node) => node.setAttribute('aria-current', node.dataset.section === 'logs' ? 'true' : 'false'));
      render();
    });
  }

  /* ---------------------------- personalization ---------------------------- */
  function renderAppearance() {
    const cfg = overview.config;
    const brand = { ...DEFAULT_BRANDING, ...(cfg.branding || {}) };
    look = { accent: brand.accent, logo: brand.logo || '' };
    const wallpaper = {
      all: String(brand.wallpapers?.all || ''),
      workspaces: { ...(brand.wallpapers?.workspaces || {}) },
      mode: ['user', 'default', 'locked'].includes(brand.wallpapers?.mode) ? brand.wallpapers.mode : 'user'
    };
    const enterprise = (cfg.edition || 'community') === 'enterprise';

    panel.innerHTML = `<form id="look-form" class="stack-4" style="max-width:820px">
      <div class="note">${icon(
        'fa-solid fa-circle-info'
      )}<span>Applied to every page and open tab when you save. The wordmark plate is derived from the accent, so the whole product changes together.</span></div>

      ${
        enterprise
          ? `<section class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-signature')} Wordmark</span><span class="badge accent">Enterprise</span></div>
        <div class="stack-3">
          <div class="field-row">
            <div class="field">
              <label class="label">Product name</label>
              <input class="input" name="name" value="${esc(cfg.name)}" maxlength="60" />
              <span class="hint">Browser title and sign-in heading.</span>
            </div>
            <div class="field">
              <label class="label">Word on the plate</label>
              <input class="input" name="logoWord" value="${esc(brand.logoWord)}" maxlength="12" />
              <span class="hint">Follows the C &#8734; L mark.</span>
            </div>
          </div>
          <div class="brand-preview" id="look-preview"></div>
          <p class="hint">The plate uses a darker shade of the accent, the same colour as the browser icon.</p>
        </div>
      </section>`
          : `<section class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-signature')} Wordmark and logo</span><span class="badge">Enterprise</span></div>
        <p class="small" style="line-height:1.65;margin:0">Community keeps the CoolCloud name and mark on every page. CoolCloud Enterprise lets you replace both with your own company wordmark and logo.</p>
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px">
          <a class="btn quiet sm" href="https://openhcat.github.io/cc-appregistry/" target="_blank" rel="noopener noreferrer">${icon('fa-solid fa-arrow-up-right-from-square')} CoolCloud Enterprise</a>
        </div>
      </section>`
      }

      <section class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-droplet')} Accent</span></div>
        <div class="row wrap" style="gap:14px">
          <input class="color-input" type="color" name="accent" value="${esc(look.accent)}" aria-label="Accent colour" />
          <div class="swatches">
            ${ACCENTS.map(
              ([hex, name]) =>
                `<button type="button" class="swatch" data-accent="${hex}" title="${name}" aria-label="${name}" aria-pressed="${
                  hex.toLowerCase() === look.accent.toLowerCase()
                }" style="background:${hex}"></button>`
            ).join('')}
          </div>
          <span class="grow"></span>
          <button type="button" class="btn ghost sm" id="look-reset">${icon(
            'fa-solid fa-rotate-left'
          )} Reset</button>
        </div>
        <p class="hint" style="margin-top:8px">Drives buttons, links, focus rings, the active tab and the plate. Label colour is chosen for contrast.</p>
      </section>

      ${
        enterprise
          ? `<section class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-image')} Custom logo</span></div>
        <div class="upload-box">
          <span class="logo-seal" id="look-logo" style="width:auto;height:26px"></span>
          <span class="grow">${
            look.logo ? 'Custom image replaces the wordmark.' : 'PNG, SVG or WebP under 120 KB. Optional.'
          }</span>
          <input type="file" id="logo-file" accept="image/png,image/jpeg,image/webp,image/svg+xml" class="hidden" />
          <button type="button" class="btn quiet sm" id="logo-pick">${icon('fa-solid fa-arrow-up-from-bracket')} Choose</button>
          <button type="button" class="btn ghost sm" id="logo-clear">${icon('fa-solid fa-xmark')} Clear</button>
        </div>
        <p class="hint" style="margin-top:8px">A wide wordmark works best. The same image becomes the browser icon.</p>
      </section>`
          : ''
      }

      <section class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-panorama')} Wallpaper</span><span class="badge">Every account</span></div>
        <div class="stack-3">
          <div class="field-row">
            <div class="field">
              <label class="label">Apply to</label>
              <select class="input" id="wallpaper-scope">
                <option value="">All workspaces</option>
                ${workspaces.map((workspace) => `<option value="${esc(workspace.id)}">${esc(workspace.name)}</option>`).join('')}
              </select>
              <span class="hint">A workspace image applies while that Connect workspace is active.</span>
            </div>
            <div class="field">
              <label class="label">Policy</label>
              <select class="input" id="wallpaper-policy">
                <option value="user" ${wallpaper.mode === 'user' ? 'selected' : ''}>Let people choose</option>
                <option value="default" ${wallpaper.mode === 'default' ? 'selected' : ''}>Use as the default</option>
                <option value="locked" ${wallpaper.mode === 'locked' ? 'selected' : ''}>Force for everyone</option>
              </select>
              <span class="hint">Default is used until someone picks their own. Force overrides every personal choice.</span>
            </div>
          </div>
          <div class="admin-wallpaper-preview" id="wallpaper-admin-preview"></div>
          <div class="row wrap" style="gap:8px">
            <input type="file" id="wallpaper-admin-file" accept="image/png,image/jpeg,image/webp" class="hidden" />
            <button type="button" class="btn quiet sm" id="wallpaper-admin-pick">${icon('fa-solid fa-arrow-up-from-bracket')} Upload image</button>
            <button type="button" class="btn ghost sm" id="wallpaper-admin-clear">${icon('fa-solid fa-xmark')} Remove</button>
            <span class="hint" id="wallpaper-admin-state"></span>
          </div>
          <p class="hint" style="margin:0">Uploaded images are resized in the browser and stored with the server branding. Use a wide image, at least 1600 px across.</p>
        </div>
      </section>

      ${
        enterprise
          ? `<section class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-right-to-bracket')} Custom sign-in page</span><span class="badge accent">Enterprise</span></div>
        <div class="stack-3">
          <div class="field"><label class="label">Sign-in headline</label><input class="input" name="loginTitle" value="${esc(brand.loginTitle || '')}" maxlength="120" placeholder="Welcome back" /><span class="hint">Shown in the sign-in card. Leave blank for “Sign in”.</span></div>
          <div class="field"><label class="label">Sign-in message</label><textarea class="textarea" name="loginMessage" maxlength="400" placeholder="Use your company account.">${esc(brand.loginMessage || '')}</textarea></div>
          <div class="field"><label class="label">Background image URL</label><input class="input" name="loginBackground" value="${esc(brand.loginBackground || '')}" maxlength="300" placeholder="/brand/edition-enterprise.webp" /><span class="hint">A path such as /brand/edition-enterprise.webp or a base64 image uploaded below.</span></div>
          <div class="upload-box"><span class="grow">${icon('fa-regular fa-image')} Upload a sign-in background (under 220 KB)</span><input type="file" id="login-bg-file" accept="image/png,image/jpeg,image/webp" class="hidden" /><button type="button" class="btn quiet sm" id="login-bg-pick">Choose</button><button type="button" class="btn ghost sm" id="login-bg-clear">Clear</button></div>
        </div>
      </section>`
          : ''
      }

      <div class="row" style="justify-content:flex-end">
        <button class="btn primary" type="submit">Save personalization</button>
      </div>
    </form>`;

    const form = panel.querySelector('#look-form');
    const preview = panel.querySelector('#look-preview');
    const logoSlot = panel.querySelector('#look-logo');

    const paint = () => {
      const name = form.name?.value.trim() || 'CoolCloud';
      const word = form.logoWord?.value.trim() || 'Cloud';
      if (preview) preview.style.setProperty('--brand', shade(look.accent, 0.6));
      if (preview) preview.innerHTML = `${brandLockup({ word, logo: look.logo, title: name })}
        <div style="min-width:0">
          <div class="bp-name">${esc(name)}</div>
          <div class="bp-tag">Browser title, sign-in, sidebar</div>
        </div>`;
      if (logoSlot) logoSlot.innerHTML = look.logo
        ? `<img src="${esc(look.logo)}" alt="" style="height:26px;display:block;border-radius:4px" />`
        : brandLockup({ word, title: name });
      panel.querySelectorAll('[data-accent]').forEach((node) => {
        node.setAttribute('aria-pressed', String(node.dataset.accent.toLowerCase() === look.accent.toLowerCase()));
      });
      form.accent.value = look.accent;
    };

    form.addEventListener('input', (event) => {
      if (event.target.name === 'accent') look.accent = event.target.value;
      paint();
    });
    panel.querySelectorAll('[data-accent]').forEach((node) => {
      node.addEventListener('click', () => {
        look.accent = node.dataset.accent;
        paint();
      });
    });
    panel.querySelector('#logo-pick')?.addEventListener('click', () => panel.querySelector('#logo-file').click());
    panel.querySelector('#logo-file')?.addEventListener('change', (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      if (file.size > 120000) return toast('Use an image under 120 KB', 'error');
      const reader = new FileReader();
      reader.onload = () => {
        look.logo = String(reader.result || '');
        paint();
      };
      reader.readAsDataURL(file);
    });
    panel.querySelector('#logo-clear')?.addEventListener('click', () => {
      look.logo = '';
      if (panel.querySelector('#logo-file')) panel.querySelector('#logo-file').value = '';
      paint();
    });
    panel.querySelector('#login-bg-pick')?.addEventListener('click', () => panel.querySelector('#login-bg-file').click());
    panel.querySelector('#login-bg-file')?.addEventListener('change', (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      if (file.size > 220000) return toast('Use a background under 220 KB', 'error');
      const reader = new FileReader();
      reader.onload = () => {
        if (form.loginBackground) form.loginBackground.value = String(reader.result || '');
        toast('Sign-in background ready');
      };
      reader.readAsDataURL(file);
    });
    panel.querySelector('#login-bg-clear')?.addEventListener('click', () => {
      if (form.loginBackground) form.loginBackground.value = '';
      if (panel.querySelector('#login-bg-file')) panel.querySelector('#login-bg-file').value = '';
    });

    const scopeField = panel.querySelector('#wallpaper-scope');
    const policyField = panel.querySelector('#wallpaper-policy');
    const wallpaperPreview = panel.querySelector('#wallpaper-admin-preview');
    const wallpaperState = panel.querySelector('#wallpaper-admin-state');
    const currentWallpaper = () =>
      scopeField?.value ? wallpaper.workspaces[scopeField.value] || '' : wallpaper.all;
    const paintWallpaper = () => {
      const image = currentWallpaper();
      const label = scopeField?.selectedOptions?.[0]?.textContent || 'All workspaces';
      wallpaperPreview.style.backgroundImage = image
        ? `linear-gradient(180deg, rgba(4, 13, 24, 0.16), rgba(4, 13, 24, 0.72)), url("${image}")`
        : '';
      wallpaperPreview.classList.toggle('has-image', Boolean(image));
      wallpaperState.textContent = image ? `Saved for ${label}` : `No image for ${label}`;
      panel.querySelector('#wallpaper-admin-clear').disabled = !image;
    };
    scopeField?.addEventListener('change', paintWallpaper);
    policyField?.addEventListener('change', () => {
      wallpaper.mode = policyField.value;
    });
    panel.querySelector('#wallpaper-admin-pick')?.addEventListener('click', () =>
      panel.querySelector('#wallpaper-admin-file')?.click()
    );
    panel.querySelector('#wallpaper-admin-file')?.addEventListener('change', async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      try {
        const data = await wallpaperFileData(file);
        if (scopeField?.value) wallpaper.workspaces[scopeField.value] = data;
        else wallpaper.all = data;
        paintWallpaper();
        toast('Wallpaper ready. Save to apply it.', 'success');
      } catch (err) {
        toast(err.message, 'error');
      }
      event.target.value = '';
    });
    panel.querySelector('#wallpaper-admin-clear')?.addEventListener('click', () => {
      if (scopeField?.value) delete wallpaper.workspaces[scopeField.value];
      else wallpaper.all = '';
      paintWallpaper();
    });
    paintWallpaper();

    panel.querySelector('#look-reset').addEventListener('click', () => {
      if (form.name) form.name.value = 'CoolCloud';
      if (form.logoWord) form.logoWord.value = DEFAULT_BRANDING.logoWord;
      look = { accent: DEFAULT_BRANDING.accent, logo: '' };
      paint();
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      try {
        await api('/api/admin/config', {
          method: 'PATCH',
          body: enterprise
            ? {
                name: form.name.value.trim(),
                branding: {
                  logoWord: form.logoWord.value.trim(),
                  accent: look.accent,
                  logo: look.logo,
                  loginTitle: form.loginTitle?.value || '',
                  loginMessage: form.loginMessage?.value || '',
                  loginBackground: form.loginBackground?.value || '',
                  wallpapers: wallpaper
                }
              }
            : { branding: { accent: look.accent, wallpapers: wallpaper } }
        });
        toast('Personalization saved');
        const session = await refreshSession();
        applyBranding(session.server.branding, session.server.name);
        applyUserPrefs();
        refreshBrand();
        load();
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    paint();
  }

  /* --------------------------------- users -------------------------------- */
  function renderUsers() {
    panel.innerHTML = `<div class="stack-4">
      <div class="spread">
        <p class="small muted">${users.length} account${users.length === 1 ? '' : 's'} on this server.</p>
        <button class="btn primary sm" id="add-user">${icon('fa-solid fa-user-plus')} Add user</button>
      </div>
      <div class="file-table" style="overflow:auto">
        <table class="table">
          <thead><tr><th>User</th><th>Role</th><th>Email</th><th>Sessions</th><th>Last login</th><th class="actions">Actions</th></tr></thead>
          <tbody>${users
            .map(
              (user) => `<tr data-user="${user.id}">
                <td><div class="row-tight"><span class="avatar sm">${esc(
                  (user.name || user.username)
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((part) => part[0]?.toUpperCase() || '')
                    .join('')
                )}</span><div><div class="strong small">${esc(user.name)}</div>
                <div class="tiny dim">@${esc(user.username)}${user.active ? '' : ' · disabled'}</div></div></div></td>
                <td><span class="badge ${user.role === 'admin' ? 'accent' : ''}">${esc(user.role)}</span></td>
                <td class="small muted">${esc(user.email || '—')}</td>
                <td class="mono">${user.sessions}</td>
                <td class="small dim">${user.lastLogin ? fmtDate(user.lastLogin, { time: true }) : 'Never'}</td>
                <td class="actions">
                  <button class="btn ghost icon sm" data-edit title="Edit">${icon('fa-solid fa-pen')}</button>
                  <button class="btn ghost icon sm" data-revoke title="Sign out everywhere">${icon('fa-solid fa-arrow-right-from-bracket')}</button>
                  <button class="btn ghost icon sm" data-delete title="Delete">${icon('fa-solid fa-trash-can')}</button>
                </td>
              </tr>`
            )
            .join('')}</tbody>
        </table>
      </div>
    </div>`;

    panel.querySelector('#add-user').addEventListener('click', () => userModal());
    panel.querySelectorAll('[data-user]').forEach((row) => {
      const user = users.find((item) => String(item.id) === row.dataset.user);
      row.querySelector('[data-edit]').addEventListener('click', () => userModal(user));
      row.querySelector('[data-revoke]').addEventListener('click', async () => {
        await api(`/api/admin/users/${user.id}/revoke`, { method: 'POST' });
        toast('Sessions revoked');
        load();
      });
      row.querySelector('[data-delete]').addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: `Delete ${user.name}?`,
          message: 'Their calendar, contacts, tasks and mail settings are removed. Files are shared and stay.'
        });
        if (!ok) return;
        try {
          await api(`/api/admin/users/${user.id}`, { method: 'DELETE' });
          toast('User deleted');
          load();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
  }

  async function renderTeams() {
    panel.innerHTML = '<div class="empty">Loading teams…</div>';
    let data;
    let directory;
    try {
      [data, directory] = await Promise.all([api('/api/admin/teams'), api('/api/directory')]);
    } catch (err) {
      panel.innerHTML = `<div class="empty">${esc(err.message)}</div>`;
      return;
    }
    panel.innerHTML = `<div class="stack-4">
      <div class="spread"><p class="small muted">${data.teams.length} team${data.teams.length === 1 ? '' : 's'} · folder grants are shown per team.</p></div>
      ${data.teams.length
        ? data.teams
            .map(
              (team) => `<section class="card admin-team" data-team="${team.id}">
                <div class="spread"><div><h3>${esc(team.name)}</h3><p class="small muted">Owner ${esc(team.owner)} · ${team.members.length} member${team.members.length === 1 ? '' : 's'}${team.inactiveMembers ? ` · ${team.inactiveMembers} disabled` : ''}</p></div>
                <div class="row-tight">${team.inactiveMembers ? `<button class="btn sm" data-cleanup>Remove disabled</button>` : ''}<button class="btn danger sm" data-delete-team>Delete team</button></div></div>
                <div class="stack-2" style="margin-top:12px">${team.grants.length
                  ? team.grants.map((grant) => `<div class="acl-grant"><span class="file-ico">${icon('fa-regular fa-folder')}</span><span class="grow"><span class="strong small">${esc(grant.path || 'Files')}</span><span class="tiny dim" style="display:block">${esc(grant.role)}${grant.expiresAt ? ` · expires ${fmtDate(grant.expiresAt)}` : ''}</span></span></div>`).join('')
                  : '<p class="hint">No folder grants.</p>'}</div>
                <div class="field" style="margin-top:12px"><label class="label">Members</label><div class="row-tight" style="flex-wrap:wrap">${team.members
                  .map((member) => `<span class="attachment-chip">${esc(member.name)}${member.id === team.ownerId ? '' : `<button type="button" data-remove-member="${member.id}" aria-label="Remove ${esc(member.name)}">${icon('fa-solid fa-xmark')}</button>`}</span>`)
                  .join('')}</div></div>
                <div class="row" style="gap:8px;margin-top:10px"><select class="select grow" multiple size="4" data-team-people>${directory.people
                  .filter((person) => !team.members.some((member) => member.id === person.id))
                  .map((person) => `<option value="${person.id}">${esc(person.name)}</option>`)
                  .join('')}</select><button class="btn sm" data-add-members>${icon('fa-solid fa-user-plus')} Add selected</button></div>
                ${team.members.some((member) => member.id !== team.ownerId) ? `<div class="row" style="gap:8px;margin-top:8px"><select class="select grow" multiple size="3" data-team-remove-people>${team.members
                  .filter((member) => member.id !== team.ownerId)
                  .map((member) => `<option value="${member.id}">${esc(member.name)}</option>`)
                  .join('')}</select><button class="btn ghost sm" data-remove-selected>${icon('fa-solid fa-user-minus')} Remove selected</button></div>` : ''}
              </section>`
            )
            .join('')
        : '<div class="empty">No teams yet. Create one from Files → More → Folder access.</div>'}
    </div>`;

    panel.querySelectorAll('[data-team]').forEach((card) => {
      const team = data.teams.find((item) => String(item.id) === card.dataset.team);
      card.querySelector('[data-delete-team]')?.addEventListener('click', async () => {
        const ok = await confirmDialog({ title: `Delete ${team.name}?`, message: 'Folder grants for this team are removed. Members and files stay.' });
        if (!ok) return;
        try {
          await api(`/api/teams/${team.id}`, { method: 'DELETE' });
          toast('Team deleted');
          renderTeams();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
      card.querySelector('[data-cleanup]')?.addEventListener('click', async () => {
        try {
          const result = await api(`/api/admin/teams/${team.id}/cleanup`, { method: 'POST' });
          toast(`${result.removed} disabled member${result.removed === 1 ? '' : 's'} removed`);
          renderTeams();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
      card.querySelector('[data-add-members]')?.addEventListener('click', async () => {
        const userIds = [...card.querySelector('[data-team-people]').selectedOptions].map((option) => Number(option.value));
        if (!userIds.length) return toast('Select at least one person', 'error');
        try {
          await api(`/api/teams/${team.id}/members`, { method: 'POST', body: { userIds } });
          toast('Members added');
          renderTeams();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
      card.querySelectorAll('[data-remove-member]').forEach((node) => {
        node.addEventListener('click', async () => {
          try {
            await api(`/api/teams/${team.id}/members/${node.dataset.removeMember}`, { method: 'DELETE' });
            renderTeams();
          } catch (err) {
            toast(err.message, 'error');
          }
        });
      });
      card.querySelector('[data-remove-selected]')?.addEventListener('click', async () => {
        const ids = [...card.querySelector('[data-team-remove-people]').selectedOptions].map((option) => Number(option.value));
        if (!ids.length) return toast('Select at least one member', 'error');
        try {
          await Promise.all(ids.map((id) => api(`/api/teams/${team.id}/members/${id}`, { method: 'DELETE' })));
          toast('Members removed');
          renderTeams();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
  }

  function userModal(existing = null) {
    openModal({
      title: existing ? `Edit ${existing.username}` : 'Add user',
      wide: true,
      body: `<form id="user-form" class="stack-3">
        <div class="row" style="gap:10px">
          <div class="field grow"><label class="label">Username</label><input class="input" name="username" value="${esc(
            existing?.username || ''
          )}" ${existing ? 'readonly' : ''} required /></div>
          <div class="field grow"><label class="label">Display name</label><input class="input" name="name" value="${esc(
            existing?.name || ''
          )}" /></div>
        </div>
        <div class="field"><label class="label">Email</label><input class="input" type="email" name="email" value="${esc(
          existing?.email || ''
        )}" /></div>
        <div class="row" style="gap:10px">
          <div class="field grow"><label class="label">Role</label>
            <select class="select" name="role"><option value="user" ${
              existing?.role !== 'admin' ? 'selected' : ''
            }>Member</option><option value="admin" ${existing?.role === 'admin' ? 'selected' : ''}>Administrator</option></select>
          </div>
          <div class="field grow"><label class="label">Quota (MB)</label><input class="input" name="quotaMb" type="number" min="0" value="${
            existing?.quotaMb || ''
          }" placeholder="Unlimited" /></div>
        </div>
        <div class="field"><label class="label">${existing ? 'New password (optional)' : 'Password'}</label>
          <input class="input" type="password" name="password" ${existing ? '' : 'required'} minlength="8" autocomplete="new-password" />
          <p class="hint">At least 8 characters. Leave blank to keep the current password.</p></div>
        ${
          existing
            ? `<label class="check"><input type="checkbox" name="active" ${existing.active ? 'checked' : ''} /> Account can sign in</label>`
            : ''
        }
      </form>`,
      actions: [
        { label: 'Cancel', kind: 'ghost' },
        {
          label: existing ? 'Save user' : 'Create user',
          kind: 'primary',
          onClick: async ({ dialog }) => {
            const data = new FormData(dialog.querySelector('#user-form'));
            const payload = {
              username: data.get('username'),
              name: data.get('name'),
              email: data.get('email'),
              role: data.get('role'),
              quotaMb: data.get('quotaMb') ? Number(data.get('quotaMb')) : null
            };
            if (data.get('password')) payload.password = data.get('password');
            try {
              if (existing) {
                payload.active = existing ? data.get('active') === 'on' : true;
                await api(`/api/admin/users/${existing.id}`, { method: 'PATCH', body: payload });
                toast('User updated');
              } else {
                await api('/api/admin/users', { method: 'POST', body: payload });
                toast('User created');
              }
              load();
            } catch (err) {
              toast(err.message, 'error');
              return false;
            }
          }
        }
      ]
    });
  }

  /* ---------------------------------- apps -------------------------------- */
  function renderApps() {
    panel.innerHTML = `<div class="stack-4">
      <div class="spread">
        <p class="small muted">Installed apps. Core apps are always available; extras can be toggled.</p>
        <div class="row-tight">
          <button class="btn quiet sm" id="install-git">${icon('fa-solid fa-code-branch')} Install from git</button>
          <button class="btn primary sm" id="install-store">${icon('fa-solid fa-store')} Browse store</button>
        </div>
      </div>
      <div class="stack-2">
        ${apps
          .map(
            (app) => `<div class="task-row" data-app="${esc(app.id)}">
              <span class="app-icon" style="--app:var(--app-${esc(app.accent || 'files')})">${icon(app.icon)}</span>
              <div class="grow" style="min-width:0">
                <div class="strong small">${esc(app.name)} <span class="badge">${esc(app.id)}</span>${
                  app.type === 'widget' ? ' <span class="badge ok">widget</span>' : ''
                }</div>
                <div class="tiny dim truncate">${esc(app.description || 'No description')} · v${esc(app.version)}${
                  app.builtin ? ' · built-in' : ''
                }</div>
              </div>
              <button class="switch" role="switch" aria-checked="${app.enabled}" data-toggle="${esc(app.id)}" aria-label="Toggle ${esc(
                app.name
              )}"></button>
              ${
                app.builtin
                  ? ''
                  : `<button class="btn ghost icon sm" data-remove="${esc(app.id)}" aria-label="Remove">${icon(
                      'fa-solid fa-trash-can'
                    )}</button>`
              }
            </div>`
          )
          .join('')}
      </div>
    </div>`;

    panel.querySelectorAll('[data-toggle]').forEach((node) => {
      node.addEventListener('click', async () => {
        const next = node.getAttribute('aria-checked') !== 'true';
        await api(`/api/admin/apps/${encodeURIComponent(node.dataset.toggle)}/toggle`, { method: 'POST', body: { enabled: next } });
        node.setAttribute('aria-checked', String(next));
        toast(next ? 'App enabled' : 'App disabled');
        await refreshSession();
      });
    });
    panel.querySelectorAll('[data-remove]').forEach((node) => {
      node.addEventListener('click', async () => {
        const ok = await confirmDialog({ title: 'Remove app?', message: 'The app folder is deleted from this instance.' });
        if (!ok) return;
        await api(`/api/admin/apps/${encodeURIComponent(node.dataset.remove)}`, { method: 'DELETE' });
        toast('App removed');
        await refreshSession();
        load();
      });
    });
    panel.querySelector('#install-git').addEventListener('click', () => installGit());
    panel.querySelector('#install-store').addEventListener('click', () => openTab('store'));
  }

  function installGit() {
    openModal({
      title: 'Install from git',
      sub: 'The repository must have a manifest.json at its root.',
      body: `<div class="field"><label class="label">Git URL</label><input class="input" id="git-url" placeholder="https://github.com/acme/coolcloud-notes.git" /></div>
        <div class="field" style="margin-top:10px"><label class="label">Install as</label>
          <select class="select" id="git-type">
            <option value="app">App — opens in its own tab</option>
            <option value="widget">Widget — lives on the home page</option>
          </select>
        </div>
        <p class="hint" style="margin-top:8px">CoolCloud clones into the instance apps folder and validates the manifest before enabling it.</p>`,
      actions: [
        { label: 'Cancel', kind: 'ghost' },
        {
          label: 'Install',
          kind: 'primary',
          onClick: async ({ dialog }) => {
            const git = dialog.querySelector('#git-url').value.trim();
            if (!git) return false;
            try {
              const type = dialog.querySelector('#git-type').value;
              const result = await api('/api/admin/apps/install', { method: 'POST', body: { git, type } });
              toast(`${result.app.name} installed${type === 'widget' ? ' as a widget' : ''}`);
              await refreshSession();
              load();
            } catch (err) {
              toast(err.message, 'error');
              return false;
            }
          }
        }
      ]
    });
  }

  /* --------------------------------- config ------------------------------- */
  /* ------------------------------- security ------------------------------- */
  function renderSecurity() {
    const cfg = overview.config;
    const sso = cfg.sso || {};
    const sec = cfg.security || {};
    const policy = sec.password || {};
    const status = overview.enterprise || {};
    const vault = status.vault || {};
    const ssoReady = Boolean(sso.enabled && sso.issuer && sso.clientId);
    const checked = (value) => (value ? 'checked' : '');
    const redirect = `${cfg.publicUrl || location.origin}/api/auth/sso/callback`;

    panel.innerHTML = `<form id="security-form" class="stack-4" style="max-width:880px">
      <div class="note">${icon(
        'fa-solid fa-shield-halved'
      )}<span>Enterprise controls: single sign-on, encryption at rest, network allowlists and password policy. Settings apply to new requests as soon as you save.</span></div>

      <section class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-lock')} Encryption at rest</span><span class="badge">${
          vault.ready ? 'AES-256-GCM active' : 'Inactive'
        }</span></div>
        <div class="row wrap" style="gap:26px">
          <div><div class="hint">Algorithm</div><div><strong>${esc(vault.algorithm || '—')}</strong></div></div>
          <div><div class="hint">Key source</div><div><strong>${esc(vault.keySource || '—')}</strong></div></div>
          <div><div class="hint">Active sessions</div><div><strong>${Number(status.sessions || 0)}</strong></div></div>
        </div>
        <p class="hint" style="margin:0">Mail passwords, authenticator secrets and app storage are sealed before they reach the database. The key never leaves the server: set <code>CC_MASTER_KEY</code> to keep it outside the instance folder.</p>
      </section>

      <section class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-key')} Single sign-on</span><span class="badge">${
          ssoReady ? 'Provider connected' : 'Not configured'
        }</span></div>
        <div class="stack-3">
          <label class="row" style="gap:8px;align-items:center"><input type="checkbox" name="ssoEnabled" ${checked(
            sso.enabled
          )} /> <span class="small">Enable OpenID Connect sign-in on the login page</span></label>
          <div class="field-row">
            <div class="field"><label class="label">Issuer URL</label><input class="input" name="issuer" value="${esc(
              sso.issuer || ''
            )}" placeholder="https://login.example.com" /></div>
            <div class="field"><label class="label">Client ID</label><input class="input" name="clientId" value="${esc(sso.clientId || '')}" /></div>
          </div>
          <div class="field-row">
            <div class="field"><label class="label">Client secret</label><input class="input" type="password" name="clientSecret" autocomplete="new-password" placeholder="${
              sso.hasClientSecret ? 'Saved — leave blank to keep' : 'Optional for public clients'
            }" /></div>
            <div class="field"><label class="label">Button label</label><input class="input" name="buttonLabel" value="${esc(
              sso.buttonLabel || 'Sign in with SSO'
            )}" /></div>
          </div>
          <div class="field-row">
            <div class="field"><label class="label">Administrator group</label><input class="input" name="adminGroup" value="${esc(
              sso.adminGroup || ''
            )}" placeholder="coolcloud-admins" /><span class="hint">Group members are made administrators when they sign in.</span></div>
            <div class="field"><label class="label">Allowed email domains</label><input class="input" name="allowedDomains" value="${esc(
              (sso.allowedDomains || []).join(', ')
            )}" placeholder="example.com, example.org" /><span class="hint">Leave empty to accept any domain.</span></div>
          </div>
          <div class="row wrap" style="gap:18px">
            <label class="row" style="gap:8px;align-items:center"><input type="checkbox" name="autoProvision" ${checked(
              sso.autoProvision !== false
            )} /> <span class="small">Create accounts on first sign-in</span></label>
            <label class="row" style="gap:8px;align-items:center"><input type="checkbox" name="allowLocalLogin" ${checked(
              sso.allowLocalLogin !== false
            )} /> <span class="small">Keep password sign-in as a fallback</span></label>
          </div>
          <div class="row wrap" style="gap:10px;align-items:center">
            <button type="button" class="btn quiet sm" id="sso-check">${icon('fa-solid fa-plug-circle-check')} Test provider</button>
            <span class="hint">Redirect URI: <code>${esc(redirect)}</code></span>
          </div>
        </div>
      </section>

      <section class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-network-wired')} Network allowlists</span></div>
        <div class="field-row">
          <div class="field"><label class="label">Allowed addresses (whole API)</label><textarea class="input" name="ipAllowlist" rows="3" placeholder="10.0.0.0/8&#10;192.168.1.20">${esc(
            (sec.ipAllowlist || []).join('\n')
          )}</textarea><span class="hint">One address or CIDR per line. Empty allows every network.</span></div>
          <div class="field"><label class="label">Allowed addresses (admin API)</label><textarea class="input" name="adminIpAllowlist" rows="3" placeholder="10.8.0.0/16">${esc(
            (sec.adminIpAllowlist || []).join('\n')
          )}</textarea><span class="hint">Narrows /api/admin further. Keep your own network listed.</span></div>
        </div>
      </section>

      <section class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-user-shield')} Passwords and sessions</span></div>
        <div class="field-row">
          <div class="field"><label class="label">Minimum password length</label><input class="input" type="number" min="8" max="128" name="minLength" value="${Number(
            policy.minLength || 12
          )}" /></div>
          <div class="field"><label class="label">Session lifetime (days)</label><input class="input" type="number" min="1" max="90" name="sessionDays" value="${Number(
            sec.sessionDays || 14
          )}" /></div>
          <div class="field"><label class="label">Sessions per account</label><input class="input" type="number" min="0" max="50" name="maxSessions" value="${Number(
            sec.maxSessions || 0
          )}" /><span class="hint">0 means unlimited; older sessions are dropped first.</span></div>
        </div>
        <div class="row wrap" style="gap:18px;margin-top:12px">
          <label class="row" style="gap:8px;align-items:center"><input type="checkbox" name="reqUpper" ${checked(
            policy.requireUpper
          )} /> <span class="small">Require an uppercase letter</span></label>
          <label class="row" style="gap:8px;align-items:center"><input type="checkbox" name="reqLower" ${checked(
            policy.requireLower
          )} /> <span class="small">Require a lowercase letter</span></label>
          <label class="row" style="gap:8px;align-items:center"><input type="checkbox" name="reqDigit" ${checked(
            policy.requireDigit
          )} /> <span class="small">Require a digit</span></label>
          <label class="row" style="gap:8px;align-items:center"><input type="checkbox" name="reqSymbol" ${checked(
            policy.requireSymbol
          )} /> <span class="small">Require a symbol</span></label>
        </div>
      </section>

      <section class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-clipboard-list')} Audit trail</span></div>
        <p class="small" style="margin:0 0 10px">Every sign-in, permission change and admin action is recorded. Download the log for retention or a SIEM.</p>
        <div class="row wrap" style="gap:8px">
          <a class="btn quiet sm" href="/api/admin/audit/export?format=csv">${icon('fa-solid fa-file-csv')} Download CSV</a>
          <a class="btn quiet sm" href="/api/admin/audit/export?format=json">${icon('fa-solid fa-file-code')} Download JSON</a>
        </div>
      </section>

      <button class="btn primary" type="submit">Save security settings</button>
    </form>`;

    panel.querySelector('#sso-check').addEventListener('click', async () => {
      try {
        const info = await api('/api/admin/sso/check', { method: 'POST', body: {} });
        toast(`Provider reachable · ${info.keys} signing key${info.keys === 1 ? '' : 's'}`, 'ok');
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    panel.querySelector('#security-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.target;
      const lines = (value) =>
        String(value || '')
          .split(/[\n,]+/)
          .map((item) => item.trim())
          .filter(Boolean);
      try {
        await api('/api/admin/config', {
          method: 'PATCH',
          body: {
            sso: {
              enabled: form.ssoEnabled.checked,
              issuer: form.issuer.value,
              clientId: form.clientId.value,
              buttonLabel: form.buttonLabel.value,
              adminGroup: form.adminGroup.value,
              allowedDomains: lines(form.allowedDomains.value),
              autoProvision: form.autoProvision.checked,
              allowLocalLogin: form.allowLocalLogin.checked,
              ...(form.clientSecret.value.trim() ? { clientSecret: form.clientSecret.value.trim() } : {})
            },
            security: {
              ipAllowlist: lines(form.ipAllowlist.value),
              adminIpAllowlist: lines(form.adminIpAllowlist.value),
              sessionDays: Number(form.sessionDays.value),
              maxSessions: Number(form.maxSessions.value),
              password: {
                minLength: Number(form.minLength.value),
                requireUpper: form.reqUpper.checked,
                requireLower: form.reqLower.checked,
                requireDigit: form.reqDigit.checked,
                requireSymbol: form.reqSymbol.checked
              }
            }
          }
        });
        await load();
        toast('Security settings saved', 'ok');
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  /* ----------------------------- SecureConnect ----------------------------- */

  async function renderSecureConnect() {
    const cfg = overview.config;
    const sec = cfg.security || {};
    const sc = sec.secureconnect || {};
    const enterprise = (overview.edition || cfg.edition) === 'enterprise';
    let status = null;
    let devices = [];
    try {
      status = await api('/api/secureconnect/status');
    } catch {
      status = null;
    }
    try {
      devices = (await api('/api/secureconnect/devices')).devices || [];
    } catch {
      devices = [];
    }
    const checked = (value) => (value ? 'checked' : '');
    const lastSeen = (value) => (value ? fmtDate(value, { time: true }) : '—');

    panel.innerHTML = `<form id="secureconnect-form" class="stack-4" style="max-width:900px">
      <div class="note">${icon(
        'fa-solid fa-network-wired'
      )}<span><strong>SecureConnect</strong> is the desktop tunnel users run before CoolCloud. When enforcement is on, addresses outside the allowed ranges see <em>IP NOT AUTHORIZED</em> and every API call is refused until the tunnel is up. The client and installers live in the separate <code>secureconnect/</code> repository.</span></div>

      <div class="stack-3" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">
        <section class="widget"><div class="hint">Your address</div><div class="row" style="gap:8px;align-items:center"><code>${esc(
          status?.ip || '—'
        )}</code><span class="badge ${
          status?.allowed ? 'ok' : 'danger'
        }">${status?.allowed ? 'Allowed' : 'Outside'}</span></div></section>
        <section class="widget"><div class="hint">Enforcement</div><strong style="font-size:18px">${
          status?.enforced ? 'Required' : 'Off'
        }</strong><div class="hint">${esc(status?.edition || 'community')} edition</div></section>
        <section class="widget"><div class="hint">Enrolled devices</div><strong style="font-size:18px">${devices.length}</strong><div class="hint">Seen by this server</div></section>
      </div>

      <section class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-tower-broadcast')} Tunnel policy</span><span class="badge ${
          sc.enforced ? 'ok' : ''
        }">${sc.enforced ? 'Enforced' : 'Optional'}</span></div>
        <div class="stack-3">
          <label class="check"><input type="checkbox" name="enforced" ${checked(sc.enforced)} ${
            enterprise ? '' : 'disabled'
          } /> <span><span class="strong small">Require SecureConnect for every session</span><span class="tiny dim" style="display:block">Blocks the API from addresses outside the list below. Loopback is always allowed. ${
            enterprise ? '' : 'Enterprise only.'
          }</span></span></label>
          <div class="field-row">
            <div class="field"><label class="label">Server host or domain</label><input class="input" name="serverHost" value="${esc(
              sc.serverHost || ''
            )}" placeholder="vpn.company.com" /></div>
            <div class="field" style="max-width:130px"><label class="label">Port</label><input class="input" type="number" min="1" max="65535" name="serverPort" value="${Number(
              sc.serverPort || 1194
            )}" /></div>
            <div class="field" style="max-width:130px"><label class="label">Protocol</label><select class="select" name="protocol"><option value="udp" ${
              sc.protocol !== 'tcp' ? 'selected' : ''
            }>UDP</option><option value="tcp" ${sc.protocol === 'tcp' ? 'selected' : ''}>TCP</option></select></div>
          </div>
          <div class="field"><label class="label">Enterprise addresses allowed through</label><textarea class="input" name="allowedIps" rows="3" placeholder="10.8.0.0/24&#10;203.0.113.0/28">${esc(
            (sc.allowedIps || []).join('\n')
          )}</textarea><span class="hint">One IP or CIDR per line. The VPN pool, office range or both. Loopback is implicit. Empty means loopback only while enforced.</span></div>
          <div class="field-row">
            <div class="field"><label class="label">Enrollment code</label><input class="input" name="enrollmentCode" value="${esc(
              sc.enrollmentCode || ''
            )}" placeholder="Give this to users once" /><span class="hint">SecureConnect exchanges it for a device token and the tunnel profile.</span></div>
            <div class="field"><label class="label">Installer download URL</label><input class="input" name="downloadUrl" value="${esc(
              sc.downloadUrl || ''
            )}" placeholder="https://…/CoolCloud-SecureConnect-Setup.exe" /><span class="hint">Shown on the IP NOT AUTHORIZED screen and in Advisor.</span></div>
          </div>
          <div class="field-row">
            <label class="check"><input type="checkbox" name="requirePin" ${checked(
              sc.requirePin !== false
            )} /> <span><span class="strong small">Ask for a PIN on every launch</span><span class="tiny dim" style="display:block">The PIN is set during setup and checked before the tunnel starts.</span></span></label>
            <label class="check"><input type="checkbox" name="autoConnect" ${checked(
              sc.autoConnect !== false
            )} /> <span><span class="strong small">Connect when the computer starts</span><span class="tiny dim" style="display:block">The client installs a per-user autostart entry.</span></span></label>
          </div>
        </div>
      </section>

      <section class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-file-shield')} OpenVPN profile</span><span class="badge">Optional</span></div>
        <div class="stack-3">
          <div class="field"><label class="label">Paste a complete .ovpn profile</label><textarea class="input" name="ovpnProfile" rows="6" placeholder="client&#10;dev tun&#10;remote vpn.company.com 1194&#10;…&#10;<ca>…</ca>">${esc(
            sc.ovpnProfile || ''
          )}</textarea><span class="hint">Embedded certificates make the tunnel work without a second file. When this is empty the server generates a minimal profile from the host, port and CA below.</span></div>
          <div class="field"><label class="label">CA certificate (PEM)</label><textarea class="input" name="caCert" rows="4" placeholder="-----BEGIN CERTIFICATE-----">${esc(
            sc.caCert || ''
          )}</textarea></div>
          <div class="field"><label class="label">Notes for users</label><textarea class="input" name="notes" rows="2" placeholder="Use your company email when SecureConnect asks who you are.">${esc(
            sc.notes || ''
          )}</textarea></div>
        </div>
      </section>

      <section class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-laptop')} Enrolled devices</span><span class="badge">${devices.length}</span></div>
        <div class="widget-body">
          ${
            devices.length
              ? `<div class="adv-list">${devices
                  .map(
                    (device) => `<div class="adv-list-row"><span class="dot"></span><span>${esc(device.name)}<span class="tiny dim" style="display:block">${esc(
                      device.ip || 'address hidden'
                    )}</span></span><span>${lastSeen(device.last_seen)}</span></div>`
                  )
                  .join('')}</div>`
              : '<p class="hint">No device has enrolled yet. Set an enrollment code, then open SecureConnect on a workstation.</p>'
          }
        </div>
      </section>

      <div class="row" style="justify-content:flex-end;gap:8px">
        <a class="btn ghost sm" href="/secureconnect/" target="_blank" rel="noopener">${icon('fa-solid fa-book')} Client docs</a>
        <button class="btn primary" type="submit">Save SecureConnect settings</button>
      </div>
    </form>`;

    panel.querySelector('#secureconnect-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.target;
      const lines = (value) =>
        String(value || '')
          .split(/[\n,]+/)
          .map((item) => item.trim())
          .filter(Boolean);
      try {
        await api('/api/admin/config', {
          method: 'PATCH',
          body: {
            security: {
              secureconnect: {
                enforced: form.enforced.checked,
                serverHost: form.serverHost.value.trim(),
                serverPort: Number(form.serverPort.value) || 1194,
                protocol: form.protocol.value,
                allowedIps: lines(form.allowedIps.value),
                enrollmentCode: form.enrollmentCode.value.trim(),
                requirePin: form.requirePin.checked,
                autoConnect: form.autoConnect.checked,
                downloadUrl: form.downloadUrl.value.trim(),
                ovpnProfile: form.ovpnProfile.value,
                caCert: form.caCert.value,
                notes: form.notes.value
              }
            }
          }
        });
        await load();
        toast('SecureConnect settings saved', 'ok');
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  async function renderDefender() {
    panel.innerHTML = `<div class="skeleton" style="height:280px"></div>`;
    let data;
    try {
      data = await api('/api/defender/status');
    } catch (err) {
      panel.innerHTML = `<div class="empty">${icon('fa-solid fa-triangle-exclamation')}<p>${esc(
        err.message || 'CC Defender is unavailable'
      )}</p></div>`;
      return;
    }
    const conf = data.config || {};
    const current = data.current || {};
    const result = current.result || {};
    const lookup = current.lookup || {};
    const active = (data.blocks || []).filter((block) => block.active);
    const checked = (value) => (value ? 'checked' : '');
    const when = (value) => (value ? fmtDate(value, { time: true }) : '—');
    const statusBadge = result.allowed
      ? `<span class="badge ok">${icon('fa-solid fa-check')} Allowed</span>`
      : `<span class="badge danger">${icon('fa-solid fa-ban')} Blocked</span>`;

    panel.innerHTML = `<div class="stack-4" style="max-width:1000px">
      <div class="note">${icon(
        'fa-solid fa-shield-virus'
      )}<span><strong>CC Defender</strong> checks every request — web, API and CLI — before it reaches an app. A bad address is redirected to a block page immediately; failed sign-ins counted here survive a server restart.</span></div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px">
        <section class="widget"><div class="hint">Protection</div><div class="row" style="gap:8px;align-items:center"><strong style="font-size:20px">${
          conf.enabled ? 'Active' : 'Off'
        }</strong><span class="badge ${
          conf.enabled ? 'ok' : ''
        }">${conf.enabled ? 'Enterprise layer' : 'Disabled'}</span></div></section>
        <section class="widget"><div class="hint">Your address</div><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><code>${esc(
          current.ip || '—'
        )}</code>${statusBadge}</div><div class="hint">${esc(lookup.city || '')}${
          lookup.city && lookup.country ? ', ' : ''
        }${esc(lookup.country || (lookup.private ? 'Local network' : ''))}</div></section>
        <section class="widget"><div class="hint">Failed sign-ins · 24h</div><strong style="font-size:20px">${Number(
          data.attemptCount || 0
        )}</strong><div class="hint">Across all addresses</div></section>
        <section class="widget"><div class="hint">Active lockouts</div><strong style="font-size:20px">${active.length}</strong><div class="hint">${
          (conf.blockedIps || []).length
        } permanently blocked · ${(conf.allowedIps || []).length} allowed</div></section>
      </div>

      <section class="widget">
        <div class="widget-head"><span class="widget-title">${icon(
          'fa-solid fa-location-crosshairs'
        )} Address intelligence</span><span class="badge">${lookup.lookup ? 'Found' : lookup.private ? 'Local' : 'No lookup'}</span></div>
        <div class="row wrap" style="gap:22px">
          <div><div class="hint">Country</div><strong>${esc(lookup.countryCode || '—')} ${esc(lookup.country || '')}</strong></div>
          <div><div class="hint">City / region</div><strong>${esc([lookup.city, lookup.region].filter(Boolean).join(', ') || '—')}</strong></div>
          <div><div class="hint">Network</div><strong>${esc(lookup.isp || '—')}</strong></div>
          <div><div class="hint">Checked</div><strong>${when(lookup.at)}</strong></div>
        </div>
        <div class="row" style="gap:8px;margin-top:14px;flex-wrap:wrap">
          <input class="input" id="defender-lookup-ip" placeholder="Look up an address" style="max-width:240px" />
          <button class="btn quiet sm" id="defender-lookup" type="button">${icon('fa-solid fa-magnifying-glass')} Look up</button>
          <span class="hint" id="defender-lookup-result">Every tab open also asks the server to check and enrich this address.</span>
        </div>
      </section>

      <form id="defender-form" class="stack-4">
        <section class="widget">
          <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-sliders')} Protection rules</span><span class="badge">${
            conf.enabled ? 'On' : 'Off'
          }</span></div>
          <div class="stack-3">
            <label class="check"><input type="checkbox" name="enabled" ${checked(conf.enabled)} /> <span><span class="strong small">Enable CC Defender</span><span class="tiny dim" style="display:block">Block disallowed addresses before any route, session or app runs.</span></span></label>
            <div class="field-row">
              <div class="field"><label class="label">Failed attempts before lockout</label><input class="input" type="number" min="1" max="50" name="maxAttempts" value="${Number(
                conf.maxAttempts || 5
              )}" /></div>
              <div class="field"><label class="label">Count attempts over (minutes)</label><input class="input" type="number" min="1" max="1440" name="windowMinutes" value="${Number(
                conf.windowMinutes || 15
              )}" /></div>
              <div class="field"><label class="label">Lockout length (minutes)</label><input class="input" type="number" min="1" max="43200" name="blockMinutes" value="${Number(
                conf.blockMinutes || 30
              )}" /></div>
            </div>
            <div class="field-row">
              <div class="field"><label class="label">Allowed addresses</label><textarea class="input" name="allowedIps" rows="4" placeholder="203.0.113.10&#10;10.0.0.0/8">${esc(
                (conf.allowedIps || []).join('\n')
              )}</textarea><span class="hint">One IP or CIDR per line. When set, everything else is refused.</span></div>
              <div class="field"><label class="label">Blocked addresses</label><textarea class="input" name="blockedIps" rows="4" placeholder="198.51.100.7&#10;192.0.2.0/24">${esc(
                (conf.blockedIps || []).join('\n')
              )}</textarea><span class="hint">Permanent denies. An allowed match wins over a deny.</span></div>
            </div>
            <div class="field-row">
              <div class="field"><label class="label">Blocked countries</label><input class="input" name="blockedCountries" value="${esc(
                (conf.blockedCountries || []).join(', ')
              )}" placeholder="RU, KP" /><span class="hint">Two-letter country codes, separated by commas.</span></div>
              <div class="field"><label class="label">Redirect</label><input class="input" name="redirect" value="${esc(
                conf.redirect || '/blocked'
              )}" /></div>
            </div>
            <div class="row wrap" style="gap:18px">
              <label class="check"><input type="checkbox" name="allowLoopback" ${checked(
                conf.allowLoopback
              )} /> <span class="small">Always allow localhost (needed by the local CLI)</span></label>
              <label class="check"><input type="checkbox" name="lookup" ${checked(
                conf.lookup
              )} /> <span class="small">Look up country and network per address</span></label>
              <label class="check"><input type="checkbox" name="protectCli" ${checked(
                conf.protectCli
              )} /> <span class="small">Apply the policy to the CLI and API</span></label>
            </div>
          </div>
        </section>
        <div class="row"><button class="btn primary" type="submit">${icon('fa-solid fa-floppy-disk')} Save Defender rules</button><span class="hint">Saving rules that would block this address is refused.</span></div>
      </form>

      <section class="widget">
        <div class="widget-head"><span class="widget-title">${icon(
          'fa-solid fa-ban'
        )} Locked and blocked addresses</span><span class="badge">${active.length} active</span></div>
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:12px">
          <input class="input" id="defender-block-ip" placeholder="Address to block" style="max-width:210px" />
          <input class="input" id="defender-block-minutes" type="number" min="1" max="43200" value="${
            conf.blockMinutes || 30
          }" style="max-width:120px" title="Minutes" />
          <input class="input" id="defender-block-reason" placeholder="Reason (optional)" style="max-width:240px" />
          <button class="btn danger sm" id="defender-block-add" type="button">${icon('fa-solid fa-ban')} Block now</button>
        </div>
        ${
          (data.blocks || []).length
            ? `<div class="table-wrap"><table class="table"><thead><tr><th>Address</th><th>State</th><th>Until</th><th>Reason</th><th></th></tr></thead><tbody>${data.blocks
                .map(
                  (block) => `<tr><td><code>${esc(block.ip)}</code></td><td><span class="badge ${
                    block.active ? 'danger' : ''
                  }">${block.active ? 'Locked' : 'Expired'}</span></td><td>${when(block.until)}</td><td>${esc(
                    block.reason || '—'
                  )}</td><td style="text-align:right">${
                    block.active
                      ? `<button class="btn ghost sm" data-unblock="${esc(block.ip)}" type="button">Unblock</button>`
                      : ''
                  }</td></tr>`
                )
                .join('')}</tbody></table></div>`
            : `<p class="hint" style="margin:0">No address is locked or blocked.</p>`
        }
      </section>

      <section class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-clock-rotate-left')} Defender log</span><span class="badge">Latest 60</span></div>
        ${
          (data.events || []).length
            ? `<div class="table-wrap"><table class="table"><thead><tr><th>When</th><th>Address</th><th>Event</th><th>Detail</th></tr></thead><tbody>${data.events
                .map(
                  (event) => `<tr><td>${when(event.at)}</td><td><code>${esc(event.ip)}</code></td><td><span class="badge">${esc(
                    event.kind
                  )}</span></td><td>${esc(event.detail || '—')}</td></tr>`
                )
                .join('')}</tbody></table></div>`
            : `<p class="hint" style="margin:0">Nothing has been blocked yet.</p>`
        }
        <p class="hint" style="margin:12px 0 0">Support: <a href="mailto:${esc(
          data.support || 'coolcloud.support@hatcat.me'
        )}">${esc(data.support || 'coolcloud.support@hatcat.me')}</a> · Enterprise: <a href="mailto:${esc(
          data.enterprise || 'coolcloud.getenterprise@hatcat.me'
        )}">${esc(data.enterprise || 'coolcloud.getenterprise@hatcat.me')}</a></p>
      </section>
    </div>`;

    const lines = (value) =>
      String(value || '')
        .split(/[\n,]+/)
        .map((item) => item.trim())
        .filter(Boolean);

    panel.querySelector('#defender-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.target;
      try {
        await api('/api/defender/config', {
          method: 'PATCH',
          body: {
            enabled: form.enabled.checked,
            allowLoopback: form.allowLoopback.checked,
            lookup: form.lookup.checked,
            protectCli: form.protectCli.checked,
            maxAttempts: Number(form.maxAttempts.value),
            windowMinutes: Number(form.windowMinutes.value),
            blockMinutes: Number(form.blockMinutes.value),
            blockedCountries: lines(form.blockedCountries.value),
            redirect: form.redirect.value,
            allowedIps: lines(form.allowedIps.value),
            blockedIps: lines(form.blockedIps.value)
          }
        });
        toast('CC Defender rules saved', 'ok');
        renderDefender();
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    panel.querySelector('#defender-block-add').addEventListener('click', async () => {
      const ip = panel.querySelector('#defender-block-ip').value.trim();
      if (!ip) return toast('Enter an address to block', 'error');
      try {
        await api('/api/defender/block', {
          method: 'POST',
          body: {
            ip,
            minutes: Number(panel.querySelector('#defender-block-minutes').value) || 30,
            reason: panel.querySelector('#defender-block-reason').value.trim() || 'blocked by an administrator'
          }
        });
        toast(`${ip} blocked`, 'ok');
        renderDefender();
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    panel.querySelectorAll('[data-unblock]').forEach((button) =>
      button.addEventListener('click', async () => {
        try {
          await api(`/api/defender/blocks/${encodeURIComponent(button.dataset.unblock)}`, { method: 'DELETE' });
          toast(`${button.dataset.unblock} unblocked`, 'ok');
          renderDefender();
        } catch (err) {
          toast(err.message, 'error');
        }
      })
    );

    panel.querySelector('#defender-lookup').addEventListener('click', async () => {
      const ip = panel.querySelector('#defender-lookup-ip').value.trim();
      if (!ip) return;
      const output = panel.querySelector('#defender-lookup-result');
      output.textContent = 'Looking up…';
      try {
        const info = (await api('/api/defender/lookup', { method: 'POST', body: { ip } })).lookup || {};
        output.textContent = info.lookup
          ? `${info.countryCode || ''} ${info.country || ''} · ${info.city || ''} · ${info.isp || ''}`.replace(/\s+/g, ' ').trim()
          : info.private
          ? 'That is a private or local address.'
          : `No data (${info.error || 'lookup failed'}).`;
      } catch (err) {
        output.textContent = err.message;
      }
    });
  }

  function renderConfig() {
    const cfg = overview.config;
    panel.innerHTML = `<form id="config-form" class="stack-4" style="max-width:760px">
      <div class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-building')} Organization</span></div>
        <div class="row" style="gap:10px">
          <div class="field grow"><label class="label">Organization name</label><input class="input" name="orgName" value="${esc(
            cfg.organization?.name || ''
          )}" placeholder="Acme Collective" /><span class="hint">Shown on the sign-in screen. Set during setup and editable here.</span></div>
          <div class="field grow"><label class="label">Domain (optional)</label><input class="input" name="orgDomain" value="${esc(
            cfg.organization?.domain || ''
          )}" placeholder="acme.example" /></div>
        </div>
      </div>

      <div class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-server')} Instance</span></div>
        <div class="stack-3">
          <div class="row" style="gap:10px">
            <div class="field grow"><label class="label">Server name</label><input class="input" name="name" value="${esc(cfg.name)}" /></div>
            <div class="field grow"><label class="label">Public URL</label><input class="input" name="publicUrl" value="${esc(
              cfg.publicUrl || ''
            )}" /><span class="hint">A domain, an https:// URL or a DDNS host. Guides: docs/DOMAIN-TLS-DDNS.txt</span></div>
          </div>
          <div class="row" style="gap:10px">
            <div class="field grow"><label class="label">Storage mode</label>
              <select class="select" name="storageMode">
                <option value="unlimited" ${cfg.storage.mode === 'unlimited' ? 'selected' : ''}>Unlimited</option>
                <option value="limited" ${cfg.storage.mode === 'limited' ? 'selected' : ''}>Limited</option>
              </select>
            </div>
            <div class="field grow"><label class="label">Total storage (GB)</label><input class="input" name="totalGb" type="number" min="1" value="${
              cfg.storage.totalGb || ''
            }" placeholder="Only for limited mode" /></div>
            <div class="field grow"><label class="label">Max accounts</label><input class="input" name="maxUsers" type="number" min="0" value="${
              cfg.limits.maxUsers || 0
            }" /><p class="hint">0 means unlimited.</p></div>
          </div>
        </div>
      </div>

      <div class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-cubes')} Features</span></div>
        <label class="check"><input type="checkbox" name="connect" ${cfg.features.connect ? 'checked' : ''} /> Connect — encrypted messaging and calls</label>
        <label class="check"><input type="checkbox" name="media" ${cfg.features.media ? 'checked' : ''} /> Media — photos and video library</label>
        <label class="check"><input type="checkbox" name="assistant" ${cfg.features.assistant ? 'checked' : ''} /> Assistant (beta) — bring your own key</label>
        <label class="check"><input type="checkbox" name="appstore" ${cfg.features.appstore ? 'checked' : ''} /> App store</label>
      </div>

      <div class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-file-word')} Editor & office</span></div>
        <div class="row" style="gap:10px">
          <div class="field grow"><label class="label">Office provider</label>
            <select class="select" name="officeProvider">
              <option value="none" ${cfg.editor.officeProvider === 'none' ? 'selected' : ''}>None (text editor only)</option>
              <option value="collabora" ${cfg.editor.officeProvider === 'collabora' ? 'selected' : ''}>Collabora Online</option>
              <option value="onlyoffice" ${cfg.editor.officeProvider === 'onlyoffice' ? 'selected' : ''}>OnlyOffice Docs</option>
              <option value="microsoft" ${cfg.editor.officeProvider === 'microsoft' ? 'selected' : ''}>Microsoft 365 online</option>
            </select>
          </div>
          <div class="field grow"><label class="label">Office server URL</label><input class="input" name="officeUrl" value="${esc(
            cfg.editor.officeUrl || ''
          )}" placeholder="http://localhost:9980" /></div>
        </div>
        <label class="check" style="margin-top:10px"><input type="checkbox" name="autoHost" ${
          cfg.editor.autoHost !== false ? 'checked' : ''
        } /> Host the office server on this machine — CoolCloud starts it when needed</label>
        <div class="row" style="margin-top:10px">
          <button class="btn quiet sm" type="button" id="provision">${icon('fa-brands fa-docker')} Start container</button>
          <button class="btn danger sm" type="button" id="office-delete">${icon('fa-solid fa-trash-can')} Delete office server</button>
          <span class="grow"></span>
          <span class="hint" id="office-status">Checking…</span>
        </div>
        <pre class="log-box hidden" id="provision-log" style="margin-top:10px"></pre>
      </div>

      <div class="row" style="justify-content:flex-end"><button class="btn primary" type="submit">Save configuration</button></div>
    </form>`;

    panel.querySelector('#provision').addEventListener('click', async () => {
      const form = panel.querySelector('#config-form');
      const provider = form.officeProvider.value;
      if (!['collabora', 'onlyoffice'].includes(provider)) return toast('Choose Collabora or OnlyOffice first', 'error');
      const logBox = panel.querySelector('#provision-log');
      logBox.classList.remove('hidden');
      logBox.textContent = 'Pulling the container image. This can take a few minutes…';
      try {
        const result = await api('/api/admin/office/provision', { method: 'POST', body: { provider } });
        logBox.textContent = result.output || (result.ok ? 'Container started.' : 'Provisioning failed.');
        if (result.ok) {
          toast('Office server started');
          form.officeUrl.value = result.url || '';
          load();
        } else {
          toast(result.needsDocker ? 'Docker is not installed' : 'Provisioning failed', 'error');
        }
      } catch (err) {
        logBox.textContent = err.message;
        toast(err.message, 'error');
      }
    });

    const statusEl = panel.querySelector('#office-status');
    const describe = (info) => {
      if (!info || info.provider === 'none') return 'No office server is hosted.';
      const state = info.ready ? 'running' : info.running ? 'starting' : 'stopped';
      return `${info.provider === 'collabora' ? 'Collabora Online' : info.provider} · ${state} · ${info.url || 'no URL'}`;
    };
    api('/api/admin/office')
      .then((info) => {
        statusEl.textContent = describe(info);
      })
      .catch(() => {
        statusEl.textContent = 'Status unavailable';
      });

    panel.querySelector('#office-delete').addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Delete the office server?',
        message:
          'The office container and its compose file are removed and office files go back to download-only. Your documents in Files are not touched.',
        confirmLabel: 'Delete'
      });
      if (!ok) return;
      const logBox = panel.querySelector('#provision-log');
      logBox.classList.remove('hidden');
      logBox.textContent = 'Stopping and removing the container…';
      try {
        const result = await api('/api/admin/office', { method: 'DELETE' });
        logBox.textContent = result.output || 'Office server deleted.';
        statusEl.textContent = 'No office server is hosted.';
        toast('Office server deleted');
        load();
      } catch (err) {
        logBox.textContent = err.message;
        toast(err.message, 'error');
      }
    });

    panel.querySelector('#config-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.target;
      try {
        await api('/api/admin/config', {
          method: 'PATCH',
          body: {
            name: form.name.value,
            publicUrl: form.publicUrl.value,
            organization: { name: form.orgName.value, domain: form.orgDomain.value },
            storage: {
              mode: form.storageMode.value,
              totalGb: form.totalGb.value ? Number(form.totalGb.value) : null
            },
            limits: { maxUsers: Number(form.maxUsers.value || 0) },
            features: {
              connect: form.connect.checked,
              media: form.media.checked,
              assistant: form.assistant.checked,
              appstore: form.appstore.checked
            },
            editor: {
              officeProvider: form.officeProvider.value,
              officeUrl: form.officeUrl.value,
              autoHost: form.autoHost.checked
            }
          }
        });
        toast('Configuration saved');
        await refreshSession();
        load();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  /* ---------------------------------- logs -------------------------------- */
  function renderBackup() {
    panel.innerHTML = `<div class="stack-4">
      <div class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-database')} Server backup</span><span class="badge">${fmtBytes(overview.storage.dbSize)} database</span></div>
        <p class="small dim">One ZIP with the SQLite database and every stored file. Keep it somewhere outside this machine. Downloads are audit-logged.</p>
        <div class="row" style="margin-top:12px"><a class="btn primary sm" href="/api/admin/backup" download>${icon('fa-solid fa-download')} Download backup</a><span class="hint">Large instances can take a minute to assemble.</span></div>
      </div>
      <div class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-hard-drive')} Storage by account</span></div>
        <div id="storage-usage"><div class="skeleton" style="height:120px"></div></div>
      </div>
    </div>`;
    api('/api/admin/storage')
      .then((data) => {
        const rows = data.users || [];
        const total = rows.reduce((sum, row) => sum + (Number(row.used) || 0), 0);
        panel.querySelector('#storage-usage').innerHTML = `<div class="small dim" style="margin-bottom:8px">${fmtBytes(total)} used across ${rows.length} account${rows.length === 1 ? '' : 's'}.</div>
          <div class="stack-2">${rows
            .sort((a, b) => (Number(b.used) || 0) - (Number(a.used) || 0))
            .map((row) => {
              const bytes = Number(row.used) || 0;
              const quota = row.quotaMb ? row.quotaMb * 1024 * 1024 : 0;
              const percent = quota ? Math.min(100, Math.round((bytes / quota) * 100)) : 0;
              return `<div class="storage-row"><div class="spread"><span class="small strong">${esc(row.name || row.username)}</span><span class="tiny dim">${fmtBytes(bytes)}${quota ? ` of ${fmtBytes(quota)}` : ''}</span></div>
                ${quota ? `<div class="progress"><span style="width:${percent}%"></span></div>` : ''}</div>`;
            })
            .join('') || '<p class="hint">No accounts yet.</p>'}</div>`;
      })
      .catch((err) => {
        panel.querySelector('#storage-usage').innerHTML = `<p class="hint">${esc(err.message)}</p>`;
      });
  }

  function renderAudit() {
    panel.innerHTML = `<div class="stack-3">
      <form class="row" id="audit-filters" style="gap:8px">
        <input class="input" name="action" placeholder="Filter action (login, file, backup…)" style="max-width:260px" />
        <input class="input" name="actor" placeholder="User id or detail" style="max-width:220px" />
        <button class="btn quiet sm" type="submit">${icon('fa-solid fa-filter')} Filter</button>
        <span class="grow"></span><button class="btn ghost sm" type="reset" id="audit-reset">Clear</button>
      </form>
      <div class="file-table" style="overflow:auto"><table class="table">
        <thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Detail</th><th>IP</th></tr></thead>
        <tbody id="audit-body"><tr><td colspan="5"><div class="skeleton" style="height:80px"></div></td></tr></tbody>
      </table></div>
    </div>`;
    const body = panel.querySelector('#audit-body');
    const fetchAudit = async () => {
      const form = panel.querySelector('#audit-filters');
      const params = new URLSearchParams({ limit: '250' });
      if (form.action.value.trim()) params.set('action', form.action.value.trim());
      if (form.actor.value.trim()) params.set('actor', form.actor.value.trim());
      try {
        const data = await api(`/api/admin/audit?${params}`);
        body.innerHTML = data.items.length
          ? data.items
              .map(
                (item) => `<tr><td class="small dim">${fmtDate(item.createdAt, { time: true })}</td>
                  <td class="mono small">${item.actorId || '—'}</td><td><span class="badge">${esc(item.action)}</span></td>
                  <td class="small">${esc(item.detail || '')}</td><td class="mono tiny dim">${esc(item.ip || '')}</td></tr>`
              )
              .join('')
          : '<tr><td colspan="5"><p class="hint">No matching activity.</p></td></tr>';
      } catch (err) {
        body.innerHTML = `<tr><td colspan="5"><p class="hint">${esc(err.message)}</p></td></tr>`;
      }
    };
    panel.querySelector('#audit-filters').addEventListener('submit', (event) => {
      event.preventDefault();
      fetchAudit();
    });
    panel.querySelector('#audit-reset').addEventListener('click', () => setTimeout(fetchAudit, 0));
    fetchAudit();
  }

  function renderLogs() {
    panel.innerHTML = `<div class="stack-3">
      <div class="row">
        <div class="segmented" id="log-picker">
          <button data-file="error" aria-selected="true">Errors</button>
          <button data-file="access" aria-selected="false">Access</button>
        </div>
        <span class="grow"></span>
        <button class="btn quiet sm" id="reload-logs">${icon('fa-solid fa-rotate')} Refresh</button>
      </div>
      <pre class="log-box" id="log-text" style="max-height:520px">Loading…</pre>
    </div>`;
    let file = 'error';
    const box = panel.querySelector('#log-text');
    const fetchLogs = async () => {
      try {
        const data = await api(`/api/admin/logs?file=${file}&lines=400`);
        box.textContent = data.text || 'Nothing logged yet.';
      } catch (err) {
        box.textContent = err.message;
      }
    };
    panel.querySelector('#log-picker').addEventListener('click', (event) => {
      const button = event.target.closest('[data-file]');
      if (!button) return;
      file = button.dataset.file;
      panel.querySelectorAll('[data-file]').forEach((node) => node.setAttribute('aria-selected', node === button ? 'true' : 'false'));
      fetchLogs();
    });
    panel.querySelector('#reload-logs').addEventListener('click', fetchLogs);
    fetchLogs();
  }

  load();
}
