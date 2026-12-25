(() => {
  'use strict';
  const root = document.documentElement;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const GRID = 48;
  // Shapes, sizes, and pacing of the lights, trail, and ripples (settings.js).
  let fx = W24.readEffects(getComputedStyle(root));
  let accent = '', light = '', brightness = 1, speed = 1;
  let beamCount = 11, particleCount = 32, trailLength = 26, rippling = true;
  let scheduled = false;
  const alpha = value => Math.round(Math.max(0, Math.min(1, value)) * 255).toString(16).padStart(2, '0');

  function fit(canvas) {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const width = Math.round(innerWidth * ratio), height = Math.round(innerHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const context = canvas.getContext('2d');
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, innerWidth, innerHeight);
    return context;
  }

  // Light beams on the grid and drifting particles. They keep moving while another
  // window has focus unless data-d24-pause is set; the browser stops the frames
  // when the tab is hidden.
  const backdrop = document.createElement('div');
  backdrop.setAttribute('data-d24-backdrop', '');
  backdrop.setAttribute('aria-hidden', 'true');
  const scene = document.createElement('canvas');
  backdrop.append(scene);
  let sceneFrame = 0, lastTime = 0;
  const snap = size => Math.floor(Math.random() * size / GRID) * GRID;
  function spawnBeam(anywhere) {
    const horizontal = fx.direction === 'both' ? Math.random() > 0.45 : fx.direction === 'horizontal', direction = Math.random() > 0.5 ? 1 : -1;
    const length = 90 + Math.random() * 140, span = horizontal ? innerWidth : innerHeight;
    return { horizontal, direction, length, speed: 1.6 + Math.random() * 2.4, alpha: 0.28 + Math.random() * 0.42,
      line: snap(horizontal ? innerHeight : innerWidth), head: anywhere ? Math.random() * span : direction > 0 ? 0 : span };
  }
  const spawnParticle = () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight,
    vx: (Math.random() - 0.5) * 0.35, vy: -0.15 - Math.random() * 0.4, size: 1.2 + Math.random() * 1.8, phase: Math.random() * 6.28 });
  const beams = [], particles = [];
  // Adds or drops lights to match the settings.
  function populate() {
    while (beams.length < beamCount) beams.push(spawnBeam(true));
    while (particles.length < particleCount) particles.push(spawnParticle());
    beams.length = beamCount;
    particles.length = particleCount;
  }
  function drawScene(time) {
    sceneFrame = requestAnimationFrame(drawScene);
    if (time - lastTime >= fx.frameMs - 2) paint(time);
  }
  function paint(time) {
    const step = Math.max(0, Math.min(5, (time - lastTime) / 16.7)) * speed;
    lastTime = time;
    const context = fit(scene);
    beams.forEach((beam, index) => {
      beam.head += beam.speed * beam.direction * step;
      const tail = beam.head - beam.length * fx.beamLength * beam.direction;
      const at = position => beam.horizontal ? [position, beam.line] : [beam.line, position];
      const gradient = context.createLinearGradient(...at(tail), ...at(beam.head));
      gradient.addColorStop(0, light + '00');
      gradient.addColorStop(1, light + alpha(beam.alpha * brightness));
      context.strokeStyle = gradient;
      context.lineWidth = 1.5 * fx.beamWidth;
      context.beginPath(); context.moveTo(...at(tail)); context.lineTo(...at(beam.head)); context.stroke();
      const [x, y] = at(beam.head), dot = 1.5 * fx.beamWidth;
      context.fillStyle = light + alpha((beam.alpha + 0.35) * brightness);
      context.fillRect(x - dot, y - dot, dot * 2, dot * 2);
      const span = beam.horizontal ? innerWidth : innerHeight;
      if (beam.direction > 0 ? tail > span : tail < 0) beams[index] = spawnBeam(false);
      if (fx.direction !== 'both' && beam.horizontal !== (fx.direction === 'horizontal')) beams[index] = spawnBeam(true);
    });
    for (const particle of particles) {
      particle.x = (particle.x + particle.vx * step + innerWidth) % innerWidth;
      particle.y = (particle.y + particle.vy * step + innerHeight) % innerHeight;
      particle.phase += 0.025 * step;
      context.fillStyle = light + alpha((0.42 + 0.22 * Math.sin(particle.phase)) * brightness);
      W24.drawParticle(context, particle.x, particle.y, particle.size * fx.particleSize, fx.roundParticles);
    }
  }

  // Accent pointer trail. The loop stops as soon as the trail has faded.
  const trail = document.createElement('canvas');
  trail.setAttribute('data-d24-trail', '');
  trail.setAttribute('aria-hidden', 'true');
  let points = [], ripples = [], trailFrame = 0;
  function drawTrail() {
    const context = fit(trail);
    points = points.filter(point => (point.life -= 0.055 * fx.trailFade) > 0);
    ripples = ripples.filter(ripple => (ripple.life -= 0.055 * fx.trailFade) > 0);
    context.lineCap = 'round';
    for (let index = 1; index < points.length; index++) {
      const from = points[index - 1], to = points[index], weight = index / points.length;
      for (const [width, strength] of [[10, 0.26], [3.2, 0.85]]) {
        context.strokeStyle = accent + alpha(weight * to.life * strength);
        context.lineWidth = Math.max(1, weight * width * fx.trailWidth);
        context.beginPath(); context.moveTo(from.x, from.y); context.lineTo(to.x, to.y); context.stroke();
      }
    }
    for (const ripple of ripples) {
      const radius = (1 - ripple.life) * 48 * fx.rippleSize;
      context.strokeStyle = accent + alpha(ripple.life * 0.85);
      context.lineWidth = 1.4;
      W24.drawRipple(context, ripple.x, ripple.y, radius, fx.roundRipples);
    }
    trailFrame = points.length || ripples.length ? requestAnimationFrame(drawTrail) : 0;
  }
  const wakeTrail = () => { if (!trailFrame) trailFrame = requestAnimationFrame(drawTrail); };
  addEventListener('pointermove', event => {
    if (!trail.isConnected || event.pointerType !== 'mouse') return;
    points.push({ x: event.clientX, y: event.clientY, life: 1 });
    while (points.length > trailLength) points.shift();
    wakeTrail();
  }, { passive: true, capture: true });
  addEventListener('pointerdown', event => {
    if (!trail.isConnected || event.pointerType !== 'mouse' || !rippling) return;
    ripples.push({ x: event.clientX, y: event.clientY, life: 1 });
    wakeTrail();
  }, { passive: true, capture: true });

  function sync() {
    scheduled = false;
    const active = root.hasAttribute('data-d24') && root.getAttribute('data-d24-style') === 'hud';
    const host = active && document.querySelector('.bg_Fd0FEH');
    if (!host) backdrop.remove();
    else if (backdrop.parentNode !== host) host.append(backdrop);

    const animate = host && root.hasAttribute('data-d24-motion') && !reducedMotion.matches && brightness > 0 && beamCount + particleCount > 0;
    scene.hidden = !animate;
    const paused = !document.hasFocus() && root.hasAttribute('data-d24-pause');
    backdrop.toggleAttribute('data-d24-paused', paused);
    if (animate) populate();
    if (animate && !paused) {
      if (!sceneFrame) { lastTime = performance.now(); sceneFrame = requestAnimationFrame(drawScene); }
    } else {
      cancelAnimationFrame(sceneFrame); sceneFrame = 0;
      // Hold a still frame, so a change made in the popup shows while it has the focus.
      if (animate) { lastTime = performance.now(); paint(lastTime); }
    }

    const pointer = active && root.hasAttribute('data-d24-cursor') && document.body;
    if (!pointer || reducedMotion.matches || !(trailLength > 0 || rippling)) trail.remove();
    else if (!trail.isConnected) document.body.append(trail);
  }
  function restyle() {
    const computed = getComputedStyle(root), read = name => computed.getPropertyValue(name).trim();
    fx = W24.readEffects(computed);
    const value = read('--d24-accent');
    const setting = (name, fallback, min, max) => {
      const number = parseFloat(read(name));
      return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback;
    };
    light = read('--w24-light-color') || value || accent;
    brightness = setting('--w24-light-brightness-num', 75, 0, 150) / 75;
    speed = setting('--w24-light-speed-num', 100, 5, 400) / 100;
    beamCount = setting('--w24-beam-count', 11, 0, 24);
    particleCount = setting('--w24-particle-count', 32, 0, 80);
    trailLength = setting('--w24-trail-length', 26, 0, 45);
    rippling = root.hasAttribute('data-w24-ripple');
    if (value && value !== accent) {
      accent = value;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 28 28"><path d="M2 2v22l6.5-5.8L13 26l3.4-1.8-4.5-7.7H21z" fill="#0c0c0c" stroke="${accent}" stroke-width="1.8"/><path d="M4.5 6.2v12.2l3.9-3.6h6.8z" fill="${accent}" opacity=".26"/></svg>`;
      root.style.setProperty('--d24-pointer', `url("data:image/svg+xml,${encodeURIComponent(svg)}") 2 2, auto`);
    }
    sync();
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(sync);
  }
  // Structure only: remount when Discord replaces its background layer.
  new MutationObserver(schedule).observe(root, { childList: true, subtree: true });
  new MutationObserver(restyle).observe(root, { attributes: true,
    attributeFilter: ['data-d24', 'data-d24-style', 'data-d24-accent', 'data-d24-motion', 'data-d24-pause', 'data-d24-cursor', 'data-w24-ripple', 'style'] });
  addEventListener('focus', sync);
  addEventListener('blur', sync);
  reducedMotion.addEventListener('change', sync);
  restyle();
})();
