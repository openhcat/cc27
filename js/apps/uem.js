import { api, esc, icon, openModal, timeAgo, toast } from '../core.js';

/**
 * CoolCloud UEM — enrollment codes, managed phones and the app catalogue.
 * The mobile client is a thin shell around /api/uem/enroll and heartbeat.
 */

const PLATFORM_ICONS = {
  android: 'fa-brands fa-android',
  ios: 'fa-brands fa-apple',
  windows: 'fa-brands fa-windows',
  macos: 'fa-brands fa-apple',
  linux: 'fa-brands fa-linux',
  browser: 'fa-solid fa-globe',
  all: 'fa-solid fa-layer-group'
};

function platformIcon(platform) {
  return PLATFORM_ICONS[platform] || PLATFORM_ICONS.browser;
}

export default function mount(root, ctx) {
  let data = null;
  let tab = 'devices';

  root.innerHTML = `<div class="page uem-page">
    <header class="page-head">
      <div>
        <h1 class="page-title">Devices</h1>
        <p class="page-sub">Enroll business phones and browsers, assign apps and retire devices from one place.</p>
      </div>
      <div class="page-actions">
        <button class="btn quiet sm" id="uem-app">${icon('fa-solid fa-plus')} Add app</button>
        <button class="btn primary sm" id="uem-code">${icon('fa-solid fa-key')} Enrollment code</button>
      </div>
    </header>

    <div class="uem-stats" id="uem-stats"></div>

    <div class="uem-toolbar">
      <div class="segmented" role="tablist" aria-label="UEM views">
        <button data-uem-tab="devices" aria-selected="true">Devices</button>
        <button data-uem-tab="enrollments" aria-selected="false">Enrollment codes</button>
        <button data-uem-tab="apps" aria-selected="false">Apps</button>
        <button data-uem-tab="people" aria-selected="false">People</button>
      </div>
      <span class="grow"></span>
      <span class="tiny dim">${icon('fa-solid fa-lock')} Code + Administrator ID required</span>
    </div>

    <div id="uem-body"><div class="skeleton" style="height:260px"></div></div>
  </div>`;

  const body = root.querySelector('#uem-body');

  function stats() {
    const s = data.stats;
    root.querySelector('#uem-stats').innerHTML = `
      <div class="uem-stat"><span>${icon('fa-solid fa-mobile-screen-button')}</span><b>${s.devices}</b><small>managed devices</small></div>
      <div class="uem-stat ok"><span>${icon('fa-solid fa-wifi')}</span><b>${s.online}</b><small>online now</small></div>
      <div class="uem-stat"><span>${icon('fa-solid fa-key')}</span><b>${s.enrollments}</b><small>unused codes</small></div>
      <div class="uem-stat bad"><span>${icon('fa-solid fa-lock')}</span><b>${s.locked}</b><small>locked devices</small></div>
      <div class="uem-stat"><span>${icon('fa-solid fa-cubes')}</span><b>${s.apps}</b><small>managed apps</small></div>`;
  }

  function devices() {
    return data.devices.length
      ? `<div class="uem-table"><div class="uem-row head"><span>Device</span><span>Platform</span><span>Enrolled</span><span>Last seen</span><span>Status</span><span></span></div>${data.devices
          .map(
            (device) => `<div class="uem-row"><span class="uem-device"><i class="${platformIcon(device.platform)}"></i><span><b>${esc(
              device.name
            )}</b><small>${esc(device.model || device.os || 'Managed device')} · ${esc(device.adminId || 'admin')}</small></span></span><span>${esc(
              device.platform
            )}</span><span>${timeAgo(device.createdAt)}</span><span>${timeAgo(device.lastSeen)}</span><span><span class="badge ${
              device.status === 'active' ? 'ok' : device.status === 'locked' ? 'danger' : ''
            }">${esc(device.status)}</span></span><span class="uem-actions"><button class="icon-btn sm" data-device-status="${esc(
              device.id
            )}" data-status="${device.status === 'locked' ? 'active' : 'locked'}" title="${
              device.status === 'locked' ? 'Unlock' : 'Lock'
            }">${icon(device.status === 'locked' ? 'fa-solid fa-lock-open' : 'fa-solid fa-lock')}</button><button class="icon-btn sm" data-device-retire="${esc(
              device.id
            )}" title="Retire" ${device.status === 'retired' ? 'disabled' : ''}>${icon(
              'fa-solid fa-box-archive'
            )}</button><button class="icon-btn sm" data-device-delete="${esc(device.id)}" title="Remove">${icon(
              'fa-solid fa-trash-can'
            )}</button></span></div>`
          )
          .join('')}</div>`
      : `<div class="empty">${icon('fa-solid fa-mobile-screen-button')}<h2>No managed devices</h2><p>Create an enrollment code, install CoolCloud Enrollment on the phone and enter the code plus an Administrator ID.</p><button class="btn primary sm" id="uem-empty-code">Create enrollment code</button></div>`;
  }

  function enrollments() {
    return data.enrollments.length
      ? `<div class="uem-code-grid">${data.enrollments
          .map(
            (row) => `<article class="uem-code ${row.active ? 'active' : ''}"><div class="uem-code-top"><span class="badge ${
              row.active ? 'ok' : ''
            }">${row.active ? 'Ready to use' : row.usedAt ? 'Used' : 'Expired'}</span><span class="tiny dim">${esc(
              row.platform
            )}</span></div><h3>${esc(row.label)}</h3><p>${row.usedAt ? `Enrolled ${timeAgo(row.usedAt)}` : `Expires ${timeAgo(row.expiresAt)}`}</p><div class="row"><span class="tiny dim">Code hidden after creation</span><span class="grow"></span>${
              row.active
                ? `<button class="icon-btn sm" data-delete-enrollment="${esc(row.id)}" title="Revoke code">${icon('fa-solid fa-trash-can')}</button>`
                : ''
            }</div></article>`
          )
          .join('')}</div>`
      : `<div class="empty">${icon('fa-solid fa-key')}<h2>No enrollment codes</h2><p>Codes are single-use and expire automatically. The raw code is shown once when you create it.</p><button class="btn primary sm" id="uem-empty-code">Create enrollment code</button></div>`;
  }

  function apps() {
    return data.apps.length
      ? `<div class="uem-table"><div class="uem-row head"><span>App</span><span>Platform</span><span>Version</span><span>Required</span><span></span></div>${data.apps
          .map(
            (app) => `<div class="uem-row"><span class="uem-device"><i class="fa-solid fa-cube"></i><span><b>${esc(
              app.name
            )}</b><small>${esc(app.url || 'No install URL')}</small></span></span><span>${esc(app.platform)}</span><span>${esc(
              app.version || '—'
            )}</span><span>${app.required ? 'Yes' : 'Optional'}</span><span class="uem-actions"><button class="icon-btn sm" data-delete-app="${esc(
              app.id
            )}" title="Remove">${icon('fa-solid fa-trash-can')}</button></span></div>`
          )
          .join('')}</div>`
      : `<div class="empty">${icon('fa-solid fa-cubes')}<h2>No managed apps</h2><p>Add an APK, IPA or web app link and enrolled phones will receive it on heartbeat.</p><button class="btn primary sm" id="uem-empty-app">Add an app</button></div>`;
  }

  function people() {
    const users = data.users || [];
    return users.length
      ? `<div class="uem-table people-table">
          <div class="uem-row people-row head"><span>Person</span><span>Role</span><span>Devices</span><span>Status</span><span></span></div>
          ${users
            .map((user) => {
              const count = (data.devices || []).filter((device) => device.adminId && device.adminId === user.username).length;
              const self = Number(user.id) === Number(ctx.user?.id);
              return `<div class="uem-row people-row"><span class="uem-device"><i class="fa-solid fa-user"></i><span><b>${esc(
                user.name || user.username
              )}</b><small>${esc(user.email || `@${user.username}`)}</small></span></span><span><span class="badge ${
                user.role === 'admin' ? 'accent' : ''
              }">${esc(user.role)}</span></span><span>${count}</span><span><span class="badge ${
                user.active ? 'ok' : 'danger'
              }">${user.active ? 'Active' : 'Removed'}</span></span><span class="uem-actions">${
                self
                  ? '<span class="tiny dim">You</span>'
                  : `<button class="icon-btn sm" data-remove-user="${esc(String(user.id))}" title="Remove access">${icon(
                      'fa-solid fa-user-minus'
                    )}</button>`
              }</span></div>`;
            })
            .join('')}</div>
        <p class="hint" style="margin-top:8px">Removing a person signs out their sessions and deletes the account. Their files and audit history stay on the instance. Enrolled devices with that administrator ID must be retired separately.</p>`
      : `<div class="empty">${icon('fa-solid fa-users')}<h2>No people yet</h2><p>Create people from Admin → People, then manage their access here alongside their devices.</p></div>`;
  }

  function paint() {
    if (!data) return;
    stats();
    body.innerHTML =
      tab === 'devices' ? devices() : tab === 'enrollments' ? enrollments() : tab === 'people' ? people() : apps();
    root.querySelectorAll('[data-uem-tab]').forEach((button) => {
      button.setAttribute('aria-selected', String(button.dataset.uemTab === tab));
    });
    body.querySelectorAll('[data-device-status]').forEach((button) => {
      button.addEventListener('click', async () => {
        try {
          await api(`/api/uem/devices/${encodeURIComponent(button.dataset.deviceStatus)}/status`, {
            method: 'POST',
            body: { status: button.dataset.status }
          });
          toast(`Device ${button.dataset.status}`);
          load();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
    body.querySelectorAll('[data-device-retire]').forEach((button) => {
      button.addEventListener('click', async () => {
        try {
          await api(`/api/uem/devices/${encodeURIComponent(button.dataset.deviceRetire)}/status`, {
            method: 'POST',
            body: { status: 'retired' }
          });
          toast('Device retired');
          load();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
    body.querySelectorAll('[data-device-delete]').forEach((button) => {
      button.addEventListener('click', async () => {
        if (!confirm('Remove this device record? The phone will lose its enrollment on the next heartbeat.')) return;
        try {
          await api(`/api/uem/devices/${encodeURIComponent(button.dataset.deviceDelete)}`, { method: 'DELETE' });
          toast('Device removed');
          load();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
    body.querySelectorAll('[data-delete-enrollment]').forEach((button) => {
      button.addEventListener('click', async () => {
        try {
          await api(`/api/uem/enrollments/${encodeURIComponent(button.dataset.deleteEnrollment)}`, { method: 'DELETE' });
          toast('Enrollment code revoked');
          load();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
    body.querySelectorAll('[data-delete-app]').forEach((button) => {
      button.addEventListener('click', async () => {
        try {
          await api(`/api/uem/apps/${encodeURIComponent(button.dataset.deleteApp)}`, { method: 'DELETE' });
          toast('App removed');
          load();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
    body.querySelectorAll('[data-remove-user]').forEach((button) => {
      button.addEventListener('click', async () => {
        if (!confirm('Remove this person from CoolCloud? Their sessions end immediately and the account is deleted.')) return;
        try {
          await api(`/api/admin/users/${encodeURIComponent(button.dataset.removeUser)}`, { method: 'DELETE' });
          toast('Person removed');
          load();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
    body.querySelector('#uem-empty-code')?.addEventListener('click', createCode);
    body.querySelector('#uem-empty-app')?.addEventListener('click', addApp);
  }

  function createCode() {
    openModal({
      title: 'Create an enrollment code',
      sub: 'The code is shown once. Send it to the device separately from the Administrator ID.',
      body: `<form id="uem-code-form" class="stack-3">
        <div class="field"><label class="label">Device label</label><input class="input" name="label" placeholder="Sales phone · Alex" required /></div>
        <div class="row" style="gap:8px"><div class="field grow"><label class="label">Platform</label><select class="select" name="platform">${data.platforms
          .filter((platform) => platform !== 'all')
          .map((platform) => `<option value="${platform}">${platform}</option>`)
          .join('')}</select></div><div class="field" style="width:120px"><label class="label">Expires (h)</label><input class="input" name="hours" type="number" min="1" max="168" value="72" /></div></div>
        <p class="hint">On the phone: install CoolCloud Enrollment, enter the server URL, this code and an administrator username.</p>
        <div class="row" style="justify-content:flex-end"><button class="btn primary sm" type="submit">Create code</button></div>
      </form>`,
      onMount: (modal) => {
        modal.querySelector('#uem-code-form').addEventListener('submit', async (event) => {
          event.preventDefault();
          const form = new FormData(event.target);
          try {
            const result = await api('/api/uem/enrollments', {
              method: 'POST',
              body: { label: form.get('label'), platform: form.get('platform'), expiresHours: form.get('hours') }
            });
            modal.closest('.modal-backdrop')?.remove();
            openModal({
              title: 'Enrollment code ready',
              sub: 'Copy this now — CoolCloud only stores a hash.',
              body: `<div class="uem-secret"><code>${esc(result.code)}</code><button class="btn quiet sm" id="uem-copy-code">${icon(
                'fa-regular fa-copy'
              )} Copy</button></div><p class="hint">Label: ${esc(result.label)} · ${esc(
                result.platform
              )} · expires ${new Date(result.expiresAt).toLocaleString()}</p>`,
              onMount: (dialog) => {
                dialog.querySelector('#uem-copy-code').addEventListener('click', () =>
                  navigator.clipboard?.writeText(result.code).then(() => toast('Enrollment code copied'))
                );
              }
            });
            load();
          } catch (err) {
            toast(err.message, 'error');
          }
        });
      }
    });
  }

  function addApp() {
    openModal({
      title: 'Add a managed app',
      body: `<form id="uem-app-form" class="stack-3">
        <div class="field"><label class="label">Name</label><input class="input" name="name" placeholder="CoolCloud SecureConnect" required /></div>
        <div class="row" style="gap:8px"><div class="field grow"><label class="label">Platform</label><select class="select" name="platform"><option value="all">All</option><option value="android">Android (APK)</option><option value="ios">iOS (IPA)</option><option value="windows">Windows</option><option value="macos">macOS</option><option value="linux">Linux</option><option value="browser">Browser</option></select></div><div class="field" style="width:120px"><label class="label">Version</label><input class="input" name="version" placeholder="1.0.0" /></div></div>
        <div class="field"><label class="label">Install URL</label><input class="input" name="url" placeholder="https://…/app.apk" /></div>
        <label class="check"><input type="checkbox" name="required" /> Required on enrolled devices</label>
        <div class="row" style="justify-content:flex-end"><button class="btn primary sm" type="submit">Add app</button></div>
      </form>`,
      onMount: (modal) => {
        modal.querySelector('#uem-app-form').addEventListener('submit', async (event) => {
          event.preventDefault();
          const form = new FormData(event.target);
          try {
            await api('/api/uem/apps', {
              method: 'POST',
              body: {
                name: form.get('name'),
                platform: form.get('platform'),
                version: form.get('version'),
                url: form.get('url'),
                required: form.get('required') === 'on'
              }
            });
            modal.closest('.modal-backdrop')?.remove();
            toast('Managed app added');
            load();
          } catch (err) {
            toast(err.message, 'error');
          }
        });
      }
    });
  }

  async function load() {
    try {
      const [overview, directory] = await Promise.all([
        api('/api/uem/overview'),
        api('/api/admin/users').catch(() => ({ users: [] }))
      ]);
      data = { ...overview, users: directory.users || [] };
      paint();
    } catch (err) {
      body.innerHTML = `<div class="empty">${icon('fa-solid fa-lock')}<h2>Administrator access required</h2><p>${esc(err.message)}</p></div>`;
    }
  }

  root.querySelectorAll('[data-uem-tab]').forEach((button) => {
    button.addEventListener('click', () => {
      tab = button.dataset.uemTab;
      paint();
    });
  });
  root.querySelector('#uem-code').addEventListener('click', createCode);
  root.querySelector('#uem-app').addEventListener('click', addApp);
  load();
  return () => {};
}
