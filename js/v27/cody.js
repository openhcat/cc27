/**
 * Cody — one assistant for every AI surface.
 *
 * It folds the six AI capability apps (actions, understanding, planning,
 * writing, reliability, assistants) into one panel. It can see the workspace
 * only through the server context endpoint, asks for Defender permission every
 * time a file is read, and refuses admin, App Store and entitlement changes.
 */

import { api, esc, icon, openModal, toast } from '../core.js';

const GROUPS = [
  { icon: 'ri-flashlight-line', name: 'Actions', desc: 'Task capture, follow-ups, workflow recommendations and natural-language commands.' },
  { icon: 'ri-compass-3-line', name: 'Understanding', desc: 'Ask this workspace, catch up on a thread, compare documents and search across projects.' },
  { icon: 'ri-route-line', name: 'Planning', desc: 'Health briefs, capacity, scenarios, goal alignment and dashboards.' },
  { icon: 'ri-quill-pen-line', name: 'Writing', desc: 'Briefs, audience-aware rewrites, templates, document Q&A and visual outlines.' },
  { icon: 'ri-shield-check-line', name: 'Reliability', desc: 'Duplicate and inconsistency checks, missing-information prompts and citations.' },
  { icon: 'ri-robot-2-line', name: 'Assistants', desc: 'Workspace, meeting, task, search, workflow and project-risk helpers that propose, never apply.' }
];

const BLOCKED =
  /\b(admin|administrator|app ?store|registry|install app|uninstall|enterprise|licen[cs]e|billing|seat limit|permission|role|acl|sso|backup|restore|delete (the )?server|drop (the )?database)\b/i;
const FILE_READ =
  /\b(file|files|document|documents|folder|folders|read|open|summari[sz]e|review|search|find|attach|workspace|drive)\b/i;

const PROMPTS = [
  'Brief me on my workspace',
  'What changed this week?',
  'Plan my next three days',
  'Draft a customer update'
];

let panel = null;
let messages = [];
let config = null;
let busy = false;
let contextAllowed = false;
let mounted = false;

export function codyAvailable() {
  return Boolean(config?.configured);
}

export async function loadCody() {
  try {
    config = await api('/api/assistant');
  } catch {
    config = { configured: false };
  }
  return config;
}

function now() {
  return new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function bubble(kind, text) {
  const node = document.createElement('div');
  node.className = `v27-msg ${kind}`;
  node.textContent = text;
  panel?.querySelector('.v27-cody-body')?.appendChild(node);
  scrollLog();
  return node;
}

function scrollLog() {
  const body = panel?.querySelector('.v27-cody-body');
  if (body) body.scrollTop = body.scrollHeight;
}

function welcome() {
  if (messages.length) return '';
  return `<div class="v27-cap"><i class="ri-information-line"></i><div><b>Review-first, always</b><span>Cody proposes changes; you approve them. It cannot change Admin, the App Store, Enterprise apps or anyone else's permissions.</span></div></div>
    <div class="v27-msg note">Reading a file needs a Defender permission prompt every time. Nothing is read in the background.</div>
    <div class="v27-cody-cap">${GROUPS.map(
      (group) => `<div class="v27-cap"><i class="${group.icon}"></i><div><b>${esc(group.name)}</b><span>${esc(group.desc)}</span></div></div>`
    ).join('')}</div>`;
}

export function openCody() {
  if (!codyAvailable()) {
    toast('Enable AI in Setup to use Cody', 'error');
    return;
  }
  if (panel) return;
  panel = document.createElement('aside');
  panel.className = 'v27-cody';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Cody, the CoolCloud assistant');
  panel.innerHTML = `<header class="v27-cody-head">
      <span class="v27-cody-orb"><i class="ri-sparkling-2-fill"></i></span>
      <div class="grow" style="min-width:0"><b>Cody <em>beta</em></b><span>${esc(config?.model || 'Your AI provider')} · whole workspace</span></div>
      <button class="v27-iconbtn" data-cody-close aria-label="Close Cody"><i class="ri-close-line"></i></button>
    </header>
    <div class="v27-cody-body">
      ${welcome()}
      ${messages.map((message) => `<div class="v27-msg ${message.role}">${esc(message.content)}</div>`).join('')}
    </div>
    <form class="v27-cody-form" id="cody-form">
      <textarea id="cody-input" rows="1" placeholder="Ask Cody about your workspace…" aria-label="Message Cody"></textarea>
      <button class="v27-send" type="submit" aria-label="Send"><i class="ri-arrow-up-line"></i></button>
    </form>`;
  document.body.appendChild(panel);
  mounted = true;
  const input = panel.querySelector('#cody-input');
  input?.focus();

  panel.querySelector('[data-cody-close]')?.addEventListener('click', closeCody);
  panel.querySelectorAll('[data-prompt]').forEach((node) => node.addEventListener('click', () => sendPrompt(node.dataset.prompt)));
  panel.querySelector('#cody-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    sendPrompt(input.value);
  });
  input?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendPrompt(input.value);
    }
  });
  paintPrompts();
  scrollLog();
}

function paintPrompts() {
  const body = panel?.querySelector('.v27-cody-body');
  if (!body || body.querySelector('.v27-prompts')) return;
  const wrap = document.createElement('div');
  wrap.className = 'v27-prompts';
  wrap.innerHTML = PROMPTS.map((prompt) => `<button type="button" class="v27-prompt" data-prompt="${esc(prompt)}">${esc(prompt)}</button>`).join('');
  body.appendChild(wrap);
  wrap.querySelectorAll('[data-prompt]').forEach((node) => node.addEventListener('click', () => sendPrompt(node.dataset.prompt)));
}

export function closeCody() {
  panel?.remove();
  panel = null;
}

export function toggleCody() {
  if (panel) closeCody();
  else openCody();
}

/* ------------------------------- permission ------------------------------ */

function askFilePermission() {
  return new Promise((resolve) => {
    const { dialog, close } = openModal({
      title: 'Defender permission',
      sub: 'Cody asked to read workspace files',
      body: `<div class="v27-perm">
          <b>Cody wants to read the workspace index</b>
          <p class="small" style="margin:0">This shares the name, size and last-modified time of recently changed files with your AI provider, plus the open tasks and upcoming events it needs to answer. File contents are opened one at a time, only after this prompt.</p>
          <ul>
            <li>Allowed once for this request — nothing is remembered.</li>
            <li>Admin, App Store and Enterprise settings are never included.</li>
            <li>Defender keeps the audit entry with your name and the time.</li>
          </ul>
        </div>`,
      actions: [
        { label: 'Deny', kind: 'ghost' },
        { label: 'Allow once', kind: 'primary' }
      ],
      onClose: () => resolve(false)
    });
    dialog.querySelectorAll('[data-action]').forEach((node, index) => {
      node.addEventListener('click', () => {
        resolve(index === 1);
        close();
      });
    });
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) resolve(false);
    });
  });
}

function blockedAnswer() {
  return 'That request touches administration, the App Store, Enterprise entitlements or another account\'s permissions. Cody cannot read or change those. An administrator has to do it in Admin, and every change stays audited.';
}

/* --------------------------------- send ---------------------------------- */

async function sendPrompt(raw) {
  const text = String(raw || '').trim();
  if (!text || busy) return;
  if (BLOCKED.test(text)) {
    bubble('user', text);
    messages.push({ role: 'user', content: text });
    bubble('bot', blockedAnswer());
    messages.push({ role: 'assistant', content: blockedAnswer() });
    const input = panel?.querySelector('#cody-input');
    if (input) input.value = '';
    return;
  }
  const input = panel?.querySelector('#cody-input');
  if (input) input.value = '';

  bubble('user', text);
  messages.push({ role: 'user', content: text });

  let context = '';
  if (FILE_READ.test(text) && !contextAllowed) {
    const ok = await askFilePermission();
    if (!ok) {
      const answer = 'No permission was given, so I did not read any files. Ask again when you want me to include the workspace.';
      bubble('bot', answer);
      messages.push({ role: 'assistant', content: answer });
      return;
    }
    contextAllowed = true;
  }
  if (contextAllowed) {
    try {
      const data = await api('/api/assistant/context');
      context = [
        'Recent files:',
        ...(data.recentFiles || []).slice(0, 20).map((file) => `- ${file.path} (${Math.max(1, Math.round(file.size / 1024))} KB)`),
        '',
        'Open tasks:',
        ...(data.tasks || []).slice(0, 12).map((task) => `- ${task.title}${task.due ? ` (due ${task.due})` : ''}`),
        '',
        'Upcoming events:',
        ...(data.events || []).slice(0, 10).map((event) => `- ${event.title} at ${event.start_at}`)
      ].join('\n');
    } catch {
      context = '';
    }
  }

  const assistant = bubble('bot', '…');
  const send = panel?.querySelector('.v27-send');
  if (send) send.disabled = true;
  busy = true;
  let answer = '';
  try {
    const response = await fetch('/api/assistant/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: messages.filter((message) => message.content),
        model: config?.model,
        context
      })
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.error || `Provider error (${response.status})`);
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const json = JSON.parse(payload);
          if (json.error) throw new Error(json.error);
          const delta = json.choices?.[0]?.delta?.content || '';
          if (delta) {
            answer += delta;
            assistant.textContent = answer;
            scrollLog();
          }
        } catch (err) {
          if (err.message && !err.message.includes('JSON')) throw err;
        }
      }
    }
    if (!answer) {
      answer = 'The provider returned an empty answer. Try a shorter question or check the model in Setup.';
      assistant.textContent = answer;
    }
    messages.push({ role: 'assistant', content: answer });
  } catch (err) {
    assistant.textContent = err.message || 'Cody could not answer.';
    assistant.classList.add('note');
  } finally {
    busy = false;
    if (send) send.disabled = false;
    if (!panel) mounted = false;
  }
}

export function resetCody() {
  messages = [];
  contextAllowed = false;
}
