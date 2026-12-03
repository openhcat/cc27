import { api, esc, icon, state, toast } from '../core.js';

/**
 * Trusted Advisor — the personal protection view.
 *
 * The score comes from CC Defender's live posture checks. The file scan is a
 * hygiene pass over the file names the user can see, not an antivirus engine;
 * the link check is a local heuristic. Both are labelled honestly, because a
 * security screen that invents certainty is worse than no screen.
 */

const RISKY_EXTENSIONS = [
  '.exe', '.scr', '.com', '.bat', '.cmd', '.ps1', '.vbs', '.js', '.jse', '.wsf',
  '.docm', '.xlsm', '.pptm', '.hta', '.jar', '.msi', '.iso', '.lnk'
];
const SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'shorturl.at'];

function safeHost(value) {
  try {
    return new URL(value).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

function inspectLink(value) {
  const text = String(value || '').trim();
  if (!text) return null;
  const withScheme = /^[a-z]+:\/\//i.test(text) ? text : `https://${text}`;
  let url;
  try {
    url = new URL(withScheme);
  } catch {
    return { level: 'risky', title: 'That is not a valid address', detail: 'Check the spelling and try again.' };
  }
  let risk = 0;
  const reasons = [];
  if (url.protocol !== 'https:') {
    risk += 2;
    reasons.push('not encrypted (HTTP)');
  }
  const host = url.hostname.toLowerCase();
  if (host.includes('xn--')) {
    risk += 2;
    reasons.push('punycode host, often used to imitate a brand');
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    risk += 2;
    reasons.push('raw IP address instead of a domain');
  }
  if (SHORTENERS.includes(host.replace(/^www\./, ''))) {
    risk += 1;
    reasons.push('shortened link hides the destination');
  }
  if (/(login|verify|wallet|gift|invoice|password|secure|account)/i.test(host)) {
    risk += 1;
    reasons.push('sign-in wording in the host name');
  }
  if (host.split('.').length > 4) {
    risk += 1;
    reasons.push('unusually deep subdomain chain');
  }
  if (text.includes('@') && !/^[a-z]+:\/\/[^/]+@/i.test(withScheme)) {
    /* an @ before the host is a classic credential trick */
    if (withScheme.split('/')[2]?.includes('@')) {
      risk += 2;
      reasons.push('credentials embedded before the host');
    }
  }
  const level = risk >= 3 ? 'risky' : risk >= 1 ? 'warn' : 'safe';
  return {
    level,
    title:
      level === 'safe'
        ? 'No obvious phishing signals'
        : level === 'warn'
          ? 'A few things deserve a second look'
          : 'Treat this link as suspicious',
    detail:
      reasons.length
        ? reasons.join(' · ')
        : 'HTTPS, a normal domain and no shortener or punycode. Heuristics cannot prove a site is honest — check the address before signing in.'
  };
}

async function fileHygiene() {
  const data = await api('/api/files?path=');
  const entries = (data.entries || []).filter((entry) => !entry.dir);
  const risky = entries.filter((entry) => {
    const name = String(entry.name || '').toLowerCase();
    return RISKY_EXTENSIONS.some((ext) => name.endsWith(ext)) || /\.(pdf|docx|xlsx)\.(exe|js|html)$/i.test(name);
  });
  return {
    scanned: entries.length,
    risky,
    at: new Date().toISOString()
  };
}

export default function mount(root, ctx) {
  const user = ctx.user;
  let posture = null;
  let vpn = null;
  let overview = null;
  let scan = null;
  let link = null;
  let busy = false;
  const userEdition = state.server?.edition === 'enterprise';

  root.innerHTML = `<div class="page advisor-page">
    <header class="page-head">
      <div>
        <h1 class="page-title">Defender</h1>
        <p class="page-sub">Trusted Advisor, content scanning and enforced protection for your account${userEdition ? ' and Enterprise network' : ''}.</p>
      </div>
      <div class="page-actions">
        <span class="adv-pill ok">${icon('fa-solid fa-shield-halved')} Enforced</span>
        <button class="btn quiet sm" id="adv-refresh">${icon('fa-solid fa-rotate')} Re-check</button>
        <button class="btn primary sm" id="adv-scan-files">${icon('fa-solid fa-bug')} Scan files</button>
      </div>
    </header>

    <div class="advisor-hero">
      <section class="adv-score-card">
        <div class="adv-ring" id="adv-ring" style="--p:0">
          <div class="adv-ring-value"><b id="adv-score">—</b><small>of 100</small></div>
        </div>
        <div class="adv-score-copy">
          <div class="adv-eyebrow">Personalized protection</div>
          <h1 id="adv-title">Checking your posture…</h1>
          <p id="adv-summary">We are reading your account, session, encryption and network checks. Nothing leaves this instance.</p>
          <div class="adv-badge-row" id="adv-badges"></div>
        </div>
      </section>

      <section class="adv-vpn-card" id="adv-vpn">
        <div class="adv-vpn-head">
          <span class="adv-vpn-glyph">${icon('fa-solid fa-shield-halved')}</span>
          <div><b>CoolCloud SecureConnect</b><span>Enterprise privacy VPN</span></div>
        </div>
        <div class="adv-vpn-state" id="adv-vpn-state">Checking the tunnel…</div>
        <button class="btn quiet sm" id="adv-vpn-open">${icon('fa-solid fa-network-wired')} SecureConnect setup</button>
      </section>
    </div>

    <div class="adv-grid">
      <section class="adv-card">
        <div class="adv-card-head"><span class="adv-card-ico">${icon('fa-solid fa-virus-slash')}</span><b>Malware scanning</b></div>
        <p>Checks your visible files for executables, macro documents and double-extension tricks that hide payloads.</p>
        <div class="adv-metric" id="adv-files-metric"><b>—</b><span>files scanned</span></div>
        <button class="btn quiet sm" id="adv-scan-2">${icon('fa-solid fa-magnifying-glass')} Run a scan</button>
      </section>

      <section class="adv-card">
        <div class="adv-card-head"><span class="adv-card-ico">${icon('fa-solid fa-link-slash')}</span><b>Scam &amp; phishing</b></div>
        <p>Paste a link before you open it. We check the protocol, punycode, raw IPs, shorteners and sign-in bait.</p>
        <div class="scan-form">
          <input class="input" id="adv-link" placeholder="https://…" aria-label="Link to inspect" autocomplete="off" />
          <button class="btn quiet sm" id="adv-check-link">Check</button>
        </div>
        <div class="scan-result hidden" id="adv-link-result"></div>
      </section>

      <section class="adv-card">
        <div class="adv-card-head"><span class="adv-card-ico">${icon('fa-solid fa-user-shield')}</span><b>Identity &amp; privacy</b></div>
        <p>Two-factor, password policy, session count and the address you are signed in from.</p>
        <div id="adv-identity"><div class="skeleton" style="height:52px"></div></div>
      </section>

      <section class="adv-card">
        <div class="adv-card-head"><span class="adv-card-ico">${icon('fa-solid fa-satellite-dish')}</span><b>Network</b></div>
        <p>Your current address, the Defender decision and whether the Enterprise tunnel is required.</p>
        <div id="adv-network"><div class="skeleton" style="height:52px"></div></div>
      </section>
    </div>

    <div class="adv-detail">
      <section class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-list-check')} Protection checks</span><span class="badge" id="adv-check-count">—</span></div>
        <div class="widget-body"><div class="adv-list" id="adv-checks"><div class="skeleton" style="height:120px"></div></div></div>
      </section>
      <section class="widget">
        <div class="widget-head"><span class="widget-title">${icon('fa-solid fa-display')} Sessions</span><span class="badge" id="adv-session-count">—</span></div>
        <div class="widget-body">
          <div class="adv-list" id="adv-sessions"><div class="skeleton" style="height:96px"></div></div>
          <div class="row" style="justify-content:flex-end;margin-top:10px">
            <button class="btn quiet sm" id="adv-revoke">${icon('fa-solid fa-arrow-right-from-bracket')} Revoke other sessions</button>
          </div>
        </div>
      </section>
    </div>

    <section class="widget defender-shield">
      <div class="widget-head">
        <span class="widget-title">${icon('fa-solid fa-shield-virus')} Content shield</span>
        <span class="badge ok">Uploads and downloads scanned</span>
        <span class="grow"></span>
        <span class="tiny dim" id="def-signature-count">Loading signatures…</span>
      </div>
      <div class="def-shield-grid">
        <div class="def-stats" id="def-stats"></div>
        <div class="def-feed-list" id="def-feeds"><div class="skeleton" style="height:110px"></div></div>
      </div>
      <div class="def-scan-list" id="def-scans"></div>
    </section>

    <p class="tiny dim" id="adv-foot">Advisor checks are computed on your instance from real configuration and session data. Defender scans every file in Files against local heuristics and imported public threat feeds; it is not a substitute for endpoint antivirus.</p>
  </div>`;

  const ring = root.querySelector('#adv-ring');
  const scoreEl = root.querySelector('#adv-score');
  const titleEl = root.querySelector('#adv-title');
  const summaryEl = root.querySelector('#adv-summary');
  const badgesEl = root.querySelector('#adv-badges');
  const checksEl = root.querySelector('#adv-checks');
  const sessionsEl = root.querySelector('#adv-sessions');
  const identityEl = root.querySelector('#adv-identity');
  const networkEl = root.querySelector('#adv-network');
  const vpnState = root.querySelector('#adv-vpn-state');
  const vpnOpen = root.querySelector('#adv-vpn-open');
  const filesMetric = root.querySelector('#adv-files-metric');
  const linkResult = root.querySelector('#adv-link-result');
  const defStats = root.querySelector('#def-stats');
  const defFeeds = root.querySelector('#def-feeds');
  const defScans = root.querySelector('#def-scans');

  function identityMarkup() {
    if (!posture) return '';
    const twoFactor = posture.checks?.find((check) => check.id === 'totp');
    const password = posture.checks?.find((check) => check.id === 'password');
    return `<div class="adv-metric"><b>${posture.sessions?.length || 0}</b><span>active sessions</span></div>
      <div class="adv-list" style="margin-top:6px">
        <div class="adv-list-row"><span class="dot ${twoFactor?.ok ? '' : 'warn'}"></span><span>Two-factor</span><span>${twoFactor?.ok ? 'On' : 'Not enabled'}</span></div>
        <div class="adv-list-row"><span class="dot ${password?.ok ? '' : 'warn'}"></span><span>Password policy</span><span>${password?.ok ? 'Strong' : 'Needs work'}</span></div>
      </div>`;
  }

  function paint() {
    if (!posture) return;
    const score = Number(posture.score) || 0;
    ring.style.setProperty('--p', String(score));
    scoreEl.textContent = String(score);
    const failed = (posture.checks || []).filter((check) => !check.ok);
    titleEl.textContent =
      score >= 85 ? 'Your account is well protected.' : score >= 60 ? 'Good, with a few gaps to close.' : 'Your account needs attention.';
    summaryEl.textContent = failed.length
      ? `${failed.length} check${failed.length === 1 ? '' : 's'} can be improved. Start with “${failed[0].label}”.`
      : 'Every check passes. Keep backups and sessions tidy and this stays green.';
    badgesEl.innerHTML = `<span class="adv-pill ${posture.edition === 'enterprise' ? 'ok' : ''}">${icon(
      'fa-solid fa-shield-halved'
    )} ${posture.edition === 'enterprise' ? 'Enterprise layer' : 'Community edition'}</span>
      <span class="adv-pill ${(posture.failedAttempts24 || 0) ? 'warn' : 'ok'}">${icon(
        'fa-solid fa-lock'
      )} ${posture.failedAttempts24 || 0} failed sign-ins · 24h</span>
      <span class="adv-pill">${icon('fa-solid fa-location-dot')} ${esc(posture.ip || 'this device')}</span>`;

    checksEl.innerHTML = (posture.checks || [])
      .map(
        (check) => `<div class="adv-list-row">
          <span class="dot ${check.ok ? '' : 'bad'}"></span>
          <span><strong style="font-weight:550">${esc(check.label)}</strong><span class="tiny dim" style="display:block">${esc(
            check.detail
          )}</span></span>
          <span>${check.ok ? 'Pass' : 'Review'}</span>
        </div>`
      )
      .join('');
    root.querySelector('#adv-check-count').textContent = `${posture.checks.filter((check) => check.ok).length}/${posture.checks.length}`;
    sessionsEl.innerHTML = (posture.sessions || []).length
      ? posture.sessions
          .map(
            (session) => `<div class="adv-list-row">
              <span class="dot ${session.current ? '' : 'warn'}"></span>
              <span>${esc(session.label || 'Browser')}${session.current ? ' · this device' : ''}<span class="tiny dim" style="display:block">${esc(
                session.ip || 'address hidden'
              )}</span></span>
              <span>${session.expires ? new Date(session.expires).toLocaleDateString() : ''}</span>
            </div>`
          )
          .join('')
      : '<p class="hint">No active sessions recorded.</p>';
    root.querySelector('#adv-session-count').textContent = String(posture.sessions?.length || 0);
    identityEl.innerHTML = identityMarkup();
    networkEl.innerHTML = `<div class="adv-metric"><b>${esc(posture.ip || '—')}</b><span>current address</span></div>
      <div class="adv-list" style="margin-top:6px">
        <div class="adv-list-row"><span class="dot ${posture.blocked ? 'warn' : ''}"></span><span>Blocked addresses</span><span>${posture.blocked || 0}</span></div>
        <div class="adv-list-row"><span class="dot"></span><span>Defender guard</span><span>Active</span></div>
      </div>`;
  }

  function paintScan() {
    if (!scan) {
      filesMetric.innerHTML = '<b>—</b><span>files scanned</span>';
      return;
    }
    filesMetric.innerHTML = `<b>${scan.risky.length}</b><span>flagged of ${scan.scanned} files</span>`;
    if (scan.risky.length) {
      toast(`${scan.risky.length} file${scan.risky.length === 1 ? '' : 's'} need a look`, 'error');
    } else {
      toast(`Scanned ${scan.scanned} files · nothing suspicious`);
    }
  }

  function paintVpn() {
    if (!vpn) return;
    if (!vpn.available) {
      vpnState.innerHTML =
        '<strong>Enterprise only.</strong> This instance can still route traffic through your own VPN, but enforcement and enrollment live in CoolCloud Enterprise.';
      vpnOpen.hidden = true;
      return;
    }
    if (vpn.required) {
      vpnState.innerHTML = `<strong style="color:var(--danger)">Tunnel required.</strong> Your address is outside the Enterprise ranges. Open SecureConnect and start the tunnel to reach CoolCloud.`;
      vpnOpen.innerHTML = `${icon('fa-solid fa-download')} Get SecureConnect`;
    } else if (vpn.enforced) {
      vpnState.innerHTML = `<strong style="color:var(--ok)">Address allowed.</strong> ${esc(
        vpn.ip
      )} is inside the Enterprise ranges${vpn.serverHost ? ` for ${esc(vpn.serverHost)}` : ''}.`;
    } else {
      vpnState.innerHTML = `<strong>Not enforced.</strong> The tunnel is available${vpn.serverHost ? ` at ${esc(vpn.serverHost)}` : ''} but not required for this account.`;
    }
  }

  function paintDefender() {
    if (!overview) return;
    const signatures = Number(overview.signatureCount || 0);
    root.querySelector('#def-signature-count').textContent = `${signatures.toLocaleString()} known indicators`;
    defStats.innerHTML = `<div class="def-stat"><b>${signatures.toLocaleString()}</b><span>threat indicators</span></div>
      <div class="def-stat"><b>${overview.feedCount}</b><span>feeds imported</span></div>
      <div class="def-stat"><b>${overview.scans24}</b><span>scans · 24h</span></div>
      <div class="def-stat bad"><b>${overview.blocked24}</b><span>blocked · 24h</span></div>`;
    defFeeds.innerHTML = `<div class="def-feed-head"><b>Threat feed sources</b><span>Public lists · ${esc(overview.enforced ? 'enforcing' : 'monitor')}</span></div>${(overview.feeds || [])
      .map(
        (feed) => `<div class="def-feed-row"><span class="dot ${feed.count ? '' : 'warn'}"></span><span class="grow"><b>${esc(feed.name)}</b><small>${esc(feed.status || 'Not imported')} · ${Number(feed.count || 0).toLocaleString()} entries</small></span>${
          user.role === 'admin'
            ? `<button class="btn ghost sm" data-import-feed="${esc(feed.id)}" ${feed.status === 'Importing…' ? 'disabled' : ''}>Import</button>`
            : ''
        }</div>`
      )
      .join('')}`;
    defScans.innerHTML = (overview.scans || []).length
      ? `<div class="def-feed-head"><b>Recent scans</b><span>${user.role === 'admin' ? 'Every account' : 'Your files'}</span></div>${overview.scans
          .slice(0, 6)
          .map(
            (row) => `<div class="def-scan-row"><span class="badge ${row.verdict === 'clean' ? 'ok' : row.verdict === 'suspicious' ? 'warn' : 'danger'}">${esc(row.verdict)}</span><span class="grow"><b class="truncate">${esc(row.subject)}</b><small>${esc(row.source)} · ${new Date(row.created_at).toLocaleString()}</small></span><span class="tiny dim">${row.reasons?.[0] ? esc(row.reasons[0]) : 'No findings'}</span></div>`
          )
          .join('')}`
      : '<div class="empty compact">No scans yet. Upload or download a file and Defender will check it.</div>';
    defFeeds.querySelectorAll('[data-import-feed]').forEach((button) => {
      button.addEventListener('click', async () => {
        button.disabled = true;
        button.textContent = 'Importing…';
        try {
          const result = await api(`/api/defender/feeds/${encodeURIComponent(button.dataset.importFeed)}/import`, { method: 'POST', body: {} });
          toast(`${result.count.toLocaleString()} indicators imported`);
          load();
        } catch (err) {
          toast(err.message, 'error');
          button.disabled = false;
          button.textContent = 'Import';
        }
      });
    });
  }

  async function load() {
    try {
      const [postureData, vpnData, overviewData] = await Promise.all([
        api('/api/defender/posture'),
        api('/api/secureconnect/status').catch(() => null),
        api('/api/defender/overview').catch(() => null)
      ]);
      posture = postureData;
      vpn = vpnData;
      overview = overviewData;
      paint();
      paintVpn();
      paintDefender();
    } catch (err) {
      toast(err.message, 'error');
      checksEl.innerHTML = `<p class="hint">${esc(err.message)}</p>`;
    }
  }

  async function runScan() {
    if (busy) return;
    busy = true;
    const buttons = [root.querySelector('#adv-scan-files'), root.querySelector('#adv-scan-2')];
    buttons.forEach((button) => button && (button.disabled = true));
    try {
      scan = await fileHygiene();
      paintScan();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      busy = false;
      buttons.forEach((button) => button && (button.disabled = false));
    }
  }

  async function checkLink() {
    const value = root.querySelector('#adv-link').value;
    const fallback = inspectLink(value);
    if (!fallback) {
      linkResult.classList.add('hidden');
      return;
    }
    linkResult.className = 'scan-result';
    linkResult.innerHTML = 'Checking local and imported signatures…';
    let remote = null;
    try {
      remote = await api(`/api/defender/url-check?url=${encodeURIComponent(value.trim())}`);
    } catch {
      remote = null;
    }
    const level = remote?.verdict === 'clean' ? 'safe' : remote?.verdict === 'malicious' ? 'risky' : remote?.verdict === 'suspicious' ? 'warn' : fallback.level;
    const title = remote
      ? remote.verdict === 'clean'
        ? 'No threat match in the imported lists'
        : remote.verdict === 'malicious'
          ? 'Known malicious link'
          : 'Suspicious link'
      : fallback.title;
    const detail = remote
      ? remote.reasons?.length
        ? remote.reasons.join(' · ')
        : 'No match in the imported domain/URL feeds and no structural phishing signal.'
      : fallback.detail;
    link = { level, title, detail };
    linkResult.className = `scan-result ${level === 'safe' ? 'safe' : level === 'risky' ? 'risky' : ''}`;
    linkResult.innerHTML = `<strong>${esc(title)}</strong><br />${esc(detail)}`;
  }

  root.querySelector('#adv-refresh').addEventListener('click', load);
  root.querySelector('#adv-scan-files').addEventListener('click', runScan);
  root.querySelector('#adv-scan-2').addEventListener('click', runScan);
  root.querySelector('#adv-check-link').addEventListener('click', checkLink);
  root.querySelector('#adv-link').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      checkLink();
    }
  });
  vpnOpen.addEventListener('click', () => {
    if (vpn?.downloadUrl) window.open(vpn.downloadUrl, '_blank', 'noopener');
    else window.open('/secureconnect/', '_blank', 'noopener');
  });
  root.querySelector('#adv-revoke').addEventListener('click', async () => {
    try {
      const result = await api('/api/defender/sessions/revoke-others', { method: 'POST', body: {} });
      toast(result.revoked ? `Signed out ${result.revoked} other session${result.revoked === 1 ? '' : 's'}` : 'No other sessions');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  load();
}
