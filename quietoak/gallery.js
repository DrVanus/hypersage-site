/* Progressive screenshot viewer. The real image links work without JS. */
(() => {
  'use strict';
  const rail = document.getElementById('screen-gallery');
  const previous = document.getElementById('gallery-prev');
  const next = document.getElementById('gallery-next');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (rail && previous && next) {
    document.querySelector('.gallery-controls').hidden = false;
    const update = () => {
      previous.disabled = rail.scrollLeft < 2;
      next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
    };
    const move = direction => rail.scrollBy({left: direction * (rail.querySelector('.gallery-card').offsetWidth + parseFloat(getComputedStyle(rail).columnGap)), behavior: reduced.matches ? 'instant' : 'smooth'});
    previous.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    rail.addEventListener('scroll', update, {passive:true});
    window.addEventListener('resize', update);
    update();
  }
  const dialog = document.getElementById('screen-dialog');
  if (!dialog || !dialog.showModal || !('decode' in Image.prototype)) return;
  const picture = dialog.querySelector('.dialog-picture');
  const status = document.getElementById('screen-status');
  const caption = document.getElementById('screen-dialog-caption');
  const counter = document.getElementById('screen-counter');
  const links = [...document.querySelectorAll('main a[href*="screenshots/"]')];
  const unique = [...document.querySelectorAll('.gallery-card > a')];
  let requested = 0, version = 0, opener = null, tapped = false, delay;
  // iPhone Safari rings whatever a script focuses. After a tap that ring is left out; after a key press it stays.
  const focusOn = element => { if (tapped && element.matches(':focus-visible')) element.blur(); element.focus({preventScroll:true, focusVisible:!tapped}); };
  const zoom = document.getElementById('screen-zoom');
  zoom.addEventListener('click', () => {
    const expanded = dialog.classList.toggle('is-zoomed');
    zoom.setAttribute('aria-pressed', String(expanded)); zoom.textContent = expanded ? 'Fit screen' : 'Zoom in';
  });
  function paint(index, image, dissolve) {
    const link = unique[index];
    const old = picture.firstElementChild;
    image.id = 'screen-dialog-image';
    image.alt = link.querySelector('img').alt;
    picture.replaceChildren(image);
    if (dissolve && old?.naturalWidth && !reduced.matches && old.animate) {
      old.removeAttribute('id');
      old.setAttribute('aria-hidden', 'true');
      picture.append(old);
      const fade = old.animate([{opacity: 1}, {opacity: 0}], {duration: 210, easing: 'ease-in-out', fill: 'both'});
      const remove = () => old.remove();
      fade.finished.then(remove, remove);
    }
    dialog.classList.remove('is-zoomed');
    zoom.setAttribute('aria-pressed', 'false');
    zoom.textContent = 'Zoom in';
    dialog.scrollTop = 0;
    document.getElementById('screen-original').href = link.href;
    caption.textContent = link.dataset.caption || image.alt;
    counter.textContent = (index + 1) + ' / ' + unique.length;
  }

  async function decodeWithin(image, limit) {
    let timeout;
    try {
      await Promise.race([image.decode(), new Promise((_, reject) => { timeout = setTimeout(reject, limit); })]);
    } finally {
      clearTimeout(timeout);
    }
  }

  // Open on the thumbnail already in view. Subsequent requests leave the
  // previous screenshot, its caption and its full-size link intact until ready.
  async function display(index) {
    const ticket = ++version;
    const next = requested = (index + unique.length) % unique.length;
    const link = unique[next];
    const thumb = link.querySelector('img');
    clearTimeout(delay);
    status.textContent = '';
    const opening = !dialog.open;
    const preview = new Image(720, 1564);
    // Offscreen gallery thumbnails may not have a currentSrc yet.
    const small = thumb.srcset.split(',')[0].trim().split(' ')[0];
    preview.src = small || thumb.currentSrc || thumb.src;
    if (opening) paint(next, preview, false);
    picture.setAttribute('aria-busy', 'true');
    delay = setTimeout(() => { status.textContent = 'Loading full-size screen…'; }, 500);
    try {
      const image = new Image(720, 1564);
      image.src = link.href;
      await decodeWithin(image, 10000);
      if (ticket !== version || !dialog.open) return;
      if (opening) {
        // Keep the visitor's zoom level and scroll position during the upgrade.
        image.id = preview.id;
        image.alt = preview.alt;
        picture.replaceChildren(image);
      } else paint(next, image, true);
      status.textContent = '';
    } catch {
      if (ticket !== version) return;
      // A failed full-size request can finish before the smaller file arrives.
      const ready = await decodeWithin(preview, 4000).then(() => true, () => false);
      if (ticket !== version || !dialog.open) return;
      if (ready) {
        if (!opening) paint(next, preview, true);
        status.textContent = 'Showing the smaller preview.';
      } else {
        status.textContent = 'Couldn’t load that screen. Try another.';
        if (opening) picture.replaceChildren();
      }
    } finally {
      if (ticket === version) { clearTimeout(delay); picture.removeAttribute('aria-busy'); }
    }
  }

  let start;
  picture.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  picture.addEventListener('touchcancel', () => { start = null; });
  picture.addEventListener('touchend', event => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(42, 1.6 * Math.abs(dy))) display(requested + (dx < 0 ? 1 : -1));
  }, {passive:true});
  for (const link of links) link.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault(); opener = link;
    display(unique.findIndex(item => item.href === link.href));
    document.documentElement.classList.add('dialog-open');
    dialog.showModal(); dialog.scrollTop = 0;
    tapped = event.detail > 0; focusOn(document.getElementById('screen-close'));
  });
  document.getElementById('screen-close').addEventListener('click', () => dialog.close());
  document.getElementById('screen-prev').addEventListener('click', () => display(requested - 1));
  document.getElementById('screen-next').addEventListener('click', () => display(requested + 1));
  dialog.addEventListener('keydown', event => {
    tapped = false;
    if (event.key === 'ArrowRight') {event.preventDefault(); display(requested + 1);}
    if (event.key === 'ArrowLeft') {event.preventDefault(); display(requested - 1);}
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    version++;
    clearTimeout(delay);
    picture.removeAttribute('aria-busy');
    document.documentElement.classList.remove('dialog-open');
    if (opener) focusOn(opener);
  });
})();
