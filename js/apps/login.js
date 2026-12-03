import { DEFAULT_BRANDING, brandLockup, esc, icon, state } from '../core.js';
import { securityKeysAvailable, signInWithSecurityKey } from '../webauthn.js';

export function renderLogin(root, onSuccess) {
  const branding = { ...DEFAULT_BRANDING, ...(state.branding || {}) };
  const name = state.server?.name || 'CoolCloud';
  const organization = state.server?.organization?.name || '';
  const sso = state.server?.sso || {};
  const ssoOn = Boolean(sso.enabled);
  const localOn = !ssoOn || sso.allowLocalLogin !== false;

  root.innerHTML = `<div class="login-wrap ${branding.loginBackground ? 'custom-login' : ''}"${branding.loginBackground ? ` style="--login-bg:url('${esc(branding.loginBackground)}')"` : ''}>
    <aside class="login-aside">
      <div class="brand login-brand">
        <img class="login-mark" src="${esc(branding.logo || '/cc27/brand/mark.webp')}" alt="" />
        <span class="login-brand-text"><b>${esc(name)}</b></span>
      </div>
      <div class="stack-6">
        <p class="login-quote">Your cloud, your files, your rules.</p>
        <p class="login-quote-meta">
          Files, calendar, mail, contacts, conversations and documents — on your own machine, under your own accounts.${
            organization ? ` ${esc(organization)} runs this instance.` : ''
          }
        </p>
      </div>
    </aside>

    <main class="login-main">
      <form class="login-card" id="login-form" autocomplete="on">
        <div class="stack-2">
          <h1>${esc(branding.loginTitle || 'Sign in')}</h1>
          <p class="muted small">${
            branding.loginMessage || (organization ? `Sign in to ${esc(organization)}.` : 'Use the account your administrator created.')
          }</p>
        </div>
        ${
          ssoOn
            ? `<a class="btn primary lg block" href="/api/auth/sso/start">${icon('fa-solid fa-key')} ${esc(sso.label || 'Sign in with SSO')}</a>
               ${localOn ? '<p class="hint" style="text-align:center">or sign in with your password</p>' : ''}`
            : ''
        }
        ${
          localOn
            ? `<div class="field">
          <label class="label" for="username">Username</label>
          <input class="input" id="username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required />
        </div>
        <div class="field">
          <label class="label" for="password">Password</label>
          <input class="input" id="password" name="password" type="password" autocomplete="current-password" required />
        </div>
        <p class="login-error hidden" id="login-error"></p>
        <button class="btn primary lg block" type="submit" id="login-btn">Sign in</button>
        <button class="btn quiet block" type="button" id="security-key-btn">${icon('fa-solid fa-key')} Sign in with a security key</button>`
            : '<p class="login-error hidden" id="login-error"></p>'
        }
        <p class="hint" style="text-align:center">Self-hosted. Nothing leaves this machine unless you connect it.</p>
      </form>
    </main>
  </div>`;

  const form = root.querySelector('#login-form');
  const error = root.querySelector('#login-error');
  const button = root.querySelector('#login-btn');
  const keyButton = root.querySelector('#security-key-btn');
  let pending = '';
  if (button) button.disabled = false;
  if (keyButton && !securityKeysAvailable()) keyButton.hidden = true;
  keyButton?.addEventListener('click', async () => {
    const username = form.username?.value.trim();
    if (!username) {
      error.textContent = 'Enter your username first, then choose the security key option.';
      error.classList.remove('hidden');
      form.username?.focus();
      return;
    }
    error.classList.add('hidden');
    keyButton.disabled = true;
    keyButton.innerHTML = '<span class="spinner"></span> Waiting for the key';
    try {
      await signInWithSecurityKey(username);
      const session = await fetch('/api/auth/session', { credentials: 'same-origin' }).then((response) => response.json());
      onSuccess(session);
    } catch (err) {
      error.textContent = err.message;
      error.classList.remove('hidden');
      keyButton.disabled = false;
      keyButton.innerHTML = `${icon('fa-solid fa-key')} Sign in with a security key`;
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!localOn) return;
    error.classList.add('hidden');
    button.disabled = true;
    button.innerHTML = '<span class="spinner"></span> Signing in';
    try {
      if (pending) {
        const response = await fetch('/api/auth/totp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pending, code: form.code?.value || '' })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'That code is not correct');
        const session = await fetch('/api/auth/session', { credentials: 'same-origin' }).then((r) => r.json());
        onSuccess(session);
        return;
      }
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: form.username.value.trim(),
          password: form.password.value
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not sign in');
      if (data.totpRequired) {
        pending = data.pending;
        form.username.closest('.field').classList.add('hidden');
        form.password.closest('.field').classList.add('hidden');
        const field = document.createElement('div');
        field.className = 'field';
        field.innerHTML = '<label class="label" for="code">Authenticator code</label><input class="input" id="code" name="code" inputmode="numeric" autocomplete="one-time-code" placeholder="000000" maxlength="9" required /><p class="hint">Enter the 6-digit code, or a backup code.</p>';
        form.insertBefore(field, error);
        button.disabled = false;
        button.textContent = 'Verify code';
        form.code.focus();
        return;
      }
      const session = await fetch('/api/auth/session', { credentials: 'same-origin' }).then((r) => r.json());
      onSuccess(session);
    } catch (err) {
      error.textContent = err.message;
      error.classList.remove('hidden');
      button.disabled = false;
      button.textContent = pending ? 'Verify code' : 'Sign in';
      (form.code || form.password).focus();
      form.password.select?.();
    }
  });

  root.querySelector('#username').focus();
}
