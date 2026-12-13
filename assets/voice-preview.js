// Enhance the local MP3 links on Saffra and StoryVault. One player per page.
(() => {
  const preview = document.querySelector('[data-voice-preview]');
  if (!preview || !window.Audio) return;
  const status = preview.querySelector('[role=status]');
  const audio = new Audio();
  audio.preload = 'none';
  let current;

  function render(button, state) {
    const action = { playing: 'Pause', loading: 'Cancel', paused: 'Resume', ready: 'Play', error: 'Retry' }[state];
    button.dataset.state = state;
    button.setAttribute('aria-label', action + ' ' + button.dataset.sample);
    status.textContent = state === 'error' ? 'Audio unavailable. Try again or read the text below.' : '';
    if (state === 'ready' || state === 'error') button.style.removeProperty('--elapsed');
  }

  for (const link of preview.querySelectorAll('a[data-sample]')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.sample = link.dataset.sample;
    button.append(...link.childNodes);
    render(button, 'ready');
    button.addEventListener('click', async () => {
      // WebKit can leave paused false after a failed request. A retry must reload first.
      if (current !== button || button.dataset.state === 'error') {
        audio.pause();
        if (current) render(current, 'ready');
        current = button;
        audio.src = link.href;
      } else if (!audio.paused) {
        audio.pause();
        return;
      }
      render(button, 'loading');
      try { await audio.play(); }
      catch (error) {
        if (current === button && error.name !== 'AbortError') render(button, 'error');
      }
    });
    link.replaceWith(button);
  }

  audio.addEventListener('playing', () => { if (!audio.paused) render(current, 'playing'); });
  audio.addEventListener('waiting', () => { if (!audio.paused) render(current, 'loading'); });
  audio.addEventListener('pause', () => {
    if (audio.paused && !audio.ended && !audio.error) render(current, 'paused');
  });
  audio.addEventListener('timeupdate', () => {
    if (audio.duration && !audio.ended) current.style.setProperty('--elapsed', 100 * audio.currentTime / audio.duration + '%');
  });
  audio.addEventListener('ended', () => { if (audio.ended) render(current, 'ready'); });
  audio.addEventListener('error', () => { if (audio.error) render(current, 'error'); });
  window.addEventListener('pagehide', () => audio.pause());
  document.addEventListener('visibilitychange', () => { if (document.hidden) audio.pause(); });
})();
