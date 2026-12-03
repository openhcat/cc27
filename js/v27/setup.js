/**
 * Setup inside CoolCloud.
 *
 * 27 replaces the terminal installer walkthrough with a page: identity, apps,
 * storage, security and AI are checked here, and every step links to the real
 * screen that owns it.
 */

import { api, esc, icon, toast } from '../core.js';
import { SPACES, BASIC_APPS, iconFor, accentFor } from './registry.js';

const DONE_KEY = 'cc:v27:setup:v1';

function readDone() {
  try {
    const value = JSON.parse(localStorage.getItem(DONE_KEY) || '{}');
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}

function writeDone(done) {
  try {
    localStorage.setItem(DONE_KEY, JSON.stringify(done));
  } catch {
    /* private mode */
  }
}

export function setupComplete() {
  const done = readDone();
  return ['identity', 'apps', 'security', 'ai'].every((key) => done[key]);
}

export function setupProgress() {
  const done = readDone();
  const keys = ['identity', 'apps', 'storage', 'security', 'ai'];
  const count = keys.filter((key) => done[key]).length;
  return { count, total: keys.length, done, complete: setupComplete() };
}

function minutesSetting() {
  const stored = Number(localStorage.getItem('cc:lockAfter'));
  return Number.isFinite(stored) && stored >= 1 ? stored : 15;
}

export default function mountSetup(root, ctx) {
  let done = readDone();
  let posture = null;
  let ai = { configured: false, baseUrl: '', model: '', hasKey: false };

  root.innerHTML = `<div class="page v27-setup">
    <section class="v27-setup-hero">
      <span>CoolCloud 27 · setup</span>
      <h1>Set up this workspace</h1>
      <p>Five short steps, all inside CoolCloud. Nothing here needs a terminal: the server, the apps and the AI provider are configured from this page or from the screen it links to.</p>
      <div class="row" style="gap:8px;margin-top:14px;flex-wrap:wrap">
        <button class="v27-btn primary" data-go="apps">${icon('ri-apps-2-line')} Choose your apps</button>
        <button class="v27-btn" data-go="admin">${icon('ri-settings-5-line')} Open Admin</button>
        <span class="grow"></span>
        <span class="badge ${setupComplete() ? 'ok' : ''}" id="setup-state">${setupComplete() ? 'Ready' : 'In progress'}</span>
      </div>
    </section>

    <div class="v27-steps" id="setup-steps"></div>
  </div>`;

  const stepsHost = root.querySelector('#setup-steps');

  function mark(key) {
    done = { ...readDone(), [key]: true };
    writeDone(done);
    paint();
  }

  function step({ key, title, body, rows = '', actions = '', done: isDone = Boolean(done[key]) }) {
    return `<article class="v27-step ${isDone ? 'done' : ''}">
      <span class="v27-step-num">${isDone ? icon('ri-check-line') : ''}</span>
      <div class="v27-step-body">
        <b>${title}</b>
        <p>${body}</p>
        ${rows}
        ${actions ? `<div class="row">${actions}</div>` : ''}
      </div>
    </article>`;
  }

  function paint() {
    const progress = setupProgress();
    root.querySelector('#setup-state').textContent = progress.complete ? 'Ready' : `${progress.count}/${progress.total} done`;
    stepsHost.innerHTML = `
      ${step({
        key: 'identity',
        title: 'Name the workspace',
        body: `${esc(ctx.server?.name || 'CoolCloud')} is running as the ${esc(ctx.server?.edition || 'community')} edition. Change the name, logo, accent colour and login message in Admin → Personalization.`,
        actions: `<button class="v27-btn" data-act="admin-branding">${icon('ri-palette-line')} Personalization</button>
          <button class="v27-btn quiet" data-act="done-identity">${icon('ri-check-line')} Looks right</button>`
      })}
      ${step({
        key: 'apps',
        title: 'Pick the eight starter apps',
        body: 'Files, Mail, Calendar, Work, Connect, Customers, Developer and Cody are pre-wired. Pin the ones you use to the app drawer; the rest of the catalogue is one click away in All apps.',
        rows: `<div class="v27-chips">${BASIC_APPS.map(
          (id) => `<span class="v27-chip" style="cursor:default">${esc(id.replace(/^cc:/, ''))}</span>`
        ).join('')}</div>`,
        actions: `<button class="v27-btn" data-go="apps">${icon('ri-apps-2-line')} Open All apps</button>
          <button class="v27-btn quiet" data-act="done-apps">${icon('ri-check-line')} Mark done</button>`
      })}
      ${step({
        key: 'storage',
        title: 'Storage and backups',
        body: ctx.server?.storage?.mode === 'unlimited'
          ? 'This instance has no storage cap. Files live on the server disk; backups are written from Admin → Backups.'
          : `Storage is capped at ${esc(String(ctx.server?.storage?.totalGb ?? '—'))} GB for this instance. Quotas are per account.`,
        actions: `<button class="v27-btn" data-act="admin-backup">${icon('ri-archive-2-line')} Backups</button>
          <button class="v27-btn quiet" data-act="done-storage">${icon('ri-check-line')} Mark done</button>`
      })}
      ${step({
        key: 'security',
        title: 'Lock it down',
        body: posture
          ? `Defender scores this instance ${posture.score}/100. Sessions lock after ${minutesSetting()} minutes of inactivity, including when you are in another tab.`
          : 'Checking Defender posture…',
        rows: `<div class="row" style="gap:8px;align-items:center">
            <label class="label" for="lock-minutes">Lock after</label>
            <select class="select" id="lock-minutes" style="width:130px">
              ${[5, 15, 30, 60].map((value) => `<option value="${value}" ${minutesSetting() === value ? 'selected' : ''}>${value} minutes</option>`).join('')}
            </select>
            <span class="badge ${posture && posture.score >= 85 ? 'ok' : ''}">${posture ? `${posture.score}/100` : '—'}</span>
          </div>`,
        actions: `<button class="v27-btn" data-act="me-security">${icon('ri-shield-keyhole-line')} Two-factor and sessions</button>
          <button class="v27-btn quiet" data-act="done-security">${icon('ri-check-line')} Mark done</button>`
      })}
      ${step({
        key: 'ai',
        title: 'Connect Cody',
        body: ai.configured
          ? `Cody is connected to ${esc(ai.model || 'your provider')}. The key stays on this server; the browser only sends prompts.`
          : 'Cody combines every AI capability into one assistant. Add any OpenAI-compatible endpoint to switch it on; it stays hidden until a key is present.',
        rows: `<form id="ai-form" class="stack-2" style="margin-top:8px">
            <div class="field"><label class="label" for="ai-base">Base URL</label>
              <input class="input" id="ai-base" value="${esc(ai.baseUrl || 'https://api.openai.com/v1')}" placeholder="https://api.openai.com/v1" autocomplete="off" /></div>
            <div class="field"><label class="label" for="ai-model">Model</label>
              <input class="input" id="ai-model" value="${esc(ai.model || 'gpt-4o-mini')}" placeholder="gpt-4o-mini" autocomplete="off" /></div>
            <div class="field"><label class="label" for="ai-key">API key ${ai.hasKey ? '<span class="badge ok">saved</span>' : ''}</label>
              <input class="input" id="ai-key" type="password" placeholder="${ai.hasKey ? 'Replace the saved key' : 'sk-…'}" autocomplete="off" /></div>
            <div class="row"><button class="v27-btn primary" type="submit">${icon('ri-sparkling-2-fill')} ${ai.configured ? 'Save changes' : 'Enable Cody'}</button></div>
          </form>`,
        actions: ''
      })}
      ${step({
        key: 'finish',
        title: 'Start working',
        body: setupComplete()
          ? 'Everything checks out. The 26 interface is still available from Account → Switch interface.'
          : 'Finish the identity, apps, security and AI steps to mark this workspace ready.',
        actions: `<button class="v27-btn primary" data-go="home">${icon('ri-arrow-right-line')} Go to Home</button>`
      })}`;

    stepsHost.querySelectorAll('[data-go]').forEach((node) =>
      node.addEventListener('click', () => {
        const target = node.dataset.go;
        if (target === 'home') ctx.openHome();
        else ctx.openTab(target);
      })
    );
    stepsHost.querySelectorAll('[data-act]').forEach((node) =>
      node.addEventListener('click', () => {
        const act = node.dataset.act;
        if (act === 'done-identity' || act === 'done-apps' || act === 'done-security' || act === 'done-storage') {
          mark(act.replace('done-', ''));
          return;
        }
        if (act === 'admin-branding' || act === 'admin-backup') ctx.openTab('admin');
        else if (act === 'me-security') ctx.openTab('me');
      })
    );

    const lock = stepsHost.querySelector('#lock-minutes');
    lock?.addEventListener('change', () => {
      try {
        localStorage.setItem('cc:lockAfter', lock.value);
      } catch {
        /* private mode */
      }
      toast(`Lock after ${lock.value} minutes`);
      paint();
    });

    const form = stepsHost.querySelector('#ai-form');
    form?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const baseUrl = form.querySelector('#ai-base').value.trim();
      const model = form.querySelector('#ai-model').value.trim();
      const apiKey = form.querySelector('#ai-key').value.trim();
      const button = form.querySelector('button[type=submit]');
      button.disabled = true;
      try {
        await api('/api/assistant', { method: 'PUT', body: { baseUrl, model, apiKey } });
        ai = await api('/api/assistant');
        toast(ai.configured ? 'Cody is ready' : 'Saved — add a key to switch Cody on');
        if (ai.configured) mark('ai');
        else paint();
        ctx.refreshCody?.();
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        button.disabled = false;
      }
    });
  }

  paint();
  api('/api/assistant').then((value) => {
    ai = value;
    paint();
  }).catch(() => {});
  api('/api/defender/posture').then((value) => {
    posture = value;
    paint();
  }).catch(() => {});

  return () => {};
}
