(() => {
  'use strict';
  const menu = document.querySelector('.menu');
  document.addEventListener('click', event => {
    if (menu.open && (!menu.contains(event.target) || event.target.closest('a'))) menu.open = false;
  });
  document.addEventListener('focusin', event => {
    if (!menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener('keydown', event => {
    if (menu.open && event.key === 'Escape') {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });

  const tones = document.getElementById('tones');
  tones.hidden = false;
  tones.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    tones.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(button === b)));
    document.getElementById('draft').textContent = button.dataset.reply;
  });

  const viewer = document.querySelector('.viewer');
  const canPreview = typeof viewer?.showModal === 'function';
  function openPreview(src, alt) {
    const image = new Image();
    image.alt = alt;
    image.src = src;
    viewer.querySelector('img')?.remove();
    viewer.append(image);
    viewer.showModal();
  }
  if (canPreview) {
    viewer.onclick = e => { if (e.target === viewer) viewer.close(); };
    const profile = document.querySelector('.coach-preview');
    if (profile) {
      profile.setAttribute('aria-haspopup', 'dialog');
      profile.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
        event.preventDefault();
        profile.focus({ preventScroll: true });
        openPreview(profile.href, profile.dataset.alt);
      });
    }
  }

  for (const group of document.querySelectorAll('[data-switcher]')) {
    const buttons = Array.from(group.querySelectorAll('[aria-controls]'));
    const frames = buttons.map(b => document.getElementById(b.getAttribute('aria-controls')));
    const picker = group.querySelector('[role="group"]');
    const tour = group.classList.contains('tour');
    const samples = group.querySelector('.samples');
    const feedback = document.createElement('span');
    feedback.className = 'sr-only';
    feedback.setAttribute('role', 'status');
    group.append(feedback);
    let selection = buttons.findIndex(b => b.getAttribute('aria-pressed') === 'true');
    // Keep rapid navigation and zoom in sync while the next preview decodes.
    let requested = selection;
    let pending = 0;
    let count;
    function reveal(index, announce) {
      selection = index;
      buttons.forEach((button, i) => {
        button.setAttribute('aria-pressed', String(index === i));
        frames[i].hidden = index !== i;
      });
      if (count) count.textContent = (index + 1) + ' / ' + buttons.length;
      if (announce) feedback.textContent = frames[index].alt;
    }
    async function choose(index) {
      requested = index;
      const ticket = ++pending;
      const frame = frames[index];
      frame.loading = 'eager';
      try {
        if (frame.decode) await frame.decode();
        if (ticket === pending) reveal(index, true);
      } catch {
        if (ticket !== pending) return;
        requested = selection;
        feedback.textContent = 'The image could not be loaded. Try again.';
      }
    }
    if (tour) {
      const nav = document.createElement('div');
      nav.className = 'pagination';
      nav.innerHTML = '<button type="button" aria-label="Previous app screen">←</button><span></span><button type="button" aria-label="Next app screen">→</button>';
      count = nav.querySelector('span');
      nav.firstElementChild.onclick = () => choose((requested + buttons.length - 1) % buttons.length);
      nav.lastElementChild.onclick = () => choose((requested + 1) % buttons.length);
      picker.before(nav);
      const phone = group.querySelector('.device');
      let touch;
      phone.addEventListener('touchstart', e => { touch = e.touches.length === 1 ? e.touches[0] : null; }, {passive:true});
      phone.addEventListener('touchend', e => {
        if (!touch) return;
        const dx = e.changedTouches[0].clientX - touch.clientX;
        const dy = e.changedTouches[0].clientY - touch.clientY;
        if (Math.abs(dx) > Math.max(40, Math.abs(dy) * 1.5)) {
          choose((requested + (dx > 0 ? -1 : 1) + buttons.length) % buttons.length);
        }
      }, {passive:true});
    }
    buttons.forEach((button, index) => {
      button.addEventListener('click', () => choose(index));
    });
    if (canPreview) {
      const zoom = document.createElement('button');
      zoom.type = 'button';
      zoom.className = 'zoom';
      zoom.setAttribute('aria-haspopup', 'dialog');
      if (tour || samples) {
        zoom.textContent = 'Enlarge screenshot';
      } else {
        zoom.title = 'Enlarge keyboard';
        zoom.setAttribute('aria-label', zoom.title);
        zoom.innerHTML = '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7.25"/><path d="m15.5 15.5 5.5 5.5M7 10h6m-3-3v6"/></svg>';
      }
      const show = () => {
        // Safari does not always focus a tapped button. Return focus here on close.
        zoom.focus({ preventScroll: true });
        const current = frames[requested];
        openPreview(current.src, current.alt);
      };
      frames.forEach(frame => frame.addEventListener('click', show));
      zoom.addEventListener('click', show);
      (samples || group.querySelector(tour ? '.device' : 'figcaption')).append(zoom);
    }
    if (tour) {
      const narrow = matchMedia('(max-width: 760px)');
      const reflectWidth = () => {
        buttons.forEach(button => { button.disabled = narrow.matches; });
      };
      narrow.addEventListener('change', reflectWidth);
      reflectWidth();
    }
    group.classList.add('ready');
    picker.hidden = false;
    reveal(selection, false);
    if (tour) {
      const showLinkedScreen = () => {
        if (location.hash === '#connections') {
          choose(buttons.findIndex(b => b.id === 'connections'));
          group.scrollIntoView();
        }
      };
      window.addEventListener('hashchange', showLinkedScreen);
      showLinkedScreen();
    }
  }

  // A single player keeps the four bundled coach introductions mutually exclusive.
  const audio = new Audio();
  const status = document.getElementById('audio-status');
  let active;
  function reset() {
    if (!active) return;
    active.setAttribute('aria-pressed', 'false');
    active.textContent = active.dataset.title;
    active = null;
  }
  audio.addEventListener('ended', reset);
  audio.addEventListener('error', () => {
    reset();
    status.textContent = 'Audio is unavailable. The introductions are written below each play button.';
  });
  document.querySelectorAll('a.listen').forEach(link => {
    const button = document.createElement('button');
    button.className = 'listen';
    button.type = 'button';
    button.textContent = button.dataset.title = link.textContent;
    button.setAttribute('aria-pressed', 'false');
    link.replaceWith(button);
    button.onclick = async () => {
      const stop = active === button;
      audio.pause();
      reset();
      status.textContent = '';
      if (stop) return;
      active = button;
      button.textContent = 'Stop ' + button.dataset.title.slice(5);
      button.setAttribute('aria-pressed','true');
      audio.src = link.href;
      try { await audio.play(); }
      catch (error) {
        if (active !== button || error.name === 'AbortError') return;
        reset();
        status.textContent = 'Audio could not start. Read the introduction below the button.';
      }
    };
  });
  window.addEventListener('pagehide', () => { audio.pause(); reset(); });
})();
