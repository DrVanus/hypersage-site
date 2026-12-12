// Manual phone galleries and opt-in, single-pass product walkthroughs.
(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  async function ready(image) {
    image.loading = 'eager';
    if (image.decode) return image.decode();
    if (!image.complete) {
      await new Promise((resolve, reject) => {
        image.addEventListener('load', resolve, {once: true});
        image.addEventListener('error', reject, {once: true});
      });
    }
    if (!image.naturalWidth) throw new Error('Screen unavailable');
  }

  function setup(root) {
    const panel = root.querySelector('[data-frames]');
    const frames = Array.from(panel.querySelectorAll('img'));
    const caption = root.querySelector('[data-legend]');
    const controls = root.querySelector('[data-controls]');
    const play = controls.querySelector('[data-play]');
    const picker = controls.querySelector('[data-dots]');
    const position = root.querySelector('[data-position]');
    const status = root.querySelector('[role="status"]');
    const name = i => frames[i].dataset.caption;
    let current = frames.findIndex(image => image.hasAttribute('data-current'));
    let requested = current, revision = 0, fade, timer, delay;
    let playing = false, started = false;

    const dots = picker ? frames.map((image, index) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.setAttribute('aria-controls', panel.id);
      dot.setAttribute('aria-label', (index + 1) + ' of ' + frames.length + '. ' + name(index));
      dot.addEventListener('click', () => select(index));
      picker.append(dot);
      return dot;
    }) : [];

    function label() {
      frames.forEach((image, i) => {
        image.setAttribute('aria-hidden', String(i !== current));
        if (dots[i]) dots[i].setAttribute('aria-pressed', String(i === current));
      });
      if (play) panel.setAttribute('aria-label', name(current));
      if (position) position.textContent = (current + 1) + ' / ' + frames.length;
      caption.textContent = name(current);
    }

    function pause() {
      clearTimeout(timer);
      if (!playing) return;
      playing = false;
      requested = current;
      play.textContent = current === frames.length - 1 ? 'Replay' : 'Play demo';
      play.removeAttribute('data-playing');
      caption.setAttribute('aria-live', 'polite');
      cancelPending();
    }

    function cancelPending() {
      revision++;
      clearTimeout(delay);
      panel.removeAttribute('aria-busy');
      status.textContent = '';
    }

    function schedule() {
      if (!playing) return;
      if (current === frames.length - 1) { pause(); return; }
      // Only a running demo needs a head start on its next screen.
      if (!navigator.connection?.saveData) frames[current + 1].loading = 'eager';
      timer = setTimeout(() => show(current + 1), Number(frames[current].dataset.hold) || 4800);
    }

    async function show(index) {
      cancelPending();
      const ticket = revision;
      requested = (index + frames.length) % frames.length;
      if (current === requested) { schedule(); return; }
      const target = requested;
      const image = frames[target];
      panel.setAttribute('aria-busy', 'true');
      delay = setTimeout(() => { status.textContent = 'Loading screen…'; }, 400);
      let timeout;
      try {
        await Promise.race([ready(image), new Promise((_, reject) => { timeout = setTimeout(reject, 12000); })]);
      } catch {
        if (ticket !== revision) return;
        pause();
        cancelPending();
        requested = target;
        // Keep the last good screen and let the next arrow step past the failed one.
        status.textContent = 'Couldn’t load that screen. Try another.';
        return;
      } finally {
        clearTimeout(timeout);
      }
      if (ticket !== revision) return;
      cancelPending();

      // A fully opaque, decoded screenshot stays under the departing one.
      // Rapid taps can only leave one outgoing layer, never a stack of dim frames.
      if (fade) fade.cancel();
      const old = frames[current];
      // Keep the outgoing frame in layout through its last painted pixel.
      old.loading = 'eager';
      old.removeAttribute('data-current');
      image.setAttribute('data-current', '');
      current = target;
      label();
      if (play && !playing) play.textContent = current === frames.length - 1 ? 'Replay' : 'Play demo';
      if (!reduced.matches && !document.hidden && old.animate && old.naturalWidth) {
        fade = old.animate([{opacity: 1, zIndex: 2}, {opacity: 0, zIndex: 2}],
          {duration: 220, easing: 'cubic-bezier(.42,0,.22,1)'});
      }
      schedule();
    }

    function select(index) {
      pause();
      started = true;
      show(index);
    }
    function step(direction) { select(requested + direction); }
    controls.querySelector('[data-prev]').addEventListener('click', () => step(-1));
    controls.querySelector('[data-next]').addEventListener('click', () => step(1));
    controls.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const keys = {ArrowLeft: requested - 1, ArrowRight: requested + 1, Home: 0, End: frames.length - 1};
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      select(keys[event.key]);
      if (picker && picker.contains(event.target)) dots[requested].focus({preventScroll: true});
    });

    // Never claim a vertical scroll, a pinch or a multi-touch gesture.
    let touch;
    panel.addEventListener('touchstart', event => {
      touch = event.touches.length === 1 ? event.touches[0] : null;
    }, {passive: true});
    panel.addEventListener('touchcancel', () => { touch = null; });
    panel.addEventListener('touchend', event => {
      if (!touch) return;
      const dx = event.changedTouches[0].clientX - touch.clientX;
      const dy = event.changedTouches[0].clientY - touch.clientY;
      touch = null;
      if (Math.abs(dx) > Math.max(42, 1.6 * Math.abs(dy))) step(dx < 0 ? 1 : -1);
    }, {passive: true});

    function preferences() {
      if (reduced.matches && fade) fade.cancel();
      if (!play) return;
      if (reduced.matches) {
        if (document.activeElement === play) controls.querySelector('[data-next]').focus({preventScroll: true});
        pause();
      }
      play.hidden = reduced.matches;
    }
    if (play) {
      play.addEventListener('click', () => {
        if (playing) { pause(); return; }
        if (reduced.matches || document.hidden) return;
        playing = true;
        play.textContent = 'Pause';
        play.setAttribute('data-playing', '');
        caption.setAttribute('aria-live', 'off');
        show(!started || current === frames.length - 1 ? 0 : current);
        started = true;
      });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(entries => {
          if (!entries[entries.length - 1].isIntersecting) pause();
        }).observe(root);
      }
      document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
      window.addEventListener('pagehide', pause);
    }
    if (reduced.addEventListener) reduced.addEventListener('change', preferences);
    else reduced.addListener(preferences);
    preferences();
    label();
    controls.hidden = false;

    // If the very first screenshot fails, find a usable starting point.
    // A subsequent user gesture supersedes the recovery.
    const initial = frames[current];
    function recover() {
      if (started || current !== frames.indexOf(initial)) return;
      show(current + 1);
    }
    if (initial.complete && !initial.naturalWidth) recover();
    else initial.addEventListener('error', recover, {once: true});
  }

  document.querySelectorAll('[data-walkthrough]').forEach(setup);
})();
