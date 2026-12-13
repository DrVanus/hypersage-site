/* Progressive enhancement: all images and navigation work without JavaScript. */
(() => {
  const dialog = document.querySelector('.screen-dialog');
  const links = [...document.querySelectorAll('.screens-rail .screen-open')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (links.length && typeof dialog?.showModal === 'function') {
    const stage = dialog.querySelector('.dialog-stage');
    const title = dialog.querySelector('#screen-dialog-title');
    const count = dialog.querySelector('.dialog-count');
    const feedback = dialog.querySelector('[role="status"]');
    const close = dialog.querySelector('.dialog-close');
    const zoom = dialog.querySelector('.dialog-zoom');
    const retry = dialog.querySelector('.dialog-retry');
    let opener, tapped, swipe, leaving, picture;
    let requested = 0, version = 0, focusX = .5;
    const focusOn = element => element.focus({preventScroll:true, focusVisible:!tapped});
    const settle = () => { leaving?.remove(); leaving = null; };
    reduce.addEventListener?.('change', () => { if (reduce.matches) settle(); });

    function setZoom(expand) {
      settle();
      zoom.textContent = expand ? 'Fit screen' : 'Zoom in';
      stage.classList.toggle('zoomed', expand);
      stage.tabIndex = expand ? 0 : -1;
      // The scan example frames the card a little left of the screen’s center.
      stage.scrollLeft = expand ? stage.scrollWidth * focusX - stage.clientWidth / 2 : 0;
      stage.scrollTop = expand ? (stage.scrollHeight - stage.clientHeight) / 2 : 0;
      if (expand && !tapped) focusOn(stage);
    }

    function label(link) {
      title.textContent = link.dataset.title;
      count.textContent = (requested + 1) + ' / ' + links.length + ' · Sample collection';
    }

    async function show(index) {
      // Advance from the request even if that screen failed or hasn't loaded yet.
      requested = (index + links.length) % links.length;
      const ticket = ++version;
      const link = links[requested];
      if (document.activeElement === retry) focusOn(close);
      retry.hidden = true;
      feedback.textContent = '';
      zoom.disabled = !picture;
      if (!picture) label(link);
      stage.setAttribute('aria-busy','true');
      const loading = setTimeout(() => {
        if (ticket === version && dialog.open) feedback.textContent = 'Opening screenshot…';
      }, 250);
      const image = new Image(880,1912);
      image.className = 'dialog-image';
      image.alt = link.querySelector('img').alt;
      image.src = link.href;
      let timeout;
      try {
        await Promise.race([
          image.decode(),
          new Promise((_, reject) => { timeout = setTimeout(reject, 8000); })
        ]);
      } catch {
        if (ticket !== version || !dialog.open) return;
        feedback.textContent = 'Couldn’t open screen ' + (requested + 1) + '.';
        retry.hidden = false;
        return;
      } finally {
        clearTimeout(loading);
        clearTimeout(timeout);
        if (ticket === version) stage.removeAttribute('aria-busy');
      }
      if (ticket !== version || !dialog.open) return;
      feedback.textContent = '';
      const previous = picture;
      const wasZoomed = stage.classList.contains('zoomed');
      setZoom(false);
      zoom.disabled = false;
      label(link);
      focusX = Number(link.dataset.focusX || .5);
      picture = image;
      stage.prepend(image);
      if (!previous) return;
      if (wasZoomed || reduce.matches || !previous.animate || previous.src === image.src) {
        previous.remove();
        return;
      }
      // Fade the old layer over an already decoded, opaque screen.
      leaving = previous;
      previous.setAttribute('aria-hidden','true');
      const fade = previous.animate([{opacity:1},{opacity:0}], {duration:190,easing:'ease-in-out',fill:'both'});
      fade.onfinish = fade.oncancel = () => { if (leaving === previous) settle(); };
    }

    document.querySelectorAll('.screen-open, .feature-preview').forEach(link => {
      link.setAttribute('aria-haspopup','dialog');
      link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const index = links.findIndex(item => item.href === link.href);
        if (index < 0) return;
        event.preventDefault();
        opener = link;
        tapped = event.detail > 0;
        dialog.showModal();
        dialog.scrollTop = 0;
        show(index);
        focusOn(close);
      });
    });
    close.addEventListener('click', () => dialog.close());
    dialog.querySelector('.dialog-prev').addEventListener('click', () => show(requested - 1));
    dialog.querySelector('.dialog-next').addEventListener('click', () => show(requested + 1));
    retry.addEventListener('click', () => show(requested));
    zoom.addEventListener('click', () => setZoom(!stage.classList.contains('zoomed')));
    dialog.addEventListener('keydown', event => {
      tapped = false;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'Tab') {
        const last = dialog.querySelector('.dialog-next');
        if (event.shiftKey && document.activeElement === close) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); close.focus(); }
        return;
      }
      if (event.target === stage && stage.classList.contains('zoomed')) return;
      if (event.key === 'ArrowRight') { event.preventDefault(); show(requested + 1); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); show(requested - 1); }
    });
    // Leave vertical panning and pinch zoom to the browser. Zoomed screens pan freely.
    stage.addEventListener('pointerdown', event => {
      swipe = event.pointerType === 'touch' && event.isPrimary && !stage.classList.contains('zoomed') ? event : null;
    });
    stage.addEventListener('pointercancel', () => { swipe = null; });
    stage.addEventListener('pointerup', event => {
      const start = swipe;
      swipe = null;
      if (!start || start.pointerId !== event.pointerId) return;
      const dx = event.clientX - start.clientX, dy = event.clientY - start.clientY;
      if (Math.abs(dx) >= 48 && Math.abs(dx) > 2 * Math.abs(dy)) show(requested + (dx < 0 ? 1 : -1));
    });
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      ++version;
      setZoom(false);
      stage.replaceChildren();
      stage.removeAttribute('aria-busy');
      swipe = picture = null;
      if (opener) focusOn(opener);
    });
  }
  // Decode the requested screen before replacing the visible one.
  const selector = document.querySelector('.preview-switch');
  const hero = document.querySelector('.hero-device');
  const caption = document.querySelector('.preview-caption');
  if (hero && selector && caption) {
    const buttons = [...selector.querySelectorAll('[data-preview]')];
    const captions = {
      scan: 'Illustrative scan',
      market: 'Sample sets',
      home: 'Sample collection',
      hound: 'Ask Hound (limited preview)'
    };
    let revision = 0;
    for (const button of buttons) {
      const path = 'screenshots/' + button.dataset.preview + '.webp';
      const link = links.find(item => item.getAttribute('href').split('?')[0] === path);
      if (!link) { button.hidden = true; continue; }
      button.addEventListener('click', async () => {
        const ticket = ++revision;
        const image = new Image(880, 1912);
        image.src = link.href;
        image.alt = link.querySelector('img').alt;
        hero.setAttribute('aria-busy', 'true');
        try {
          await image.decode();
        } catch {
          if (ticket === revision) caption.textContent = 'Unable to load that screen. Tap to retry.';
          return;
        } finally {
          if (ticket === revision) hero.removeAttribute('aria-busy');
        }
        if (ticket !== revision) return;
        hero.href = link.href;
        hero.dataset.title = link.dataset.title;
        hero.setAttribute('aria-label', link.getAttribute('aria-label'));
        // Keep the decoded new screen opaque underneath the outgoing screen.
        const old = hero.firstElementChild;
        hero.replaceChildren(image);
        if (!reduce.matches && old?.animate && old.src !== image.src) {
          old.setAttribute('aria-hidden', 'true');
          hero.append(old);
          const fade = old.animate([{opacity: 1}, {opacity: 0}], {duration: 210, easing: 'ease-in-out'});
          const remove = () => old.remove();
          fade.finished.then(remove, remove);
        }
        for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
        caption.textContent = captions[button.dataset.preview] + ' · Tap to enlarge';
      });
    }
    selector.hidden = false;
  }
  const rail = document.querySelector('.screens-rail');
  const arrows = [...document.querySelectorAll('.gallery-arrow')];
  if (rail && arrows.length) {
    const update = () => {
      document.documentElement.classList.toggle('js-gallery', rail.scrollWidth > rail.clientWidth + 2);
      arrows[0].disabled = rail.scrollLeft < 8;
      arrows[1].disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
    };
    arrows.forEach(button => button.addEventListener('click', () => {
      const card = rail.querySelector('.screen-card');
      const distance = card.getBoundingClientRect().width + parseFloat(getComputedStyle(rail).gap);
      rail.scrollBy({left: Number(button.dataset.direction) * distance, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    }));
    // Let native keyboard focus settle before aligning its card to the snap position.
    // Pointer focus must not move a card out from under an in-progress click.
    rail.addEventListener('focusin', event => {
      const target = event.target;
      const card = target.closest('.screen-card');
      if (!card || !target.matches(':focus-visible')) return;
      requestAnimationFrame(() => {
        if (document.activeElement !== target) return;
        const bounds = rail.getBoundingClientRect();
        const focused = target.getBoundingClientRect();
        if (focused.left >= bounds.left && focused.right <= bounds.right) return;
        rail.scrollTo({
          left: rail.scrollLeft + card.getBoundingClientRect().left - bounds.left,
          behavior: 'instant'
        });
      });
    });
    rail.addEventListener('scroll', update, {passive: true});
    addEventListener('resize', update);
    update();
  }
  const menu = document.querySelector('.mobile-menu');
  menu?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => { menu.open = false; }));
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && menu?.open) { menu.open = false; menu.querySelector('summary').focus(); } });
  document.addEventListener('pointerdown', event => { if (menu?.open && !menu.contains(event.target)) menu.open = false; });
})();

(() => {
  function init() {
    const root = document.getElementById('compare');
    if (!root) return;
    const fields = [...root.querySelectorAll('input')];
    const [totals, units] = root.querySelectorAll('tfoot tr');
    const status = root.querySelector('[role="status"]');
    const reset = root.querySelector('button');
    const usd = new Intl.NumberFormat('en-US', {style:'currency', currency:'USD'});
    const money = cents => usd.format(cents / 100);

    function read(field) {
      const text = field.value.trim();
      if (field.inputMode === 'numeric') {
        return /^\d+$/.test(text) && +text >= 1 && +text <= 9999 ? +text : null;
      }
      const match = /^\$?(\d{1,6}|\d{1,3},\d{3})(?:\.(\d{0,2}))?$|^\$?\.(\d{1,2})$/.exec(text);
      if (!match) return null;
      const dollars = Number((match[1] || '0').replace(',', ''));
      return dollars * 100 + Number((match[2] || match[3] || '').padEnd(2, '0'));
    }

    function update() {
      let error = '';
      const values = fields.map(field => {
        const value = read(field);
        field.setAttribute('aria-invalid', String(value === null));
        if (value === null && !error) {
          error = field.inputMode === 'numeric'
            ? 'Enter 1 to 9,999 whole copies, without commas.'
            : 'Use $0 to $999,999.99 with up to two decimal places.';
        }
        return value;
      });
      const offers = [0, 1].map(i => {
        const price = values[i], count = values[i + 2], extras = values[i + 4];
        const total = price === null || extras === null ? null : price + extras;
        // Integer cents, half-up. Round only after adding the full order costs.
        const each = total === null || count === null ? null : Math.floor((2 * total + count) / (2 * count));
        totals.cells[i+1].textContent = total === null ? '—' : money(total);
        units.cells[i+1].textContent = each === null ? '—' : money(each);
        return {total, count, each};
      });
      const [a, b] = offers;
      let message = error;
      if (!error) {
        if (a.each !== b.each) message = 'Offer ' + (a.each < b.each ? 'A' : 'B') + ' costs less per copy.';
        else if (a.total * b.count === b.total * a.count) message = 'Same cost per copy.';
        else message = 'Both round to ' + money(a.each) + ' per copy.';
      }
      root.classList.toggle('compare-invalid', Boolean(error));
      status.textContent = message;
    }

    fields.forEach(field => {
      field.disabled = false;
      field.addEventListener('input', update);
    });
    reset.hidden = false;
    reset.addEventListener('click', () => {
      fields.forEach(field => { field.value = field.defaultValue; });
      update();
    });
    update();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
