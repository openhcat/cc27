import { api, esc, icon, openModal, toast } from '../core.js';
import { createWhiteboard, normalizeObjects } from '../whiteboard.js';

/**
 * Whiteboards — boards of notes, text, boxes, ellipses and arrows.
 * The editor is shared with the meeting room, so a board opened in a call is
 * the same document people find under Whiteboards.
 */

const COLORS = ['yellow', 'blue', 'green', 'pink', 'violet'];

export default function mount(root, ctx) {
  const boardId = ctx.params.get('board') || '';
  let board = null;
  let editor = null;
  let dirty = false;
  let saveTimer = 0;
  let saving = false;

  if (!boardId) {
    root.innerHTML = `<div class="page wb-page">
      <header class="page-head"><div><h1 class="page-title">Whiteboards</h1><p class="page-sub">Notes, diagrams and decisions on one canvas.</p></div><div class="page-actions"><button class="btn primary sm" id="wb-new">${icon('fa-solid fa-plus')} New board</button></div></header>
      <div id="wb-list" class="wb-list"><div class="skeleton" style="height:180px"></div></div>
    </div>`;
    root.querySelector('#wb-new')?.addEventListener('click', createBoard);
    loadList();
    return;
  }

  root.innerHTML = `<div class="wb-page wb-editor-page">
    <header class="wb-toolbar">
      <button class="icon-btn" id="wb-back" title="All boards">${icon('fa-solid fa-arrow-left')}</button>
      <input class="wb-title" id="wb-title" placeholder="Untitled board" />
      <span class="wb-saved" id="wb-saved" aria-live="polite">Loading…</span>
      <span class="grow"></span>
      <span class="badge" id="wb-count">0 objects</span>
      <button class="btn primary sm" id="wb-save">${icon('fa-solid fa-check')} Save</button>
    </header>
    <div class="wbv-host" id="wb-host"></div>
  </div>`;

  const host = root.querySelector('#wb-host');
  const titleInput = root.querySelector('#wb-title');
  const savedEl = root.querySelector('#wb-saved');
  const countEl = root.querySelector('#wb-count');

  function setSaved(text) {
    if (savedEl) savedEl.textContent = text;
  }

  function updateCount() {
    if (!editor || !countEl) return;
    const count = editor.getData().length;
    countEl.textContent = `${count} object${count === 1 ? '' : 's'}`;
  }

  function scheduleSave() {
    dirty = true;
    setSaved('Unsaved');
    clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => save({ quiet: true }), 1100);
  }

  async function loadBoard() {
    try {
      const data = await api('/api/suite/cc:whiteboards/boards');
      const found = (data.items || []).find((item) => item.id === boardId);
      if (!found) throw new Error('Board not found');
      board = { ...found.data, id: found.id };
      titleInput.value = board.title || 'Untitled board';
      editor = createWhiteboard(host, {
        objects: normalizeObjects(board),
        onChange: () => {
          updateCount();
          scheduleSave();
        }
      });
      updateCount();
      setSaved('Saved');
    } catch (err) {
      host.innerHTML = `<div class="empty">${icon('fa-solid fa-triangle-exclamation')}<p>${esc(err.message)}</p><a class="btn quiet sm" href="#/cc:whiteboards">All boards</a></div>`;
      setSaved('Not loaded');
    }
  }

  async function save({ quiet = false } = {}) {
    if (!board || !editor || saving) return;
    saving = true;
    clearTimeout(saveTimer);
    setSaved('Saving…');
    const title = titleInput.value.trim() || 'Untitled board';
    try {
      await api(`/api/suite/cc:whiteboards/boards/${encodeURIComponent(board.id)}`, {
        method: 'PUT',
        body: {
          data: {
            ...board,
            title,
            objects: editor.getData(),
            updatedAt: new Date().toISOString()
          }
        }
      });
      board.title = title;
      dirty = false;
      setSaved('Saved');
      if (!quiet) toast('Board saved');
    } catch (err) {
      setSaved('Save failed');
      toast(err.message, 'error');
    } finally {
      saving = false;
    }
  }

  root.querySelector('#wb-back').addEventListener('click', () => {
    if (dirty && !confirm('Leave without saving this board?')) return;
    ctx.openTab('cc:whiteboards');
  });
  root.querySelector('#wb-save').addEventListener('click', () => save());
  titleInput.addEventListener('input', scheduleSave);
  const onKey = (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      save();
    }
  };
  window.addEventListener('keydown', onKey);
  const onLeave = (event) => {
    if (!dirty) return;
    event.preventDefault();
    event.returnValue = '';
  };
  window.addEventListener('beforeunload', onLeave);

  loadBoard();

  async function loadList() {
    const list = root.querySelector('#wb-list');
    try {
      const data = await api('/api/suite/cc:whiteboards/boards');
      const items = data.items || [];
      list.innerHTML = items.length
        ? `<div class="wb-grid">${items
            .map((item) => {
              const objects = normalizeObjects(item.data);
              const preview = objects.filter((entry) => entry.type !== 'arrow').slice(0, 5);
              const arrows = objects.filter((entry) => entry.type === 'arrow').length;
              return `<a class="wb-card" href="#/cc:whiteboards?board=${encodeURIComponent(item.id)}"><div class="wb-thumb">${preview
                .map(
                  (entry, index) =>
                    `<i class="${entry.color || 'yellow'}" style="left:${12 + (index % 3) * 32}px;top:${10 + Math.floor(index / 3) * 34}px"></i>`
                )
                .join('')}</div><b>${esc(item.data.title || 'Untitled board')}</b><span>${objects.length} objects${arrows ? ` · ${arrows} arrows` : ''} · ${new Date(item.updatedAt).toLocaleDateString()}</span></a>`;
            })
            .join('')}</div>`
        : `<div class="empty">${icon('fa-solid fa-chalkboard')}<h2>No whiteboards yet</h2><p>Start with a blank wall, then add notes, shapes and arrows as the thinking takes shape.</p><button class="btn primary sm" id="wb-empty">Create a board</button></div>`;
      list.querySelector('#wb-empty')?.addEventListener('click', createBoard);
    } catch (err) {
      list.innerHTML = `<div class="empty">${icon('fa-solid fa-triangle-exclamation')}<p>${esc(err.message)}</p></div>`;
    }
  }

  function createBoard() {
    openModal({
      title: 'New whiteboard',
      body: `<div class="field"><label class="label">Board name</label><input class="input" id="wb-name" placeholder="Q4 planning" /></div>`,
      actions: [
        { label: 'Cancel', kind: 'ghost' },
        {
          label: 'Create board',
          kind: 'primary',
          onClick: async ({ dialog }) => {
            const name = dialog.querySelector('#wb-name').value.trim() || 'Untitled board';
            try {
              const result = await api('/api/suite/cc:whiteboards/boards', {
                method: 'POST',
                body: { data: { title: name, objects: [], updatedAt: new Date().toISOString() } }
              });
              toast('Whiteboard created');
              ctx.openTab(`cc:whiteboards?board=${encodeURIComponent(result.item.id)}`, { title: name });
            } catch (err) {
              toast(err.message, 'error');
              return false;
            }
            return true;
          }
        }
      ]
    });
  }

  return () => {
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('beforeunload', onLeave);
    clearTimeout(saveTimer);
    editor?.destroy();
  };
}
