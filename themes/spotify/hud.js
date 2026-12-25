(() => {
  "use strict";
  // HUD style: the lit grid behind the panels and the accent cursor trail.
  // theme.js owns the preferences; this file only follows its root attributes.
  const root = document.documentElement;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  // Size and grid pitch of the wallpaper images, so beams run on their lines.
  const WALLPAPER = { width: 1344, height: 756, grid: 42 };
  // Shapes, sizes, and pacing of the lights, trail, and ripples (settings.js).
  let fx = W24.readEffects(getComputedStyle(root));
  let accent = "", light = "", brightness = 1, speed = 1;
  let beamCount = 11, particleCount = 32, trailLength = 26, rippling = true;
  const alpha = value => Math.round(Math.max(0, Math.min(1, value)) * 255).toString(16).padStart(2, "0");

  function layer(tag, name) {
    const node = document.createElement(tag);
    if (name) node.setAttribute(name, "");
    node.setAttribute("aria-hidden", "true");
    return node;
  }
  function fit(canvas, sharpness) {
    const ratio = Math.min(devicePixelRatio || 1, sharpness);
    const width = Math.round(innerWidth * ratio), height = Math.round(innerHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const context = canvas.getContext("2d");
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, innerWidth, innerHeight);
    return context;
  }

  // Light beams and drifting particles. Every drawing repaints the full window, so
  // it is limited to 30 a second, holds still while the page scrolls, and stops
  // while the window is not focused.
  const SCENE_MS = 1000 / 30;
  const backdrop = layer("div", "data-s24-backdrop");
  const scene = layer("canvas");
  backdrop.append(scene);
  let sceneTimer = 0, lastTime = 0, lastScroll = -1000;
  // The wallpaper is centered and scaled to cover, like CSS background-size.
  function gridLine(size, imageSize) {
    const scale = Math.max(innerWidth / WALLPAPER.width, innerHeight / WALLPAPER.height);
    const step = WALLPAPER.grid * scale, start = (size - imageSize * scale) / 2;
    const first = Math.ceil(-start / step), last = Math.floor((size - start) / step);
    return start + (first + Math.floor(Math.random() * (last - first + 1))) * step;
  }
  function spawnBeam(anywhere) {
    const horizontal = fx.direction === "both" ? Math.random() > 0.45 : fx.direction === "horizontal", direction = Math.random() > 0.5 ? 1 : -1;
    const span = horizontal ? innerWidth : innerHeight;
    return { horizontal, direction, length: 90 + Math.random() * 140, speed: 1.6 + Math.random() * 2.4, alpha: 0.28 + Math.random() * 0.42,
      line: horizontal ? gridLine(innerHeight, WALLPAPER.height) : gridLine(innerWidth, WALLPAPER.width),
      head: anywhere ? Math.random() * span : direction > 0 ? 0 : span };
  }
  let beams = [], particles = [];
  const spawnParticle = () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight,
    vx: (Math.random() - 0.5) * 0.35, vy: -0.15 - Math.random() * 0.4, size: 1.2 + Math.random() * 1.8, phase: Math.random() * 6.28 });
  // Adds or drops lights to match the settings. A resize places all of them again.
  function populate(fresh) {
    if (fresh) { beams = []; particles = []; }
    while (beams.length < beamCount) beams.push(spawnBeam(true));
    while (particles.length < particleCount) particles.push(spawnParticle());
    beams.length = beamCount;
    particles.length = particleCount;
  }
  function queueScene() {
    sceneTimer = setTimeout(() => requestAnimationFrame(drawScene), SCENE_MS);
  }
  function drawScene(time) {
    if (!sceneTimer) return;
    queueScene();
    if (time - lastScroll >= 200 && time - lastTime >= fx.frameMs - 2) paint(time);
  }
  function paint(time) {
    const step = Math.max(0, Math.min(5, (time - lastTime) / 16.7)) * speed;
    lastTime = time;
    const context = fit(scene, 1);
    if (!light || brightness <= 0) return;
    beams.forEach((beam, index) => {
      beam.head += beam.speed * beam.direction * step;
      const tail = beam.head - beam.length * fx.beamLength * beam.direction;
      const at = position => beam.horizontal ? [position, beam.line] : [beam.line, position];
      const gradient = context.createLinearGradient(...at(tail), ...at(beam.head));
      gradient.addColorStop(0, light + "00");
      gradient.addColorStop(1, light + alpha(beam.alpha * brightness));
      context.strokeStyle = gradient;
      context.lineWidth = 1.5 * fx.beamWidth;
      context.beginPath(); context.moveTo(...at(tail)); context.lineTo(...at(beam.head)); context.stroke();
      const [x, y] = at(beam.head), dot = 1.5 * fx.beamWidth;
      context.fillStyle = light + alpha((beam.alpha + 0.35) * brightness);
      context.fillRect(x - dot, y - dot, dot * 2, dot * 2);
      const span = beam.horizontal ? innerWidth : innerHeight;
      if (beam.direction > 0 ? tail > span : tail < 0) beams[index] = spawnBeam(false);
      if (fx.direction !== "both" && beam.horizontal !== (fx.direction === "horizontal")) beams[index] = spawnBeam(true);
    });
    for (const particle of particles) {
      particle.x = (particle.x + particle.vx * step + innerWidth) % innerWidth;
      particle.y = (particle.y + particle.vy * step + innerHeight) % innerHeight;
      particle.phase += 0.025 * step;
      context.fillStyle = light + alpha((0.42 + 0.22 * Math.sin(particle.phase)) * brightness);
      W24.drawParticle(context, particle.x, particle.y, particle.size * fx.particleSize, fx.roundParticles);
    }
  }

  // Accent pointer trail and click ripples. The loop stops once they fade.
  const trail = layer("canvas", "data-s24-trail");
  let points = [], ripples = [], trailFrame = 0, trailTime = 0;
  function drawTrail(time) {
    const step = Math.max(0, Math.min(3, (time - trailTime) / 16.7));
    trailTime = time;
    const context = fit(trail, 2);
    points = points.filter(point => (point.life -= 0.055 * fx.trailFade * step) > 0);
    ripples = ripples.filter(ripple => (ripple.life -= 0.055 * fx.trailFade * step) > 0);
    context.lineCap = "round";
    for (let index = 1; index < points.length; index++) {
      const from = points[index - 1], to = points[index], weight = index / points.length;
      for (const [width, strength] of [[10, 0.26], [3.2, 0.85]]) {
        context.strokeStyle = accent + alpha(weight * to.life * strength);
        context.lineWidth = Math.max(1, weight * width * fx.trailWidth);
        context.beginPath(); context.moveTo(from.x, from.y); context.lineTo(to.x, to.y); context.stroke();
      }
    }
    for (const ripple of ripples) {
      const radius = (4 + (1 - ripple.life) * 47) * fx.rippleSize;
      context.strokeStyle = accent + alpha(ripple.life * 0.85);
      context.lineWidth = 1.4;
      W24.drawRipple(context, ripple.x, ripple.y, radius, fx.roundRipples);
    }
    trailFrame = points.length || ripples.length ? requestAnimationFrame(drawTrail) : 0;
  }
  function track(list, event) {
    if (!trail.isConnected || event.pointerType !== "mouse" || (list === ripples && !rippling)) return;
    list.push({ x: event.clientX, y: event.clientY, life: 1 });
    while (points.length > trailLength) points.shift();
    if (!trailFrame) { trailTime = performance.now(); trailFrame = requestAnimationFrame(drawTrail); }
  }
  addEventListener("pointermove", event => track(points, event), { passive: true, capture: true });
  addEventListener("pointerdown", event => track(ripples, event), { passive: true, capture: true });

  // Both layers sit beside <body>, outside the page Spotify renders and replaces.
  function place(node, wanted) {
    if (!wanted) node.remove();
    else if (!node.isConnected) root.append(node);
  }
  function sync() {
    const active = root.hasAttribute("data-s24") && root.getAttribute("data-s24-style") === "hud" && accent !== "";
    const animate = active && root.hasAttribute("data-s24-motion") && !reducedMotion.matches && brightness > 0 && beamCount + particleCount > 0;
    place(backdrop, active);
    place(trail, active && root.hasAttribute("data-s24-cursor") && !reducedMotion.matches && (trailLength > 0 || rippling));
    scene.hidden = !animate;
    const visible = animate && !document.hidden;
    const running = visible && (root.hasAttribute("data-s24-unfocused") || document.hasFocus());
    backdrop.toggleAttribute("data-paused", !running);
    if (visible) populate();
    if (!running) {
      clearTimeout(sceneTimer); sceneTimer = 0;
      // Hold a still frame, so a change made in the popup shows while it has the focus.
      if (visible) { lastTime = performance.now(); paint(lastTime); }
    } else if (!sceneTimer) {
      lastTime = performance.now();
      queueScene();
    }
  }
  function restyle() {
    const cs = getComputedStyle(root);
    fx = W24.readEffects(cs);
    const value = cs.getPropertyValue("--s24-accent").trim();
    const lColor = cs.getPropertyValue("--w24-light-color").trim();
    const setting = (name, fallback, min, max) => {
      const number = parseFloat(cs.getPropertyValue(name));
      return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback;
    };
    brightness = setting("--w24-light-brightness-num", 75, 0, 150) / 75;
    speed = setting("--w24-light-speed-num", 100, 5, 400) / 100;
    beamCount = setting("--w24-beam-count", 11, 0, 24);
    particleCount = setting("--w24-particle-count", 32, 0, 80);
    trailLength = setting("--w24-trail-length", 26, 0, 45);
    rippling = root.hasAttribute("data-w24-ripple");
    if (/^#[0-9a-f]{6}$/i.test(value)) {
      light = /^#[0-9a-f]{6}$/i.test(lColor) ? lColor : value;
      if (value !== accent) {
        accent = value;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 28 28"><path d="M2 2v22l6.5-5.8L13 26l3.4-1.8-4.5-7.7H21z" fill="#0c0c0c" stroke="${accent}" stroke-width="1.8"/><path d="M4.5 6.2v12.2l3.9-3.6h6.8z" fill="${accent}" opacity=".26"/></svg>`;
        root.style.setProperty("--s24-pointer", `url("data:image/svg+xml,${encodeURIComponent(svg)}") 2 2, auto`);
      }
    }
    sync();
  }
  new MutationObserver(restyle).observe(root, { attributes: true,
    attributeFilter: ["data-s24", "data-s24-style", "data-s24-accent", "data-s24-motion", "data-s24-unfocused", "data-s24-cursor", "data-w24-ripple", "style"] });
  addEventListener("scroll", () => { lastScroll = performance.now(); }, { passive: true, capture: true });
  addEventListener("focus", sync);
  addEventListener("blur", sync);
  addEventListener("resize", () => { if (beams.length || particles.length) { populate(true); sync(); } });
  reducedMotion.addEventListener("change", sync);
  restyle();
})();
