/* Quietoak's breathing and blink rig for the selected portrait only.
   The sampler owns the image, its alternative text, and all audio playback. */
(() => {
  "use strict";
  const portrait = document.querySelector("#voices .art-stage img[data-current-art]");
  if (location.protocol === "file:" || !portrait || !window.IntersectionObserver || !window.ResizeObserver || !portrait.decode) return;

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const connection = navigator.connection;
  const base = "quietoak/motion/";
  const size = 384;
  // Native canvas coordinates from Quietoak's motion/site-presence.js.
  // Center, radius, rise and expansion. No head, tail or speech channels.
  const torsos = {
    willow: [.44, .64, .20, .115, .009, .11],
    sage:   [.50, .66, .46, .170, .008, .10],
    river:  [.49, .61, .33, .160, .009, .10],
    sol:    [.49, .67, .235, .125, .009, .10],
    stone:  [.31, .65, .23, .085, .006, .085],
    fern:   [.52, .68, .235, .10, .009, .10]
  };
  let selected, active, helpers, renderer, surface, frame;
  let visible = false;

  function loadRig() {
    if (!helpers) helpers = Promise.all([
      fetch(base + "face-rigs.json?v=20260909a").then(r => r.json()),
      import("../quietoak/motion/presence-motion.js?v=20260909a"),
      import("../quietoak/motion/companion-blink.js?v=20260909a"),
      import("../quietoak/motion/torso-renderer.js?v=20260909a")
    ]).then(([rigs]) => rigs);
    return helpers;
  }

  function layer() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    return canvas.getContext("2d");
  }

  // Register the authored closed eyes on the same contain-fit canvas as the art.
  function prepare(id, rig, expression) {
    const scale = size / Math.max(rig.canvas.width, rig.canvas.height);
    const w = rig.canvas.width * scale, h = rig.canvas.height * scale;
    const x = (size - w) / 2, y = (size - h) / 2;
    const [cx, cy, rx, ry, rise, expansion] = torsos[id];
    const rest = layer(), eyes = layer(), mask = layer();
    rest.imageSmoothingQuality = "high";
    rest.drawImage(portrait, x, y, w, h);
    const variant = rig.blinkVariant || rig;
    eyes.translate(x, y);
    eyes.scale(scale, scale);
    eyes.transform(...variant.transform);
    eyes.drawImage(expression, 0, 0, variant.expression.width, variant.expression.height);
    eyes.resetTransform();
    mask.filter = "blur(" + size * .0015 + "px)";
    const rects = rig.eyes.map(r => ({
      x: x + r.x * w, y: y + r.y * h, width: r.width * w, height: r.height * h
    }));
    for (const r of rects) {
      mask.beginPath();
      mask.ellipse(r.x+r.width/2, r.y+r.height/2, r.width/2, r.height/2, 0, 0, 2*Math.PI);
      mask.fill();
    }
    eyes.globalCompositeOperation = "destination-in";
    eyes.drawImage(mask.canvas, 0, 0);
    const config = {
      center: [(x+cx*w)/size, (y+cy*h)/size], radius: [rx*w/size, ry*h/size],
      rise: rise*h/size, expansion
    };
    return {rest: rest.canvas, eyes: eyes.canvas, rects, config};
  }

  function fit() {
    if (!surface) return;
    Object.assign(surface.style, {
      left: portrait.offsetLeft + "px", top: portrait.offsetTop + "px",
      width: portrait.offsetWidth + "px", height: portrait.offsetHeight + "px"
    });
  }
  const resize = new ResizeObserver(fit);

  function stop() {
    active = null;
    cancelAnimationFrame(frame);
    resize.disconnect();
    if (!surface) return;
    surface.remove();
    surface = null;
    portrait.style.removeProperty("opacity");
  }

  async function start(request) {
    const {id} = request;
    const [rigs] = await Promise.all([loadRig(), portrait.decode()]);
    if (active !== request) return;
    const rig = rigs[id];
    const expression = new Image();
    expression.src = base + "art/" + (rig.blinkVariant?.asset || id + "-expression") + ".webp?v=20260909a";
    await expression.decode();
    if (active !== request) return;

    const art = prepare(id, rig, expression);
    const composite = layer(), clock = new PresenceMotion(), blink = new CompanionBlink();
    if (!renderer) renderer = CompanionTorsoRenderer.create(size, stop);
    if (!renderer.setArt(art.rest, art.config)) return;
    // Reuse the renderer's own surface. Only blink frames need texture updates.
    surface = renderer.render(Number.EPSILON);
    if (!surface) return;
    surface.className = "hero-portrait presence-canvas";
    surface.dataset.companion = id;
    surface.setAttribute("aria-hidden", "true");
    surface.style.cssText = "position:absolute;pointer-events:none;object-fit:contain";
    portrait.after(surface);
    fit();
    resize.observe(portrait);
    resize.observe(portrait.parentElement);
    portrait.style.opacity = "0";
    let nextBlink = 1400, previous = 0, last = -Infinity;
    function tick(time) {
      if (active !== request) return;
      if (time - last >= 32) {
        last = time;
        const breath = clock.step(time, true);
        if (clock.activeElapsed >= nextBlink) {
          blink.start();
          nextBlink = clock.activeElapsed + 4000 + Math.random() * 2200;
        }
        const closure = blink.step(clock.activeElapsed);
        if (closure !== previous) {
          composite.clearRect(0, 0, size, size);
          composite.drawImage(art.rest, 0, 0);
          drawCompanionBlink(composite, art.eyes, art.rects, closure, size, rig.blinkStyle);
          renderer.updateArt(composite.canvas);
          previous = closure;
        }
        if (!renderer.render(Math.max(Number.EPSILON, breath))) return stop();
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    const id = visible && !document.hidden && !reduced.matches && !connection?.saveData && selected;
    if (active && active.id === id) return;
    stop();
    if (!id) return;
    const request = active = {id};
    start(request).catch(() => { if (active === request) stop(); });
  }
  window.updateCompanionPresence = voice => {
    selected = voice?.group === "quietoak" && Object.prototype.hasOwnProperty.call(torsos, voice.id) && voice.id;
    sync();
  };
  new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].intersectionRatio >= .05;
    sync();
  }, {threshold: .05}).observe(portrait);
  if (reduced.addEventListener) reduced.addEventListener("change", sync);
  else reduced.addListener(sync);
  connection?.addEventListener?.("change", sync);
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pagehide", stop);
  window.addEventListener("pageshow", sync);
})();
