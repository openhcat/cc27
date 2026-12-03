/**
 * CoolCloud global media bar.
 *
 * Any <video> or <audio> that starts playing anywhere in the shell (Files,
 * Viewer, Media, a shared page) is picked up here. The bar stays available
 * while playback continues, shows a live frame for video, and offers transport
 * controls without covering the app. It never fights the app's own controls:
 * both stay in sync because we only call the element's public API.
 */

let bar = null;
let media = null;
let openMedia = () => {};
let hideTimer = 0;
let frameTimer = 0;
let dragging = false;

const $ = (sel, root = bar) => root?.querySelector(sel) || null;

function fmt(seconds) {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

function titleOf(el) {
  const explicit = el.dataset.title || el.closest('[data-media-title]')?.dataset.mediaTitle;
  if (explicit) return explicit;
  const source = el.currentSrc || el.src || '';
  if (!source) return 'Media';
  try {
    const url = new URL(source, location.origin);
    const path = url.searchParams.get('path') || url.pathname;
    const name = decodeURIComponent(path.split('/').pop() || 'Media');
    return name || 'Media';
  } catch {
    return 'Media';
  }
}

function build() {
  if (bar) return bar;
  bar = document.createElement('div');
  bar.className = 'media-bar';
  bar.id = 'cc-media-bar';
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', 'Now playing');
  bar.innerHTML = `
    <div class="mb-art" id="mb-art"><i class="fa-solid fa-music"></i><canvas id="mb-canvas" width="148" height="100" hidden></canvas></div>
    <div class="mb-main">
      <div class="mb-title" id="mb-title">Media</div>
      <div class="mb-sub" id="mb-sub">Playing</div>
      <input class="mb-seek" id="mb-seek" type="range" min="0" max="1000" value="0" aria-label="Seek" />
      <div class="mb-controls">
        <button class="mb-btn" id="mb-toggle" aria-label="Pause"><i class="fa-solid fa-pause"></i></button>
        <span class="mb-time" id="mb-time">0:00</span>
        <span class="mb-btn" id="mb-mute" role="button" tabindex="0" aria-label="Mute"><i class="fa-solid fa-volume-high"></i></span>
        <input class="mb-seek" id="mb-vol" type="range" min="0" max="100" value="100" aria-label="Volume" style="width:56px" />
        <span class="grow"></span>
        <button class="mb-btn" id="mb-open" title="Open in Media" aria-label="Open in Media"><i class="fa-solid fa-up-right-from-square"></i></button>
        <button class="mb-btn mb-close" id="mb-close" title="Close player" aria-label="Close player"><i class="fa-solid fa-xmark"></i></button>
      </div>
    </div>`;
  document.body.appendChild(bar);

  $('#mb-toggle').addEventListener('click', () => {
    if (!media) return;
    if (media.paused) media.play().catch(() => {});
    else media.pause();
  });
  $('#mb-seek').addEventListener('input', () => {
    if (!media || !Number.isFinite(media.duration)) return;
    dragging = true;
    media.currentTime = (Number($('#mb-seek').value) / 1000) * media.duration;
    $('#mb-time').textContent = `${fmt(media.currentTime)} / ${fmt(media.duration)}`;
  });
  $('#mb-seek').addEventListener('change', () => {
    dragging = false;
  });
  $('#mb-vol').addEventListener('input', () => {
    if (!media) return;
    media.volume = Number($('#mb-vol').value) / 100;
    media.muted = media.volume === 0;
    paintVolume();
  });
  $('#mb-mute').addEventListener('click', () => {
    if (!media) return;
    media.muted = !media.muted;
    paintVolume();
  });
  $('#mb-mute').addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') $('#mb-mute').click();
  });
  $('#mb-open').addEventListener('click', () => {
    openMedia();
    toastHint('Opening Media');
  });
  $('#mb-close').addEventListener('click', () => {
    if (media) media.pause();
    hide();
  });
  bar.addEventListener('pointerenter', () => clearTimeout(hideTimer));
  bar.addEventListener('pointerleave', () => scheduleHide(1800));
  return bar;
}

function toastHint() {
  /* Deliberately silent: the bar is a passive surface. */
}

function paintVolume() {
  if (!media) return;
  const icon = media.muted || media.volume === 0 ? 'fa-volume-xmark' : media.volume < 0.5 ? 'fa-volume-low' : 'fa-volume-high';
  const node = $('#mb-mute');
  if (node) node.innerHTML = `<i class="fa-solid ${icon}"></i>`;
  const vol = $('#mb-vol');
  if (vol) vol.value = String(Math.round((media.muted ? 0 : media.volume) * 100));
}

function sync() {
  if (!media || !bar) return;
  const playing = !media.paused && !media.ended;
  const toggle = $('#mb-toggle');
  if (toggle) toggle.innerHTML = `<i class="fa-solid ${playing ? 'fa-pause' : 'fa-play'}"></i>`;
  if (!dragging && Number.isFinite(media.duration) && media.duration > 0) {
    $('#mb-seek').value = String(Math.round((media.currentTime / media.duration) * 1000));
  }
  $('#mb-time').textContent = `${fmt(media.currentTime)} / ${fmt(media.duration)}`;
  $('#mb-sub').textContent = `${media.tagName === 'VIDEO' ? 'Video' : 'Audio'}${
    Number.isFinite(media.duration) ? ` · ${fmt(media.duration)}` : ''
  }${media.paused ? ' · paused' : ''}`;
  paintVolume();
}

function paintFrame() {
  if (!media || media.tagName !== 'VIDEO' || !bar) return;
  const canvas = $('#mb-canvas');
  if (!canvas) return;
  const source = media.videoWidth ? media : null;
  if (!source || !source.videoWidth) return;
  const context = canvas.getContext('2d');
  if (!context) return;
  try {
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    canvas.hidden = false;
    const art = $('#mb-art');
    if (art) {
      art.querySelector('i')?.remove();
    }
  } catch {
    /* a codec that cannot be drawn still plays fine */
  }
}

function show() {
  build();
  clearTimeout(hideTimer);
  void bar?.offsetWidth;
  bar?.classList.add('in');
}

function hide() {
  if (!bar) return;
  bar.classList.remove('in');
  clearInterval(frameTimer);
  frameTimer = 0;
}

function scheduleHide(ms = 5000) {
  clearTimeout(hideTimer);
  if (!media || media.paused) hideTimer = setTimeout(hide, ms);
}

function adopt(el) {
  if (!el || media === el) {
    return;
  }
  media = el;
  build();
  const title = titleOf(el);
  $('#mb-title').textContent = title;
  $('#mb-title').title = title;
  const art = $('#mb-art');
  if (art) {
    art.innerHTML =
      el.tagName === 'VIDEO'
        ? '<canvas id="mb-canvas" width="148" height="100"></canvas>'
        : '<i class="fa-solid fa-music"></i>';
  }
  paintVolume();
  sync();
  show();
  clearInterval(frameTimer);
  if (el.tagName === 'VIDEO') {
    frameTimer = setInterval(paintFrame, 900);
    setTimeout(paintFrame, 120);
  }
}

function release() {
  media = null;
  hide();
}

function onPlay(event) {
  const el = event.target;
  if (!(el instanceof HTMLMediaElement)) return;
  if (!el.currentSrc && !el.src) return;
  if (media && media !== el) {
    /* Switching sources: leave the old element alone (it owns itself). */
  }
  adopt(el);
  clearTimeout(hideTimer);
}

function initMediaBar({ openTab } = {}) {
  if (typeof openTab === 'function') {
    openMedia = () => {
      const source = media?.currentSrc || media?.src || '';
      try {
        const path = new URL(source, location.origin).searchParams.get('path');
        if (path) return openTab(`cc:media?play=${encodeURIComponent(path)}`);
      } catch {
        /* fall through to the library */
      }
      return openTab('cc:media');
    };
  }
  document.addEventListener('play', onPlay, true);
  document.addEventListener('pause', (event) => {
    if (event.target !== media) return;
    sync();
    scheduleHide(6000);
  }, true);
  document.addEventListener('timeupdate', (event) => {
    if (event.target !== media) return;
    sync();
  }, true);
  document.addEventListener('loadedmetadata', (event) => {
    if (event.target !== media) return;
    sync();
  }, true);
  document.addEventListener('ended', (event) => {
    if (event.target !== media) return;
    sync();
    scheduleHide(2500);
  }, true);
  document.addEventListener('volumechange', (event) => {
    if (event.target === media) paintVolume();
  }, true);
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && bar?.classList.contains('in') && document.activeElement === bar) hide();
  });
}

export { initMediaBar };
