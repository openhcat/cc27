import {
  ACCENT_CHOICES,
  api,
  applyTheme,
  applyUserPrefs,
  esc,
  fmtDate,
  icon,
  initials,
  notificationPrefs,
  openModal,
  playSound,
  readTheme,
  requestDesktopNotifications,
  SOUNDS,
  state,
  toast,
  WALLPAPERS,
  defaultWallpaperId,
  wallpaperFileData,
  wallpaperLocked
} from '../core.js';
import { applySidebarPrefs, openTab } from '../shell.js';
import { addSecurityKey, securityKeysAvailable } from '../webauthn.js';

export default function mount(root, ctx) {
  const user = state.user;
  const defaultPaperId = defaultWallpaperId();
  const defaultPaperName = WALLPAPERS.find((paper) => paper.id === defaultPaperId)?.name || 'Edition wallpaper';
  const storedPaper = user.prefs?.wallpaper;
  const locked = wallpaperLocked();
  const chosenPaper = locked
    ? '__admin'
    : storedPaper === undefined || storedPaper === 'forest'
      ? defaultPaperId
      : storedPaper;
  const weather = user.prefs?.weather || {};

  root.innerHTML = `<div class="page">
    <header class="page-head">
      <div>
        <h1 class="page-title">Me</h1>
        <p class="page-sub">Your profile and how CoolCloud looks for you.</p>
      </div>
      <div class="page-actions">
        <button class="btn quiet sm" id="me-signout" title="Sign out of this browser">${icon(
          'fa-solid fa-arrow-right-from-bracket'
        )} Sign out</button>
      </div>
    </header>

    <div class="profile-grid">
      <section class="widget" style="gap:16px">
        <div class="row" style="gap:14px">
          <span class="avatar xl">${esc(initials(user.name || user.username))}</span>
          <div class="grow" style="min-width:0">
            <h2 style="font-size:18px">${esc(user.name || user.username)}</h2>
            <p class="small dim">@${esc(user.username)}</p>
            <span class="badge accent" style="margin-top:6px">${user.role === 'admin' ? 'Administrator' : 'Member'}</span>
          </div>
        </div>
        <div class="kv-list">
          <div class="kv"><span class="k">Email</span><span class="v">${esc(user.email || '—')}</span></div>
          <div class="kv"><span class="k">Joined</span><span class="v">${fmtDate(user.createdAt)}</span></div>
          <div class="kv"><span class="k">Server</span><span class="v">${esc(state.server?.name || 'CoolCloud')}</span></div>
          <div class="kv"><span class="k">Storage</span><span class="v">${
            state.server?.storage?.mode === 'unlimited'
              ? 'Unlimited'
              : `${esc(String(state.server?.storage?.totalGb || '—'))} GB`
          }</span></div>
        </div>
        ${user.role === 'admin' ? `<button class="btn sm" id="to-admin">${icon('fa-solid fa-sliders')} Open admin</button>` : ''}
      </section>

      <div class="stack-4">
        <section class="widget">
          <div class="widget-head"><span class="widget-title">${icon('fa-regular fa-user')} Profile</span></div>
          <form id="profile-form" class="stack-3">
            <div class="field"><label class="label">Display name</label><input class="input" name="name" value="${esc(user.name || '')}" /></div>
            <div class="field"><label class="label">Email</label><input class="input" type="email" name="email" value="${esc(user.email || '')}" /></div>
            <div class="row" style="justify-content:flex-end"><button class="btn primary sm" type="submit">Save profile</button></div>
          </form>
        </section>

        <section class="widget">
          <div class="widget-head"><span class="widget-title">${icon('fa-regular fa-sun')} Appearance</span></div>
          <div class="pref-row">
            <div><div class="pref-label">Theme</div><div class="pref-hint">Applies to this browser only.</div></div>
            <div class="segmented" id="theme-picker">
              <button data-theme="light" aria-selected="${readTheme() === 'light'}">Light</button>
              <button data-theme="dark" aria-selected="${readTheme() === 'dark'}">Dark</button>
            </div>
          </div>
          <div class="pref-row">
            <div><div class="pref-label">Weather on your dashboard</div><div class="pref-hint" id="weather-hint">${weather.lat ? esc(weather.label || 'Location set') : 'No location set'}</div></div>
            <div class="row-tight">
              <button class="btn sm" id="locate">${icon('fa-solid fa-location-dot')} Use my location</button>
            </div>
          </div>
          <div class="row" style="gap:8px;margin-top:6px">
            <input class="input" id="weather-label" placeholder="Label (Home)" value="${esc(weather.label || '')}" style="max-width:150px" />
            <input class="input" id="weather-lat" placeholder="Latitude" value="${esc(weather.lat ?? '')}" style="max-width:120px" />
            <input class="input" id="weather-lon" placeholder="Longitude" value="${esc(weather.lon ?? '')}" style="max-width:120px" />
            <button class="btn quiet sm" id="save-weather">Save</button>
          </div>
          <div class="pref-row" style="margin-top:12px;border-top:1px solid var(--border);padding-top:12px">
            <div><div class="pref-label">Background</div><div class="pref-hint" id="wallpaper-hint">${
              locked ? 'Set by your administrator' : user.prefs?.wallpaper ? 'Wallpaper selected' : defaultPaperName
            }</div></div>
            <div class="row-tight">
              <input type="color" id="wallpaper-color" class="wallpaper-color" value="${esc(
                user.prefs?.wallpaperColor || '#dfeaf7'
              )}" title="Background colour" aria-label="Background colour" ${locked ? 'disabled' : ''} />
              <button class="btn ghost sm" id="wallpaper-reset" ${locked ? 'disabled' : ''}>${icon('fa-solid fa-rotate-left')} Reset</button>
            </div>
          </div>
          <div class="wallpaper-grid" id="wallpaper-grid">
            ${
              locked
                ? `<div class="note wallpaper-managed">${icon(
                    'fa-solid fa-lock'
                  )} Your administrator has set the background for this workspace.</div>`
                : ''
            }
            ${WALLPAPERS.map((paper) => `<button class="wallpaper-chip ${
                  chosenPaper === paper.id ? 'active' : ''
                }" data-wallpaper="${paper.id}" style="--wp:url('${paper.src}')" ${locked ? 'disabled' : ''}>
                  <span class="wallpaper-thumb"></span><span class="wallpaper-name">${esc(paper.name)}</span>
                </button>`).join('')}
            <button class="wallpaper-chip ${chosenPaper === '' ? 'active' : ''}" data-wallpaper="none" style="--wp:linear-gradient(135deg, var(--surface-secondary), var(--surface-tertiary))" ${locked ? 'disabled' : ''}>
              <span class="wallpaper-thumb"></span><span class="wallpaper-name">Plain paper</span>
            </button>
          </div>
          <div class="wallpaper-foot">
            <span>Edition artwork made for CoolCloud.</span>
            ${
              state.server?.edition === 'enterprise'
                ? `<span class="wallpaper-custom"><input type="file" id="wallpaper-file" accept="image/png,image/jpeg,image/webp" hidden /><button class="side-link" id="wallpaper-pick" ${locked ? 'disabled' : ''}>${icon(
                    'fa-regular fa-image'
                  )} Upload your own</button><button class="side-link" id="wallpaper-clear" ${locked ? 'disabled' : ''}>${icon(
                    'fa-solid fa-xmark'
                  )} Clear</button></span>`
                : `<span class="wallpaper-locked">${icon(
                    'fa-solid fa-lock'
                  )} Custom image wallpapers are an Enterprise feature.</span>`
            }
          </div>
        </section>

        <section class="widget">
          <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-sliders')} Density &amp; accent</span></div>
          <div class="pref-row">
            <div><div class="pref-label">Layout density</div><div class="pref-hint">Compact fits more rows on screen.</div></div>
            <div class="segmented" id="density-picker">
              <button data-density="compact" aria-selected="${user.prefs?.density !== 'cozy'}">Compact</button>
              <button data-density="cozy" aria-selected="${user.prefs?.density === 'cozy'}">Cozy</button>
            </div>
          </div>
          <div class="pref-row">
            <div><div class="pref-label">Text size</div><div class="pref-hint">Scales the whole interface.</div></div>
            <div class="segmented" id="scale-picker">
              <button data-scale="small" aria-selected="${user.prefs?.textScale === 'small'}">S</button>
              <button data-scale="normal" aria-selected="${!user.prefs?.textScale || user.prefs.textScale === 'normal'}">M</button>
              <button data-scale="large" aria-selected="${user.prefs?.textScale === 'large'}">L</button>
            </div>
          </div>
          <div class="pref-row">
            <div><div class="pref-label">Personal accent</div><div class="pref-hint">Overrides the instance accent for you only.</div></div>
            <div class="row-tight">
              <button class="btn ghost sm" id="accent-reset" title="Use the instance accent">${icon('fa-solid fa-rotate-left')}</button>
            </div>
          </div>
          <div class="row-tight" id="accent-picker" style="flex-wrap:wrap">
            ${ACCENT_CHOICES.map(
              (hex) => `<button class="swatch" data-accent="${hex}" style="--sw:${hex}" aria-label="Accent ${hex}" ${
                user.prefs?.accent === hex ? 'aria-pressed="true"' : ''
              }></button>`
            ).join('')}
            <label class="swatch custom" title="Custom colour">
              <input type="color" id="accent-custom" value="${esc(user.prefs?.accent || '#0b5fb0')}" />
              ${icon('fa-solid fa-plus')}
            </label>
          </div>
          <label class="check" style="margin-top:4px"><input type="checkbox" id="reduce-motion" ${user.prefs?.reduceMotion ? 'checked' : ''} />
            <span><span class="strong small">Reduce motion</span><span class="tiny dim" style="display:block">Turns off transitions and animations.</span></span></label>
        </section>

        <section class="widget">
          <div class="widget-head"><span class="widget-title">${icon('fa-regular fa-bell')} Notifications</span>
            <button class="btn ghost sm" id="test-sound">${icon('fa-solid fa-volume-high')} Test</button></div>
          <div class="pref-row">
            <div><div class="pref-label">Alert sound</div><div class="pref-hint">Invites, calls and activity.</div></div>
            <select class="select" id="sound-pick" style="width:150px">
              ${SOUNDS.map(
                (sound) => `<option value="${sound.id}" ${notificationPrefs(user).sound === sound.id ? 'selected' : ''}>${esc(sound.label)}</option>`
              ).join('')}
            </select>
          </div>
          <div class="pref-row">
            <div><div class="pref-label">Message sound</div><div class="pref-hint">New Connect and WhatsApp messages.</div></div>
            <select class="select" id="message-sound" style="width:150px">
              ${SOUNDS.filter((sound) => sound.id !== 'ring')
                .map(
                  (sound) =>
                    `<option value="${sound.id}" ${notificationPrefs(user).messageSound === sound.id ? 'selected' : ''}>${esc(sound.label)}</option>`
                )
                .join('')}
            </select>
          </div>
          <label class="check"><input type="checkbox" id="desktop-notes" ${notificationPrefs(user).desktop ? 'checked' : ''} />
            <span><span class="strong small">Desktop notifications</span><span class="tiny dim" style="display:block">Show the browser notification when this window is in the background.</span></span></label>
          <label class="check"><input type="checkbox" id="preview-notes" ${notificationPrefs(user).preview ? 'checked' : ''} />
            <span><span class="strong small">Show a message preview</span><span class="tiny dim" style="display:block">Off keeps only the sender and channel in alerts.</span></span></label>
          <p class="hint">Calls ring with their own sound and a red toast until you open them.</p>
        </section>

        <section class="widget">
          <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-table-columns')} Sidebar &amp; edition</span></div>
          <div class="stack-3">
            <label class="check"><input type="checkbox" data-sidebar-pref="railDefault" ${user.prefs?.railDefault === false ? '' : 'checked'} />
              <span><span class="strong small">Keep the sidebar minimized</span><span class="tiny dim" style="display:block">It opens while you hover, and you can pin it open from the top bar.</span></span></label>
            <label class="check"><input type="checkbox" data-sidebar-pref="railHover" ${user.prefs?.railHover === false ? '' : 'checked'} />
              <span><span class="strong small">Expand on hover</span><span class="tiny dim" style="display:block">Show labels and the edition badge when the pointer is over the sidebar.</span></span></label>
            <label class="check"><input type="checkbox" data-sidebar-pref="editionBadge" ${user.prefs?.editionBadge === false ? '' : 'checked'} />
              <span><span class="strong small">Show the Community/Enterprise badge</span><span class="tiny dim" style="display:block">Links to the Enterprise page for more apps.</span></span></label>
          </div>
        </section>

        <section class="widget">
          <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-lock')} Password</span></div>
          <form id="password-form" class="stack-3">
            <div class="field"><label class="label">Current password</label><input class="input" type="password" name="current" required autocomplete="current-password" /></div>
            <div class="field"><label class="label">New password</label><input class="input" type="password" name="next" required minlength="8" autocomplete="new-password" /></div>
            <div class="row" style="justify-content:flex-end"><button class="btn primary sm" type="submit">Change password</button></div>
          </form>
        </section>

        <section class="widget">
          <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-shield-halved')} Two-factor authentication</span><span class="badge" id="totp-badge">Checking…</span></div>
          <p class="small dim" id="totp-copy">Add a second step to sign-in with an authenticator app.</p>
          <div class="row" style="margin-top:10px"><button class="btn sm" id="totp-action">${icon('fa-solid fa-key')} Set up 2FA</button></div>
        </section>

        <section class="widget">
          <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-key')} Security keys</span><span class="badge" id="keys-badge">—</span></div>
          <p class="small dim">Use a hardware key or platform passkey as a phishing-resistant sign-in method.</p>
          <div id="security-keys" class="stack-2" style="margin-top:8px"><p class="hint">Checking registered keys…</p></div>
          <div class="row" style="margin-top:8px"><button class="btn sm" id="add-security-key">${icon('fa-solid fa-plus')} Add a security key</button></div>
        </section>

        <section class="widget">
          <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-display')} Active sessions</span></div>
          <div id="session-list" class="stack-2"><div class="skeleton" style="height:38px"></div></div>
        </section>
      </div>
    </div>
  </div>`;

  root.querySelector('#to-admin')?.addEventListener('click', () => openTab('admin'));
  root.querySelector('#me-signout')?.addEventListener('click', async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch {
      /* the cookie may already be gone */
    }
    location.reload();
  });

  root.querySelectorAll('[data-sidebar-pref]').forEach((input) =>
    input.addEventListener('change', async () => {
      const prefs = {};
      root.querySelectorAll('[data-sidebar-pref]').forEach((node) => {
        prefs[node.dataset.sidebarPref] = node.checked;
      });
      try {
        const result = await api('/api/me', { method: 'PATCH', body: { prefs } });
        state.user = result.user;
        ctx.user = result.user;
        applySidebarPrefs();
        toast('Sidebar preference saved');
      } catch (err) {
        toast(err.message, 'error');
      }
    })
  );
  let security = null;

  root.querySelector('#profile-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    try {
      const result = await api('/api/me', { method: 'PATCH', body: { name: data.get('name'), email: data.get('email') } });
      state.user = result.user;
      ctx.user = result.user;
      toast('Profile saved');
      document.querySelector('.side-user-name').textContent = result.user.name || result.user.username;
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  async function savePrefs(prefs, message = 'Preference saved') {
    try {
      const result = await api('/api/me', { method: 'PATCH', body: { prefs } });
      state.user = result.user;
      ctx.user = result.user;
      applyUserPrefs(result.user);
      applySidebarPrefs();
      if (message) toast(message);
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  root.querySelector('#density-picker').addEventListener('click', (event) => {
    const button = event.target.closest('[data-density]');
    if (!button) return;
    root.querySelectorAll('[data-density]').forEach((node) => node.setAttribute('aria-selected', String(node === button)));
    savePrefs({ density: button.dataset.density });
  });

  root.querySelector('#scale-picker').addEventListener('click', (event) => {
    const button = event.target.closest('[data-scale]');
    if (!button) return;
    root.querySelectorAll('[data-scale]').forEach((node) => node.setAttribute('aria-selected', String(node === button)));
    savePrefs({ textScale: button.dataset.scale });
  });

  root.querySelector('#accent-picker').addEventListener('click', (event) => {
    const button = event.target.closest('[data-accent]');
    if (!button) return;
    root.querySelectorAll('[data-accent]').forEach((node) => node.setAttribute('aria-pressed', String(node === button)));
    savePrefs({ accent: button.dataset.accent }, 'Accent updated');
  });

  root.querySelector('#accent-custom').addEventListener('change', (event) => {
    savePrefs({ accent: event.target.value }, 'Accent updated');
  });

  root.querySelector('#accent-reset').addEventListener('click', () => {
    root.querySelectorAll('[data-accent]').forEach((node) => node.setAttribute('aria-pressed', 'false'));
    savePrefs({ accent: '' }, 'Back to the instance accent');
  });

  root.querySelector('#reduce-motion').addEventListener('change', (event) => {
    savePrefs({ reduceMotion: event.target.checked });
  });

  root.querySelector('#sound-pick').addEventListener('change', (event) => {
    savePrefs({ notifications: { ...notificationPrefs(user), sound: event.target.value } }, 'Sound updated');
    playSound(event.target.value);
  });

  root.querySelector('#message-sound').addEventListener('change', (event) => {
    savePrefs({ notifications: { ...notificationPrefs(user), messageSound: event.target.value } }, 'Message sound updated');
    playSound(event.target.value);
  });

  root.querySelector('#desktop-notes').addEventListener('change', async (event) => {
    if (event.target.checked) {
      const permission = await requestDesktopNotifications();
      if (permission !== 'granted') {
        event.target.checked = false;
        toast('The browser blocked notifications for this site', 'error');
        return;
      }
    }
    savePrefs({ notifications: { ...notificationPrefs(user), desktop: event.target.checked } }, 'Desktop alerts updated');
  });

  root.querySelector('#preview-notes').addEventListener('change', (event) => {
    savePrefs({ notifications: { ...notificationPrefs(user), preview: event.target.checked } }, 'Preview preference saved');
  });

  root.querySelector('#test-sound').addEventListener('click', () => {
    playSound(root.querySelector('#sound-pick').value);
  });

  root.querySelector('#theme-picker').addEventListener('click', (event) => {
    const button = event.target.closest('[data-theme]');
    if (!button) return;
    applyTheme(button.dataset.theme);
    root.querySelectorAll('[data-theme]').forEach((node) => node.setAttribute('aria-selected', node === button ? 'true' : 'false'));
    const toggle = document.querySelector('[data-theme-toggle]');
    if (toggle) toggle.innerHTML = icon(button.dataset.theme === 'dark' ? 'fa-regular fa-sun' : 'fa-regular fa-moon');
  });

  root.querySelector('#locate').addEventListener('click', () => {
    if (!navigator.geolocation) return toast('Geolocation is not available here', 'error');
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        await saveWeather({
          lat: Number(position.coords.latitude.toFixed(3)),
          lon: Number(position.coords.longitude.toFixed(3)),
          label: 'Current location'
        });
      },
      () => toast('Could not read your location. Enter coordinates instead.', 'error')
    );
  });

  root.querySelector('#save-weather').addEventListener('click', () => {
    const lat = Number(root.querySelector('#weather-lat').value);
    const lon = Number(root.querySelector('#weather-lon').value);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return toast('Enter valid coordinates', 'error');
    saveWeather({ lat, lon, label: root.querySelector('#weather-label').value || 'Local' });
  });

  async function saveWeather(payload) {
    try {
      const result = await api('/api/me', { method: 'PATCH', body: { prefs: { weather: payload } } });
      state.user = result.user;
      ctx.user = result.user;
      const hint = root.querySelector('#weather-hint');
      if (hint) hint.textContent = payload.lat ? (payload.label || 'Location set') : 'No location set';
      toast('Weather location saved');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  root.querySelector('#password-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    try {
      await api('/api/auth/password', { method: 'POST', body: { current: data.get('current'), next: data.get('next') } });
      event.target.reset();
      toast('Password changed');
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  root.querySelector('#wallpaper-grid').addEventListener('click', (event) => {
    const button = event.target.closest('[data-wallpaper]');
    if (!button) return;
    const value = button.dataset.wallpaper === 'none' ? '' : button.dataset.wallpaper;
    root.querySelectorAll('[data-wallpaper]').forEach((node) => node.classList.toggle('active', node === button));
    const hint = root.querySelector('#wallpaper-hint');
    if (hint) hint.textContent = button.dataset.wallpaper === 'none' ? 'Plain paper' : button.querySelector('.wallpaper-name').textContent;
    savePrefs({ wallpaper: value }, 'Wallpaper updated');
  });

  root.querySelector('#wallpaper-color').addEventListener('input', (event) => {
    document.documentElement.style.setProperty('--cc-wallpaper-color', event.target.value);
  });
  root.querySelector('#wallpaper-color').addEventListener('change', (event) => {
    savePrefs({ wallpaperColor: event.target.value }, 'Background colour saved');
  });
  root.querySelector('#wallpaper-reset').addEventListener('click', () => {
    savePrefs({ wallpaper: defaultPaperId, wallpaperColor: '' }, 'Background reset');
    root.querySelectorAll('[data-wallpaper]').forEach((node) => node.classList.toggle('active', node.dataset.wallpaper === defaultPaperId));
    const hint = root.querySelector('#wallpaper-hint');
    if (hint) hint.textContent = defaultPaperName;
  });

  root.querySelector('#wallpaper-pick')?.addEventListener('click', () => root.querySelector('#wallpaper-file')?.click());
  root.querySelector('#wallpaper-file')?.addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const data = await wallpaperFileData(file);
      root.querySelectorAll('[data-wallpaper]').forEach((node) => node.classList.remove('active'));
      savePrefs({ wallpaper: data }, 'Custom wallpaper saved');
      const hint = root.querySelector('#wallpaper-hint');
      if (hint) hint.textContent = 'Custom image';
    } catch (err) {
      toast(err.message, 'error');
    }
    event.target.value = '';
  });
  root.querySelector('#wallpaper-clear')?.addEventListener('click', () => {
    savePrefs({ wallpaper: '' }, 'Wallpaper cleared');
  });

  async function loadSecurityKeys() {
    const list = root.querySelector('#security-keys');
    const badge = root.querySelector('#keys-badge');
    if (!securityKeysAvailable()) {
      badge.textContent = 'Unsupported';
      list.innerHTML = '<p class="hint">This browser does not support WebAuthn security keys.</p>';
      root.querySelector('#add-security-key').disabled = true;
      return;
    }
    try {
      const data = await api('/api/security/keys');
      const keys = data.keys || [];
      badge.textContent = keys.length ? String(keys.length) : 'None';
      badge.classList.toggle('ok', keys.length > 0);
      list.innerHTML = keys.length
        ? keys
            .map(
              (key) => `<div class="session-row"><div class="grow"><div class="session-label">${esc(key.name)}</div><div class="tiny dim">Added ${fmtDate(
                key.createdAt
              )}${key.lastUsed ? ` · last used ${fmtDate(key.lastUsed)}` : ''}</div></div><button class="btn ghost sm" data-remove-key="${esc(
                key.id
              )}">Remove</button></div>`
            )
            .join('')
        : '<p class="hint">No security keys registered yet.</p>';
      list.querySelectorAll('[data-remove-key]').forEach((button) => {
        button.addEventListener('click', async () => {
          try {
            await api(`/api/security/keys/${encodeURIComponent(button.dataset.removeKey)}`, { method: 'DELETE' });
            toast('Security key removed');
            loadSecurityKeys();
          } catch (err) {
            toast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      badge.textContent = 'Unavailable';
      list.innerHTML = `<p class="hint">${esc(err.message)}</p>`;
    }
  }

  root.querySelector('#add-security-key').addEventListener('click', async () => {
    const button = root.querySelector('#add-security-key');
    button.disabled = true;
    try {
      await addSecurityKey(`Security key · ${new Date().toLocaleDateString()}`);
      toast('Security key added');
      loadSecurityKeys();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      button.disabled = false;
    }
  });

  async function loadSecurity() {
    try {
      security = await api('/api/security');
      const enabled = security.totp.enabled;
      root.querySelector('#totp-badge').textContent = enabled ? 'On' : 'Off';
      root.querySelector('#totp-badge').classList.toggle('ok', enabled);
      root.querySelector('#totp-copy').textContent = enabled
        ? 'Sign-in requires a 6-digit code from your authenticator app.'
        : 'Add a second step to sign-in with an authenticator app.';
      root.querySelector('#totp-action').innerHTML = enabled
        ? `${icon('fa-solid fa-shield')} Turn off 2FA`
        : `${icon('fa-solid fa-key')} Set up 2FA`;
      const sessions = security.sessions || [];
      root.querySelector('#session-list').innerHTML = sessions.length
        ? sessions
            .map(
              (session) => `<div class="session-row">
                <div class="grow"><div class="session-label">${esc(session.label || 'Browser')}${session.current ? ' <span class="badge ok">This device</span>' : ''}</div>
                <div class="tiny dim">${esc(session.ip || 'Unknown address')} · ${fmtDate(session.createdAt, { time: true })}</div></div>
                ${session.current ? '' : `<button class="btn ghost sm" data-revoke="${esc(session.id)}">Sign out</button>`}
              </div>`
            )
            .join('')
        : '<p class="hint">No active sessions.</p>';
      root.querySelectorAll('[data-revoke]').forEach((node) => {
        node.addEventListener('click', async () => {
          try {
            await api(`/api/security/sessions/${node.dataset.revoke}`, { method: 'DELETE' });
            toast('Session signed out');
            loadSecurity();
          } catch (err) {
            toast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      root.querySelector('#totp-badge').textContent = 'Unavailable';
      root.querySelector('#session-list').innerHTML = `<p class="hint">${esc(err.message)}</p>`;
    }
  }

  root.querySelector('#totp-action').addEventListener('click', () => {
    if (security?.totp?.enabled) {
      openModal({
        title: 'Turn off two-factor authentication',
        body: `<div class="stack-3">
          <div class="field"><label class="label">Password</label><input class="input" type="password" id="totp-password" autocomplete="current-password" /></div>
          <div class="field"><label class="label">Authenticator or backup code</label><input class="input" id="totp-code" inputmode="numeric" autocomplete="one-time-code" placeholder="123456" /></div>
        </div>`,
        actions: [
          { label: 'Cancel', kind: 'ghost' },
          {
            label: 'Turn off',
            kind: 'danger',
            onClick: async ({ dialog }) => {
              try {
                await api('/api/security/totp/disable', {
                  method: 'POST',
                  body: { password: dialog.querySelector('#totp-password').value, code: dialog.querySelector('#totp-code').value }
                });
                toast('Two-factor authentication is off');
                loadSecurity();
              } catch (err) {
                toast(err.message, 'error');
                return false;
              }
            }
          }
        ]
      });
      return;
    }
    openModal({
      title: 'Set up two-factor authentication',
      sub: 'Confirm your password, then scan the secret with your authenticator app.',
      body: `<div class="field"><label class="label">Current password</label><input class="input" type="password" id="totp-password" autocomplete="current-password" /></div>`,
      actions: [
        { label: 'Cancel', kind: 'ghost' },
        {
          label: 'Continue',
          kind: 'primary',
          onClick: async ({ dialog }) => {
            try {
              const setup = await api('/api/security/totp/setup', {
                method: 'POST',
                body: { password: dialog.querySelector('#totp-password').value }
              });
              showTotpSetup(setup);
            } catch (err) {
              toast(err.message, 'error');
              return false;
            }
          }
        }
      ]
    });
  });

  function showTotpSetup(setup) {
    openModal({
      title: 'Verify your authenticator',
      sub: 'Store the backup codes somewhere safe. Each one works once.',
      body: `<div class="stack-3">
        <div class="field"><label class="label">Secret key</label><code class="totp-secret">${esc(setup.secret)}</code>
          <a class="tiny" href="${esc(setup.otpauth)}">Open in authenticator app</a></div>
        <div class="field"><label class="label">Backup codes</label><div class="backup-codes">${setup.backupCodes
          .map((code) => `<code>${esc(code)}</code>`)
          .join('')}</div></div>
        <div class="field"><label class="label">6-digit code</label><input class="input" id="totp-verify" inputmode="numeric" autocomplete="one-time-code" placeholder="123456" /></div>
      </div>`,
      actions: [
        { label: 'Cancel', kind: 'ghost' },
        {
          label: 'Turn on 2FA',
          kind: 'primary',
          onClick: async ({ dialog }) => {
            try {
              await api('/api/security/totp/enable', { method: 'POST', body: { code: dialog.querySelector('#totp-verify').value } });
              toast('Two-factor authentication is on');
              loadSecurity();
            } catch (err) {
              toast(err.message, 'error');
              return false;
            }
          }
        }
      ]
    });
  }

  loadSecurity();
  loadSecurityKeys();
}
