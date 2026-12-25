// Universal // system24 — HUD backdrop (grid wallpaper, grid-aligned light beams,
// drifting particles) and accent cursor trail + click ripple. Runs only in top-level
// windows and pauses automatically when hidden or unfocused.
(() => {
  'use strict';
  const root = document.documentElement;
  if (!root || root.localName !== 'html' || window.top !== window) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  // Dimensions and 42px grid pitch matching hud/*.webp so beams travel along grid lines.
  const WALLPAPER = { width: 1344, height: 756, grid: 42 };

  let accent = '';
  let light = '';
  let brightness = 1;
  let speed = 1;
  let targetBeams = 11;
  let targetParticles = 32;
  let trailLimit = 26;
  let rippleEnabled = true;
  let lastPointer = '';
  // Shapes, sizes, and pacing of the lights, trail, and ripples (settings.js).
  let fx = W24.readEffects(getComputedStyle(root));

  const alphaHex = value =>
    Math.round(Math.max(0, Math.min(1, value)) * 255).toString(16).padStart(2, '0');

  function makeLayer(tag, attr) {
    const node = document.createElement(tag);
    if (attr) node.setAttribute(attr, '');
    node.setAttribute('aria-hidden', 'true');
    return node;
  }

  function fitCanvas(canvas, maxDpr) {
    const ratio = Math.min(devicePixelRatio || 1, maxDpr);
    const width = Math.max(1, Math.round(innerWidth * ratio));
    const height = Math.max(1, Math.round(innerHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    return ctx;
  }

  // === Backdrop: grid layer + grid-snapped light beams & drifting particles ===
  const backdrop = makeLayer('div', 'data-w24-backdrop');
  const gridLayer = makeLayer('div', 'data-w24-grid');
  const scene = makeLayer('canvas');
  backdrop.append(gridLayer, scene);

  let sceneFrame = 0;
  let lastTime = 0;
  let beams = [];
  let particles = [];

  function gridLine(size, imageSize) {
    const scale = Math.max(innerWidth / WALLPAPER.width, innerHeight / WALLPAPER.height);
    const step = WALLPAPER.grid * scale;
    const start = (size - imageSize * scale) / 2;
    const first = Math.ceil(-start / step);
    const last = Math.floor((size - start) / step);
    if (last < first) return Math.random() * size;
    return start + (first + Math.floor(Math.random() * (last - first + 1))) * step;
  }

  function spawnBeam(anywhere) {
    const horizontal = fx.direction === 'both' ? Math.random() > 0.45 : fx.direction === 'horizontal';
    const direction = Math.random() > 0.5 ? 1 : -1;
    const span = horizontal ? innerWidth : innerHeight;
    return {
      horizontal,
      direction,
      length: 90 + Math.random() * 140,
      speed: 1.6 + Math.random() * 2.4,
      alpha: 0.28 + Math.random() * 0.42,
      line: horizontal ? gridLine(innerHeight, WALLPAPER.height) : gridLine(innerWidth, WALLPAPER.width),
      head: anywhere ? Math.random() * span : (direction > 0 ? 0 : span)
    };
  }

  function spawnParticle() {
    return {
      x: Math.random() * innerWidth,
      y: Math.random() * innerHeight,
      vx: (Math.random() - 0.5) * 0.35,
      vy: -0.15 - Math.random() * 0.4,
      size: 1.2 + Math.random() * 1.8,
      phase: Math.random() * 6.28
    };
  }

  function syncPopulation(reset) {
    if (reset) {
      beams = Array.from({ length: targetBeams }, () => spawnBeam(true));
      particles = Array.from({ length: targetParticles }, spawnParticle);
      return;
    }
    while (beams.length < targetBeams) beams.push(spawnBeam(true));
    if (beams.length > targetBeams) beams.length = targetBeams;
    while (particles.length < targetParticles) particles.push(spawnParticle());
    if (particles.length > targetParticles) particles.length = targetParticles;
  }

  function paintScene(time) {
    const step = Math.max(0, Math.min(5, (time - lastTime) / 16.7)) * speed;
    lastTime = time;
    const ctx = fitCanvas(scene, 1);
    if (!ctx || !light || brightness <= 0) return;

    for (let i = 0; i < beams.length; i++) {
      if (fx.direction !== 'both' && beams[i].horizontal !== (fx.direction === 'horizontal')) beams[i] = spawnBeam(true);
      const beam = beams[i];
      beam.head += beam.speed * beam.direction * step;
      const tail = beam.head - beam.length * fx.beamLength * beam.direction;
      const at = pos => (beam.horizontal ? [pos, beam.line] : [beam.line, pos]);
      const [tx, ty] = at(tail);
      const [hx, hy] = at(beam.head);
      const grad = ctx.createLinearGradient(tx, ty, hx, hy);
      grad.addColorStop(0, light + '00');
      grad.addColorStop(1, light + alphaHex(beam.alpha * brightness));
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.5 * fx.beamWidth;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(hx, hy);
      ctx.stroke();

      ctx.fillStyle = light + alphaHex((beam.alpha + 0.35) * brightness);
      const dot = 1.5 * fx.beamWidth;
      ctx.fillRect(hx - dot, hy - dot, dot * 2, dot * 2);

      const span = beam.horizontal ? innerWidth : innerHeight;
      if (beam.direction > 0 ? tail > span : tail < 0) {
        beams[i] = spawnBeam(false);
      }
    }

    for (const p of particles) {
      p.x = (p.x + p.vx * step + innerWidth) % innerWidth;
      p.y = (p.y + p.vy * step + innerHeight) % innerHeight;
      p.phase += 0.025 * step;
      ctx.fillStyle = light + alphaHex((0.42 + 0.22 * Math.sin(p.phase)) * brightness);
      W24.drawParticle(ctx, p.x, p.y, p.size * fx.particleSize, fx.roundParticles);
    }
  }

  function drawScene(time) {
    sceneFrame = requestAnimationFrame(drawScene);
    if (time - lastTime >= fx.frameMs - 2) paintScene(time);
  }

  // === Accent pointer trail & square click ripples ===
  const trail = makeLayer('canvas', 'data-w24-trail');
  let points = [];
  let ripples = [];
  let trailFrame = 0;
  let trailTime = 0;

  function drawTrail(time) {
    const step = Math.max(0, Math.min(3, (time - trailTime) / 16.7));
    trailTime = time;
    const ctx = fitCanvas(trail, 2);
    if (!ctx || !accent) {
      trailFrame = 0;
      return;
    }

    points = points.filter(pt => (pt.life -= 0.055 * fx.trailFade * step) > 0);
    ripples = ripples.filter(rp => (rp.life -= 0.055 * fx.trailFade * step) > 0);

    ctx.lineCap = 'round';
    for (let i = 1; i < points.length; i++) {
      const from = points[i - 1];
      const to = points[i];
      const weight = i / points.length;
      for (const [width, strength] of [[10, 0.26], [3.2, 0.85]]) {
        ctx.strokeStyle = accent + alphaHex(weight * to.life * strength);
        ctx.lineWidth = Math.max(1, weight * width * fx.trailWidth);
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
      }
    }

    for (const rp of ripples) {
      const radius = (4 + (1 - rp.life) * 46) * fx.rippleSize;
      ctx.strokeStyle = accent + alphaHex(rp.life * 0.85);
      ctx.lineWidth = 1.4;
      W24.drawRipple(ctx, rp.x, rp.y, radius, fx.roundRipples);
    }

    trailFrame = (points.length || ripples.length) ? requestAnimationFrame(drawTrail) : 0;
  }

  function wakeTrail() {
    if (!trailFrame) {
      trailTime = performance.now();
      trailFrame = requestAnimationFrame(drawTrail);
    }
  }

  addEventListener('pointermove', e => {
    if (!trail.isConnected || e.pointerType !== 'mouse' || trailLimit <= 0) return;
    points.push({ x: e.clientX, y: e.clientY, life: 1 });
    while (points.length > trailLimit) points.shift();
    wakeTrail();
  }, { passive: true, capture: true });

  addEventListener('pointerdown', e => {
    if (!trail.isConnected || e.pointerType !== 'mouse' || !rippleEnabled) return;
    ripples.push({ x: e.clientX, y: e.clientY, life: 1 });
    wakeTrail();
  }, { passive: true, capture: true });

  function mount(node, wanted) {
    if (!wanted) node.remove();
    else if (!node.isConnected) root.append(node);
  }

  function sync() {
    const isHud = root.hasAttribute('data-w24') && root.getAttribute('data-w24-style') === 'hud' && accent !== '';
    const mode = root.getAttribute('data-w24-mode') || 'smart';
    const wantBackdrop = isHud && mode !== 'overlay';
    const wantTrail = isHud && root.hasAttribute('data-w24-cursor') && !reducedMotion.matches && (trailLimit > 0 || rippleEnabled);
    const animate = wantBackdrop && root.hasAttribute('data-w24-motion') && !reducedMotion.matches && brightness > 0 && (targetBeams > 0 || targetParticles > 0);

    mount(backdrop, wantBackdrop);
    mount(trail, wantTrail);
    scene.hidden = !animate;

    const visible = animate && !document.hidden;
    const running = visible && (root.hasAttribute('data-w24-unfocused') || document.hasFocus());
    backdrop.toggleAttribute('data-paused', !running);

    if (visible) syncPopulation(!beams.length && !particles.length);
    if (!running) {
      cancelAnimationFrame(sceneFrame);
      sceneFrame = 0;
      if (visible) {
        lastTime = performance.now();
        paintScene(lastTime);
      }
    } else if (!sceneFrame) {
      lastTime = performance.now();
      sceneFrame = requestAnimationFrame(drawScene);
    }
  }

  function readNum(cs, prop, fallback, min, max) {
    const raw = parseFloat(cs.getPropertyValue(prop));
    if (!Number.isFinite(raw)) return fallback;
    return Math.max(min, Math.min(max, raw));
  }

  function restyle() {
    const cs = getComputedStyle(root);
    const read = name => cs.getPropertyValue(name).trim();
    const accVal = read('--w24-accent');
    const lightVal = read('--w24-light-color');

    fx = W24.readEffects(cs);
    brightness = readNum(cs, '--w24-light-brightness-num', 75, 0, 150) / 75;
    speed = readNum(cs, '--w24-light-speed-num', 100, 5, 400) / 100;
    targetBeams = Math.round(readNum(cs, '--w24-beam-count', 11, 0, 24));
    targetParticles = Math.round(readNum(cs, '--w24-particle-count', 32, 0, 80));
    trailLimit = Math.round(readNum(cs, '--w24-trail-length', 26, 0, 45));
    rippleEnabled = root.hasAttribute('data-w24-ripple');

    if (points.length > trailLimit) points.length = trailLimit;

    if (/^#[0-9a-f]{6}$/i.test(accVal)) {
      accent = accVal;
      light = /^#[0-9a-f]{6}$/i.test(lightVal) ? lightVal : accent;
      if (root.getAttribute('data-w24-accent') === 'custom') {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 28 28"><path d="M2 2v22l6.5-5.8L13 26l3.4-1.8-4.5-7.7H21z" fill="#0c0c0c" stroke="${accent}" stroke-width="1.8"/><path d="M4.5 6.2v12.2l3.9-3.6h6.8z" fill="${accent}" opacity=".26"/></svg>`;
        const nextPointer = `url("data:image/svg+xml,${encodeURIComponent(svg)}") 2 2, auto`;
        if (nextPointer !== lastPointer) {
          lastPointer = nextPointer;
          root.style.setProperty('--w24-pointer', nextPointer);
        }
      } else if (lastPointer) {
        lastPointer = '';
        root.style.removeProperty('--w24-pointer');
      }
    } else if (!root.hasAttribute('data-w24')) {
      accent = '';
      light = '';
    }
    syncPopulation(false);
    sync();
  }

  new MutationObserver(restyle).observe(root, {
    attributes: true,
    attributeFilter: [
      'data-w24', 'data-w24-style', 'data-w24-mode', 'data-w24-accent',
      'data-w24-motion', 'data-w24-unfocused', 'data-w24-cursor',
      'data-w24-ripple', 'data-w24-saver', 'style'
    ]
  });

  addEventListener('focus', sync);
  addEventListener('blur', sync);
  document.addEventListener('visibilitychange', sync);
  addEventListener('resize', () => {
    if (beams.length || particles.length) {
      syncPopulation(true);
      sync();
    }
  });
  reducedMotion.addEventListener('change', sync);
  addEventListener('load', restyle);
  restyle();
})();
