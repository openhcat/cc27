/**
 * Browser side of WebAuthn security keys.
 * Arrays travel as base64url strings so the server can validate and store them.
 */

function b64url(buffer) {
  const bytes = new Uint8Array(buffer);
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(value) {
  const text = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = text.padEnd(Math.ceil(text.length / 4) * 4, '=');
  const raw = atob(padded);
  const bytes = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index++) bytes[index] = raw.charCodeAt(index);
  return bytes;
}

function clean(value) {
  return value.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function securityKeysAvailable() {
  return Boolean(window.PublicKeyCredential && navigator.credentials);
}

function credentialJson(credential) {
  const response = credential.response;
  const payload = {
    id: credential.id,
    rawId: b64url(credential.rawId),
    type: credential.type,
    response: {
      clientDataJSON: b64url(response.clientDataJSON)
    }
  };
  if (response.attestationObject) payload.response.attestationObject = b64url(response.attestationObject);
  if (response.authenticatorData) payload.response.authenticatorData = b64url(response.authenticatorData);
  if (response.signature) payload.response.signature = b64url(response.signature);
  if (response.userHandle) payload.response.userHandle = b64url(response.userHandle);
  if (typeof response.getTransports === 'function') payload.response.transports = response.getTransports();
  return payload;
}

export async function addSecurityKey(name = 'Security key') {
  if (!securityKeysAvailable()) throw new Error('This browser does not support security keys.');
  const optionsResponse = await fetch('/api/security/keys/options', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: '{}'
  });
  const options = await optionsResponse.json().catch(() => ({}));
  if (!optionsResponse.ok) throw new Error(options.error || 'Could not start security-key setup');
  const publicKey = {
    ...options,
    challenge: fromB64url(options.challenge),
    user: { ...options.user, id: fromB64url(options.user.id) },
    excludeCredentials: (options.excludeCredentials || []).map((item) => ({ ...item, id: fromB64url(item.id) }))
  };
  let credential;
  try {
    credential = await navigator.credentials.create({ publicKey });
  } catch (err) {
    throw new Error(err?.name === 'NotAllowedError' ? 'Security-key setup was cancelled.' : err.message || 'The security key could not be created.');
  }
  const response = await fetch('/api/security/keys', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, credential: credentialJson(credential) })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Could not register that security key');
  return data.key;
}

export async function signInWithSecurityKey(username) {
  if (!securityKeysAvailable()) throw new Error('This browser does not support security keys.');
  const optionsResponse = await fetch('/api/auth/webauthn/options', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username })
  });
  const options = await optionsResponse.json().catch(() => ({}));
  if (!optionsResponse.ok) throw new Error(options.error || 'Could not start security-key sign-in');
  const publicKey = {
    ...options,
    challenge: fromB64url(options.challenge),
    allowCredentials: (options.allowCredentials || []).map((item) => ({ ...item, id: fromB64url(item.id) }))
  };
  let credential;
  try {
    credential = await navigator.credentials.get({ publicKey });
  } catch (err) {
    throw new Error(err?.name === 'NotAllowedError' ? 'Security-key sign-in was cancelled.' : err.message || 'The security key could not be used.');
  }
  const response = await fetch('/api/auth/webauthn/verify', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, credential: credentialJson(credential) })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'That security key was not accepted');
  return data;
}

export { clean as base64urlClean };
