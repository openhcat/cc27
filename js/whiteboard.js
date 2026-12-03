import { esc, icon } from './core.js';

/**
 * A small object whiteboard: notes, text, boxes, ellipses and arrows.
 * It is deliberately dependency-free so the meeting room can mount the same
 * editor the Whiteboards app uses, with one data model behind both.
 */

export const BOARD_COLORS = ['yellow', 'blue', 'green', 'pink', 'violet', 'white'];
export const DEFAULT_BOARD = { title: 'Untitled board', objects: [] };

let seq = 0;
function uid(prefix = 'o') {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq.toString(36)}${Math.random().toString(36).slice(2, 4)}`;
}

export function normalizeObjects(data) {
  const source = Array.isArray(data?.objects)
    ? data.objects
    : Array.isArray(data?.notes)
      ? data.notes.map((note) => ({
          id: note.id || uid(),
          type: 'note',
          x: note.x,
          y: note.y,
          w: 176,
          h: 142,
          text: note.text,
          color: note.color
        }))
      : [];
  return source
    .filter((item) => item && typeof item === 'object')
    .map((item) => {
      const type = ['note', 'text', 'box', 'ellipse', 'arrow'].includes(item.type) ? item.type : 'note';
      const base = {
        id: item.id || uid(),
        type,
        color: BOARD_COLORS.includes(item.color) ? item.color : 'yellow',
        text: typeof item.text === 'string' ? item.text : ''
      };
      if (type === 'arrow') {
        return {
          ...base,
          x1: Number(item.x1) || 0,
          y1: Number(item.y1) || 0,
          x2: Number(item.x2) || 0,
          y2: Number(item.y2) || 0
        };
      }
      return {
        ...base,
        x: Number(item.x) || 0,
        y: Number(item.y) || 0,
        w: Math.max(60, Number(item.w) || (type === 'note' ? 176 : type === 'text' ? 260 : 190)),
        h: Math.max(36, Number(item.h) || (type === 'note' ? 142 : type === 'text' ? 46 : 120))
      };
    });
}

const TOOLS = [
  ['select', 'fa-solid fa-arrow-pointer', 'Select'],
  ['note', 'fa-regular fa-note-sticky', 'Sticky note'],
  ['text', 'fa-solid fa-font', 'Text'],
  ['box', 'fa-regular fa-square', 'Box'],
  ['ellipse', 'fa-regular fa-circle', 'Ellipse'],
  ['arrow', 'fa-solid fa-arrow-right-long', 'Arrow']
];

export function createWhiteboard(host, options = {}) {
  const { onChange = () => {}, readOnly = false } = options;
  let objects = normalizeObjects({ objects: options.objects });
  let defaultColor = BOARD_COLORS.includes(options.color) ? options.color : 'yellow';
  let tool = 'select';
  let selected = null;
  let draft = null;
  let destroyed = false;
  const markerId = `wbv-arrow-${uid('m')}`;

  host.innerHTML = `<div class="wbv${readOnly ? ' readonly' : ''}">
    <div class="wbv-tools" role="toolbar" aria-label="Whiteboard tools">
      ${TOOLS.map(
        ([name, glyph, label]) =>
          `<button class="wbv-tool" data-tool="${name}" title="${label}" aria-label="${label}" aria-pressed="${name === 'select'}">${icon(glyph)}</button>`
      ).join('')}
      <span class="wbv-sep" aria-hidden="true"></span>
      <div class="wbv-colors" role="group" aria-label="Colour">
        ${BOARD_COLORS.map(
          (color) => `<button class="wbv-color ${color}" data-color="${color}" title="${color}" aria-label="${color}" aria-pressed="${color === defaultColor}"></button>`
        ).join('')}
      </div>
      <span class="wbv-sep" aria-hidden="true"></span>
      <button class="wbv-tool" data-wbv="delete" title="Delete selected" aria-label="Delete selected">${icon('fa-regular fa-trash-can')}</button>
      <button class="wbv-tool" data-wbv="clear" title="Clear board" aria-label="Clear board">${icon('fa-solid fa-eraser')}</button>
    </div>
    <div class="wbv-stage" tabindex="0" aria-label="Whiteboard canvas">
      <div class="wbv-world">
        <svg class="wbv-links" width="1600" height="1000" aria-hidden="true">
          <defs><marker id="${markerId}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke"></path></marker></defs>
          <g class="wbv-link-layer"></g>
        </svg>
        <div class="wbv-objects"></div>
      </div>
      <div class="wbv-hint">Pick a tool, then click the canvas. Drag from a note’s top edge to move it.</div>
    </div>
  </div>`;

  const stage = host.querySelector('.wbv-stage');
  const world = host.querySelector('.wbv-world');
  const layer = host.querySelector('.wbv-objects');
  const links = host.querySelector('.wbv-link-layer');
  const hint = host.querySelector('.wbv-hint');

  function emit() {
    onChange(getData());
  }

  function getData() {
    return objects.map((item) => ({ ...item }));
  }

  function setData(next) {
    objects = normalizeObjects({ objects: next });
    selected = null;
    draw();
  }

  function point(event) {
    const rect = world.getBoundingClientRect();
    return {
      x: Math.max(0, Math.round(event.clientX - rect.left)),
      y: Math.max(0, Math.round(event.clientY - rect.top))
    };
  }

  function select(id) {
    selected = id;
    layer.querySelectorAll('.wbv-obj').forEach((node) => node.classList.toggle('selected', node.dataset.id === id));
    host.querySelectorAll('.wbv-link').forEach((node) => node.classList.toggle('selected', node.dataset.id === id));
    const current = objects.find((item) => item.id === id);
    if (current?.color) setColorPressed(current.color);
  }

  function setColorPressed(color) {
    host.querySelectorAll('.wbv-color').forEach((node) => node.setAttribute('aria-pressed', String(node.dataset.color === color)));
  }

  function setTool(next) {
    tool = next;
    host.querySelectorAll('.wbv-tool[data-tool]').forEach((node) => node.setAttribute('aria-pressed', String(node.dataset.tool === next)));
    stage.dataset.tool = next;
    if (next !== 'select') select(null);
  }

  function bindDrag(el, item) {
    let start = null;
    const grip = el.querySelector('.wbv-grip');
    const begin = (event) => {
      if (readOnly || event.button !== 0) return;
      if (event.target.closest('.wbv-text') && !grip?.contains(event.target)) return;
      if (event.target.closest('.wbv-del')) return;
      event.preventDefault();
      select(item.id);
      const origin = point(event);
      start = { px: origin.x, py: origin.y, x: item.x, y: item.y };
      try {
        el.setPointerCapture(event.pointerId);
      } catch {
        /* keep dragging even when capture is unavailable */
      }
      el.classList.add('dragging');
      stage.classList.add('dragging');
    };
    el.addEventListener('pointerdown', begin);
    el.addEventListener('pointermove', (event) => {
      if (!start) return;
      const current = point(event);
      item.x = Math.max(0, start.x + current.x - start.px);
      item.y = Math.max(0, start.y + current.y - start.py);
      el.style.left = `${item.x}px`;
      el.style.top = `${item.y}px`;
      renderLinks();
    });
    const end = (event) => {
      if (!start) return;
      start = null;
      el.classList.remove('dragging');
      stage.classList.remove('dragging');
      if (el.hasPointerCapture?.(event.pointerId)) el.releasePointerCapture(event.pointerId);
      emit();
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  function objectElement(item) {
    const el = document.createElement('div');
    el.className = `wbv-obj wbv-kind-${item.type} color-${item.color}`;
    el.dataset.id = item.id;
    el.style.left = `${item.x}px`;
    el.style.top = `${item.y}px`;
    el.style.width = `${item.w}px`;
    el.style.height = `${item.h}px`;
    el.innerHTML = '<span class="wbv-grip" aria-hidden="true"></span>';
    const text = document.createElement('div');
    text.className = 'wbv-text';
    text.contentEditable = readOnly ? 'false' : 'true';
    text.spellcheck = false;
    text.dataset.placeholder = item.type === 'note' ? 'Sticky note' : item.type === 'text' ? 'Text' : 'Label';
    text.textContent = item.text || '';
    text.addEventListener('input', () => {
      item.text = text.innerText;
      el.classList.toggle('has-text', Boolean(item.text.trim()));
      emit();
    });
    text.addEventListener('pointerdown', (event) => {
      if (!readOnly) event.stopPropagation();
      select(item.id);
    });
    el.appendChild(text);
    if (!readOnly) {
      const del = document.createElement('button');
      del.className = 'wbv-del';
      del.type = 'button';
      del.title = 'Delete';
      del.setAttribute('aria-label', 'Delete');
      del.innerHTML = '×';
      del.addEventListener('click', (event) => {
        event.stopPropagation();
        remove(item.id);
      });
      el.appendChild(del);
    }
    el.addEventListener('pointerdown', () => select(item.id));
    bindDrag(el, item);
    return el;
  }

  function renderLinks() {
    links.innerHTML = objects
      .filter((item) => item.type === 'arrow')
      .map((item) => {
        const selectedClass = item.id === selected ? ' selected' : '';
        return `<g class="wbv-link${selectedClass}" data-id="${esc(item.id)}">
          <line x1="${item.x1}" y1="${item.y1}" x2="${item.x2}" y2="${item.y2}" stroke="transparent" stroke-width="18"></line>
          <line class="wbv-line" x1="${item.x1}" y1="${item.y1}" x2="${item.x2}" y2="${item.y2}" stroke="currentColor" stroke-width="2.4" marker-end="url(#${markerId})"></line>
        </g>`;
      })
      .join('');
    links.querySelectorAll('.wbv-link').forEach((node) => {
      node.style.color = colorHex(objects.find((item) => item.id === node.dataset.id)?.color);
      node.addEventListener('pointerdown', (event) => {
        event.stopPropagation();
        select(node.dataset.id);
      });
    });
  }

  function draw() {
    layer.innerHTML = '';
    for (const item of objects.filter((entry) => entry.type !== 'arrow')) {
      const el = objectElement(item);
      el.classList.toggle('has-text', Boolean(item.text?.trim()));
      el.classList.toggle('selected', item.id === selected);
      layer.appendChild(el);
    }
    renderLinks();
    hint.style.display = objects.length ? 'none' : '';
  }

  function addObject(type, at) {
    const item = {
      id: uid(),
      type,
      color: defaultColor,
      text: '',
      x: Math.max(0, at.x - (type === 'note' ? 88 : type === 'text' ? 110 : 95)),
      y: Math.max(0, at.y - 20),
      w: type === 'note' ? 176 : type === 'text' ? 260 : 190,
      h: type === 'note' ? 142 : type === 'text' ? 46 : 120
    };
    objects.push(item);
    draw();
    select(item.id);
    const node = layer.querySelector(`[data-id="${item.id}"] .wbv-text`);
    node?.focus();
    emit();
  }

  function remove(id) {
    objects = objects.filter((item) => item.id !== id);
    if (selected === id) selected = null;
    draw();
    emit();
  }

  stage.addEventListener('pointerdown', (event) => {
    if (readOnly) return;
    if (event.target.closest('.wbv-obj') || event.target.closest('.wbv-link')) return;
    if (tool === 'select') {
      select(null);
      return;
    }
    const at = point(event);
    if (tool === 'arrow') {
      event.preventDefault();
      draft = { start: at, current: at };
      const preview = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      preview.setAttribute('class', 'wbv-draft');
      preview.setAttribute('stroke', colorHex(defaultColor));
      preview.setAttribute('stroke-width', '2');
      preview.setAttribute('stroke-dasharray', '5 4');
      links.appendChild(preview);
      draft.preview = preview;
      try {
        stage.setPointerCapture(event.pointerId);
      } catch {
        /* synthetic or already-released pointers are fine */
      }
      return;
    }
    addObject(tool, at);
    setTool('select');
  });

  stage.addEventListener('pointermove', (event) => {
    if (!draft) return;
    draft.current = point(event);
    draft.preview?.setAttribute('x1', draft.start.x);
    draft.preview?.setAttribute('y1', draft.start.y);
    draft.preview?.setAttribute('x2', draft.current.x);
    draft.preview?.setAttribute('y2', draft.current.y);
  });

  stage.addEventListener('pointerup', () => {
    if (!draft) return;
    const { start, current } = draft;
    draft.preview?.remove();
    draft = null;
    if (Math.hypot(current.x - start.x, current.y - start.y) < 14) return;
    objects.push({ id: uid(), type: 'arrow', color: defaultColor, x1: start.x, y1: start.y, x2: current.x, y2: current.y });
    draw();
    emit();
  });

  host.querySelectorAll('.wbv-tool[data-tool]').forEach((button) => {
    button.addEventListener('click', () => setTool(button.dataset.tool));
  });
  host.querySelectorAll('.wbv-color').forEach((button) => {
    button.addEventListener('click', () => {
      defaultColor = button.dataset.color;
      setColorPressed(defaultColor);
      const item = objects.find((entry) => entry.id === selected);
      if (item) {
        item.color = defaultColor;
        draw();
        select(item.id);
        emit();
      }
    });
  });
  host.querySelector('[data-wbv="delete"]')?.addEventListener('click', () => {
    if (!selected) return;
    remove(selected);
  });
  host.querySelector('[data-wbv="clear"]')?.addEventListener('click', () => {
    if (!objects.length || readOnly) return;
    if (!confirm('Clear every object on this board?')) return;
    objects = [];
    selected = null;
    draw();
    emit();
  });

  host.addEventListener('keydown', (event) => {
    if (readOnly || event.target.closest('.wbv-text')) return;
    if (event.key === 'Delete' || event.key === 'Backspace') {
      if (!selected) return;
      event.preventDefault();
      remove(selected);
    }
    if (event.key === 'Escape') {
      select(null);
      setTool('select');
    }
  });

  draw();
  return {
    getData,
    setData,
    destroy() {
      destroyed = true;
      host.innerHTML = '';
    },
    get destroyed() {
      return destroyed;
    }
  };
}

function colorHex(color) {
  return (
    {
      yellow: '#b58a12',
      blue: '#2d6fa6',
      green: '#2f7a45',
      pink: '#a64362',
      violet: '#6546a8',
      white: '#5c6670'
    }[color] || '#5c6670'
  );
}
