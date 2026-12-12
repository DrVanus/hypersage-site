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
      const index = links.findIndex(item => item.href === link.href);
      if (index < 0) return;
      link.setAttribute('aria-haspopup','dialog');
      link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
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
