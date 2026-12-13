// Progressive enhancement for linked screenshots. Native links still work
// when a visitor opens in another tab or the browser has no modal support.
(() => {
  'use strict';
  const links = [...document.querySelectorAll('a[data-preview]')];
  if (!links.length || !window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dialog = document.createElement('dialog');
  dialog.className = 'preview-box';
  dialog.setAttribute('aria-labelledby', 'preview-label');
  dialog.innerHTML = [
    '<div class="preview-bar">',
    '<h2 class="preview-label" id="preview-label"></h2>',
    '<button type="button" class="preview-action" aria-label="Zoom in" title="Zoom in" disabled><span class="preview-symbol" aria-hidden="true">＋</span><span class="preview-text">Zoom in</span></button>',
    '<a class="preview-action" target="_blank" rel="noopener" aria-label="Open original in new tab" title="Open original in new tab"><span class="preview-symbol" aria-hidden="true">↗</span><span class="preview-text">Original ↗</span></a>',
    '<button type="button" class="preview-icon" aria-label="Close preview" autofocus>×</button></div>',
    '<div class="preview-stage" role="region" tabindex="0" aria-labelledby="preview-label"></div>',
    '<div class="preview-bar"><button type="button" class="preview-arrow" aria-label="Previous screenshot">←</button>',
    '<span class="preview-count" aria-live="polite" aria-atomic="true"></span>',
    '<button type="button" class="preview-arrow" aria-label="Next screenshot">→</button></div>',
    '<div class="preview-status" role="status"></div>'
  ].join('');
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const stage = find('.preview-stage');
  const title = find('.preview-label');
  const original = find('a');
  const count = find('.preview-count');
  const status = find('.preview-status');
  const zoom = find('button.preview-action');
  const close = find('.preview-icon');
  const [prev, next] = dialog.querySelectorAll('.preview-arrow');
  let owner, active = -1, requested = 0, revision = 0, delay, touch;

  function fit() {
    stage.classList.remove('is-large');
    stage.scrollTo(0, 0);
    zoom.setAttribute('aria-label', 'Zoom in');
    zoom.title = 'Zoom in';
    find('.preview-symbol').textContent = '＋';
    find('.preview-text').textContent = 'Zoom in';
  }

  function enlarge() {
    const image = stage.firstElementChild;
    if (!image || !image.naturalWidth) return;
    if (stage.classList.contains('is-large')) { fit(); return; }
    // Portrait artwork grows to a readable width. A wide map can be panned
    // in either direction on a narrow screen, starting near its centre.
    const ratio = image.naturalWidth / image.naturalHeight;
    const width = Math.min(stage.clientWidth, stage.clientHeight * ratio);
    const expanded = Math.max(width * 1.85, Math.min(image.naturalWidth, 1600));
    stage.style.setProperty('--expanded', Math.round(expanded) + 'px');
    stage.classList.add('is-large');
    stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2;
    zoom.title = 'Fit screen';
    zoom.setAttribute('aria-label', 'Fit screen');
    find('.preview-symbol').textContent = '−';
    find('.preview-text').textContent = 'Fit screen';
  }

  function describe(index) {
    const link = links[index];
    original.href = link.href;
    title.textContent = link.dataset.preview;
    count.textContent = (index + 1) + ' / ' + links.length;
    count.setAttribute('aria-label', title.textContent + ', ' + (index + 1) + ' of ' + links.length);
  }

  async function load(src) {
    const image = new Image();
    let timeout;
    try {
      await new Promise((resolve, reject) => {
        timeout = setTimeout(reject, 10000);
        image.onerror = reject;
        image.onload = () => image.decode ? image.decode().then(resolve, reject) : resolve();
        image.src = src;
      });
      return image;
    } finally {
      clearTimeout(timeout);
    }
  }

  async function show(index) {
    const ticket = ++revision;
    const i = requested = (index + links.length) % links.length;
    const link = links[i], thumb = link.querySelector('img');
    clearTimeout(delay);
    status.textContent = '';
    stage.removeAttribute('aria-busy');
    if (i === active) return;
    // Use the thumbnail already on screen while a larger original travels.
    if (active < 0) {
      describe(i);
      stage.replaceChildren();
      if (thumb.naturalWidth && thumb.currentSrc && thumb.currentSrc !== link.href) {
        const interim = new Image();
        interim.src = thumb.currentSrc;
        interim.alt = thumb.alt;
        stage.append(interim);
      }
    }
    stage.setAttribute('aria-busy', 'true');
    delay = setTimeout(() => { status.textContent = 'Loading screenshot…'; }, 350);
    let image, smaller = false;
    try {
      image = await load(link.href);
    } catch {
      if (ticket !== revision) return;
      const fallback = thumb.currentSrc || thumb.src;
      if (fallback && fallback !== link.href) {
        image = await load(fallback).catch(() => null);
        smaller = !!image;
      }
    }
    if (ticket !== revision || !dialog.open) return;
    clearTimeout(delay);
    stage.removeAttribute('aria-busy');
    if (!image) {
      status.textContent = 'Couldn’t load this image. Try another.';
      return;
    }
    const wasLarge = stage.classList.contains('is-large');
    const old = stage.firstElementChild;
    fit();
    image.alt = thumb.alt || link.dataset.preview;
    stage.replaceChildren(image);
    active = i;
    describe(i);
    zoom.disabled = false;
    status.textContent = smaller ? 'Showing the smaller preview.' : '';
    if (old && !wasLarge && !reduced.matches && old.animate) {
      old.setAttribute('aria-hidden', 'true');
      stage.append(old);
      const fade = old.animate([{opacity:1}, {opacity:0}], {duration:180, easing:'ease-out', fill:'both'});
      fade.finished.then(() => old.remove(), () => old.remove());
    }
  }

  function bindPreview(link, i) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      owner = link;
      active = -1;
      fit();
      zoom.disabled = true;
      describe(i);
      dialog.showModal();
      document.documentElement.classList.add('preview-open');
      show(i);
    });
  }
  links.forEach(bindPreview);
  // A second link to the same shot opens the gallery at that frame.
  // Keep the link as the focus target without repeating the image.
  document.querySelectorAll('a[data-preview-ref]').forEach(link => {
    const i = links.findIndex(item => item.href === link.href);
    if (i >= 0) bindPreview(link, i);
  });
  prev.addEventListener('click', () => show(requested - 1));
  next.addEventListener('click', () => show(requested + 1));
  zoom.addEventListener('click', enlarge);
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('keydown', e => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (e.target === stage && stage.classList.contains('is-large')) return;
    const keys = {ArrowLeft: requested - 1, ArrowRight: requested + 1, Home: 0, End: links.length - 1};
    if (!Object.hasOwn(keys, e.key)) return;
    e.preventDefault();
    show(keys[e.key]);
  });
  stage.addEventListener('click', () => { if (stage.classList.contains('is-large')) fit(); });
  stage.addEventListener('touchstart', e => {
    touch = !stage.classList.contains('is-large') && e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  stage.addEventListener('touchcancel', () => { touch = null; });
  stage.addEventListener('touchend', e => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.clientX;
    const dy = e.changedTouches[0].clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) > Math.max(42, 1.6 * Math.abs(dy))) show(requested + (dx < 0 ? 1 : -1));
  }, {passive:true});
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    ++revision;
    clearTimeout(delay);
    touch = null;
    active = -1;
    fit();
    stage.replaceChildren();
    stage.removeAttribute('aria-busy');
    status.textContent = '';
    zoom.disabled = true;
    document.documentElement.classList.remove('preview-open');
    owner.focus({preventScroll:true});
  });
})();
