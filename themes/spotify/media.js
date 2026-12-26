(() => {
  "use strict";
  // Media only: the playing music video or Canvas fills the window, or the cover
  // is centered in it. Spotify's own nodes are never moved, since that would pause the
  // video and confuse React. They are lifted into the browser's top layer with the
  // popover API instead, stacked as stage, video, playing bar, and the pointer trail from hud.js.
  const root = document.documentElement;
  // Set by themes/bridge.js. The separate Spotify extension also sets data-s24, and has its own button.
  const THEMED = "data-w24-bundled";
  const BAR = '[data-testid="now-playing-bar"]';
  const IDLE_MS = 2500;
  const ICONS = {
    enter: "M1 2h14v12H1zm1.5 1.5v9h11v-9zM6.5 5.5 11 8l-4.5 2.5z",
    video: "M1 3h10v3l4-2v8l-4-2v3H1zm1.5 1.5v7h7v-7z",
    cover: "M1 1h14v14H1zm1.5 1.5v11h11v-11zM8 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM8 7a1 1 0 1 0 0 2 1 1 0 0 0 0-2z",
    exit: "M1 2h14v12H1zm1.5 1.5v9h11v-9zM5.6 4.9 8 7.3l2.4-2.4.7.7L8.7 8l2.4 2.4-.7.7L8 8.7l-2.4 2.4-.7-.7L7.3 8 4.9 5.6z"
  };
  let active = false, scheduled = false, idleTimer = 0, lastX = -1, lastY = -1;
  let lifted = [];

  const stage = document.createElement("div");
  stage.setAttribute("data-s24-media-stage", "");
  stage.setAttribute("aria-hidden", "true");
  const art = document.createElement("img");
  art.alt = "";
  stage.append(art);

  function createButton(name) {
    const node = document.createElement("button");
    node.type = "button";
    node.setAttribute(name, "");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("fill-rule", "evenodd");
    svg.append(path);
    node.append(svg);
    return { node, path };
  }
  const { node: button, path: icon } = createButton("data-s24-media-button");
  const { node: fitButton, path: fitIcon } = createButton("data-s24-media-fit-button");
  fitIcon.setAttribute("d", "M1 2h14v12H1zm1.5 1.5v9h11v-9zM5 5h6v6H5z");
  fitButton.title = "Fit whole video";
  fitButton.setAttribute("aria-label", fitButton.title);
  const { node: sourceButton, path: sourceIcon } = createButton("data-s24-media-source-button");
  let hasVideo = false;
  function label() {
    const text = active ? "Exit media only (Esc)" : "Media only";
    button.title = text;
    button.setAttribute("aria-label", text);
    button.setAttribute("aria-pressed", String(active));
    fitButton.setAttribute("aria-pressed", String(root.hasAttribute("data-w24-app-media-fit")));
    const wantsCover = root.getAttribute("data-w24-app-media-source") === "cover";
    const sourceText = !hasVideo ? "No video for this track" : wantsCover ? "Show video" : "Show cover";
    sourceButton.title = sourceText;
    sourceButton.setAttribute("aria-label", sourceText);
    sourceButton.disabled = !hasVideo;
    sourceIcon.setAttribute("d", hasVideo && !wantsCover ? ICONS.cover : ICONS.video);
    icon.setAttribute("d", active ? ICONS.exit : ICONS.enter);
  }

  // A music video wins over a Canvas, the short loop Spotify shows in the sidebar.
  // Loops in the main view are previews of other tracks, not the playing one.
  function findVideo() {
    let best = null, bestScore = 0;
    for (const video of document.querySelectorAll("video")) {
      if (!video.videoWidth) continue;
      if (video.closest('[data-testid="home-page"], [data-s24-preview-card]')) continue;
      const loop = video.loop || video.duration < 10;
      if (loop ? video.closest("#main-view") : video.ended) continue;
      const score = video.videoWidth * video.videoHeight * (video.paused ? 1 : 1e8) * (loop ? 1 : 1e4);
      if (score > bestScore) { best = video; bestScore = score; }
    }
    return best;
  }
  // The bar uses a tiny cover. The same image is served larger under other size
  // codes: the original (up to 2000px), then 640px, then whatever the bar has.
  let artSource = "", artChoices = [];
  function updateArt(bar) {
    const cover = bar.querySelector('[data-testid="cover-art-image"], [data-testid="now-playing-widget"] img');
    const source = cover?.currentSrc || cover?.src || "";
    if (artSource === source) return;
    artSource = source;
    artChoices = [...new Set(["000082c1", "0000b273"].map(size => source.replace(/ab67616d[0-9a-f]{8}/, "ab67616d" + size)).concat(source))];
    nextArt();
  }
  function nextArt() {
    const source = artChoices.shift();
    if (source) art.src = source;
    else art.removeAttribute("src");
  }
  art.addEventListener("error", nextArt);

  function lower() {
    for (const node of lifted.toReversed()) {
      node.removeAttribute("popover");
      node.removeAttribute("data-s24-media-layer");
    }
    lifted = [];
  }
  function lift(nodes) {
    if (nodes.length === lifted.length && nodes.every((node, index) => node === lifted[index] && node.matches(":popover-open"))) return;
    lower();
    // Later popovers paint above earlier ones, so the order matters.
    for (const node of nodes) {
      const name = node === stage ? "stage" : node.matches(BAR) ? "bar" : node instanceof HTMLVideoElement ? "video" : "trail";
      node.setAttribute("data-s24-media-layer", name);
      node.setAttribute("popover", "manual");
      lifted.push(node);
      node.showPopover();
    }
  }

  function setActive(value) {
    if (active === value) return;
    active = value;
    root.toggleAttribute("data-s24-media", active);
    label();
    if (active) reveal();
    else {
      clearTimeout(idleTimer);
      root.removeAttribute("data-s24-media-ui");
      root.removeAttribute("data-s24-media-video");
      lower();
      stage.remove();
    }
    sync();
  }
  function sync() {
    scheduled = false;
    const bar = document.querySelector(BAR);
    if (!root.hasAttribute(THEMED)) {
      button.remove();
      fitButton.remove();
      sourceButton.remove();
      setActive(false);
      return;
    }
    const controls = bar?.querySelector('[data-testid="fullscreen-mode-button"], [data-testid="volume-bar"]')?.parentElement;
    if (controls && button.parentElement !== controls) controls.append(sourceButton, fitButton, button);
    if (!active) return;
    // Without the playing bar there would be no visible way out.
    if (!bar) { setActive(false); return; }
    if (!stage.isConnected) root.append(stage);
    updateArt(bar);
    const available = findVideo();
    hasVideo = Boolean(available);
    label();
    const video = root.getAttribute("data-w24-app-media-source") === "cover" ? null : available;
    root.toggleAttribute("data-s24-media-video", Boolean(video));
    lift([stage, video, bar, document.querySelector("[data-s24-trail]")].filter(Boolean));
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(sync);
  }

  function hide() {
    clearTimeout(idleTimer);
    root.removeAttribute("data-s24-media-ui");
  }
  function reveal() {
    root.setAttribute("data-s24-media-ui", "");
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      // Keep the controls while they are being used.
      if (document.querySelector(`${BAR}:hover, ${BAR} :focus-visible`)) reveal();
      else hide();
    }, IDLE_MS);
  }
  function onPointer(event) {
    if (!active) return;
    // Chrome repeats the last position when the page changes under a still pointer.
    if (event.type === "pointermove" && event.clientX === lastX && event.clientY === lastY) return;
    lastX = event.clientX; lastY = event.clientY;
    reveal();
  }
  addEventListener("pointermove", onPointer, { passive: true, capture: true });
  addEventListener("pointerdown", onPointer, { passive: true, capture: true });
  root.addEventListener("pointerleave", () => { if (active) hide(); });
  addEventListener("focusin", event => { if (active && event.target.closest?.(BAR)) reveal(); });
  addEventListener("keydown", event => {
    if (!active || event.key !== "Escape") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    setActive(false);
  }, true);
  button.addEventListener("click", event => {
    event.stopPropagation();
    setActive(!active);
  });
  // Saved with the other settings; themes/bridge.js applies them to the root attributes.
  async function save(change) {
    try {
      const settings = await W24.load();
      const spotify = settings.appOptions.spotify;
      await chrome.storage.local.set({ [W24.key]: { ...settings, appOptions: { ...settings.appOptions, spotify: { ...spotify, ...change(spotify) } } } });
    } catch { /* The extension was reloaded; refreshing Spotify reconnects it. */ }
  }
  fitButton.addEventListener("click", event => {
    event.stopPropagation();
    save(settings => ({ mediaFit: !settings.mediaFit }));
  });
  sourceButton.addEventListener("click", event => {
    event.stopPropagation();
    save(settings => ({ mediaSource: settings.mediaSource === "cover" ? "video" : "cover" }));
  });
  // The button in the popup.
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id || message?.action !== "s24-toggle-media") return;
    if (!active && !document.querySelector(BAR)) return respond({ message: "Play something in Spotify first." });
    setActive(!active);
    respond({ message: active ? "Media only is on. Press Escape in the tab to leave." : "Media only is off." });
  });
  // Spotify's own full screen view would open behind the stage.
  document.addEventListener("fullscreenchange", () => { if (document.fullscreenElement) setActive(false); });
  for (const name of ["loadedmetadata", "resize", "playing", "emptied", "ended"]) {
    document.addEventListener(name, event => { if (active && event.target instanceof HTMLVideoElement) schedule(); }, true);
  }

  label();
  new MutationObserver(schedule).observe(root, { attributes: true, attributeFilter: [THEMED] });
  new MutationObserver(() => { label(); schedule(); }).observe(root, { attributes: true, attributeFilter: ["data-w24-app-media-fit", "data-w24-app-media-source"] });
  // hud.js adds and removes the trail beside <body> when its settings change.
  new MutationObserver(() => { if (active) schedule(); }).observe(root, { childList: true });
  function observe() {
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
    schedule();
  }
  if (document.body) observe();
  else document.addEventListener("DOMContentLoaded", observe, { once: true });
})();
