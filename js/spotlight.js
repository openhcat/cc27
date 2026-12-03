/**
 * CoolCloud Spotlight.
 *
 * Alt (Option) opens a command centre in the middle of the screen. It searches
 * apps, open tabs, files, people, events, tasks, mail and Connect threads, and
 * falls back to a web search. The same surface owns the keyboard map:
 *   a  apps        c  new file        m  new meeting
 *   ?  shortcuts   Esc close          Ctrl/⌘ K search
 */

import {
  api,
  debounce,
  esc,
  fileIcon,
  fmtDate,
  icon,
  state,
  toast
} from './core.js';

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const MOD = IS_MAC ? '⌘' : 'Ctrl';

let deps = null;
let scrim = null;
let inited = false;
let altAt = 0;
let altUsed = false;
let requestSeq = 0;

const SHORTCUTS = [
  ['Alt / ⌥', 'Command centre'],
  ['a', 'All apps'],
  ['c', 'New file'],
  ['m', 'Start a meeting'],
  ['g h', 'Go home'],
  ['g f', 'Go to Files'],
  ['g a', 'Trusted Advisor'],
  ['Ctrl K', 'Search'],
  ['?', 'Keyboard shortcuts'],
  ['Esc', 'Close'],
  ['Ctrl W', 'Close tab']
];

export function initSpotlight(bindings) {
  if (inited) return;
  inited = true;
  deps = bindings;
  document.addEventListener('keydown', onGlobalKey);
  document.addEventListener('keyup', onGlobalKeyUp);
}

export function destroySpotlight() {
  if (scrim) closeSpotlight();
}

function isTyping() {
  const tag = document.activeElement?.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable;
}

function isBlocked() {
  if (document.querySelector('.spotlight-scrim')) return false;
  if (document.getElementById('modal-root')?.children.length) return true;
  if (document.querySelector('.call-stage, .sec-panel, .palette-backdrop')) return true;
  return false;
}

function onGlobalKey(event) {
  if (event.key === 'Alt' && !event.repeat && !event.ctrlKey && !event.metaKey) {
    altAt = Date.now();
    altUsed = false;
  } else if (altAt) {
    altUsed = true;
  }

  const mod = event.metaKey || event.ctrlKey;
  if (mod && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    openSpotlight();
    return;
  }
  if (mod || event.altKey || event.shiftKey) return;
  if (isTyping() || isBlocked()) return;

  const key = event.key.toLowerCase();

  if (event.key === '?') {
    event.preventDefault();
    openSpotlight({ help: true });
    return;
  }

  if (key === 'c') {
    event.preventDefault();
    createFile();
    return;
  }
  if (key === 'm') {
    event.preventDefault();
    startMeeting();
    return;
  }

  /* go-to chords: g then h/f/a */
  if (key === 'g') {
    event.preventDefault();
    goChord();
  }
}

function onGlobalKeyUp(event) {
  if (event.key !== 'Alt' || !altAt) return;
  const quick = Date.now() - altAt < 420;
  altAt = 0;
  if (quick && !altUsed && !isTyping() && !isBlocked()) {
    event.preventDefault();
    openSpotlight();
  }
}

function goChord() {
  const handler = (event) => {
    const key = event.key.toLowerCase();
    document.removeEventListener('keydown', handler, true);
    if (key === 'h') deps.openTab('home');
    else if (key === 'f') deps.openTab('cc:files');
    else if (key === 'a') deps.openTab('advisor');
    else if (key === 'm') deps.openTab('meet');
    else if (key === 'c') deps.openTab('cc:calendar');
  };
  document.addEventListener('keydown', handler, true);
  setTimeout(() => document.removeEventListener('keydown', handler, true), 1400);
}

export function createFile() {
  try {
    sessionStorage.setItem('cc:newFile', '1');
  } catch {
    /* private mode */
  }
  deps.openTab('cc:files');
  window.dispatchEvent(new Event('cc:new-file'));
}

export function startMeeting() {
  try {
    sessionStorage.setItem('cc:startMeeting', 'video');
  } catch {
    /* private mode */
  }
  deps.openTab('meet');
}

/* ------------------------------- commands -------------------------------- */

function commandList() {
  const commands = [
    {
      name: 'New file',
      meta: 'Create a document, sheet, deck or folder in Files',
      icon: 'fa-regular fa-file-circle-plus',
      kind: 'Action',
      keys: 'C',
      run: createFile
    },
    {
      name: 'Start a meeting',
      meta: 'Open Connect and start a video call',
      icon: 'fa-solid fa-video',
      kind: 'Action',
      keys: 'M',
      run: startMeeting
    },
    {
      name: 'All apps',
      meta: 'Every installed app, widget and store find',
      icon: 'fa-solid fa-grip',
      kind: 'Action',
      keys: 'A',
      run: () => deps.openDrawer()
    },
    {
      name: 'Search everything',
      meta: 'Files, mail, contacts, tasks, chat and the web',
      icon: 'fa-solid fa-magnifying-glass',
      kind: 'Action',
      run: () => deps.openTab('search')
    },
    {
      name: 'Trusted Advisor',
      meta: 'Protection score, scans, identity and SecureConnect',
      icon: 'fa-solid fa-shield-halved',
      kind: 'Action',
      run: () => deps.openTab('advisor')
    },
    {
      name: 'Keyboard shortcuts',
      meta: 'The whole map, including go-to chords',
      icon: 'fa-regular fa-keyboard',
      kind: 'Action',
      run: () => openSpotlight({ help: true })
    },
    {
      name: 'Home',
      meta: 'Your dashboard and widgets',
      icon: 'fa-solid fa-house',
      kind: 'Go to',
      run: () => deps.openTab('home')
    },
    {
      name: 'Files',
      meta: 'Folders, documents and shared drives',
      icon: 'fa-regular fa-folder-open',
      kind: 'Go to',
      run: () => deps.openTab('cc:files')
    },
    {
      name: 'Activity',
      meta: 'Mentions, invites and approvals',
      icon: 'fa-regular fa-bell',
      kind: 'Go to',
      run: () => deps.openActivity()
    }
  ];

  if (state.user?.role === 'admin') {
    commands.push(
      {
        name: 'Admin settings',
        meta: 'Users, security, SecureConnect and logs',
        icon: 'fa-solid fa-sliders',
        kind: 'Go to',
        run: () => deps.openTab('admin')
      },
      {
        name: 'App Store',
        meta: 'Install apps and widgets',
        icon: 'fa-solid fa-store',
        kind: 'Go to',
        run: () => deps.openTab('store')
      }
    );
  }
  return commands;
}

function appResults() {
  return (state.apps || []).map((app) => ({
    name: app.name,
    meta: app.description || 'Installed app',
    icon: app.icon || 'fa-solid fa-cube',
    kind: 'App',
    keywords: `${app.name} ${app.description || ''} ${app.id}`,
    run: () => deps.openTab(app.id)
  }));
}

function tabResults() {
  return state.tabs
    .filter((tab) => tab.app !== 'home')
    .map((tab) => ({
      name: tab.title,
      meta: `Open tab · ${tab.route}`,
      icon: tab.icon || 'fa-solid fa-window-maximize',
      kind: 'Tab',
      run: () => deps.activateTab(tab.id)
    }));
}

function webResult(query) {
  const text = query.trim();
  if (!text) return [];
  return [
    {
      name: `Search the web for “${text}”`,
      meta: 'DuckDuckGo · opens in a new tab',
      icon: 'fa-solid fa-globe',
      kind: 'Web',
      run: () => window.open(`https://duckduckgo.com/?q=${encodeURIComponent(text)}`, '_blank', 'noopener')
    }
  ];
}

/* ------------------------------- rendering -------------------------------- */

function shell(help) {
  const node = document.createElement('div');
  node.className = 'spotlight-scrim';
  node.innerHTML = `<div class="spotlight ${help ? 'quick-help' : ''}" role="dialog" aria-modal="true" aria-label="Command centre">
    <div class="spot-head">
      ${icon(help ? 'fa-regular fa-keyboard' : 'fa-solid fa-magnifying-glass')}
      <input class="spot-input" id="spot-input" placeholder="${
        help ? 'Keyboard shortcuts' : 'Search apps, files, people, chats… or type a command'
      }" autocomplete="off" spellcheck="false" aria-label="Search CoolCloud" />
      <span class="spot-esc">Esc</span>
    </div>
    <div class="spot-results" id="spot-results"></div>
    <div class="spot-foot">
      <span><span class="kbd">↑</span><span class="kbd">↓</span> move</span>
      <span><span class="kbd">↵</span> open</span>
      <span class="grow"></span>
      <span>Files · apps · people · web</span>
    </div>
  </div>`;
  return node;
}

function normalize(value) {
  return String(value || '').toLowerCase();
}

function matches(item, needle) {
  if (!needle) return true;
  return normalize(`${item.name} ${item.meta} ${item.keywords || ''} ${item.kind || ''}`).includes(needle);
}

function paint(container, groups, selected, run) {
  const flat = groups.flatMap((group) => group.items);
  if (!flat.length) {
    container.innerHTML = `<div class="spot-empty">${icon('fa-regular fa-face-meh')}Nothing matched. Try a file name, a person, or an app.</div>`;
    return flat;
  }
  container.innerHTML = groups
    .filter((group) => group.items.length)
    .map(
      (group) => `<section class="spot-group">
        <div class="spot-group-title">${esc(group.title)}</div>
        ${group.items
          .map((item) => {
            const index = flat.indexOf(item);
            return `<button class="spot-item ${index === selected ? 'active' : ''}" data-spot="${index}">
              <span class="spot-ico">${icon(item.icon || 'fa-solid fa-cube')}</span>
              <span class="spot-text">
                <span class="spot-name">${esc(item.name)}</span>
                <span class="spot-meta">${esc(item.meta || '')}</span>
              </span>
              ${item.keys ? `<span class="spot-kind">${esc(item.keys)}</span>` : `<span class="spot-kind">${esc(item.kind || '')}</span>`}
            </button>`;
          })
          .join('')}
      </section>`
    )
    .join('');
  container.querySelectorAll('[data-spot]').forEach((node) => {
    node.addEventListener('click', () => run(Number(node.dataset.spot)));
    node.addEventListener('mousemove', () => {
      container.querySelectorAll('.spot-item').forEach((other, index) =>
        other.classList.toggle('active', index === Number(node.dataset.spot))
      );
    });
  });
  return flat;
}

function paintHelp(container) {
  container.innerHTML = `<div class="spot-shortcuts">${SHORTCUTS.map(
    ([key, label]) => `<div class="spot-shortcut"><span class="kbd">${esc(key)}</span><span>${esc(label)}</span></div>`
  ).join('')}</div>`;
}

export function openSpotlight({ query = '', help = false } = {}) {
  closeSpotlight();
  scrim = shell(help);
  document.body.appendChild(scrim);
  const input = scrim.querySelector('#spot-input');
  const results = scrim.querySelector('#spot-results');
  let selected = 0;
  let flat = [];
  let currentQuery = query;
  let searchGroups = [];
  let mode = help ? 'help' : 'search';

  const close = () => closeSpotlight();
  const run = (index) => {
    const item = flat[index];
    if (!item) return;
    closeSpotlight();
    item.run();
  };

  const repaint = () => {
    if (mode === 'help') {
      paintHelp(results);
      flat = [];
      return;
    }
    const needle = normalize(currentQuery.trim());
    const commands = commandList().filter((item) => matches(item, needle));
    const apps = appResults().filter((item) => matches(item, needle));
    const tabs = tabResults().filter((item) => matches(item, needle));
    const groups = [
      { title: needle ? 'Commands' : 'Quick actions', items: commands.slice(0, needle ? 6 : 5) },
      { title: 'Installed apps', items: apps.slice(0, needle ? 6 : 8) },
      { title: 'Open tabs', items: tabs.slice(0, 5) },
      ...searchGroups
    ];
    if (needle) {
      const web = webResult(currentQuery);
      if (web.length) groups.push({ title: 'Web', items: web });
    }
    flat = groups.flatMap((group) => group.items);
    selected = Math.min(selected, Math.max(0, flat.length - 1));
    paint(results, groups, selected, run);
    const active = results.querySelector('.spot-item.active');
    active?.scrollIntoView({ block: 'nearest' });
  };

  const remote = debounce(async (text) => {
    const token = ++requestSeq;
    if (text.trim().length < 2) {
      searchGroups = [];
      repaint();
      return;
    }
    let search = null;
    let chat = null;
    try {
      [search, chat] = await Promise.all([
        api(`/api/search?q=${encodeURIComponent(text.trim())}`).catch(() => null),
        api(`/api/connect/search?q=${encodeURIComponent(text.trim())}`).catch(() => null)
      ]);
    } catch {
      /* offline search stays local */
    }
    if (token !== requestSeq || !scrim) return;
    const items = [];
    for (const file of (search?.files || []).slice(0, 7)) {
      items.push({
        name: file.name,
        meta: file.path,
        icon: fileIcon(file.kind, file.name),
        kind: 'File',
        run: () => {
          if (file.kind === 'text') deps.openTab(`cc:editor?file=${encodeURIComponent(file.path)}`);
          else deps.openTab(`viewer?path=${encodeURIComponent(file.path)}`);
        }
      });
    }
    for (const tag of (search?.tags || []).slice(0, 3)) {
      items.push({
        name: tag.name,
        meta: `Tagged ${tag.tags}`,
        icon: 'fa-solid fa-tag',
        kind: 'File',
        run: () => deps.openTab('cc:files')
      });
    }
    for (const person of (search?.people || []).slice(0, 4)) {
      items.push({
        name: person.name,
        meta: person.email || person.organization || 'Contact',
        icon: 'fa-regular fa-address-book',
        kind: 'Person',
        run: () => deps.openTab('cc:contacts')
      });
    }
    for (const event of (search?.events || []).slice(0, 3)) {
      items.push({
        name: event.title,
        meta: fmtDate(event.start, { time: true }),
        icon: 'fa-regular fa-calendar',
        kind: 'Event',
        run: () => deps.openTab('cc:calendar')
      });
    }
    for (const task of (search?.tasks || []).slice(0, 3)) {
      items.push({
        name: task.title,
        meta: task.due ? `Due ${fmtDate(task.due)}` : 'Task',
        icon: 'fa-solid fa-list-check',
        kind: 'Task',
        run: () => deps.openTab('cc:tasks')
      });
    }
    for (const mail of (search?.mail || []).slice(0, 3)) {
      items.push({
        name: mail.subject || '(no subject)',
        meta: `Mail${mail.to ? ` · ${mail.to}` : ''}`,
        icon: 'fa-regular fa-envelope',
        kind: 'Mail',
        run: () => deps.openTab('cc:mail')
      });
    }
    for (const message of (chat?.messages || []).slice(0, 4)) {
      items.push({
        name: message.body || message.text || 'Chat message',
        meta: `${message.room ? `#${message.room}` : 'Connect'}${message.user ? ` · ${message.user}` : ''}`,
        icon: 'fa-regular fa-comments',
        kind: 'Chat',
        run: () => deps.openTab(`cc:connect${message.room ? `?room=${encodeURIComponent(message.room)}` : ''}`)
      });
    }
    searchGroups = items.length ? [{ title: 'In your workspace', items }] : [];
    repaint();
  }, 190);

  const onInput = () => {
    currentQuery = input.value;
    selected = 0;
    searchGroups = [];
    mode = 'search';
    repaint();
    remote(currentQuery);
  };

  input.addEventListener('input', onInput);
  if (query) input.value = query;
  scrim.addEventListener('mousedown', (event) => {
    if (event.target === scrim) close();
  });
  scrim.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (mode === 'help') return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!flat.length) return;
      selected = (selected + (event.key === 'ArrowDown' ? 1 : -1) + flat.length) % flat.length;
      results.querySelectorAll('.spot-item').forEach((node, index) => {
        node.classList.toggle('active', index === selected);
        if (index === selected) node.scrollIntoView({ block: 'nearest' });
      });
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      run(selected);
    }
  });

  if (help) paintHelp(results);
  else {
    repaint();
    remote(query);
  }
  setTimeout(() => input.focus(), 30);
  if (help) input.readOnly = true;
}

export function closeSpotlight() {
  requestSeq += 1;
  if (scrim) {
    scrim.remove();
    scrim = null;
  }
}
