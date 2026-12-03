import { api, esc, icon, openModal, state, toast } from '../core.js';
import { createWhiteboard, normalizeObjects } from '../whiteboard.js';

/**
 * Meeting calls — a lobby for scheduled rooms and a full-screen stage for the
 * call itself.
 *
 * Live presence, hands and chat travel over the existing /ws hub (meet:*) .
 * The board is the same Whiteboards document people open from the sidebar:
 * notes, text, shapes and arrows are saved through the suite API and polled
 * for changes while the call is live. Presentations are opened through
 * Collabora Online with the same WOPI session the document viewer uses, so a
 * deck already in Files can go straight onto the shared stage.
 */

const PRESENTATIONS = new Set(['pptx', 'ppt', 'odp', 'pdf', 'key']);

function initials(name) {
  return String(name || 'You')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

function hueFor(name) {
  let hash = 0;
  for (const char of String(name || '')) hash = (hash * 31 + char.charCodeAt(0)) % 360;
  return 185 + (hash % 90);
}

function normalizeRoom(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function newRoomCode() {
  return `room-${Math.random().toString(36).slice(2, 8)}`;
}

function roomFor(id, title) {
  return normalizeRoom(`meet-${id || title || 'room'}`) || newRoomCode();
}

function whenLabel(value) {
  if (!value) return 'Date to be announced';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

function clockOf(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function folderOf(path) {
  const parts = String(path || '').split('/');
  parts.pop();
  return parts.join(' / ');
}

function extOf(name = '') {
  const index = name.lastIndexOf('.');
  return index === -1 ? '' : name.slice(index + 1).toLowerCase();
}

function deckIcon(ext) {
  if (ext === 'pdf') return 'fa-regular fa-file-pdf';
  if (ext === 'key') return 'fa-regular fa-file-powerpoint';
  return 'fa-regular fa-file-powerpoint';
}

function isoLocal(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}`;
}

export default function mount(root, ctx) {
  const room = normalizeRoom(ctx.params.get('room'));
  if (room) return mountRoom(root, ctx, room);
  return mountLobby(root, ctx);
}

/* ================================= lobby ================================= */

function mountLobby(root, ctx) {
  let events = [];
  let webinars = [];
  let recordings = [];
  let tab = 'upcoming';
  const quickRoom = newRoomCode();

  root.innerHTML = `<div class="mt-lobby">
    <div class="mt-lobby-inner">
      <header class="mt-hero">
        <div class="mt-hero-copy">
          <span class="mt-kicker">${icon('fa-solid fa-circle')} Meeting calls</span>
          <h1>Rooms for the work between the invites.</h1>
          <p>Start a stage in one click, put a deck on the shared board, and let people raise a hand instead of talking over each other.</p>
          <div class="mt-hero-actions">
            <button class="btn primary sm" id="mt-new">${icon('fa-solid fa-video')} New meeting</button>
            <form class="mt-join" id="mt-join">
              ${icon('fa-solid fa-keyboard')}
              <input id="mt-code" placeholder="Paste a room code" aria-label="Room code" autocomplete="off" />
              <button type="submit">Join</button>
            </form>
          </div>
        </div>
        <div class="mt-quick">
          <span class="mt-quick-label">${icon('fa-solid fa-door-open')} Your room is ready</span>
          <div class="mt-quick-code"><span id="mt-quick-code">${esc(quickRoom)}</span>
            <button class="icon-btn sm" id="mt-quick-copy" aria-label="Copy room link" title="Copy room link">${icon(
              'fa-regular fa-copy'
            )}</button>
          </div>
          <div class="mt-quick-actions">
            <button class="btn primary sm" id="mt-quick-open">${icon('fa-solid fa-arrow-right-to-bracket')} Open room</button>
            <button class="btn quiet sm" id="mt-quick-schedule">${icon('fa-regular fa-calendar-plus')} Schedule</button>
          </div>
          <p class="mt-quick-note">Private to this instance. Anyone with the link can join from their browser.</p>
        </div>
      </header>

      <div class="mt-lobby-grid">
        <section class="mt-panel">
          <div class="mt-panel-head">
            <h2>Meetings</h2>
            <span class="grow"></span>
            <div class="mt-tabs" role="tablist" aria-label="Meeting views">
              <button data-meet-tab="upcoming" role="tab" aria-selected="true">Upcoming</button>
              <button data-meet-tab="webinars" role="tab" aria-selected="false">Webinars</button>
              <button data-meet-tab="recordings" role="tab" aria-selected="false">Recordings</button>
            </div>
            <button class="btn quiet sm" id="mt-schedule">${icon('fa-solid fa-plus')} Schedule</button>
          </div>
          <div class="mt-panel-body" id="mt-list"><div class="skeleton" style="height:140px"></div></div>
        </section>

        <aside class="mt-col">
          <section class="mt-panel">
            <h3 class="mt-side-title">${icon('fa-regular fa-clock')} Next up</h3>
            <div class="mt-side-list" id="mt-next"><p class="hint" style="padding:4px 6px">Nothing scheduled.</p></div>
          </section>
          <section class="mt-panel">
            <h3 class="mt-side-title">${icon('fa-solid fa-wand-magic-sparkles')} In every room</h3>
            <div class="mt-tips">
              <div class="mt-tip"><i class="fa-solid fa-layer-group"></i><div><b>Stage mode</b><span>Speakers take the stage, the audience stays one tap away.</span></div></div>
              <div class="mt-tip"><i class="fa-solid fa-hand"></i><div><b>Raise a hand</b><span>Hands wave on every screen and queue the host's attention.</span></div></div>
              <div class="mt-tip"><i class="fa-solid fa-chalkboard"></i><div><b>Shared whiteboard</b><span>Draw together, or present a Collabora deck on the board.</span></div></div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  </div>`;

  const listEl = root.querySelector('#mt-list');
  const nextEl = root.querySelector('#mt-next');

  function joinRoom(code, title = '') {
    const room = normalizeRoom(code);
    if (!room) {
      toast('Enter a room code first', 'error');
      return;
    }
    ctx.openTab(`cc:meet?room=${encodeURIComponent(room)}${title ? `&title=${encodeURIComponent(title)}` : ''}`, {
      title: title || 'Meeting room'
    });
  }

  function sortedEvents() {
    return [...events].sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
  }

  function isUpcoming(event) {
    return new Date(event.start).getTime() >= Date.now() - 60 * 60 * 1000;
  }

  function eventCard(event) {
    const start = new Date(event.start);
    const upcoming = isUpcoming(event);
    const room = roomFor(event.id, event.title);
    return `<article class="mt-event">
      <div class="mt-event-date"><b>${start.toLocaleDateString(undefined, { day: '2-digit' })}</b><span>${start.toLocaleDateString(
        undefined,
        { month: 'short' }
      )}</span></div>
      <div class="mt-event-copy">
        <h3>${esc(event.title || 'Untitled meeting')}</h3>
        <p>${icon('fa-regular fa-clock')} ${esc(clockOf(event.start))}${event.end ? ` – ${esc(clockOf(event.end))}` : ''}
          <span class="mt-chip">${esc(event.calendar || 'Meet')}</span>
          ${event.attendees ? `<span class="mt-chip">${icon('fa-regular fa-user')} ${esc(event.attendees)}</span>` : ''}
        </p>
      </div>
      <div class="mt-event-actions">
        <button class="btn ${upcoming ? 'primary' : 'quiet'} sm" data-join="${esc(room)}" data-title="${esc(
          event.title || 'Meeting'
        )}">${icon(upcoming ? 'fa-solid fa-video' : 'fa-solid fa-rotate-left')} ${upcoming ? 'Join' : 'Open'}</button>
        <button class="icon-btn sm" data-copy-room="${esc(room)}" aria-label="Copy room link" title="Copy room link">${icon(
          'fa-regular fa-copy'
        )}</button>
      </div>
    </article>`;
  }

  function webinarCard(webinar) {
    const data = webinar.data || {};
    return `<article class="mt-event">
      <div class="mt-event-date"><b>${icon('fa-solid fa-tower-broadcast')}</b><span>Webinar</span></div>
      <div class="mt-event-copy">
        <h3>${esc(data.title || 'Untitled webinar')}</h3>
        <p>${icon('fa-regular fa-calendar')} ${esc(whenLabel(data.start))} · ${esc(data.host || 'CoolCloud team')}
          <span class="mt-chip">${icon('fa-solid fa-users')} ${Number(data.registered || 0)} registered</span>
          <span class="mt-chip">${esc(data.duration || '45 min')}</span>
        </p>
      </div>
      <div class="mt-event-actions">
        <button class="btn quiet sm" data-webinar="${esc(webinar.id)}">${icon('fa-solid fa-arrow-right')} Details</button>
      </div>
    </article>`;
  }

  function paint() {
    root.querySelectorAll('[data-meet-tab]').forEach((button) => {
      button.setAttribute('aria-selected', String(button.dataset.meetTab === tab));
    });
    if (tab === 'webinars') {
      listEl.innerHTML = webinars.length
        ? `<div class="mt-section-note" style="display:flex;align-items:center;gap:8px;padding:2px 4px 4px"><span class="grow" style="flex:1"></span><button class="btn primary sm" id="mt-new-webinar">${icon(
            'fa-solid fa-plus'
          )} New webinar</button></div>${webinars.map(webinarCard).join('')}`
        : `<div class="mt-empty">${icon('fa-solid fa-tower-broadcast')}<h2>No webinars yet</h2><p>Schedule a webinar, share the registration page and keep the follow-up here.</p><button class="btn primary sm" id="mt-new-webinar">Create a webinar</button></div>`;
    } else if (tab === 'recordings') {
      listEl.innerHTML = recordings.length
        ? recordings
            .map(
              (file) => `<article class="mt-event">
                <div class="mt-event-date"><b>${icon('fa-solid fa-play')}</b><span>Recording</span></div>
                <div class="mt-event-copy"><h3>${esc(file.name)}</h3><p>${esc(file.path)}${
                  file.size ? ` · ${(file.size / 1024 / 1024).toFixed(1)} MB` : ''
                }</p></div>
                <div class="mt-event-actions"><a class="btn quiet sm" href="#/viewer?path=${encodeURIComponent(
                  file.path
                )}">${icon('fa-solid fa-up-right-from-square')} Open</a></div>
              </article>`
            )
            .join('')
        : `<div class="mt-empty">${icon('fa-solid fa-film')}<h2>No recordings yet</h2><p>Upload a video to Files and it will show up here.</p><a class="btn quiet sm" href="#/cc:files">Open Files</a></div>`;
    } else {
      const upcoming = sortedEvents().filter(isUpcoming);
      const past = sortedEvents().filter((event) => !isUpcoming(event)).reverse();
      listEl.innerHTML =
        upcoming.length || past.length
          ? `${
              upcoming.length
                ? `<div style="padding:2px 4px;color:var(--text-3);font-size:9px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">Upcoming</div>${upcoming
                    .map(eventCard)
                    .join('')}`
                : ''
            }${
              past.length
                ? `<div style="padding:8px 4px 2px;color:var(--text-3);font-size:9px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">Earlier</div>${past
                    .slice(0, 6)
                    .map(eventCard)
                    .join('')}`
                : ''
            }`
          : `<div class="mt-empty">${icon('fa-solid fa-video')}<h2>Your room is ready</h2><p>Start a meeting now or schedule one so it appears on your calendar.</p><button class="btn primary sm" id="mt-empty-schedule">Schedule a meeting</button></div>`;
    }
    nextEl.innerHTML =
      sortedEvents()
        .filter(isUpcoming)
        .slice(0, 3)
        .map(
          (event) => `<div class="mt-next-row"><span class="mt-next-date"><b>${new Date(event.start).toLocaleDateString(
            undefined,
            { month: 'short', day: 'numeric' }
          )}</b></span><span class="grow"><b>${esc(event.title)}</b><small>${esc(whenLabel(event.start))}</small></span><button class="icon-btn sm" data-join="${esc(
            roomFor(event.id, event.title)
          )}" data-title="${esc(event.title)}" aria-label="Join ${esc(event.title)}">${icon('fa-solid fa-video')}</button></div>`
        )
        .join('') || '<p class="hint" style="padding:4px 6px">Nothing scheduled. Start a room instead.</p>';
    wire();
  }

  function wire() {
    listEl.querySelectorAll('[data-join]').forEach((button) => {
      button.addEventListener('click', () => joinRoom(button.dataset.join, button.dataset.title));
    });
    listEl.querySelectorAll('[data-copy-room]').forEach((button) => {
      button.addEventListener('click', () => copyRoom(button.dataset.copyRoom));
    });
    listEl.querySelectorAll('[data-webinar]').forEach((button) => {
      button.addEventListener('click', () => openWebinar(webinars.find((item) => item.id === button.dataset.webinar)));
    });
    listEl.querySelector('#mt-new-webinar')?.addEventListener('click', newWebinar);
    listEl.querySelector('#mt-empty-schedule')?.addEventListener('click', schedule);
    nextEl.querySelectorAll('[data-join]').forEach((button) => {
      button.addEventListener('click', () => joinRoom(button.dataset.join, button.dataset.title));
    });
  }

  function copyRoom(room) {
    const value = `${location.origin}/#/cc:meet?room=${encodeURIComponent(room)}`;
    navigator.clipboard?.writeText(value).then(
      () => toast('Room link copied'),
      () => toast(value, 'info')
    );
  }

  function schedule() {
    const now = new Date();
    now.setMinutes(0, 0, 0);
    now.setHours(now.getHours() + 1);
    const end = new Date(now.getTime() + 45 * 60000);
    openModal({
      title: 'Schedule a meeting',
      body: `<form id="mt-form" class="stack-3">
        <div class="field"><label class="label">Title</label><input class="input" name="title" placeholder="Weekly product sync" required /></div>
        <div class="row" style="gap:8px"><div class="field grow"><label class="label">Starts</label><input class="input" type="datetime-local" name="start" value="${isoLocal(
          now
        )}" required /></div><div class="field grow"><label class="label">Ends</label><input class="input" type="datetime-local" name="end" value="${isoLocal(
        end
      )}" /></div></div>
        <div class="field"><label class="label">Invite by email</label><input class="input" name="attendees" placeholder="alex@example.com, sam@example.com" /></div>
        <div class="field"><label class="label">Agenda</label><textarea class="textarea" name="notes" placeholder="What should people bring?"></textarea></div>
        <div class="row" style="justify-content:flex-end;gap:6px"><button type="button" class="btn quiet sm" data-close>Cancel</button><button class="btn primary sm" type="submit">Schedule</button></div>
      </form>`,
      onMount: (modal) => {
        modal.querySelector('[data-close]').addEventListener('click', () => modal.closest('.modal-backdrop')?.remove());
        modal.querySelector('#mt-form').addEventListener('submit', async (event) => {
          event.preventDefault();
          const data = new FormData(event.target);
          try {
            await api('/api/calendar', {
              method: 'POST',
              body: {
                title: data.get('title'),
                start: new Date(String(data.get('start'))).toISOString(),
                end: new Date(String(data.get('end') || data.get('start'))).toISOString(),
                calendar: 'Meet',
                location: 'CoolCloud Meet',
                notes: data.get('notes'),
                attendees: data.get('attendees'),
                color: 'blue'
              }
            });
            modal.closest('.modal-backdrop')?.remove();
            toast('Meeting scheduled');
            load();
          } catch (err) {
            toast(err.message, 'error');
          }
        });
      }
    });
  }

  function newWebinar() {
    openModal({
      title: 'Create a webinar',
      body: `<form id="mt-webinar-form" class="stack-3">
        <div class="field"><label class="label">Webinar title</label><input class="input" name="title" placeholder="CoolCloud product tour" required /></div>
        <div class="row" style="gap:8px"><div class="field grow"><label class="label">Starts</label><input class="input" type="datetime-local" name="start" value="${isoLocal(
          new Date(Date.now() + 86400000)
        )}" required /></div><div class="field" style="width:110px"><label class="label">Length</label><input class="input" name="duration" value="45 min" /></div></div>
        <div class="field"><label class="label">Host</label><input class="input" name="host" value="${esc(state.user?.name || 'CoolCloud team')}" /></div>
        <div class="field"><label class="label">Description</label><textarea class="textarea" name="description" placeholder="What will people learn?"></textarea></div>
        <div class="row" style="justify-content:flex-end;gap:6px"><button type="button" class="btn quiet sm" data-close>Cancel</button><button class="btn primary sm" type="submit">Create webinar</button></div>
      </form>`,
      onMount: (modal) => {
        modal.querySelector('[data-close]').addEventListener('click', () => modal.closest('.modal-backdrop')?.remove());
        modal.querySelector('#mt-webinar-form').addEventListener('submit', async (event) => {
          event.preventDefault();
          const data = new FormData(event.target);
          try {
            await api('/api/suite/cc:meet/webinars', {
              method: 'POST',
              body: {
                data: {
                  title: data.get('title'),
                  start: new Date(String(data.get('start'))).toISOString(),
                  duration: data.get('duration'),
                  host: data.get('host'),
                  description: data.get('description'),
                  registered: 0,
                  createdAt: new Date().toISOString()
                }
              }
            });
            modal.closest('.modal-backdrop')?.remove();
            tab = 'webinars';
            toast('Webinar created');
            load();
          } catch (err) {
            toast(err.message, 'error');
          }
        });
      }
    });
  }

  function openWebinar(webinar) {
    if (!webinar) return;
    const data = webinar.data || {};
    openModal({
      title: data.title || 'Webinar',
      body: `<div class="stack-3"><p class="page-sub">${esc(data.description || '')}</p><div class="kv-list"><div class="kv"><span class="k">Starts</span><span class="v">${esc(
        whenLabel(data.start)
      )}</span></div><div class="kv"><span class="k">Host</span><span class="v">${esc(
        data.host || 'CoolCloud team'
      )}</span></div><div class="kv"><span class="k">Length</span><span class="v">${esc(
        data.duration || '45 min'
      )}</span></div><div class="kv"><span class="k">Registered</span><span class="v">${Number(
        data.registered || 0
      )}</span></div></div><div class="row" style="justify-content:flex-end"><button class="btn quiet sm" data-close>Close</button><button class="btn primary sm" id="mt-webinar-join">Join room</button></div></div>`,
      onMount: (modal) => {
        modal.querySelector('[data-close]').addEventListener('click', () => modal.closest('.modal-backdrop')?.remove());
        modal.querySelector('#mt-webinar-join').addEventListener('click', () => {
          modal.closest('.modal-backdrop')?.remove();
          joinRoom(roomFor(webinar.id, data.title), data.title || 'Webinar');
        });
      }
    });
  }

  async function load() {
    try {
      const [calendar, webinarData, media] = await Promise.all([
        api('/api/calendar').catch(() => ({ events: [] })),
        api('/api/suite/cc:meet/webinars').catch(() => ({ items: [] })),
        api('/api/files?path=Media').catch(() => ({ entries: [] }))
      ]);
      events = calendar.events || [];
      webinars = webinarData.items || [];
      recordings = (media.entries || []).filter((entry) => !entry.dir && /\.(mp4|webm|mov|mkv|mp3|m4a)$/i.test(entry.name));
      paint();
    } catch (err) {
      listEl.innerHTML = `<div class="mt-empty">${icon('fa-solid fa-triangle-exclamation')}<p>${esc(err.message)}</p></div>`;
    }
  }

  root.querySelectorAll('[data-meet-tab]').forEach((button) => {
    button.addEventListener('click', () => {
      tab = button.dataset.meetTab;
      paint();
    });
  });
  root.querySelector('#mt-new').addEventListener('click', () => joinRoom(newRoomCode(), 'Instant meeting'));
  root.querySelector('#mt-quick-open').addEventListener('click', () => joinRoom(quickRoom, 'Instant meeting'));
  root.querySelector('#mt-quick-copy').addEventListener('click', () => copyRoom(quickRoom));
  root.querySelector('#mt-quick-schedule').addEventListener('click', schedule);
  root.querySelector('#mt-schedule').addEventListener('click', schedule);
  root.querySelector('#mt-join').addEventListener('submit', (event) => {
    event.preventDefault();
    joinRoom(root.querySelector('#mt-code').value);
  });

  load();
  return () => {};
}

/* ================================= room ================================== */

function mountRoom(root, ctx, room) {
  const me = state.user || {};
  const title = String(ctx.params.get('title') || 'Instant meeting');
  try {
    ctx.setTabTitle(ctx.tabId, title);
  } catch {
    /* a direct link has no tab strip entry */
  }

  let disposed = false;
  let socket = null;
  let retryTimer = null;
  let selfId = 0;
  let host = false;
  let participants = [];
  let rail = 'people';
  let railOpen = true;
  let mode = 'people';
  let stageMode = true;
  let hand = false;
  let micOn = true;
  let camOn = true;
  let localStream = null;
  let streamError = '';
  let deck = { path: '', name: '', url: '', loading: false, error: '', renderedUrl: '' };
  let boardDoc = null;
  let boardList = [];
  let boardEditor = null;
  let boardDirty = false;
  let boardSaving = false;
  let boardTimer = 0;
  let boardPoll = 0;
  let boardMounting = false;
  let chat = [];
  let chatUnread = 0;
  let draft = '';
  let presentations = [];
  let presentationsLoaded = false;
  let presentationsLoading = false;
  let presentError = '';
  let officeProvider = null;
  let handsSeen = new Set();

  root.innerHTML = `<div class="mt-room" id="mt-room">
    <header class="mt-top">
      <button class="mt-icon-btn" id="mt-leave" title="Leave room" aria-label="Leave room">${icon(
        'fa-solid fa-arrow-left'
      )}</button>
      <div class="mt-room-title">
        <span class="mt-live-dot"></span>
        <div style="min-width:0"><b id="mt-title">${esc(title)}</b><small id="mt-sub">${icon(
          'fa-solid fa-lock'
        )} <span id="mt-code-label">${esc(room)}</span> · private room</small></div>
      </div>
      <div class="mt-top-actions">
        <span class="mt-net" id="mt-net" data-state="live">Connecting…</span>
        <button class="mt-icon-btn" id="mt-invite" title="Copy invite" aria-label="Copy invite">${icon(
          'fa-solid fa-link'
        )}</button>
        <button class="mt-pill" id="mt-stage-toggle" aria-pressed="true" title="Stage mode">${icon(
          'fa-solid fa-layer-group'
        )} <span class="mt-label">Stage</span></button>
        <button class="mt-pill active" id="mt-rail-toggle" title="Show or hide the side panel">${icon(
          'fa-solid fa-user-group'
        )} <span class="mt-label">People</span> <span class="mt-count" id="mt-count">1</span></button>
      </div>
    </header>

    <div class="mt-body">
      <main class="mt-stage" id="mt-stage">
        <section class="mt-view" id="mt-view-people"></section>
        <section class="mt-view" id="mt-view-board" hidden>
          <div class="mt-board" id="mt-board">
            <header class="mt-board-head">
              <div class="mt-board-name">
                <i class="fa-solid fa-chalkboard"></i>
                <div><b id="mt-board-name">Shared whiteboard</b><small id="mt-board-sub">Notes, text, shapes and arrows</small></div>
              </div>
              <div class="mt-board-tools">
                <select class="mt-board-pick" id="mt-board-pick" aria-label="Choose a whiteboard"><option>Whiteboards</option></select>
                <button class="mt-pill" id="mt-board-new">${icon('fa-solid fa-plus')} New board</button>
                <button class="mt-pill" id="mt-board-present">${icon('fa-regular fa-file-powerpoint')} Present a deck</button>
                <button class="mt-pill" id="mt-board-open">${icon('fa-solid fa-arrow-up-right-from-square')} Open</button>
              </div>
            </header>
            <div class="mt-board-canvas" id="mt-board-canvas">
              <div class="mt-deck" id="mt-deck" hidden></div>
              <div class="wbv-host" id="mt-board-host"></div>
            </div>
          </div>
        </section>
      </main>

      <aside class="mt-rail" id="mt-rail">
        <div class="mt-rail-tabs">
          <button data-rail="people" class="active">${icon('fa-solid fa-user-group')} People</button>
          <button data-rail="chat">${icon('fa-solid fa-comment-dots')} Chat<span class="mt-badge" id="mt-chat-badge" hidden>0</span></button>
          <button data-rail="present">${icon('fa-regular fa-file-powerpoint')} Present</button>
        </div>
        <div class="mt-rail-body" id="mt-rail-body"></div>
      </aside>
    </div>

    <footer class="mt-dock" id="mt-dock">
      <div class="mt-dock-group">
        <button class="mt-ctl" id="mt-mic" aria-pressed="true"><i class="fa-solid fa-microphone"></i><span id="mt-mic-label">Mute</span></button>
        <button class="mt-ctl" id="mt-cam" aria-pressed="true"><i class="fa-solid fa-video"></i><span id="mt-cam-label">Camera</span></button>
      </div>
      <div class="mt-dock-group">
        <button class="mt-ctl" id="mt-share" aria-haspopup="menu" aria-expanded="false"><i class="fa-solid fa-arrow-up-from-bracket"></i><span>Share</span></button>
        <button class="mt-ctl" id="mt-hand" aria-pressed="false"><i class="fa-solid fa-hand"></i><span>Raise hand</span></button>
        <button class="mt-ctl" id="mt-stage-btn" aria-pressed="true"><i class="fa-solid fa-layer-group"></i><span>Stage</span></button>
      </div>
      <div class="mt-dock-group">
        <button class="mt-ctl" id="mt-people"><i class="fa-solid fa-user-group"></i><span>People</span></button>
        <button class="mt-ctl" id="mt-board-btn"><i class="fa-solid fa-chalkboard"></i><span>Whiteboard</span></button>
        <button class="mt-ctl leave" id="mt-leave-2"><i class="fa-solid fa-phone-slash"></i><span>Leave</span></button>
      </div>
      <div class="mt-share-menu" id="mt-share-menu" role="menu" hidden>
        <button class="mt-share-opt" data-share="board" role="menuitem"><i class="fa-solid fa-chalkboard"></i><span><b>Shared whiteboard</b><small>Draw together, live, across every screen</small></span></button>
        <button class="mt-share-opt" data-share="present" role="menuitem"><i class="fa-regular fa-file-powerpoint"></i><span><b>Presentation</b><small>Put a Collabora deck on the board</small></span></button>
        <button class="mt-share-opt" data-share="files" role="menuitem"><i class="fa-regular fa-folder-open"></i><span><b>Add a presentation</b><small>Upload or move a deck in Files</small></span></button>
      </div>
    </footer>
  </div>`;

  const $ = (selector) => root.querySelector(selector);

    /* --------------------------------------------------------------------- */
    /* live socket                                                           */
    /* --------------------------------------------------------------------- */

    const wsProtocol = location.protocol === 'https:' ? 'wss' : 'ws';
    const send = (payload) => {
      if (socket && socket.readyState === WebSocket.OPEN) {
        try {
          socket.send(JSON.stringify(payload));
        } catch {
          /* a closing socket drops the message */
        }
      }
    };

    function setNet(stateName, label) {
      const el = $('#mt-net');
      if (!el) return;
      el.dataset.state = stateName;
      el.textContent = label || (stateName === 'live' ? 'Live' : stateName === 'offline' ? 'Offline' : 'Reconnecting…');
    }

    function updateState() {
      send({ type: 'meet:state', room, state: { mic: micOn, cam: camOn, hand } });
    }

    function onMessage(event) {
      if (disposed) return;
      let payload;
      try {
        payload = JSON.parse(event.data);
      } catch {
        return;
      }
      if (!payload || typeof payload.type !== 'string' || !payload.type.startsWith('meet:')) return;

      if (payload.type === 'meet:joined') {
        selfId = Number(payload.selfId) || 0;
        host = Boolean(payload.host);
        participants = Array.isArray(payload.members) ? payload.members : [];
        setNet('live', 'Live');
        if (payload.presentation?.path) {
          loadDeck(payload.presentation.path, payload.presentation.name, { broadcast: false });
        } else if (deck.path) {
          /* A reconnect while a deck was stopped elsewhere must not keep a stale frame. */
          deck = { path: '', name: '', url: '', loading: false, error: '', renderedUrl: '' };
          renderDeck();
        }
        paintRoom();
        paintRailBody();
        updateState();
        return;
      }
      if (payload.type === 'meet:presence') {
        participants = Array.isArray(payload.members) ? payload.members : [];
        const mine = participants.find((person) => person.connId === selfId);
        if (mine) {
          host = Boolean(mine.host);
          /* The host can lower a hand by bringing someone on stage. */
          if (mine.state) hand = Boolean(mine.state.hand);
        }
        const raised = new Set(participants.filter((person) => person.state?.hand).map((person) => person.connId));
        for (const person of participants) {
          if (person.state?.hand && !handsSeen.has(person.connId) && person.connId !== selfId) {
            toast(`${person.name} raised a hand`, 'info');
          }
        }
        handsSeen = raised;
        paintPresence();
        return;
      }
      if (payload.type === 'meet:chat') {
        chat.push({
          name: payload.senderName || 'Guest',
          body: String(payload.body || ''),
          at: payload.at || new Date().toISOString(),
          mine: Number(payload.senderId) === Number(me.id)
        });
        if (rail !== 'chat') {
          chatUnread += 1;
          paintChatBadge();
        } else {
          paintRailBody();
        }
        return;
      }
      if (payload.type === 'meet:present') {
        if (payload.presentation?.path) {
          loadDeck(payload.presentation.path, payload.presentation.name, { broadcast: false });
          if (payload.senderId !== me.id) toast(`${payload.senderName || 'Someone'} is presenting`);
        }
        return;
      }
      if (payload.type === 'meet:stop-present') {
        deck = { path: '', name: '', url: '', loading: false, error: '', renderedUrl: '' };
        renderDeck();
        if (rail === 'present') paintRailBody();
        return;
      }
      if (payload.type === 'meet:floor') {
        const name = payload.name || 'Someone';
        toast(payload.on ? `${name} is on stage` : `${name} left the stage`);
        return;
      }
    }

    function connect() {
      if (disposed) return;
      socket = new WebSocket(`${wsProtocol}://${location.host}/ws`);
      socket.addEventListener('open', () => {
        setNet('live', 'Live');
        send({ type: 'meet:join', room });
      });
      socket.addEventListener('message', onMessage);
      socket.addEventListener('error', () => {
        try {
          socket.close();
        } catch {
          /* already closed */
        }
      });
      socket.addEventListener('close', () => {
        if (disposed) return;
        setNet('reconnecting', 'Reconnecting…');
        clearTimeout(retryTimer);
        retryTimer = setTimeout(connect, 2400);
      });
    }

    /* --------------------------------------------------------------------- */
    /* media                                                                 */
    /* --------------------------------------------------------------------- */

    async function startMedia() {
      if (!navigator.mediaDevices?.getUserMedia) {
        streamError = 'This browser cannot open a camera. You can still draw and present.';
        micOn = false;
        camOn = false;
        paintControls();
        return;
      }
      try {
        localStream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: true
        });
        micOn = true;
        camOn = true;
        streamError = '';
        attachSelfVideo();
        paintControls();
        updateState();
      } catch {
        streamError = 'Camera or microphone is unavailable. You can still draw and present.';
        micOn = false;
        camOn = false;
        paintControls();
        paintPeople();
        updateState();
      }
    }

    function attachSelfVideo() {
      if (!localStream) return;
      root.querySelectorAll('#mt-self-video').forEach((video) => {
        if (video.srcObject !== localStream) {
          video.srcObject = localStream;
          video.play?.().catch(() => {});
        }
      });
    }

    function stopMedia() {
      localStream?.getTracks().forEach((track) => track.stop());
      localStream = null;
    }

    function toggleMic() {
      micOn = !micOn;
      localStream?.getAudioTracks().forEach((track) => {
        track.enabled = micOn;
      });
      paintControls();
      updateState();
    }

    function toggleCam() {
      camOn = !camOn;
      localStream?.getVideoTracks().forEach((track) => {
        track.enabled = camOn;
      });
      if (camOn && !localStream) startMedia();
      paintControls();
      paintPeople();
      updateState();
    }

    function toggleHand() {
      hand = !hand;
      paintControls();
      updateState();
      if (hand) toast(host ? 'Your hand is up' : 'Hand raised — the host can bring you on stage');
    }

    /* --------------------------------------------------------------------- */
    /* whiteboard (shared Whiteboards app document)                          */
    /* --------------------------------------------------------------------- */

    const boardHost = $('#mt-board-host');
    const boardPick = $('#mt-board-pick');

    function boardLabel() {
      const name = boardDoc?.data?.title || 'Shared whiteboard';
      const nameEl = $('#mt-board-name');
      if (nameEl) nameEl.textContent = name;
      const sub = $('#mt-board-sub');
      if (sub) {
        const count = boardEditor ? boardEditor.getData().length : normalizeObjects(boardDoc?.data).length;
        sub.textContent = `${count} object${count === 1 ? '' : 's'} · shared with the room${deck.path ? ` · ${deck.name}` : ''}`;
      }
    }

    function paintBoardPicker() {
      if (!boardPick) return;
      boardPick.innerHTML = boardList.length
        ? boardList
            .map(
              (item) =>
                `<option value="${esc(item.id)}"${item.id === boardDoc?.id ? ' selected' : ''}>${esc(item.data?.title || 'Untitled board')}</option>`
            )
            .join('')
        : '<option value="">No boards yet</option>';
    }

    function destroyBoardEditor() {
      clearTimeout(boardTimer);
      boardEditor?.destroy();
      boardEditor = null;
      boardHost.innerHTML = '';
    }

    function mountBoard() {
      if (!boardDoc) return;
      destroyBoardEditor();
      boardEditor = createWhiteboard(boardHost, {
        objects: normalizeObjects(boardDoc.data),
        onChange: () => {
          boardDirty = true;
          boardLabel();
          clearTimeout(boardTimer);
          boardTimer = window.setTimeout(saveBoard, 900);
        }
      });
      boardLabel();
    }

    function openBoard(item, { mount = true } = {}) {
      if (!item) return;
      boardDoc = item;
      boardDirty = false;
      paintBoardPicker();
      if (mount) mountBoard();
      boardLabel();
    }

    async function saveBoard() {
      if (!boardDoc || !boardEditor || boardSaving) return;
      boardSaving = true;
      clearTimeout(boardTimer);
      const objects = boardEditor.getData();
      try {
        const updatedAt = new Date().toISOString();
        await api(`/api/suite/cc:whiteboards/boards/${encodeURIComponent(boardDoc.id)}`, {
          method: 'PUT',
          body: { data: { ...boardDoc.data, objects, updatedAt } }
        });
        boardDoc = { ...boardDoc, data: { ...boardDoc.data, objects, updatedAt }, updatedAt };
        boardDirty = false;
        const existing = boardList.find((item) => item.id === boardDoc.id);
        if (existing) existing.updatedAt = updatedAt;
        boardLabel();
      } catch (err) {
        toast(`Board not saved: ${err.message}`, 'error');
      } finally {
        boardSaving = false;
      }
    }

    async function createRoomBoard() {
      if (boardDirty) await saveBoard();
      const name = `${title} board`;
      try {
        const result = await api('/api/suite/cc:whiteboards/boards', {
          method: 'POST',
          body: { data: { title: name, room, objects: [], updatedAt: new Date().toISOString() } }
        });
        boardList = [result.item, ...boardList.filter((item) => item.id !== result.item.id)];
        openBoard(result.item);
        toast('Whiteboard created for this room', 'info');
      } catch (err) {
        toast(err.message, 'error');
      }
    }

    async function loadBoards() {
      try {
        const result = await api('/api/suite/cc:whiteboards/boards');
        boardList = result.items || [];
        paintBoardPicker();
        const roomBoard = boardList.find((item) => item.data?.room === room);
        if (roomBoard) openBoard(roomBoard, { mount: mode === 'board' });
      } catch (err) {
        toast(err.message, 'error');
      }
    }

    async function ensureBoard() {
      if (boardDoc || boardMounting) {
        if (boardDoc && !boardEditor) mountBoard();
        return;
      }
      boardMounting = true;
      try {
        const result = await api('/api/suite/cc:whiteboards/boards');
        boardList = result.items || [];
        paintBoardPicker();
        const roomBoard = boardList.find((item) => item.data?.room === room);
        if (roomBoard) openBoard(roomBoard);
        else await createRoomBoard();
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        boardMounting = false;
      }
    }

    function scheduleBoardPoll() {
      clearInterval(boardPoll);
      boardPoll = window.setInterval(async () => {
        if (disposed || !boardDoc || boardDirty || boardSaving || deck.path) return;
        if (boardHost.contains(document.activeElement)) return;
        try {
          const result = await api('/api/suite/cc:whiteboards/boards');
          boardList = result.items || [];
          const remote = boardList.find((item) => item.id === boardDoc.id);
          if (!remote) return;
          const localAt = Date.parse(boardDoc.updatedAt || 0) || 0;
          const remoteAt = Date.parse(remote.updatedAt || 0) || 0;
          if (remoteAt > localAt) {
            boardDoc = remote;
            boardEditor?.setData(normalizeObjects(remote.data));
            boardLabel();
            paintBoardPicker();
          }
        } catch {
          /* the local board stays usable while the network is down */
        }
      }, 3000);
    }

    boardPick?.addEventListener('change', async () => {
      const item = boardList.find((entry) => entry.id === boardPick.value);
      if (!item) return;
      if (boardDirty) await saveBoard();
      openBoard(item);
    });
    $('#mt-board-new')?.addEventListener('click', createRoomBoard);
    $('#mt-board-present')?.addEventListener('click', () => {
      setRail('present');
      loadPresentations();
    });
    $('#mt-board-open')?.addEventListener('click', () => {
      if (boardDoc) {
        ctx.openTab(`cc:whiteboards?board=${encodeURIComponent(boardDoc.id)}`, {
          title: boardDoc.data?.title || 'Whiteboard'
        });
      } else {
        toast('The board is still loading', 'info');
      }
    });
    scheduleBoardPoll();

    /* --------------------------------------------------------------------- */
    /* presentations (Collabora Online)                                      */
    /* --------------------------------------------------------------------- */

    function renderDeck() {
      const holder = $('#mt-deck');
      if (!holder) return;
      holder.hidden = !deck.path;
      boardLabel();
      if (!deck.path) {
        holder.innerHTML = '';
        deck.renderedUrl = '';
        return;
      }
      if (deck.url) {
        if (deck.renderedUrl !== deck.url) {
          holder.innerHTML = `<iframe src="${esc(deck.url)}" title="${esc(
            deck.name || 'Presentation'
          )}" allow="clipboard-read; clipboard-write; fullscreen" referrerpolicy="no-referrer"></iframe>`;
          deck.renderedUrl = deck.url;
        }
        return;
      }
      if (deck.loading) {
        holder.innerHTML = `<div class="mt-deck-state"><span class="mt-spinner"></span><b>Opening ${esc(
          deck.name
        )}</b><small>Starting Collabora Online and preparing the presentation…</small></div>`;
        return;
      }
      holder.innerHTML = `<div class="mt-deck-state">
        ${icon('fa-regular fa-file-powerpoint', 'font-size:22px;color:#ffbe8a')}
        <b>${esc(deck.name || 'Presentation')}</b>
        <small>${esc(deck.error || 'This presentation could not be opened.')}</small>
        <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center">
          <button class="mt-btn" data-retry-deck>${icon('fa-solid fa-rotate')} Try again</button>
          <button class="mt-btn" data-open-admin>${icon('fa-solid fa-sliders')} Office settings</button>
          <button class="mt-btn" data-open-files>${icon('fa-regular fa-folder-open')} Open Files</button>
        </div>
      </div>`;
    }

    async function loadDeck(path, name, { broadcast = true } = {}) {
      if (!path) return;
      deck = { path, name: name || path.split('/').pop(), url: '', loading: true, error: '', renderedUrl: '' };
      setMode('board');
      renderDeck();
      if (rail === 'present') paintRailBody();
      if (broadcast) send({ type: 'meet:present', room, presentation: { path, name: deck.name } });

      const ext = extOf(path);
      if (ext === 'pdf') {
        deck.url = `/api/files/raw?path=${encodeURIComponent(path)}`;
        deck.loading = false;
        renderDeck();
        return;
      }

      for (let attempt = 0; attempt < 12 && !disposed; attempt += 1) {
        try {
          const session = await api(`/api/office/session?path=${encodeURIComponent(path)}`);
          if (session.ready && session.url) {
            deck.url = session.url;
            deck.loading = false;
            renderDeck();
            if (rail === 'present') paintRailBody();
            return;
          }
          if (!session.starting) {
            deck.loading = false;
            deck.error =
              session.reason || 'Collabora Online is not available. Enable the office server in Admin → Editor & office.';
            renderDeck();
            if (rail === 'present') paintRailBody();
            return;
          }
        } catch (err) {
          deck.loading = false;
          deck.error = err.message;
          renderDeck();
          if (rail === 'present') paintRailBody();
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 2500));
      }
      if (!deck.url && !disposed) {
        deck.loading = false;
        deck.error = 'The office server is still starting. Try again in a moment.';
        renderDeck();
        if (rail === 'present') paintRailBody();
      }
    }

    function stopDeck() {
      if (!deck.path) return;
      deck = { path: '', name: '', url: '', loading: false, error: '', renderedUrl: '' };
      renderDeck();
      send({ type: 'meet:stop-present', room });
      if (rail === 'present') paintRailBody();
      toast('Presentation removed from the board');
    }

    async function loadPresentations(force = false) {
      if (presentationsLoading || (presentationsLoaded && !force)) return;
      presentationsLoading = true;
      presentError = '';
      if (rail === 'present') paintRailBody();
      try {
        const data = await api('/api/presentations');
        presentations = (data.items || []).filter((item) => PRESENTATIONS.has(extOf(item.name)));
        presentationsLoaded = true;
      } catch (err) {
        presentError = err.message;
      } finally {
        presentationsLoading = false;
        if (rail === 'present') paintRailBody();
      }
    }

    async function loadOfficeState() {
      try {
        const info = await api('/api/editor');
        officeProvider = info.provider || 'none';
      } catch {
        officeProvider = 'none';
      }
      if (rail === 'present') paintRailBody();
    }

    /* --------------------------------------------------------------------- */
    /* rail                                                                  */
    /* --------------------------------------------------------------------- */

    function paintChatBadge() {
      const badge = $('#mt-chat-badge');
      if (!badge) return;
      badge.hidden = chatUnread === 0;
      badge.textContent = String(chatUnread > 9 ? '9+' : chatUnread);
    }

    function peoplePane() {
      const raised = participants.filter((person) => person.state?.hand);
      const queue = raised.length
        ? `<div class="mt-hands-queue"><div class="mt-queue-head">${icon('fa-solid fa-hand')} Hands raised · ${raised.length}</div>${raised
            .map(
              (person) => `<div class="mt-queue-row"><span class="mt-avatar small" style="--mt-hue:${hueFor(
                person.name
              )}">${esc(initials(person.name))}</span><b>${esc(person.name)}</b>${
                host
                  ? `<button data-floor="${person.connId}" data-stage="1">${person.state?.stage ? 'Already up' : 'Bring up'}</button>`
                  : ''
              }</div>`
            )
            .join('')}</div>`
        : '';

      const rows = participants.length
        ? participants
            .map((person) => {
              const isSelf = person.connId === selfId;
              const personState = person.state || {};
              return `<div class="mt-person ${isSelf ? 'self' : ''}">
                <span class="mt-avatar small" style="--mt-hue:${hueFor(person.name)}">${esc(initials(person.name))}</span>
                <div class="mt-person-copy"><b>${esc(person.name)}${isSelf ? ' (you)' : ''}</b><small>${
                  person.host ? '<span class="mt-host-tag">Host</span>' : ''
                }${personState.stage ? 'On stage' : 'Audience'}</small></div>
                <div class="mt-person-state">
                  ${personState.hand ? `<i class="fa-solid fa-hand up"></i>` : ''}
                  <i class="${personState.mic === false ? 'fa-solid fa-microphone-slash' : 'fa-solid fa-microphone'}"></i>
                </div>
                ${host && !isSelf ? `<button class="mt-mini ${personState.stage ? '' : 'accent'}" data-floor="${
                  person.connId
                }" data-stage="${personState.stage ? '0' : '1'}">${personState.stage ? 'Down' : 'Up'}</button>` : ''}
              </div>`;
            })
            .join('')
        : `<p class="mt-present-empty">Connecting to the room…</p>`;

      return `${queue}${rows}<div class="mt-rail-foot">${icon(
        'fa-solid fa-shield-halved'
      )} Presence and hands stay on this instance. ${host ? 'You are hosting this room.' : 'The host can bring raised hands on stage.'}</div>`;
    }

    function chatPane() {
      const list = chat.length
        ? chat
            .map(
              (message) => `<div class="mt-msg ${message.mine ? 'mine' : ''}"><div class="mt-msg-top"><b>${esc(
                message.name
              )}</b><span>${new Date(message.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</span></div><p>${esc(
                message.body
              )}</p></div>`
            )
            .join('')
        : `<div class="mt-chat-empty">${icon(
            'fa-solid fa-comment-dots'
          )}<span>Messages stay in this room and disappear when everyone leaves.</span></div>`;
      return `<div class="mt-chat"><div class="mt-chat-list" id="mt-chat-list">${list}</div>
        <form class="mt-chat-form" id="mt-chat-form"><input id="mt-chat-input" maxlength="2000" placeholder="Message the room…" value="${esc(
          draft
        )}" autocomplete="off" aria-label="Message the room" /><button type="submit" aria-label="Send message">${icon(
        'fa-solid fa-paper-plane'
      )}</button></form></div>`;
    }

    function presentPane() {
      const notice =
        officeProvider === 'none'
          ? `<div class="mt-room-note">${icon(
              'fa-solid fa-circle-info'
            )}<span>Collabora Online is off on this instance. PDFs still present; enable the office server for PowerPoint and OpenDocument decks.</span></div><button class="mt-link-btn" data-open-admin>${icon(
              'fa-solid fa-sliders'
            )} Open office settings</button>`
          : '';

      const active = deck.path
        ? `<div class="mt-active-deck"><i class="fa-solid fa-tv"></i><span><b>${esc(
            deck.name
          )}</b><small>${deck.url ? 'Live on the board' : deck.loading ? 'Opening…' : 'Needs attention'}</small></span><button class="mt-mini" data-stop-deck>Stop</button></div>`
        : '';

      let body;
      if (presentationsLoading) {
        body = `<div class="mt-present-empty"><span class="mt-spinner" style="margin:0 auto 6px"></span>Looking through Files…</div>`;
      } else if (presentError) {
        body = `<div class="mt-present-empty">${icon('fa-solid fa-triangle-exclamation')}${esc(
          presentError
        )}<div style="margin-top:6px"><button class="mt-link-btn" data-refresh-decks>Try again</button></div></div>`;
      } else if (!presentations.length) {
        body = `<div class="mt-present-empty">${icon(
          'fa-regular fa-file-powerpoint'
        )}No decks in Files yet.<div style="margin-top:6px"><button class="mt-link-btn" data-open-files>${icon(
          'fa-regular fa-folder-open'
        )} Add a presentation</button></div></div>`;
      } else {
        body = presentations
          .map(
            (item) => `<button class="mt-deck-item" data-deck-path="${esc(item.path)}" data-deck-name="${esc(
              item.name
            )}"><i class="${deckIcon(extOf(item.name))}"></i><span><b>${esc(item.name)}</b><small>${esc(
              extOf(item.name).toUpperCase()
            )}${folderOf(item.path) ? ` · ${esc(folderOf(item.path))}` : ''}</small></span></button>`
          )
          .join('');
      }

      return `<div class="mt-present">
        ${notice}
        ${active}
        <button class="mt-board-cta" data-open-board><i class="fa-solid fa-chalkboard"></i><span><b>Shared whiteboard</b><small>Everyone draws together, live</small></span></button>
        <div class="mt-present-head"><h3>Presentations in Files</h3><button data-refresh-decks title="Refresh" aria-label="Refresh presentations">${icon(
          'fa-solid fa-rotate'
        )}</button></div>
        ${body}
        <div class="mt-present-head"><h3>Annotate on top</h3></div>
        <p class="mt-present-empty" style="text-align:left;padding:0 2px">Pick the pen while a deck is on the board to draw over it. Everyone in the room sees your strokes.</p>
        <div class="mt-rail-foot">Decks open in Collabora Online through a private WOPI session. Nobody needs a second account.</div>
      </div>`;
    }

    function paintRailBody() {
      const body = $('#mt-rail-body');
      if (!body) return;
      if (rail === 'chat') {
        const focused = document.activeElement?.id === 'mt-chat-input';
        body.innerHTML = chatPane();
        const list = $('#mt-chat-list');
        if (list) list.scrollTop = list.scrollHeight;
        if (focused) $('#mt-chat-input')?.focus();
      } else if (rail === 'present') {
        body.innerHTML = presentPane();
      } else {
        body.innerHTML = peoplePane();
      }
      paintChatBadge();
    }

    function paintRailTabs() {
      root.querySelectorAll('[data-rail]').forEach((button) => {
        button.classList.toggle('active', button.dataset.rail === rail);
      });
      $('#mt-rail-toggle').classList.toggle('active', railOpen);
    }

    function setRail(next) {
      rail = next;
      railOpen = true;
      $('#mt-room').classList.remove('rail-off');
      if (next === 'chat') {
        chatUnread = 0;
      }
      paintRailTabs();
      paintRailBody();
      if (next === 'present') loadPresentations();
    }

    /* --------------------------------------------------------------------- */
    /* stage                                                                 */
    /* --------------------------------------------------------------------- */

    function peopleList() {
      const self =
        participants.find((person) => person.connId === selfId) || {
          connId: selfId || 0,
          name: me.name || me.username || 'You',
          host: true,
          state: { mic: micOn, cam: camOn, hand, stage: true }
        };
      return [
        { ...self, self: true, state: { ...(self.state || {}), hand, mic: micOn, cam: camOn } },
        ...participants.filter((person) => person.connId !== selfId)
      ];
    }

    function tile(person) {
      const personState = person.state || {};
      const showVideo = person.self && camOn && localStream;
      return `<article class="mt-tile ${personState.hand ? 'hand' : ''} ${
        personState.stage ? 'on-stage' : ''
      }" data-conn="${person.connId}">
        ${
          showVideo
            ? `<video id="mt-self-video" autoplay muted playsinline></video>`
            : `<span class="mt-avatar" style="--mt-hue:${hueFor(person.name)}">${esc(initials(person.name))}</span>`
        }
        <span class="mt-tile-eyebrow">${person.host ? 'Host' : personState.stage ? 'On stage' : 'Audience'}</span>
        ${personState.hand ? `<span class="mt-hand-badge" title="Hand raised">${icon('fa-solid fa-hand')}</span>` : ''}
        <div class="mt-tile-name"><b>${esc(person.name)}${person.self ? ' (you)' : ''}</b>${
          person.host ? '<span class="mt-host-chip">Host</span>' : ''
        }<span class="grow" style="flex:1"></span><i class="${
          personState.mic === false ? 'fa-solid fa-microphone-slash' : 'fa-solid fa-microphone'
        } mt-mini-ico"></i></div>
      </article>`;
    }

    function audienceTile(person) {
      const personState = person.state || {};
      return `<span class="mt-audience-tile ${personState.hand ? 'hand' : ''}"><span class="mt-avatar small" style="--mt-hue:${hueFor(
        person.name
      )}">${esc(initials(person.name))}</span><span>${esc(person.name)}</span>${
        personState.hand ? icon('fa-solid fa-hand') : ''
      }</span>`;
    }

    function soloCard() {
      return `<div class="mt-solo">
        <div class="mt-solo-orb">${
          camOn && localStream
            ? `<video id="mt-self-video" autoplay muted playsinline></video>`
            : `<span class="mt-avatar" style="--mt-hue:${hueFor(me.name || 'You')}">${esc(initials(me.name || 'You'))}</span>`
        }</div>
        <h2>You're first in.</h2>
        <p>${esc(
          streamError || 'Send the invite, or put something on the shared board while everyone arrives.'
        )}</p>
        <div class="mt-solo-actions">
          <button class="mt-btn primary" data-act="invite">${icon('fa-solid fa-link')} Copy invite</button>
          <button class="mt-btn" data-act="board">${icon('fa-solid fa-chalkboard')} Open whiteboard</button>
          <button class="mt-btn" data-act="present">${icon('fa-regular fa-file-powerpoint')} Present a deck</button>
        </div>
      </div>`;
    }

    function paintPeople() {
      const holder = $('#mt-view-people');
      if (!holder) return;
      const everyone = peopleList();
      const others = everyone.filter((person) => !person.self);

      if (!others.length) {
        holder.innerHTML = soloCard();
        attachSelfVideo();
        return;
      }

      const hands = everyone.filter((person) => person.state?.hand);
      const banner = hands.length
        ? `<div class="mt-hands"><i class="fa-solid fa-hand"></i><b>${esc(hands[0].name)}</b><span>${
            hands.length > 1 ? `and ${hands.length - 1} more want` : 'wants'
          } to speak</span><span class="grow" style="flex:1"></span>${
            host && hands[0].connId !== selfId
              ? `<button data-floor="${hands[0].connId}" data-stage="1">Bring on stage</button>`
              : ''
          }</div>`
        : '';

      if (!stageMode) {
        holder.innerHTML = `<div class="mt-tiles count-${Math.min(everyone.length, 3)}">${everyone
          .map(tile)
          .join('')}</div>`;
        attachSelfVideo();
        return;
      }

      const staged = everyone.filter((person) => person.state?.stage || person.host);
      const audience = everyone.filter((person) => !staged.includes(person));
      holder.innerHTML = `<div class="mt-stagewrap">
        ${banner}
        <div class="mt-stage-row count-${Math.min(staged.length, 4)}">${staged.map(tile).join('')}</div>
        ${
          audience.length
            ? `<div class="mt-audience"><span class="mt-audience-label">Audience</span>${audience
                .map(audienceTile)
                .join('')}</div>`
            : ''
        }
      </div>`;
      attachSelfVideo();
    }

    function paintHeader() {
      const count = participants.length || 1;
      $('#mt-count').textContent = String(count);
      $('#mt-title').textContent = title;
      $('#mt-sub').innerHTML = `${icon('fa-solid fa-lock')} <span id="mt-code-label">${esc(room)}</span> · ${
        host ? 'you are hosting' : 'private room'
      }`;
    }

    function paintControls() {
      const mic = $('#mt-mic');
      const cam = $('#mt-cam');
      const handButton = $('#mt-hand');
      const stageButton = $('#mt-stage-btn');
      mic.classList.toggle('off', !micOn);
      mic.setAttribute('aria-pressed', String(micOn));
      $('#mt-mic-label').textContent = micOn ? 'Mute' : 'Unmute';
      cam.classList.toggle('off', !camOn);
      cam.setAttribute('aria-pressed', String(camOn));
      $('#mt-cam-label').textContent = camOn ? 'Camera' : 'Camera off';
      handButton.classList.toggle('hand-up', hand);
      handButton.setAttribute('aria-pressed', String(hand));
      stageButton.setAttribute('aria-pressed', String(stageMode));
      $('#mt-stage-toggle').setAttribute('aria-pressed', String(stageMode));
      $('#mt-people').classList.toggle('active', railOpen && rail === 'people');
    }

    function setMode(next) {
      mode = next;
      $('#mt-view-people').hidden = next !== 'people';
      $('#mt-view-board').hidden = next !== 'board';
      $('#mt-room').dataset.mode = next;
      if (next === 'board') {
        ensureBoard();
        /* On a narrow window the drawer would hide the deck it just opened. */
        if (window.matchMedia('(max-width: 1000px)').matches) {
          railOpen = false;
          $('#mt-room').classList.add('rail-off');
          paintRailTabs();
          paintControls();
        }
      }
    }

    function paintRoom() {
      paintHeader();
      paintPeople();
      paintControls();
      paintRailTabs();
      attachSelfVideo();
    }

    function paintPresence() {
      paintHeader();
      paintPeople();
      paintControls();
      if (rail === 'people') paintRailBody();
      paintChatBadge();
    }

    /* --------------------------------------------------------------------- */
    /* actions                                                               */
    /* --------------------------------------------------------------------- */

    function copyInvite() {
      const value = `${location.origin}/#/cc:meet?room=${encodeURIComponent(room)}&title=${encodeURIComponent(title)}`;
      navigator.clipboard?.writeText(value).then(
        () => toast('Invite copied'),
        () => toast(value, 'info')
      );
    }

    function leave() {
      cleanup();
      ctx.closeTab(ctx.tabId);
    }

    function cleanup() {
      if (disposed) return;
      if (boardDirty) saveBoard();
      disposed = true;
      clearInterval(boardPoll);
      clearTimeout(boardTimer);
      boardEditor?.destroy();
      boardEditor = null;
      clearTimeout(retryTimer);
      send({ type: 'meet:leave', room });
      stopMedia();
      try {
        socket?.close();
      } catch {
        /* closing twice is fine */
      }
      socket = null;
    }

    function tunnelTo(connId, onStage) {
      if (!host) return;
      send({ type: 'meet:floor', room, target: Number(connId), stage: Boolean(onStage) });
    }

    function sendChat(text) {
      const body = String(text || '').trim();
      if (!body) return;
      if (!socket || socket.readyState !== WebSocket.OPEN) {
        toast('Chat needs a live connection. Reconnecting…', 'error');
        return;
      }
      send({ type: 'meet:chat', room, body });
      draft = '';
    }

    /* --------------------------------------------------------------------- */
    /* wiring                                                                */
    /* --------------------------------------------------------------------- */

    $('#mt-leave').addEventListener('click', leave);
    $('#mt-leave-2').addEventListener('click', leave);
    $('#mt-invite').addEventListener('click', copyInvite);
    $('#mt-mic').addEventListener('click', toggleMic);
    $('#mt-cam').addEventListener('click', toggleCam);
    $('#mt-hand').addEventListener('click', toggleHand);

    $('#mt-stage-btn').addEventListener('click', () => {
      stageMode = !stageMode;
      paintControls();
      paintPeople();
    });
    $('#mt-stage-toggle').addEventListener('click', () => {
      stageMode = !stageMode;
      paintControls();
      paintPeople();
    });
    $('#mt-people').addEventListener('click', () => {
      if (railOpen && rail === 'people') {
        railOpen = false;
        $('#mt-room').classList.add('rail-off');
        paintRailTabs();
        paintControls();
        return;
      }
      setRail('people');
    });
    $('#mt-rail-toggle').addEventListener('click', () => {
      railOpen = !railOpen;
      $('#mt-room').classList.toggle('rail-off', !railOpen);
      paintRailTabs();
      paintControls();
    });
    $('#mt-board-btn').addEventListener('click', () => setMode('board'));
    $('#mt-view-people').addEventListener('click', (event) => {
      const floorButton = event.target.closest('[data-floor]');
      if (floorButton) {
        tunnelTo(floorButton.dataset.floor, floorButton.dataset.stage === '1');
        return;
      }
      const action = event.target.closest('[data-act]');
      if (!action) return;
      if (action.dataset.act === 'invite') copyInvite();
      if (action.dataset.act === 'board') setMode('board');
      if (action.dataset.act === 'present') setRail('present');
    });
    $('#mt-view-board').addEventListener('click', (event) => {
      if (event.target.closest('[data-retry-deck]') && deck.path) {
        loadDeck(deck.path, deck.name, { broadcast: false });
        return;
      }
      if (event.target.closest('[data-stop-deck]')) {
        stopDeck();
        return;
      }
      if (event.target.closest('[data-open-admin]')) {
        ctx.openTab('admin');
        return;
      }
      if (event.target.closest('[data-open-files]')) {
        ctx.openTab('cc:files');
        return;
      }
      if (event.target.closest('[data-refresh-decks]')) {
        loadPresentations(true);
      }
    });

    $('#mt-share').addEventListener('click', (event) => {
      event.stopPropagation();
      const menu = $('#mt-share-menu');
      const open = menu.hidden;
      menu.hidden = !open;
      $('#mt-share').setAttribute('aria-expanded', String(open));
    });
    $('#mt-share-menu').addEventListener('click', (event) => {
      const option = event.target.closest('[data-share]');
      if (!option) return;
      $('#mt-share-menu').hidden = true;
      $('#mt-share').setAttribute('aria-expanded', 'false');
      if (option.dataset.share === 'board') setMode('board');
      if (option.dataset.share === 'present') {
        setRail('present');
        loadPresentations();
      }
      if (option.dataset.share === 'files') ctx.openTab('cc:files');
    });
    const onDocumentClick = (event) => {
      if (!event.target.closest('#mt-share-menu') && !event.target.closest('#mt-share')) {
        const menu = $('#mt-share-menu');
        if (menu && !menu.hidden) {
          menu.hidden = true;
          $('#mt-share').setAttribute('aria-expanded', 'false');
        }
      }
    };
    document.addEventListener('click', onDocumentClick);

    $('#mt-rail').addEventListener('click', (event) => {
      const tab = event.target.closest('[data-rail]');
      if (tab) {
        setRail(tab.dataset.rail);
        return;
      }
      const floorButton = event.target.closest('[data-floor]');
      if (floorButton) {
        tunnelTo(floorButton.dataset.floor, floorButton.dataset.stage === '1');
        return;
      }
      if (event.target.closest('[data-open-admin]')) {
        ctx.openTab('admin');
        return;
      }
      if (event.target.closest('[data-open-files]')) {
        ctx.openTab('cc:files');
        return;
      }
      if (event.target.closest('[data-open-board]')) {
        setMode('board');
        return;
      }
      if (event.target.closest('[data-refresh-decks]')) {
        loadPresentations(true);
        return;
      }
      if (event.target.closest('[data-stop-deck]')) {
        stopDeck();
        return;
      }
      const deckButton = event.target.closest('[data-deck-path]');
      if (deckButton) {
        loadDeck(deckButton.dataset.deckPath, deckButton.dataset.deckName);
        return;
      }
      const player = event.target.closest('[data-speaker]');
      if (player) {
        tunnelTo(player.dataset.speaker, player.dataset.on === '1');
      }
    });
    $('#mt-rail').addEventListener('input', (event) => {
      if (event.target.id === 'mt-chat-input') draft = event.target.value;
    });
    $('#mt-rail').addEventListener('submit', (event) => {
      if (event.target.id !== 'mt-chat-form') return;
      event.preventDefault();
      sendChat($('#mt-chat-input')?.value || '');
      paintRailBody();
    });

    function onKey(event) {
      if (event.target.closest?.('input, textarea, select')) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 'm') toggleMic();
      else if (key === 'v') toggleCam();
      else if (key === 'h') toggleHand();
      else if (key === 'b') setMode(mode === 'board' ? 'people' : 'board');
    }
    document.addEventListener('keydown', onKey);


    /* --------------------------------------------------------------------- */
    /* boot                                                                  */
    /* --------------------------------------------------------------------- */

    /* Narrow windows open on the stage, not behind a drawer. */
    if (window.matchMedia('(max-width: 1000px)').matches) {
      railOpen = false;
      $('#mt-room').classList.add('rail-off');
    }

    paintRoom();
    paintRailBody();
    setMode('people');
    connect();
    startMedia();
    loadOfficeState();
    loadPresentations();
    loadBoards();

    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onDocumentClick);
      cleanup();
    };
}
