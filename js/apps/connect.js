import { api, confirmDialog, esc, icon, initials, openModal, toast } from '../core.js';
import { openActivity, openTab } from '../shell.js';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const EMOJI = ['👍', '🎉', '✅', '❤️', '😂', '👀', '🙏', '🔥', '🚀', '💡', '😅', '👏', '🤝', '📌', '☕', '🐛'];

function isDm(room) {
  return /^dm-\d+-\d+$/.test(room);
}

function dmRoom(a, b) {
  const [low, high] = [Number(a), Number(b)].sort((x, y) => x - y);
  return `dm-${low}-${high}`;
}

function dmPeer(room, meId) {
  const match = /^dm-(\d+)-(\d+)$/.exec(room);
  if (!match) return null;
  const ids = [Number(match[1]), Number(match[2])];
  return ids.find((id) => id !== Number(meId)) ?? ids[0];
}

function toB64(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)));
}

function fromB64(value) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

async function deriveKey(passphrase, room) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: encoder.encode(`coolcloud:${room}`), iterations: 120000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptText(key, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(text));
  return JSON.stringify({ v: 1, iv: toB64(iv), data: toB64(cipher) });
}

async function decryptText(key, payload) {
  try {
    const parsed = JSON.parse(payload);
    if (!parsed || parsed.v !== 1) return { text: payload, encrypted: false };
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(parsed.iv) }, key, fromB64(parsed.data));
    return { text: decoder.decode(plain), encrypted: true };
  } catch {
    return { text: null, encrypted: true };
  }
}

function dayLabel(value) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86400000);
  const same = (a, b) => a.toDateString() === b.toDateString();
  if (same(date, today)) return 'Today';
  if (same(date, yesterday)) return 'Yesterday';
  return date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
}

function clock(value) {
  return new Date(value).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function shortTime(value) {
  if (!value) return '';
  const date = new Date(value);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return clock(value);
  const days = Math.round((now - date) / 86400000);
  if (days < 7) return date.toLocaleDateString(undefined, { weekday: 'short' });
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'numeric' });
}

function linkify(text) {
  return esc(text)
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/(^|\s)@([a-z0-9._-]{2,32})/gi, '$1<span class="mention">@$2</span>')
    .replace(/`([^`\n]+)`/g, '<code>$1</code>');
}

export default function mount(root, ctx) {
  const me = ctx.user;
  let socket = null;
  let activeRoom = ctx.params.get('room') || 'general';
  let rooms = [];
  let people = [];
  let members = [];
  let messages = [];
  let query = '';
  let keys = {};
  let passphrases = {};
  let typingTimers = new Map();
  let channel = null;
  let threadOf = 0;
  let threadData = null;
  let panel = '';
  let panelData = null;
  let customers = null;
  let status = { emoji: '💬', text: 'Available' };
  let emojiPop = null;
  let workspaces = [];
  let bots = [];
  let botCatalog = [];
  let activeWorkspace = localStorage.getItem('cc:connect:workspace') || '';

  let disposed = false;
  let peer = null;
  let localStream = null;
  let callTimer = null;
  let meterFrame = null;
  let audioContext = null;

  try {
    passphrases = JSON.parse(localStorage.getItem('cc:connect:passphrases') || '{}');
  } catch {
    passphrases = {};
  }

  root.innerHTML = `<div class="cn" id="cn">
    <nav class="cn-rail" aria-label="Workspace">
      <button class="cn-rail-btn" data-rail="chat" aria-current="true" title="Connect">${icon('fa-solid fa-comment-dots')}</button>
      <button class="cn-rail-btn" data-rail="search" title="Search messages">${icon('fa-solid fa-magnifying-glass')}</button>
      <button class="cn-rail-btn" data-rail="saved" title="Saved items">${icon('fa-regular fa-bookmark')}</button>
      <button class="cn-rail-btn" data-rail="activity" title="Activity">${icon('fa-regular fa-bell')}</button>
      <button class="cn-rail-btn" data-rail="bots" title="Bots">${icon('fa-solid fa-robot')}</button>
      <div class="cn-rail-sep"></div>
      <div id="rail-people" class="stack-1" style="display:grid;gap:5px;width:100%;justify-items:center"></div>
      <div class="cn-rail-spacer"></div>
      <button class="cn-rail-btn" data-rail="customers" title="Customers">${icon('fa-regular fa-address-book')}</button>
      <button class="cn-rail-btn" data-rail="app-drawer" title="All apps">${icon('fa-solid fa-grip')}</button>
      <button class="cn-rail-btn" data-rail="me" title="${esc(me.name || me.username)}">${icon('fa-regular fa-circle-user')}</button>
    </nav>

    <aside class="cn-side">
      <div class="cn-side-head">
        <button class="cn-ws" id="ws" title="Switch workspace">
          <span class="cn-ws-name" id="cn-ws-name">${esc(ctx.server?.name || 'CoolCloud')}</span>
          ${icon('fa-solid fa-chevron-down')}
        </button>
        <button class="icon-btn" id="side-new" title="New channel">${icon('fa-solid fa-pen-to-square')}</button>
      </div>
      <div class="cn-search">
        <div class="input-group">
          ${icon('fa-solid fa-magnifying-glass')}
          <input id="cn-filter" placeholder="Jump to…" aria-label="Filter conversations" autocomplete="off" />
        </div>
      </div>
      <div class="cn-scroll" id="cn-side-list"></div>
      <div class="cn-side-foot">
        <button class="cn-me" id="cn-status">
          <span class="avatar">${esc(initials(me.name || me.username))}</span>
          <span class="grow" style="min-width:0">
            <span class="cn-me-name truncate" style="display:block">${esc(me.name || me.username)}</span>
            <span class="cn-me-sub truncate" style="display:block" id="my-status">${esc(status.emoji)} ${esc(status.text)}</span>
          </span>
          <span class="dot on"></span>
        </button>
      </div>
    </aside>

    <section class="cn-main" id="cn-main">
      <header class="cn-head">
        <div style="min-width:0">
          <div class="cn-head-title"><span id="room-name">…</span></div>
          <div class="cn-head-sub" id="room-sub"></div>
        </div>
        <div class="cn-topic" id="room-topic" title="Edit the channel topic"></div>
        <div class="cn-head-actions">
          <button class="icon-btn" data-panel="pins" title="Pinned messages">${icon('fa-solid fa-thumbtack')}</button>
          <button class="icon-btn" data-panel="saved" title="Saved items">${icon('fa-regular fa-bookmark')}</button>
          <button class="icon-btn" data-panel="search" title="Search messages">${icon('fa-solid fa-magnifying-glass')}</button>
          <span class="divider-v"></span>
          <button class="icon-btn" data-call="voice" title="Start a voice call">${icon('fa-solid fa-phone')}</button>
          <button class="icon-btn" data-call="video" title="Start a video call">${icon('fa-solid fa-video')}</button>
          <button class="icon-btn" data-channel-settings title="Channel settings">${icon('fa-solid fa-sliders')}</button>
          <button class="btn quiet sm" data-open-invite>${icon('fa-solid fa-user-plus')} Invite</button>
        </div>
      </header>

      <div class="cn-log" id="cn-log"></div>

      <div class="cn-composer">
        <div class="cn-input">
          <textarea id="cn-text" rows="1" placeholder="Message"></textarea>
          <div class="cn-input-bar">
            <span class="cn-lock" id="cn-lock"></span>
            <span class="grow"></span>
            <button class="btn ghost sm" id="cn-key" title="Room key">${icon('fa-solid fa-key')}</button>
            <button class="btn primary sm" id="cn-send">${icon('fa-solid fa-paper-plane')} Send</button>
          </div>
        </div>
        <div class="cn-slash" id="cn-slash"></div>
        <div class="cn-foot-hint" id="cn-hint">Enter sends · Shift + Enter adds a line · Type / for commands</div>
      </div>
      <div id="cn-panel-host"></div>
    </section>
    <aside class="cn-thread" id="cn-thread" hidden></aside>
  </div>`;

  const cn = root.querySelector('#cn');
  const log = root.querySelector('#cn-log');
  const textarea = root.querySelector('#cn-text');

  /* ------------------------------- rendering ------------------------------ */

  function peerOf(room) {
    return isDm(room) ? people.find((person) => Number(person.id) === Number(dmPeer(room, me.id))) || null : null;
  }

  function roomMeta(room) {
    return rooms.find((item) => item.room === room) || null;
  }

  function roomLabel(room) {
    if (isDm(room)) return peerOf(room)?.name || 'Direct message';
    return room;
  }

  function onlineIds() {
    return new Set(members.map((member) => Number(member.id)));
  }

  function renderSide() {
    const list = root.querySelector('#cn-side-list');
    if (!list) return;
    const online = onlineIds();
    const needle = query.trim().toLowerCase();
    const inWorkspace = (room) => !room.workspace || room.workspace === activeWorkspace;
    const channels = rooms.filter((room) => !room.dm && !room.archived && inWorkspace(room));
    const dms = rooms.filter((room) => room.dm);
    const match = (room) => !needle || roomLabel(room.room).toLowerCase().includes(needle);
    const groups = [
      { title: 'Channels', items: channels.filter(match) },
      { title: 'Direct messages', items: dms.filter(match) }
    ];
    list.innerHTML = `
      ${groups
        .map(
          (group) => `<div class="cn-group"><span>${group.title}</span><button data-new-channel title="New channel">${icon(
            'fa-solid fa-plus'
          )}</button></div>
          ${
            group.items.length
              ? group.items
                  .map(
                    (room) => `<button class="cn-row ${room.room === activeRoom ? 'active' : ''} ${room.unread ? 'unread' : ''}" data-room="${esc(room.room)}">
                      ${room.dm ? `<span class="avatar sm">${esc(initials(room.name))}</span>` : icon(room.private ? 'fa-solid fa-lock' : 'fa-solid fa-hashtag')}
                      <span class="grow truncate">${esc(roomLabel(room.room))}</span>
                      ${room.unread ? `<span class="cn-row-badge">${room.unread > 99 ? '99+' : room.unread}</span>` : `<span class="cn-time">${esc(shortTime(room.lastAt))}</span>`}
                      ${room.dm && online.has(Number(room.peerId)) ? '<span class="presence on"></span>' : ''}
                    </button>`
                  )
                  .join('')
              : `<p class="hint" style="padding:4px 8px">${
                  group.title === 'Channels'
                    ? needle
                      ? 'No channel matches.'
                      : 'No channels yet — create one.'
                    : needle
                      ? 'No one matches.'
                      : 'No conversations yet — start one from a customer.'
                }</p>`
          }`
        )
        .join('')}
      <div class="cn-group"><span>Tools</span></div>
      <button class="cn-row" data-panel="customers">${icon('fa-regular fa-address-book')}<span class="grow">Customers</span><span class="badge neutral">CRM</span></button>
      <button class="cn-row" data-panel="saved">${icon('fa-regular fa-bookmark')}<span class="grow">Saved items</span></button>
      <button class="cn-row" data-panel="pins">${icon('fa-solid fa-thumbtack')}<span class="grow">Pinned here</span></button>
      <button class="cn-row" data-panel="bots">${icon('fa-solid fa-robot')}<span class="grow">Bots</span><span class="badge neutral">${bots.length}</span></button>
      <button class="cn-row" data-solo>${icon('fa-solid fa-phone')}<span class="grow">Test a call</span><span class="badge neutral">You</span></button>
    `;

    list.querySelectorAll('[data-room]').forEach((node) => node.addEventListener('click', () => selectRoom(node.dataset.room)));
    list.querySelectorAll('[data-new-channel]').forEach((node) => node.addEventListener('click', () => channelForm()));
    list.querySelectorAll('[data-panel]').forEach((node) => node.addEventListener('click', () => openPanel(node.dataset.panel)));
    list.querySelectorAll('[data-solo]').forEach((node) => node.addEventListener('click', () => startSoloCall(false)));

    root.querySelector('#rail-people').innerHTML = people
      .slice(0, 5)
      .map(
        (person) => `<button class="cn-rail-ava" data-rail-dm="${person.id}" title="${esc(person.name)}">
          ${esc(initials(person.name))}
          <span class="presence ${online.has(Number(person.id)) ? 'on' : ''}"></span>
        </button>`
      )
      .join('');
    root.querySelectorAll('[data-rail-dm]').forEach((node) => {
      node.addEventListener('click', () => selectRoom(dmRoom(me.id, node.dataset.railDm)));
    });
  }

  function renderHead() {
    if (!root.querySelector('#room-name')) return;
    const direct = isDm(activeRoom);
    const person = peerOf(activeRoom);
    root.querySelector('#room-name').innerHTML = direct
      ? `<span class="avatar sm">${esc(initials(person?.name || '?'))}</span> ${esc(person?.name || 'Direct message')}`
      : `${icon(channel?.private ? 'fa-solid fa-lock' : 'fa-solid fa-hashtag')} ${esc(activeRoom)}`;
    const others = members.filter((member) => Number(member.id) !== Number(me.id));
    const count = channel?.private ? channel.members.length : others.length + 1;
    root.querySelector('#room-sub').textContent = direct
      ? person
        ? `@${person.username} · direct message`
        : 'Direct message'
      : `${count} member${count === 1 ? '' : 's'}${others.length ? ` · ${others.length} here now` : ''}`;
    const topic = root.querySelector('#room-topic');
    topic.textContent = direct
      ? 'Direct messages stay between the two of you.'
      : channel?.topic || (channel?.private ? 'Private channel · add a topic' : 'Add a topic to keep everyone aligned');
    const lock = root.querySelector('#cn-lock');
    lock.className = `cn-lock ${passphrases[activeRoom] ? 'locked' : ''}`;
    lock.innerHTML = direct
      ? `${icon('fa-solid fa-lock')} Stored on this server`
      : passphrases[activeRoom]
        ? `${icon('fa-solid fa-lock')} Encrypted`
        : `${icon('fa-solid fa-lock-open')} No room key`;
    root.querySelector('#cn-key').classList.toggle('hidden', direct);
    root.querySelector('[data-open-invite]').classList.toggle('hidden', direct);
    root.querySelector('[data-channel-settings]').classList.toggle('hidden', direct);
    textarea.placeholder = direct ? `Message ${person?.name || ''}`.trim() : `Message #${activeRoom}`;
    root.querySelector('#my-status').textContent = `${status.emoji} ${status.text}`;
  }

  function reactionsHtml(message) {
    return message.reactions?.length
      ? `<div class="cn-react">${message.reactions
          .map(
            (reaction) => `<button class="${reaction.mine ? 'mine' : ''}" data-react="${message.id}" data-emoji="${esc(
              reaction.emoji
            )}" title="${reaction.count} reaction${reaction.count === 1 ? '' : 's'}">${esc(reaction.emoji)} <b>${reaction.count}</b></button>`
          )
          .join('')}</div>`
      : '';
  }

  function messageActions(message) {
    const mine = Number(message.senderId) === Number(me.id);
    return `<div class="cn-msg-acts">
      <button class="icon-btn" data-emoji-open="${message.id}" title="React">${icon('fa-regular fa-face-smile')}</button>
      <button class="icon-btn" data-thread="${message.id}" title="Reply in thread">${icon('fa-solid fa-comment-dots')}</button>
      <button class="icon-btn" data-save="${message.id}" title="Save for later">${icon('fa-regular fa-bookmark')}</button>
      <button class="icon-btn" data-pin="${message.id}" title="Pin">${icon('fa-solid fa-thumbtack')}</button>
      ${mine ? `<button class="icon-btn" data-edit="${message.id}" title="Edit">${icon('fa-solid fa-pen')}</button>` : ''}
      ${mine || me.role === 'admin' ? `<button class="icon-btn" data-del="${message.id}" title="Delete">${icon('fa-regular fa-trash-can')}</button>` : ''}
      <button class="icon-btn" data-copy="${message.id}" title="Copy">${icon('fa-regular fa-copy')}</button>
    </div>`;
  }

  function renderMessages() {
    if (!log.isConnected) return;
    if (!messages.length) {
      log.innerHTML = `<div class="cn-empty">${icon('fa-regular fa-comments')}
        <p>${isDm(activeRoom) ? 'This is the start of your conversation.' : `No messages in #${esc(activeRoom)} yet.`}</p>
        <div class="row" style="justify-content:center;gap:6px">
          ${isDm(activeRoom) ? '' : `<button class="btn quiet sm" data-open-invite>${icon('fa-solid fa-user-plus')} Invite someone</button>`}
          <button class="btn ghost sm" data-channel-settings>${icon('fa-solid fa-sliders')} Channel settings</button>
        </div>
      </div>`;
      log.querySelector('[data-open-invite]')?.addEventListener('click', openInvite);
      log.querySelector('[data-channel-settings]')?.addEventListener('click', () => channelForm());
      return;
    }
    let lastDay = '';
    log.innerHTML = messages
      .map((message) => {
        let divider = '';
        const day = dayLabel(message.createdAt);
        if (day !== lastDay) {
          divider = `<div class="cn-day"><span>${esc(day)}</span></div>`;
          lastDay = day;
        }
        if (message.system) {
          return `${divider}<div class="cn-sys">${icon('fa-solid fa-user-plus')}<span>${esc(message.text)}</span></div>`;
        }
        const mine = Number(message.senderId) === Number(me.id);
        return `${divider}<div class="cn-msg" data-msg="${message.id}">
          <span class="cn-msg-ava ${mine ? 'me' : ''}">${esc(initials(message.senderName))}</span>
          <div class="cn-msg-body">
            <div class="cn-msg-head">
              <span class="cn-msg-name">${esc(message.senderName)}${mine ? ' (you)' : ''}</span>
              <span class="cn-msg-time">${esc(clock(message.createdAt))}${message.editedAt ? ' · edited' : ''}</span>
            </div>
            <div class="cn-msg-text ${message.deleted ? 'removed' : ''}">${
              message.deleted
                ? 'This message was deleted.'
                : message.locked
                  ? '<em>Encrypted — set the room key to read this.</em>'
                  : linkify(message.body)
            }</div>
            ${reactionsHtml(message)}
            ${
              message.replyCount
                ? `<button class="cn-thread-link" data-thread="${message.id}">${icon('fa-solid fa-comment-dots')} ${message.replyCount} repl${
                    message.replyCount === 1 ? 'y' : 'ies'
                  }</button>`
                : ''
            }
          </div>
          ${messageActions(message)}
        </div>`;
      })
      .join('');
    log.querySelectorAll('[data-copy]').forEach((node) => {
      node.addEventListener('click', () => {
        const message = messages.find((item) => String(item.id) === node.dataset.copy);
        if (message && !message.locked) {
          navigator.clipboard?.writeText(message.body);
          toast('Message copied');
        }
      });
    });
    log.querySelectorAll('[data-react]').forEach((node) => {
      node.addEventListener('click', () => react(Number(node.dataset.react), node.dataset.emoji));
    });
    log.querySelectorAll('[data-emoji-open]').forEach((node) => {
      node.addEventListener('click', (event) => {
        event.stopPropagation();
        openEmoji(Number(node.dataset.emojiOpen), node);
      });
    });
    log.querySelectorAll('[data-thread]').forEach((node) => node.addEventListener('click', () => openThread(Number(node.dataset.thread))));
    log.querySelectorAll('[data-save]').forEach((node) => node.addEventListener('click', () => toggleSave(Number(node.dataset.save))));
    log.querySelectorAll('[data-pin]').forEach((node) => node.addEventListener('click', () => togglePin(Number(node.dataset.pin))));
    log.querySelectorAll('[data-edit]').forEach((node) => node.addEventListener('click', () => editMessage(Number(node.dataset.edit))));
    log.querySelectorAll('[data-del]').forEach((node) => node.addEventListener('click', () => removeMessage(Number(node.dataset.del))));
    log.scrollTop = log.scrollHeight;
  }

  /* -------------------------------- emoji --------------------------------- */

  function closeEmoji() {
    emojiPop?.remove();
    emojiPop = null;
  }

  function openEmoji(messageId, anchor) {
    closeEmoji();
    const rect = anchor.getBoundingClientRect();
    emojiPop = document.createElement('div');
    emojiPop.className = 'cn-emoji-pop';
    emojiPop.style.left = `${Math.min(window.innerWidth - 230, rect.left)}px`;
    emojiPop.style.top = `${Math.min(window.innerHeight - 90, rect.bottom + 4)}px`;
    emojiPop.innerHTML = EMOJI.map((emoji) => `<button type="button" data-pick="${emoji}">${emoji}</button>`).join('');
    document.body.appendChild(emojiPop);
    emojiPop.addEventListener('click', (event) => {
      const button = event.target.closest('[data-pick]');
      if (!button) return;
      react(messageId, button.dataset.pick);
      closeEmoji();
    });
    setTimeout(() => {
      document.addEventListener('click', closeEmoji, { once: true });
    }, 10);
  }

  async function react(messageId, emoji) {
    try {
      await api(`/api/connect/messages/${messageId}/react`, { method: 'POST', body: { emoji } });
      await refreshMessages();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  /* --------------------------------- data --------------------------------- */

  async function loadWorkspaces() {
    try {
      const data = await api('/api/connect/workspaces');
      workspaces = data.workspaces || [];
      if (!workspaces.some((workspace) => workspace.id === activeWorkspace)) {
        activeWorkspace = data.active || workspaces[0]?.id || '';
        localStorage.setItem('cc:connect:workspace', activeWorkspace);
        window.dispatchEvent(new CustomEvent('cc:workspace-changed'));
      }
      const current = workspaces.find((workspace) => workspace.id === activeWorkspace);
      const label = root.querySelector('#cn-ws-name');
      if (label && current) label.textContent = current.name;
    } catch {
      workspaces = [];
    }
  }

  async function loadBots() {
    try {
      const data = await api(`/api/connect/bots?workspace=${encodeURIComponent(activeWorkspace)}`);
      bots = data.bots || [];
      botCatalog = data.catalog || [];
    } catch {
      bots = [];
    }
  }

  async function loadLists() {
    try {
      const [data, statusData] = await Promise.all([api('/api/connect/channels'), api('/api/connect/status')]);
      rooms = data.rooms || [];
      people = data.people || [];
      status = statusData || status;
    } catch (err) {
      toast(err.message, 'error');
    }
    await loadWorkspaces();
    await loadBots();
    renderSide();
    renderHead();
  }

  async function refreshMessages() {
    try {
      const data = await api(`/api/connect/messages?room=${encodeURIComponent(activeRoom)}`);
      channel = data.channel || null;
      messages = await hydrate(data.messages || []);
      renderMessages();
      renderHead();
      if (threadOf) openThread(threadOf, { quiet: true });
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function ensureKey(room, { ask = false } = {}) {
    if (keys[room]) return keys[room];
    if (!passphrases[room]) {
      if (!ask) return null;
      const passphrase = await askPassphrase(room);
      if (!passphrase) return null;
      passphrases[room] = passphrase;
      localStorage.setItem('cc:connect:passphrases', JSON.stringify(passphrases));
    }
    keys[room] = await deriveKey(passphrases[room], room);
    renderHead();
    renderSide();
    return keys[room];
  }

  function askPassphrase(room) {
    return new Promise((resolve) => {
      openModal({
        title: `Room key for #${room}`,
        sub: 'Everyone who wants to read this room needs the same passphrase. It never leaves your device.',
        body: `<div class="field"><label class="label">Passphrase</label><input class="input" id="pass" type="password" autocomplete="new-password" /></div>
          <p class="hint" style="margin-top:8px">Leave empty to send unencrypted messages.</p>`,
        actions: [
          { label: 'Cancel', kind: 'ghost', onClick: () => resolve(null) },
          { label: 'Unlock', kind: 'primary', onClick: ({ dialog }) => resolve(dialog.querySelector('#pass').value) }
        ]
      });
    });
  }

  async function hydrate(list) {
    const key = await ensureKey(activeRoom);
    return Promise.all(
      list.map(async (message) => {
        if (Number(message.senderId) === 0 || message.senderName === 'system' || message.senderName === 'telegram') {
          return { ...message, system: true, text: message.body, body: '' };
        }
        if (!key) return { ...message, locked: false };
        const result = await decryptText(key, message.body);
        return { ...message, body: result.text ?? '', locked: result.text === null };
      })
    );
  }

  /* ------------------------------- realtime ------------------------------- */

  function connect() {
    const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
    socket = new WebSocket(`${protocol}://${location.host}/ws`);
    socket.addEventListener('open', () => send({ type: 'join', room: activeRoom }));
    socket.addEventListener('close', () => {
      if (disposed) return;
      setTimeout(connect, 2400);
    });
    socket.addEventListener('error', () => socket.close());
    socket.addEventListener('message', async (event) => {
      if (disposed) return;
      let payload;
      try {
        payload = JSON.parse(event.data);
      } catch {
        return;
      }
      if (payload.type === 'error') {
        toast(payload.error || 'That conversation is not yours', 'error');
        return;
      }
      if (payload.type === 'history') {
        if (payload.room !== activeRoom) return;
        messages = await hydrate(payload.messages || []);
        renderMessages();
        return;
      }
      if (payload.type === 'message') {
        const mine = Number(payload.senderId) === Number(me.id);
        if (payload.room !== activeRoom) {
          if (!mine) {
            const target = roomMeta(payload.room);
            if (target) target.unread = Number(target.unread || 0) + 1;
            renderSide();
          }
          return;
        }
        const key = await ensureKey(activeRoom);
        if (Number(payload.senderId) === 0) {
          messages.push({ ...payload, system: true, text: payload.body, body: '' });
          renderMessages();
          return;
        }
        const result = key ? await decryptText(key, payload.body) : { text: payload.body, encrypted: false };
        messages.push({ ...payload, body: result.text ?? '', locked: result.text === null, reactions: [], replyCount: 0 });
        renderMessages();
        if (payload.parentId && threadOf && Number(payload.parentId) === Number(threadOf)) openThread(threadOf, { quiet: true });
        if (!mine) markRead();
        return;
      }
      if (payload.type === 'presence') {
        if (payload.room === activeRoom) members = payload.members || [];
        renderSide();
        renderHead();
        return;
      }
      if (payload.type === 'typing') {
        noteTyping(payload.senderName);
        return;
      }
      if (payload.type === 'signal') handleSignal(payload);
    });
  }

  function noteTyping(name) {
    const hint = root.querySelector('#cn-hint');
    if (!hint || !name) return;
    clearTimeout(typingTimers.get(name));
    typingTimers.set(
      name,
      setTimeout(() => typingTimers.delete(name), 2600)
    );
    const names = [...typingTimers.keys()];
    hint.textContent = names.length
      ? `${names.join(', ')} ${names.length === 1 ? 'is' : 'are'} typing…`
      : 'Enter sends · Shift + Enter adds a line · Type / for commands';
  }

  function send(payload) {
    if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload));
  }

  async function markRead() {
    const last = messages[messages.length - 1];
    const room = roomMeta(activeRoom);
    if (room) room.unread = 0;
    try {
      await api(`/api/connect/channels/${encodeURIComponent(activeRoom)}/read`, {
        method: 'POST',
        body: { lastId: last?.id || 0 }
      });
    } catch {
      /* read state is a convenience */
    }
  }

  /* ------------------------------ navigation ------------------------------ */

  function selectRoom(room) {
    if (!room) return;
    if (room === activeRoom) {
      textarea.focus();
      return;
    }
    send({ type: 'leave', room: activeRoom });
    activeRoom = room;
    messages = [];
    members = [];
    channel = null;
    closeThread();
    messages = [];
    renderHead();
    renderSide();
    log.innerHTML = `<div class="cn-empty">${icon('fa-solid fa-circle-notch', 'fa-spin')}<p>Loading…</p></div>`;
    send({ type: 'join', room });
    history.replaceState(null, '', `#/cc:connect?room=${encodeURIComponent(room)}`);
    sessionStorage.setItem('cc:lastRoute', `cc:connect?room=${encodeURIComponent(room)}`);
    refreshMessages().then(() => {
      markRead();
      renderSide();
    });
    textarea.focus();
  }

  function channelForm(room = '') {
    const existing = room ? roomMeta(room) : null;
    const isNew = !existing;
    openModal({
      title: isNew ? 'New channel' : `#${room} settings`,
      sub: isNew ? 'Channels keep a topic, a description and an optional member list.' : 'Only the owner or an admin can change these.',
      wide: true,
      body: `<form id="channel-form" class="stack-3">
        ${
          isNew
            ? `<div class="field"><label class="label">Name</label><input class="input" name="room" placeholder="design" autocomplete="off" required /></div>`
            : ''
        }
        <div class="field"><label class="label">Topic</label><input class="input" name="topic" value="${esc(existing?.topic || '')}" placeholder="What is this channel for?" maxlength="160" /></div>
        <div class="field"><label class="label">Description</label><textarea class="input" name="description" rows="2" maxlength="600">${esc(existing?.description || '')}</textarea></div>
        <label class="check"><input type="checkbox" name="private" ${existing?.private ? 'checked' : ''} />
          <span><span class="strong small">Private channel</span><span class="tiny dim" style="display:block">Only the people you pick can read it.</span></span></label>
        <div class="field"><label class="label">Members</label>
          <div class="stack-1" style="max-height:190px;overflow:auto;border:1px solid var(--border);border-radius:8px;padding:6px">
            ${people
              .map(
                (person) => `<label class="check"><input type="checkbox" name="member" value="${person.id}" ${
                  existing?.members?.includes(Number(person.id)) ? 'checked' : ''
                } /><span class="small">${esc(person.name)} <span class="tiny dim">@${esc(person.username)}</span></span></label>`
              )
              .join('')}
          </div>
        </div>
      </form>`,
      actions: [
        { label: 'Cancel', kind: 'ghost' },
        {
          label: isNew ? 'Create channel' : 'Save channel',
          kind: 'primary',
          onClick: async ({ dialog }) => {
            const form = dialog.querySelector('#channel-form');
            const name = isNew
              ? form.room.value.trim().toLowerCase().replace(/[^a-z0-9- ]/g, '').slice(0, 40)
              : room;
            if (!name) return false;
            const members = [...form.querySelectorAll('input[name="member"]:checked')].map((node) => Number(node.value));
            try {
              await api('/api/connect/channels', {
                method: 'POST',
                body: {
                  room: name,
                  topic: form.topic.value,
                  description: form.description.value,
                  private: form.private.checked,
                  members,
                  workspace: activeWorkspace
                }
              });
              toast(isNew ? `#${name} created` : 'Channel updated');
              await loadLists();
              if (isNew) selectRoom(name);
              else refreshMessages();
            } catch (err) {
              toast(err.message, 'error');
              return false;
            }
          }
        }
      ]
    });
  }

  /* -------------------------------- panels -------------------------------- */

  function closePanel() {
    panel = '';
    panelData = null;
    const host = root.querySelector('#cn-panel-host');
    if (host) host.innerHTML = '';
  }

  async function openPanel(next) {
    if (panel === next) return closePanel();
    panel = next;
    panelData = null;
    const host = root.querySelector('#cn-panel-host');
    host.innerHTML = `<aside class="cn-panel">
      <div class="cn-panel-head"><b>${next === 'search' ? 'Search messages' : next === 'pins' ? 'Pinned messages' : next === 'saved' ? 'Saved items' : next === 'bots' ? 'Bots' : 'Customers'}</b>
        <span class="grow"></span><button class="icon-btn sm" data-close-panel aria-label="Close">${icon('fa-solid fa-xmark')}</button></div>
      <div class="cn-panel-body" id="cn-panel-body"><div class="skeleton" style="height:60px"></div></div>
    </aside>`;
    host.querySelector('[data-close-panel]').addEventListener('click', closePanel);
    if (next === 'search') return renderSearchPanel();
    if (next === 'pins') return renderPinsPanel();
    if (next === 'saved') return renderSavedPanel();
    if (next === 'bots') return renderBotsPanel();
    return renderCustomersPanel();
  }

  /* ------------------------------ workspaces ------------------------------ */

  function workspaceMenu() {
    openModal({
      title: 'Workspaces',
      sub: 'Each workspace keeps its own channels, bots and members. Switch without leaving Connect.',
      body: `<div class="stack-1">${
        workspaces
          .map(
            (workspace) => `<button class="cn-row ${workspace.id === activeWorkspace ? 'active' : ''}" data-select-workspace="${esc(
              workspace.id
            )}" style="width:100%">
              ${icon('fa-solid fa-people-group')}
              <span class="grow truncate">${esc(workspace.name)}</span>
              <span class="badge neutral">${workspace.channels}</span>
            </button>`
          )
          .join('') || '<p class="hint">No workspaces yet.</p>'
      }</div>`,
      actions: [
        { label: 'Close', kind: 'ghost' },
        {
          label: 'New workspace',
          kind: 'primary',
          onClick: () => {
            if (me.role !== 'admin') {
              toast('Only an administrator can add a workspace', 'error');
              return false;
            }
            workspaceForm();
          }
        }
      ],
      onMount: (dialog, close) => {
        dialog.querySelectorAll('[data-select-workspace]').forEach((node) => {
          node.addEventListener('click', () => {
            activeWorkspace = node.dataset.selectWorkspace;
            localStorage.setItem('cc:connect:workspace', activeWorkspace);
            window.dispatchEvent(new CustomEvent('cc:workspace-changed'));
            const picked = workspaces.find((workspace) => workspace.id === activeWorkspace);
            const label = root.querySelector('#cn-ws-name');
            if (label) label.textContent = picked?.name || ctx.server?.name || 'Connect';
            close();
            loadLists().then(() => {
              const first = rooms.find((room) => !room.dm && !room.archived);
              if (first) selectRoom(first.room);
              else refreshMessages();
            });
          });
        });
      }
    });
  }

  function workspaceForm() {
    openModal({
      title: 'New workspace',
      sub: 'A separate team, division or customer: its own channels, bots and membership.',
      body: `<form id="ws-form" class="stack-3">
        <div class="field"><label class="label">Name</label><input class="input" name="name" placeholder="Defence programme" required /></div>
        <div class="field"><label class="label">Description</label><input class="input" name="description" placeholder="Who works here and what they run" /></div>
      </form>`,
      actions: [
        { label: 'Cancel', kind: 'ghost' },
        {
          label: 'Create workspace',
          kind: 'primary',
          onClick: async ({ dialog }) => {
            const form = dialog.querySelector('#ws-form');
            const name = form.name.value.trim();
            if (!name) return false;
            try {
              const created = await api('/api/connect/workspaces', {
                method: 'POST',
                body: { name, description: form.description.value }
              });
              activeWorkspace = created.id;
              localStorage.setItem('cc:connect:workspace', activeWorkspace);
              window.dispatchEvent(new CustomEvent('cc:workspace-changed'));
              await loadLists();
              toast(`${name} is ready`);
            } catch (err) {
              toast(err.message, 'error');
              return false;
            }
          }
        }
      ]
    });
  }

  /* -------------------------------- bots --------------------------------- */

  function botEndpoint(token) {
    return `${location.origin}/api/public/connect/bot/${token}`;
  }

  function showBotToken(bot, token) {
    openModal({
      title: `${bot.name} token`,
      sub: 'Treat this like a password. It only grants posting into Connect, nothing else.',
      body: `<div class="field"><label class="label">Endpoint</label><code class="mono small" style="word-break:break-all">${esc(
        botEndpoint(token)
      )}</code></div>
      <div class="field"><label class="label">Example</label><code class="mono small" style="display:block;white-space:pre-wrap">curl -X POST "${esc(
        botEndpoint(token)
      )}" -H "Content-Type: application/json" -d '{"room":"general","text":"Build passed"}'</code></div>`,
      actions: [{ label: 'Done', kind: 'primary' }]
    });
  }

  async function createBot(entry = null) {
    openModal({
      title: entry ? `Install ${entry.name}` : 'New bot',
      sub: 'Bots post into a channel through one HTTP endpoint. No SDK required.',
      body: `<form id="bot-form" class="stack-3">
        <div class="field"><label class="label">Name</label><input class="input" name="name" value="${esc(
          entry?.name || ''
        )}" placeholder="Build monitor" required /></div>
        <div class="field"><label class="label">Description</label><input class="input" name="description" value="${esc(
          entry?.description || ''
        )}" placeholder="What it posts" /></div>
      </form>`,
      actions: [
        { label: 'Cancel', kind: 'ghost' },
        {
          label: entry ? 'Install bot' : 'Create bot',
          kind: 'primary',
          onClick: async ({ dialog }) => {
            const form = dialog.querySelector('#bot-form');
            const name = form.name.value.trim();
            if (!name) return false;
            try {
              const created = await api('/api/connect/bots', {
                method: 'POST',
                body: {
                  name,
                  description: form.description.value,
                  workspace: activeWorkspace,
                  catalogId: entry?.id || '',
                  icon: entry?.icon || ''
                }
              });
              await loadBots();
              renderSide();
              renderBotsPanel();
              showBotToken({ name }, created.token);
            } catch (err) {
              toast(err.message, 'error');
              return false;
            }
          }
        }
      ]
    });
  }

  async function renderBotsPanel() {
    const body = panelBody();
    if (!body) return;
    await loadBots();
    const installed = bots
      .map(
        (bot) => `<div class="cn-hit">
          <b>${icon(bot.icon || 'fa-solid fa-robot')} ${esc(bot.name)}</b>
          <p>${esc(bot.description || 'No description')} <span class="tiny dim">@${esc(bot.username)}</span></p>
          <div class="row gap-1" style="display:flex;gap:6px;flex-wrap:wrap">
            ${bot.token ? `<button class="btn ghost sm" data-bot-token="${esc(bot.id)}">Token</button>` : ''}
            <button class="btn ghost sm" data-publish-bot="${esc(bot.id)}" data-published="${bot.published ? '1' : '0'}">${
              bot.published ? 'Unpublish' : 'Publish'
            }</button>
            <button class="btn ghost sm" data-remove-bot="${esc(bot.id)}">Remove</button>
          </div>
        </div>`
      )
      .join('');
    const available = botCatalog
      .filter((entry) => !bots.some((bot) => bot.catalogId === entry.id))
      .map(
        (entry) => `<button class="cn-row" data-install-bot="${esc(entry.id)}" style="width:100%">
          ${icon(entry.icon)}
          <span class="grow">${esc(entry.name)}<span class="tiny dim" style="display:block">${esc(entry.description)}</span></span>
          ${icon('fa-solid fa-download')}
        </button>`
      )
      .join('');
    body.innerHTML = `<div class="stack-2">
      <div class="cn-group"><span>Installed</span><button data-new-bot title="New bot">${icon('fa-solid fa-plus')}</button></div>
      ${installed || '<p class="hint">No bots in this workspace yet.</p>'}
      <div class="cn-group"><span>App store</span></div>
      ${available || '<p class="hint">Every catalogue bot is installed.</p>'}
      <p class="hint">Publishing a bot lists it in the public Connect bot catalogue.</p>
    </div>`;
    body.querySelector('[data-new-bot]')?.addEventListener('click', () => createBot());
    body.querySelectorAll('[data-install-bot]').forEach((node) =>
      node.addEventListener('click', () => createBot(botCatalog.find((entry) => entry.id === node.dataset.installBot)))
    );
    body.querySelectorAll('[data-bot-token]').forEach((node) =>
      node.addEventListener('click', () => {
        const bot = bots.find((item) => item.id === node.dataset.botToken);
        if (bot?.token) showBotToken(bot, bot.token);
        else toast('Rotate the token to see a new one', 'error');
      })
    );
    body.querySelectorAll('[data-publish-bot]').forEach((node) =>
      node.addEventListener('click', async () => {
        await api(`/api/connect/bots/${node.dataset.publishBot}/publish`, {
          method: 'POST',
          body: { published: node.dataset.published !== '1' }
        });
        await loadBots();
        renderBotsPanel();
      })
    );
    body.querySelectorAll('[data-remove-bot]').forEach((node) =>
      node.addEventListener('click', async () => {
        await api(`/api/connect/bots/${node.dataset.removeBot}`, { method: 'DELETE' });
        await loadBots();
        renderSide();
        renderBotsPanel();
      })
    );
  }

  function panelBody() {
    return root.querySelector('#cn-panel-body');
  }

  async function renderSearchPanel() {
    const body = panelBody();
    if (!body) return;
    body.innerHTML = `<div class="input-group" style="height:30px">${icon('fa-solid fa-magnifying-glass')}<input id="cn-search-q" placeholder="Search every conversation" autocomplete="off" /></div><div id="cn-search-hits"></div>`;
    const input = body.querySelector('#cn-search-q');
    const hits = body.querySelector('#cn-search-hits');
    const run = async () => {
      const q = input.value.trim();
      if (q.length < 2) {
        hits.innerHTML = '<p class="hint">Type at least two characters.</p>';
        return;
      }
      try {
        const data = await api(`/api/connect/search?q=${encodeURIComponent(q)}`);
        hits.innerHTML = data.messages?.length
          ? data.messages
              .map(
                (message) => `<button class="cn-hit" data-jump="${message.id}" data-room="${esc(message.room)}" style="display:block;width:100%;text-align:left">
                  <b>${esc(message.label)}</b> <time>${esc(shortTime(message.createdAt))}</time>
                  <p>${esc(message.senderName)}: ${esc(message.body).slice(0, 160)}</p>
                </button>`
              )
              .join('')
          : '<p class="hint">Nothing matched.</p>';
        hits.querySelectorAll('[data-jump]').forEach((node) => {
          node.addEventListener('click', () => {
            selectRoom(node.dataset.room);
            closePanel();
          });
        });
      } catch (err) {
        hits.innerHTML = `<p class="hint">${esc(err.message)}</p>`;
      }
    };
    let timer;
    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(run, 240);
    });
    input.focus();
  }

  async function renderPinsPanel() {
    const body = panelBody();
    if (!body) return;
    try {
      const data = await api(`/api/connect/pins?room=${encodeURIComponent(activeRoom)}`);
      body.innerHTML = data.pins?.length
        ? data.pins
            .map(
              (message) => `<div class="cn-hit"><b>${esc(message.senderName)}</b> <time>${esc(shortTime(message.createdAt))}</time>
                <p>${esc(message.body).slice(0, 260)}</p>
                <button class="btn ghost sm" data-unpin="${message.id}">${icon('fa-solid fa-thumbtack')} Unpin</button></div>`
            )
            .join('')
        : '<p class="hint">Nothing pinned in this conversation yet. Hover a message and use the pin.</p>';
      body.querySelectorAll('[data-unpin]').forEach((node) =>
        node.addEventListener('click', async () => {
          await togglePin(Number(node.dataset.unpin));
          renderPinsPanel();
        })
      );
    } catch (err) {
      body.innerHTML = `<p class="hint">${esc(err.message)}</p>`;
    }
  }

  async function renderSavedPanel() {
    const body = panelBody();
    if (!body) return;
    try {
      const data = await api('/api/connect/saved');
      body.innerHTML = data.items?.length
        ? data.items
            .map(
              (message) => `<div class="cn-hit"><b>${esc(message.label)}</b> <time>${esc(shortTime(message.createdAt))}</time>
                <p>${esc(message.body).slice(0, 260)}</p>
                <button class="btn ghost sm" data-open-room="${esc(message.room)}">${icon('fa-solid fa-arrow-right')} Open</button>
                <button class="btn ghost sm" data-unsave="${message.id}">Remove</button></div>`
            )
            .join('')
        : '<p class="hint">Saved messages land here. Hover a message and click the bookmark.</p>';
      body.querySelectorAll('[data-open-room]').forEach((node) =>
        node.addEventListener('click', () => {
          selectRoom(node.dataset.openRoom);
          closePanel();
        })
      );
      body.querySelectorAll('[data-unsave]').forEach((node) =>
        node.addEventListener('click', async () => {
          await toggleSave(Number(node.dataset.unsave));
          renderSavedPanel();
        })
      );
    } catch (err) {
      body.innerHTML = `<p class="hint">${esc(err.message)}</p>`;
    }
  }

  async function renderCustomersPanel() {
    const body = panelBody();
    if (!body) return;
    if (!customers) {
      try {
        customers = await api('/api/connect/customers');
      } catch (err) {
        body.innerHTML = `<p class="hint">${esc(err.message)}</p>`;
        return;
      }
    }
    const contacts = customers.contacts || [];
    body.innerHTML = `
      <p class="hint">Your CRM contacts, with a fast way to call or message them.</p>
      ${
        contacts.length
          ? contacts
              .map(
                (contact) => `<div class="cn-customer">
                  <span class="avatar sm">${esc(initials(contact.name))}</span>
                  <div class="grow" style="min-width:0">
                    <b>${esc(contact.name)}</b>
                    <span class="meta">${esc([contact.company, contact.phone, contact.email].filter(Boolean).join(' · ') || 'No details yet')}</span>
                    <div class="acts">
                      ${contact.phone ? `<button class="btn quiet sm" data-call-customer="${esc(contact.phone)}">${icon('fa-solid fa-phone')} Call</button>` : ''}
                      ${contact.phone ? `<button class="btn quiet sm" data-wa-customer="${esc(contact.phone)}">${icon('fa-brands fa-whatsapp')} WhatsApp</button>` : ''}
                      <button class="btn ghost sm" data-telegram-customer="${esc(contact.name)}">${icon('fa-brands fa-telegram')} Telegram</button>
                    </div>
                  </div>
                </div>`
              )
              .join('')
          : '<p class="hint">No CRM contacts yet. Add people in the CRM app and they show up here.</p>'
      }
      <div class="note" style="font-size:11px">${icon('fa-solid fa-circle-info')} <span>Calls need the Dialer app; WhatsApp needs a Business number.</span></div>
    `;
    body.querySelectorAll('[data-call-customer]').forEach((node) =>
      node.addEventListener('click', () => openTab(`cc:dialer?number=${encodeURIComponent(node.dataset.callCustomer)}`))
    );
    body.querySelectorAll('[data-wa-customer]').forEach((node) =>
      node.addEventListener('click', () => openTab(`cc:whatsapp?to=${encodeURIComponent(node.dataset.waCustomer)}`))
    );
    body.querySelectorAll('[data-telegram-customer]').forEach((node) =>
      node.addEventListener('click', () => {
        const text = `Hi ${node.dataset.telegramCustomer}, `;
        textarea.value = text;
        textarea.focus();
        closePanel();
      })
    );
  }

  /* -------------------------------- thread -------------------------------- */

  function closeThread() {
    threadOf = 0;
    threadData = null;
    cn.classList.remove('has-thread');
    const aside = root.querySelector('#cn-thread');
    aside.hidden = true;
    aside.innerHTML = '';
  }

  async function openThread(id, { quiet = false } = {}) {
    threadOf = Number(id) || 0;
    cn.classList.add('has-thread');
    const aside = root.querySelector('#cn-thread');
    aside.hidden = false;
    if (!quiet) aside.innerHTML = `<div class="cn-empty">${icon('fa-solid fa-circle-notch', 'fa-spin')}<p>Loading thread…</p></div>`;
    try {
      const data = await api(`/api/connect/messages/${threadOf}/replies`);
      const parent = await hydrateOne(data.parent);
      const replies = await Promise.all((data.replies || []).map(hydrateOne));
      threadData = { parent, replies };
      aside.innerHTML = `<div class="cn-thread-head">
          <b>Thread</b>
          <span class="badge">${replies.length}</span>
          <span class="grow"></span>
          <button class="icon-btn sm" data-close-thread aria-label="Close thread">${icon('fa-solid fa-xmark')}</button>
        </div>
        <div class="cn-thread-log">
          <div class="cn-thread-parent"><b>${esc(parent.senderName)} · ${esc(shortTime(parent.createdAt))}</b>${esc(parent.body)}</div>
          ${replies
            .map(
              (reply) => `<div class="cn-thread-reply"><b>${esc(reply.senderName)} · ${esc(shortTime(reply.createdAt))}</b><span>${esc(reply.body)}</span></div>`
            )
            .join('')}
        </div>
        <form class="cn-thread-compose" id="thread-form">
          <textarea id="thread-text" rows="2" placeholder="Reply in thread"></textarea>
          <button class="btn primary sm" type="submit" aria-label="Send reply">${icon('fa-solid fa-paper-plane')}</button>
        </form>`;
      aside.querySelector('[data-close-thread]').addEventListener('click', closeThread);
      const form = aside.querySelector('#thread-form');
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const text = aside.querySelector('#thread-text').value.trim();
        if (!text) return;
        const parentMessage = messages.find((message) => Number(message.id) === Number(threadOf));
        const key = isDm(activeRoom) ? null : await ensureKey(activeRoom);
        const body = key ? await encryptText(key, text) : text;
        send({ type: 'message', room: activeRoom, body, parentId: threadOf });
        aside.querySelector('#thread-text').value = '';
        if (!parentMessage) return;
      });
      setTimeout(() => aside.querySelector('#thread-text')?.focus(), 30);
    } catch (err) {
      aside.innerHTML = `<div class="cn-empty">${icon('fa-solid fa-triangle-exclamation')}<p>${esc(err.message)}</p></div>`;
    }
  }

  async function hydrateOne(message) {
    if (!message) return { body: '', senderName: '', createdAt: '' };
    const key = await ensureKey(activeRoom);
    if (Number(message.senderId) === 0) return { ...message, body: message.body };
    if (!key) return message;
    const result = await decryptText(key, message.body);
    return { ...message, body: result.text ?? '(encrypted)' };
  }

  /* ------------------------------- mutations ------------------------------ */

  async function toggleSave(id) {
    try {
      const result = await api(`/api/connect/messages/${id}/save`, { method: 'POST' });
      toast(result.saved ? 'Saved for later' : 'Removed from saved');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function togglePin(id) {
    try {
      const result = await api(`/api/connect/messages/${id}/pin`, { method: 'POST' });
      toast(result.pinned ? 'Pinned to the channel' : 'Unpinned');
      if (panel === 'pins') renderPinsPanel();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function editMessage(id) {
    const message = messages.find((item) => Number(item.id) === Number(id));
    if (!message) return;
    openModal({
      title: 'Edit message',
      body: `<div class="field"><label class="label">Message</label><textarea class="input" id="edit-body" rows="5">${esc(message.body)}</textarea></div>`,
      actions: [
        { label: 'Cancel', kind: 'ghost' },
        {
          label: 'Save',
          kind: 'primary',
          onClick: async ({ dialog }) => {
            const text = dialog.querySelector('#edit-body').value.trim();
            if (!text) return false;
            try {
              await api(`/api/connect/messages/${id}`, { method: 'PATCH', body: { body: text } });
              await refreshMessages();
              toast('Message updated');
            } catch (err) {
              toast(err.message, 'error');
              return false;
            }
          }
        }
      ]
    });
  }

  async function removeMessage(id) {
    const ok = await confirmDialog({ title: 'Delete message?', message: 'Everyone sees “This message was deleted”.', confirmLabel: 'Delete' });
    if (!ok) return;
    try {
      await api(`/api/connect/messages/${id}`, { method: 'DELETE' });
      await refreshMessages();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  /* -------------------------------- sending ------------------------------- */

  function slashHint() {
    const bar = root.querySelector('#cn-slash');
    const commands = [
      ['/invite', 'invite someone'],
      ['/call', 'start a call'],
      ['/topic', 'set the topic'],
      ['/status', 'set your status'],
      ['/shrug', 'append a shrug'],
      ['/leave', 'leave the channel'],
      ['/dm', 'message a person']
    ];
    bar.innerHTML = commands.map(([command, hint]) => `<button type="button" data-slash="${command}" title="${esc(hint)}">${esc(command)}</button>`).join('');
    bar.querySelectorAll('[data-slash]').forEach((node) =>
      node.addEventListener('click', () => {
        textarea.value = `${node.dataset.slash} `;
        textarea.focus();
        autoGrow();
      })
    );
  }

  async function runSlash(text) {
    const [command, ...rest] = text.slice(1).split(' ');
    const value = rest.join(' ').trim();
    if (command === 'help') {
      toast('/invite · /call · /topic <text> · /status <text> · /shrug · /leave · /dm <name>');
      return true;
    }
    if (command === 'shrug') {
      textarea.value = `${value ? `${value} ` : ''}¯\\_(ツ)_/¯`;
      autoGrow();
      return true;
    }
    if (command === 'invite') {
      openInvite();
      return true;
    }
    if (command === 'call') {
      chooseCall(false);
      return true;
    }
    if (command === 'leave' && !isDm(activeRoom)) {
      const ok = await confirmDialog({ title: `Leave #${activeRoom}?`, message: 'You can be added back by a member.', confirmLabel: 'Leave' });
      if (ok) {
        try {
          await api(`/api/connect/channels/${encodeURIComponent(activeRoom)}/leave`, { method: 'POST' });
          toast(`Left #${activeRoom}`);
          selectRoom('general');
          await loadLists();
        } catch (err) {
          toast(err.message, 'error');
        }
      }
      return true;
    }
    if (command === 'topic' && value) {
      try {
        await api('/api/connect/channels', {
          method: 'POST',
          body: { room: activeRoom, topic: value, description: channel?.description || '', private: Boolean(channel?.private), members: channel?.members || [] }
        });
        await refreshMessages();
        toast('Topic updated');
      } catch (err) {
        toast(err.message, 'error');
      }
      return true;
    }
    if (command === 'status' && value) {
      setStatus(value);
      return true;
    }
    if (command === 'dm' && value) {
      const person = people.find(
        (item) => item.username.toLowerCase() === value.toLowerCase().replace(/^@/, '') || item.name.toLowerCase() === value.toLowerCase()
      );
      if (!person) toast('No member with that name', 'error');
      else selectRoom(dmRoom(me.id, person.id));
      return true;
    }
    toast(`Unknown command /${command}. Try /help.`, 'error');
    return true;
  }

  async function sendMessage() {
    const raw = textarea.value.trim();
    if (!raw) return;
    if (raw.startsWith('/')) {
      textarea.value = '';
      autoGrow();
      await runSlash(raw);
      return;
    }
    const key = isDm(activeRoom) ? null : await ensureKey(activeRoom, { ask: false });
    const payload = key ? await encryptText(key, raw) : raw;
    textarea.value = '';
    autoGrow();
    send({ type: 'message', room: activeRoom, body: payload });
    renderHead();
  }

  function autoGrow() {
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(180, textarea.scrollHeight)}px`;
  }

  function setStatus(text) {
    openModal({
      title: 'Set your status',
      sub: 'Shown next to your name in Connect and in the quick window.',
      body: `<div class="field-row">
          <div class="field" style="max-width:90px"><label class="label">Emoji</label><input class="input" id="status-emoji" value="${esc(status.emoji)}" maxlength="4" /></div>
          <div class="field"><label class="label">Status</label><input class="input" id="status-text" value="${esc(text || status.text)}" maxlength="80" /></div>
        </div>`,
      actions: [
        { label: 'Cancel', kind: 'ghost' },
        {
          label: 'Save status',
          kind: 'primary',
          onClick: async ({ dialog }) => {
            const next = {
              emoji: dialog.querySelector('#status-emoji').value.trim() || '💬',
              text: dialog.querySelector('#status-text').value.trim() || 'Available'
            };
            try {
              await api('/api/connect/status', { method: 'PUT', body: next });
              status = { ...status, ...next };
              renderHead();
              toast('Status updated');
            } catch (err) {
              toast(err.message, 'error');
              return false;
            }
          }
        }
      ]
    });
  }

  /* -------------------------------- invites ------------------------------- */

  function openInvite() {
    if (isDm(activeRoom)) return openDirectMessage();
    openModal({
      title: `Invite to #${activeRoom}`,
      sub: 'They get a chime and an entry in Activity.',
      wide: true,
      body: `<form id="invite-form" class="stack-3">
        <div class="field">
          <label class="label">Username</label>
          <input class="input" name="username" list="invite-people" placeholder="sam" autocomplete="off" required />
          <datalist id="invite-people">${people
            .map((person) => `<option value="${esc(person.username)}">${esc(person.name)}</option>`)
            .join('')}</datalist>
          <span class="hint">Pick an existing member or type a new username.</span>
        </div>
        ${
          me.role === 'admin'
            ? `<div class="field-row">
                <div class="field"><label class="label">Display name</label><input class="input" name="name" placeholder="For new accounts" /></div>
                <div class="field"><label class="label">Email</label><input class="input" name="email" type="email" placeholder="Optional" /></div>
              </div>
              <p class="hint">A free username creates the account here. CoolCloud shows you a one-time password to pass on.</p>`
            : `<p class="hint">Only administrators can create accounts for usernames that do not exist yet.</p>`
        }
      </form>`,
      actions: [
        { label: 'Cancel', kind: 'ghost' },
        {
          label: 'Send invite',
          kind: 'primary',
          onClick: async ({ dialog }) => {
            const form = dialog.querySelector('#invite-form');
            const username = form.username.value.trim();
            if (!username) return false;
            let result;
            try {
              result = await api('/api/connect/invite', {
                method: 'POST',
                body: { room: activeRoom, username, name: form.name?.value || '', email: form.email?.value || '' }
              });
            } catch (err) {
              toast(err.message, 'error');
              return false;
            }
            toast(`${result.user.name} was invited to #${activeRoom}`);
            if (result.created) setTimeout(() => showCredentials(result.created, activeRoom), 40);
            await loadLists();
            send({ type: 'join', room: activeRoom });
          }
        }
      ]
    });
  }

  function showCredentials(created, room) {
    openModal({
      title: 'Account created',
      sub: 'Share these once. The password is not shown again.',
      body: `<div class="stack-3">
        <div class="kv-list">
          <div class="kv"><span class="k">Username</span><span class="v">${esc(created.username)}</span></div>
          <div class="kv"><span class="k">Password</span><span class="v">${esc(created.password)}</span></div>
          <div class="kv"><span class="k">Invited to</span><span class="v">#${esc(room)}</span></div>
        </div>
        <p class="hint">They sign in at this address. Ask them to change the password in Me → Security.</p>
      </div>`,
      actions: [
        { label: 'Done', kind: 'ghost' },
        {
          label: 'Copy',
          kind: 'primary',
          onClick: () => {
            navigator.clipboard?.writeText(`Username: ${created.username}\nPassword: ${created.password}`);
            toast('Credentials copied');
            setTimeout(() => openInvite(), 60);
            return true;
          }
        }
      ]
    });
  }

  function openDirectMessage() {
    openModal({
      title: 'New direct message',
      body: `<div class="stack-1">${
        people.length
          ? people
              .map(
                (person) => `<button class="cn-row" data-pick-dm="${person.id}">
                  <span class="avatar sm">${esc(initials(person.name))}</span>
                  <span class="grow">${esc(person.name)}</span>
                  <span class="meta">@${esc(person.username)}</span>
                </button>`
              )
              .join('')
          : '<p class="hint">No other members yet. Invite someone to a channel first.</p>'
      }</div>`,
      onMount: (dialog, close) => {
        dialog.querySelectorAll('[data-pick-dm]').forEach((node) => {
          node.addEventListener('click', () => {
            close();
            selectRoom(dmRoom(me.id, node.dataset.pickDm));
          });
        });
      }
    });
  }

  /* --------------------------------- calls -------------------------------- */

  function stageShell(inner) {
    document.getElementById('call-stage')?.remove();
    const stage = document.createElement('div');
    stage.className = 'call-stage';
    stage.id = 'call-stage';
    stage.innerHTML = inner;
    document.body.appendChild(stage);
    return stage;
  }

  async function openMedia(video) {
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video });
      return localStream;
    } catch (err) {
      toast(`Cannot open microphone or camera: ${err.message}`, 'error');
      return null;
    }
  }

  function mountMeter(stage, stream) {
    const bar = stage.querySelector('#call-meter > span');
    if (!bar || !stream) return;
    try {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 512;
      audioContext.createMediaStreamSource(stream).connect(analyser);
      const buffer = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!document.body.contains(stage)) return;
        analyser.getByteTimeDomainData(buffer);
        let sum = 0;
        for (const value of buffer) {
          const normal = (value - 128) / 128;
          sum += normal * normal;
        }
        const rms = Math.sqrt(sum / buffer.length);
        bar.style.transform = `scaleX(${Math.min(1, rms * 4.6)})`;
        meterFrame = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      /* meter is decoration */
    }
  }

  function startTimer(stage) {
    const started = Date.now();
    const label = stage.querySelector('#call-clock');
    callTimer = setInterval(() => {
      if (!label) return;
      const seconds = Math.floor((Date.now() - started) / 1000);
      label.textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
    }, 1000);
  }

  async function startSoloCall(video = true) {
    if (peer) return toast('A call is already running', 'error');
    const stream = await openMedia(video);
    if (!stream) return;
    const stage = stageShell(`
      <div class="call-top">
        <strong>Call with yourself</strong>
        <span class="badge">Test</span>
        <span class="grow"></span>
        <span class="badge" id="call-clock">00:00</span>
      </div>
      <div class="call-body">
        ${
          video
            ? '<video id="call-media" class="mirror" autoplay muted playsinline></video>'
            : `<div class="call-self">
                <span class="avatar xl" style="background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.16);color:#f2efe9">${esc(
                  initials(me.name || me.username)
                )}</span>
                <div class="call-self-title">Only you in this call</div>
              </div>`
        }
      </div>
      <div class="call-self" style="padding:0 20px">
        <p class="call-self-sub">${
          video
            ? 'This is exactly what others see when you start a video call. No one else is connected.'
            : 'Your microphone is live. No one else is connected, so you can check levels safely.'
        }</p>
        <div class="call-meter" id="call-meter"><span></span></div>
      </div>
      <div class="call-bar">
        <button class="call-btn" id="toggle-mic" title="Mute">${icon('fa-solid fa-microphone')}</button>
        ${video ? `<button class="call-btn" id="toggle-cam" title="Turn camera off">${icon('fa-solid fa-video')}</button>` : ''}
        <button class="call-btn hang" id="hangup" title="End call">${icon('fa-solid fa-phone-slash')}</button>
      </div>
    `);
    const media = stage.querySelector('#call-media');
    if (media) media.srcObject = stream;
    mountMeter(stage, stream);
    startTimer(stage);
    wireControls(stage, stream);
  }

  async function startCall(target, video) {
    if (peer) return toast('A call is already running', 'error');
    const stream = await openMedia(video);
    if (!stream) return;
    peer = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    stream.getTracks().forEach((track) => peer.addTrack(track, stream));
    peer.addEventListener('icecandidate', (event) => {
      if (event.candidate) {
        send({ type: 'signal', room: activeRoom, to: target.id, data: { kind: 'candidate', candidate: event.candidate } });
      }
    });
    peer.addEventListener('track', (event) => {
      const remote = document.getElementById('call-remote');
      if (remote) remote.srcObject = event.streams[0];
    });
    const offer = await peer.createOffer();
    await peer.setLocalDescription(offer);
    send({ type: 'signal', room: activeRoom, to: target.id, data: { kind: 'offer', sdp: offer, video } });
    showPeerStage(target.name, video, stream, 'Calling');
  }

  function showPeerStage(label, video, stream, statusText) {
    const stage = stageShell(`
      <div class="call-top">
        <strong>${esc(label)}</strong>
        <span class="badge" id="call-status">${esc(statusText)}</span>
        <span class="grow"></span>
        <span class="badge" id="call-clock">00:00</span>
      </div>
      <div class="call-body">
        ${
          video
            ? '<video id="call-remote" autoplay playsinline></video>'
            : `<audio id="call-remote" autoplay></audio>
         <div class="call-self">
                <span class="avatar xl" style="background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.16);color:#f2efe9">${esc(
                  initials(label)
                )}</span>
                <div class="call-self-title">${esc(label)}</div>
                <div class="call-self-sub">Voice call · peer to peer</div>
              </div>`
        }
        ${video ? '<div class="call-pip"><video id="call-local" autoplay muted playsinline></video></div>' : ''}
      </div>
      <div class="call-bar">
        <button class="call-btn" id="toggle-mic" title="Mute">${icon('fa-solid fa-microphone')}</button>
        ${video ? `<button class="call-btn" id="toggle-cam" title="Turn camera off">${icon('fa-solid fa-video')}</button>` : ''}
        <button class="call-btn hang" id="hangup" title="End call">${icon('fa-solid fa-phone-slash')}</button>
      </div>
    `);
    const local = stage.querySelector('#call-local');
    if (local) local.srcObject = stream;
    startTimer(stage);
    wireControls(stage, stream);
  }

  function wireControls(stage, stream) {
    const mic = stage.querySelector('#toggle-mic');
    const cam = stage.querySelector('#toggle-cam');
    mic?.addEventListener('click', () => {
      const track = stream.getAudioTracks()[0];
      if (!track) return;
      track.enabled = !track.enabled;
      mic.classList.toggle('off', !track.enabled);
      mic.innerHTML = icon(track.enabled ? 'fa-solid fa-microphone' : 'fa-solid fa-microphone-slash');
    });
    cam?.addEventListener('click', () => {
      const track = stream.getVideoTracks()[0];
      if (!track) return;
      track.enabled = !track.enabled;
      cam.classList.toggle('off', !track.enabled);
      cam.innerHTML = icon(track.enabled ? 'fa-solid fa-video' : 'fa-solid fa-video-slash');
    });
    stage.querySelector('#hangup').addEventListener('click', endCall);
  }

  function chooseCall(video) {
    const others = members.filter((member) => Number(member.id) !== Number(me.id));
    if (!others.length) {
      openModal({
        title: 'No one else is here',
        sub: 'You can still check your camera and microphone on your own.',
        body: `<div class="note">${icon('fa-solid fa-circle-info')} <span>Calls connect two people directly. Invite someone first, then call them from this room.</span></div>`,
        actions: [
          { label: 'Cancel', kind: 'ghost' },
          { label: 'Test call', kind: 'primary', onClick: () => setTimeout(() => startSoloCall(video), 40) }
        ]
      });
      return;
    }
    if (others.length === 1) return startCall(others[0], video);
    openModal({
      title: 'Call someone',
      body: `<div class="stack-1">${others
        .map(
          (member) => `<button class="cn-row" data-pick-call="${member.id}">
            <span class="avatar sm">${esc(initials(member.name))}</span>
            <span class="grow">${esc(member.name)}</span>
          </button>`
        )
        .join('')}</div>`,
      onMount: (dialog, close) => {
        dialog.querySelectorAll('[data-pick-call]').forEach((node) => {
          node.addEventListener('click', () => {
            const target = others.find((member) => String(member.id) === node.dataset.pickCall);
            close();
            if (target) startCall(target, video);
          });
        });
      }
    });
  }

  function endCall() {
    document.getElementById('call-stage')?.remove();
    if (callTimer) clearInterval(callTimer);
    callTimer = null;
    if (meterFrame) cancelAnimationFrame(meterFrame);
    meterFrame = null;
    try {
      peer?.close();
    } catch {
      /* ignore */
    }
    peer = null;
    localStream?.getTracks().forEach((track) => track.stop());
    localStream = null;
    pendingCandidates = [];
  }

  let pendingCandidates = [];

  async function handleSignal(payload) {
    const data = payload.data || {};
    if (data.kind === 'offer') {
      const accepted = await new Promise((resolve) => {
        openModal({
          title: 'Incoming call',
          sub: `${payload.fromName} is calling in ${isDm(activeRoom) ? 'your conversation' : `#${activeRoom}`}`,
          body: '<p class="small muted">Accepting opens your microphone and camera and connects you directly to them.</p>',
          actions: [
            { label: 'Decline', kind: 'ghost', onClick: () => resolve(false) },
            { label: 'Accept', kind: 'primary', onClick: () => resolve(true) }
          ]
        });
      });
      if (!accepted) return;
      const stream = await openMedia(Boolean(data.video));
      if (!stream) return;
      peer = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
      stream.getTracks().forEach((track) => peer.addTrack(track, stream));
      peer.addEventListener('icecandidate', (event) => {
        if (event.candidate) {
          send({ type: 'signal', room: activeRoom, to: payload.from, data: { kind: 'candidate', candidate: event.candidate } });
        }
      });
      peer.addEventListener('track', (event) => {
        const remote = document.getElementById('call-remote');
        if (remote) remote.srcObject = event.streams[0];
      });
      await peer.setRemoteDescription(data.sdp);
      for (const candidate of pendingCandidates) await peer.addIceCandidate(candidate).catch(() => {});
      pendingCandidates = [];
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      send({ type: 'signal', room: activeRoom, to: payload.from, data: { kind: 'answer', sdp: answer } });
      showPeerStage(payload.fromName, Boolean(data.video), stream, 'Connected');
      return;
    }
    if (data.kind === 'answer' && peer) {
      await peer.setRemoteDescription(data.sdp).catch(() => {});
      const label = document.getElementById('call-status');
      if (label) label.textContent = 'Connected';
      return;
    }
    if (data.kind === 'candidate') {
      if (peer && peer.remoteDescription) await peer.addIceCandidate(data.candidate).catch(() => {});
      else pendingCandidates.push(data.candidate);
    }
  }

  /* ------------------------------ wiring ---------------------------------- */

  root.querySelector('[data-rail="chat"]').addEventListener('click', () => textarea.focus());
  root.querySelector('[data-rail="search"]').addEventListener('click', () => openPanel('search'));
  root.querySelector('[data-rail="saved"]').addEventListener('click', () => openPanel('saved'));
  root.querySelector('[data-rail="activity"]').addEventListener('click', () => openActivity());
  root.querySelector('[data-rail="customers"]').addEventListener('click', () => openPanel('customers'));
  root.querySelector('[data-rail="app-drawer"]').addEventListener('click', () => ctx.openDrawer());
  root.querySelectorAll('[data-rail="me"]').forEach((node) => node.addEventListener('click', () => openTab('me')));
  root.querySelector('#side-new').addEventListener('click', () => channelForm());
  root.querySelector('#cn-status').addEventListener('click', () => setStatus());
  root.querySelectorAll('[data-panel]').forEach((node) => node.addEventListener('click', () => openPanel(node.dataset.panel)));
  root.querySelector('[data-open-invite]').addEventListener('click', openInvite);
  root.querySelector('[data-channel-settings]').addEventListener('click', () => channelForm(activeRoom));
  root.querySelector('#room-topic').addEventListener('click', () => {
    if (!isDm(activeRoom)) channelForm(activeRoom);
  });
  root.querySelectorAll('[data-call]').forEach((node) => {
    node.addEventListener('click', () => chooseCall(node.dataset.call === 'video'));
  });
  root.querySelector('#cn-send').addEventListener('click', sendMessage);
  textarea.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });
  textarea.addEventListener('input', () => {
    autoGrow();
    send({ type: 'typing', room: activeRoom });
  });
  root.querySelector('#cn-key').addEventListener('click', async () => {
    const passphrase = await askPassphrase(activeRoom);
    if (passphrase === null) return;
    if (!passphrase) {
      delete passphrases[activeRoom];
      delete keys[activeRoom];
    } else {
      passphrases[activeRoom] = passphrase;
      keys[activeRoom] = await deriveKey(passphrase, activeRoom);
    }
    localStorage.setItem('cc:connect:passphrases', JSON.stringify(passphrases));
    renderHead();
    renderSide();
    send({ type: 'join', room: activeRoom });
    toast(passphrase ? 'Room key set' : 'Room key cleared');
  });
  root.querySelector('#cn-filter').addEventListener('input', (event) => {
    query = event.target.value;
    renderSide();
  });
  root.querySelector('#ws').addEventListener('click', () => workspaceMenu());
  root.querySelector('[data-rail="bots"]').addEventListener('click', () => openPanel('bots'));

  /* M and the topbar meeting button start here. The request survives the tab
     opening because it is also kept in sessionStorage. */
  const meetingShortcut = (event) => {
    if (!disposed) chooseCall(event?.detail?.video !== false);
  };
  window.addEventListener('cc:start-meeting', meetingShortcut);
  let pendingMeeting = false;
  try {
    pendingMeeting = sessionStorage.getItem('cc:startMeeting') !== null;
    if (pendingMeeting) sessionStorage.removeItem('cc:startMeeting');
  } catch {
    pendingMeeting = false;
  }

  slashHint();
  renderHead();
  renderMessages();
  loadLists().then(() => {
    refreshMessages();
    if (pendingMeeting) setTimeout(() => meetingShortcut({ detail: { video: true } }), 520);
  });
  connect();
  textarea.focus();

  return () => {
    disposed = true;
    window.removeEventListener('cc:start-meeting', meetingShortcut);
    endCall();
    closeEmoji();
    socket?.close();
    socket = null;
    for (const timer of typingTimers.values()) clearTimeout(timer);
    typingTimers.clear();
  };
}
