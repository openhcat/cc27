/**
 * CC Defender client check.
 *
 * Every tab open, focus and visibility change asks the server to re-check this
 * address (and enrich it with country/network data). If the policy says no, the
 * tab is replaced with the block page immediately — including when the block
 * happens while the tab is already open.
 */

const BLOCK_PAGE = '/blocked';
let busy = false;
let lastAt = 0;

function blocked(reason, until) {
  if (location.pathname === BLOCK_PAGE) return;
  const query = new URLSearchParams({ reason: reason || 'restricted' });
  if (until) query.set('until', until);
  location.replace(`${BLOCK_PAGE}?${query.toString()}`);
}

async function check() {
  if (busy || location.pathname === BLOCK_PAGE) return;
  if (Date.now() - lastAt < 700) return;
  lastAt = Date.now();
  busy = true;
  try {
    const response = await fetch('/api/defender/check', {
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { accept: 'application/json' }
    });
    const data = await response.json().catch(() => null);
    if (data && data.allowed === false) blocked(data.reason, data.until);
    else if (response.status === 403 && data?.code === 'defender') blocked(data.reason, data.until);
  } catch {
    /* an unreachable server is handled by the normal app error path */
  } finally {
    busy = false;
  }
}

export function watchDefender() {
  check();
  window.addEventListener('pageshow', check);
  window.addEventListener('focus', check);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
}
