// The rail and full-size links work without JavaScript. Keep scroll position
// native so a touch gesture, keyboard focus and the buttons always agree.
(function () {
  // The header can wrap when the reader enlarges text. WebKit may keep
  // the original rem-based scroll padding after a text-size change.
  const header = document.querySelector('header.site');
  function fitHeader() {
    document.documentElement.style.scrollPaddingTop = (header.offsetHeight + 4) + 'px';
  }
  fitHeader();
  if (window.ResizeObserver) new ResizeObserver(fitHeader).observe(header);

  const rail = document.getElementById('app-shots');
  const controls = document.querySelector('.gallery-controls');
  const [previous, next] = controls.querySelectorAll('button');
  const count = controls.querySelector('.gallery-count');
  const cards = Array.from(rail.children);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function layout() {
    const width = cards[1].offsetLeft - cards[0].offsetLeft;
    const page = Math.round(rail.clientWidth / width);
    const start = Math.min(cards.length - page, Math.round(rail.scrollLeft / width));
    return { width, page, start };
  }
  function update() {
    const { page, start } = layout();
    const end = start + page;
    const label = (page === 1 ? end : (start + 1) + '–' + end) + ' / ' + cards.length;
    if (count.textContent !== label) count.textContent = label;
    previous.setAttribute('aria-disabled', String(start === 0));
    next.setAttribute('aria-disabled', String(end === cards.length));
  }
  function move(direction) {
    const { width, page, start } = layout();
    const destination = Math.max(0, Math.min(cards.length - page, start + direction * page));
    rail.scrollTo({ left: destination * width, behavior: reduced.matches ? 'auto' : 'smooth' });
  }
  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  rail.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  if (window.ResizeObserver) new ResizeObserver(update).observe(rail);
  controls.hidden = false;
  update();

  const viewer = document.getElementById('shot-viewer');
  if (!viewer.showModal) return;
  const enlarged = new Image();
  viewer.appendChild(enlarged);
  rail.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const image = link.querySelector('img');
    enlarged.src = image.src;
    enlarged.alt = image.alt;
    enlarged.width = Number(image.getAttribute('width'));
    enlarged.height = Number(image.getAttribute('height'));
    document.getElementById('shot-label').textContent =
      link.closest('figure').querySelector('figcaption').textContent;
    viewer.showModal();
    viewer.scrollTop = 0;
  });
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
})();
