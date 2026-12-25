// Spotify // system24 DOM decorator: marks structural panels, music shelves across
// Home/Artist/Profile/Album/Playlist/Search/Library pages, active playing cards,
// collapsed right-sidebar state (preventing clipped [SID labels), and inline-colored
// entity/profile headers & sticky topbars so every Spotify page matches the active theme.
(() => {
  "use strict";
  const root = document.documentElement;
  let scheduled = false;
  let lastRun = 0;
  let observedSidebar = null;
  const sidebarResize = typeof ResizeObserver === "function" ? new ResizeObserver(() => schedule()) : null;

  const SKIP_BG_SELECTOR = [
    "button", "a", "input", "textarea", "select", "img", "video", "canvas", "svg",
    "[role='button']", "[role='menu']", "[role='dialog']", "[role='tooltip']", "[role='progressbar']", "[role='slider']",
    "[data-testid='play-button']", "[data-testid='control-button-playpause']",
    "[data-testid='progress-bar']", "[data-testid='tracklist-header-row']", "[data-testid='tracklist-row']",
    "[data-testid='context-menu']", "[data-testid='browse-card']", "[data-testid='grid-search-results'] a",
    "[data-encore-id='card']", "[data-testid='card']", "[data-testid='shortcut']", ".Card",
    "[data-s24-preview-card]", "[data-s24-playing]", "[aria-selected='true']",
    "[data-encore-id='chip']", "[data-encore-id='badge']", "[data-testid='user-widget-avatar']"
  ].join(", ");

  function mark(node, name, val = "") {
    if (node && node.getAttribute(name) !== val) node.setAttribute(name, val);
  }
  function unmark(node, name) {
    if (node && node.hasAttribute(name)) node.removeAttribute(name);
  }

  function parseAlpha(bg) {
    if (!bg || bg === "transparent" || bg === "rgba(0, 0, 0, 0)") return 0;
    const nums = bg.match(/[\d.]+/g);
    if (!nums || nums.length < 3) return 0;
    return nums.length >= 4 ? Number(nums[3]) : 1;
  }

  // Spotify layers an inline data: noise texture over its color washes. Only a real file is a photo.
  const hasPhoto = bg => /url\(["']?(?!["']?data:)/.test(bg || "");

  function cleanTopbar(main) {
    const topbar = main.querySelector('[data-testid="topbar"]') || document.querySelector('[data-testid="topbar"]');
    if (!topbar) return;
    // Spotify paints dynamic entity colors (teal, purple, red, etc.) on an obfuscated
    // background layer inside [data-testid="topbar"] via inline style or class.
    const candidates = topbar.querySelectorAll("div");
    let checked = 0;
    for (const el of candidates) {
      if (++checked > 36) break;
      if (el.matches(SKIP_BG_SELECTOR) || el.closest("button, a, [role='button'], [role='menu'], form, [role='search']")) continue;
      if (el.querySelector("button, a, input, [role='button']")) continue;
      const inlineBg = el.style.backgroundColor || el.style.background;
      const cs = getComputedStyle(el);
      const hasBg = Boolean(inlineBg) || parseAlpha(cs.backgroundColor) > 0.12 || (cs.backgroundImage && cs.backgroundImage.includes("gradient("));
      if (hasBg && el.offsetWidth >= topbar.offsetWidth * 0.5) {
        mark(el, "data-s24-topbar-bg");
      }
    }
  }

  function cleanMainSurfaces(main) {
    // Strip Spotify's dynamic entity header colors, profile gradients, action-bar color washes,
    // and opaque #121212/#181818 page wrappers across Artist, User Profile, Album, Playlist,
    // Liked Songs, Track, Show, Episode, Search, Queue, Lyrics, and Settings pages —
    // while keeping real url() artwork photography and interactive controls untouched.
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_ELEMENT, el => {
      if (el.matches(SKIP_BG_SELECTOR)) return NodeFilter.FILTER_REJECT;
      if (el.matches('[data-testid="topbar"]')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    });
    const toClear = [];
    let count = 0;
    for (let node = walker.nextNode(); node && count < 450; node = walker.nextNode(), count++) {
      if (node.hasAttribute("data-s24-clear-bg")) {
        // React reuses elements between pages, so a cleared one can later carry a photo.
        if (hasPhoto(node.style.backgroundImage)) unmark(node, "data-s24-clear-bg");
        continue;
      }
      const tag = node.tagName;
      if (tag !== "DIV" && tag !== "SECTION" && tag !== "HEADER" && tag !== "MAIN" && tag !== "ASIDE") continue;
      const w = node.offsetWidth, h = node.offsetHeight;
      if (!w || !h || w < 120 || h < 28) continue;

      const cs = getComputedStyle(node);
      const bgImg = cs.backgroundImage || "none";
      // Never hide real artist/banner photography painted via url().
      if (hasPhoto(bgImg)) continue;

      const inlineBg = node.style.backgroundColor || node.style.background || node.style.backgroundImage;
      const hasGradient = bgImg !== "none" && bgImg.includes("gradient(");
      const alpha = parseAlpha(cs.backgroundColor);

      // Clear any inline colored wash, gradient wash, or large opaque container inside #main-view.
      const isLargeContainer = w >= main.offsetWidth * 0.45 && h >= 48;
      if (inlineBg || hasGradient || (alpha > 0.18 && isLargeContainer)) {
        // Leave small info cards like "About the artist" banner photo overlays alone if they contain a full-cover img.
        if (node.querySelector(":scope > img") && w < main.offsetWidth * 0.7) continue;
        toClear.push(node);
      }
    }
    for (const el of toClear) mark(el, "data-s24-clear-bg");
  }

  function cleanSidebarCards(sidebar) {
    if (!sidebar || sidebar.offsetWidth < 100) return;
    const divs = sidebar.querySelectorAll("section, aside, div");
    let count = 0;
    for (const el of divs) {
      if (++count > 220) break;
      if (el.hasAttribute("data-s24-side-card") || el.matches(SKIP_BG_SELECTOR)) continue;
      const w = el.offsetWidth, h = el.offsetHeight;
      if (w < 140 || h < 56) continue;
      const cs = getComputedStyle(el);
      if (hasPhoto(cs.backgroundImage)) continue;
      const alpha = parseAlpha(cs.backgroundColor);
      if (alpha > 0.35 && w <= sidebar.offsetWidth - 8) {
        mark(el, "data-s24-side-card");
      }
    }
  }

  function decorateShelves(main) {
    // Works on Home carousels AND grid shelves across Artist, User Profile, Album,
    // Search, Browse, and Collection pages.
    for (const shelf of main.querySelectorAll('[data-testid="component-shelf"], section[aria-label]')) {
      const scrollers = Array.from(shelf.querySelectorAll('[data-testid="carousel-scroller"]')).filter(scroller =>
        scroller.querySelectorAll('[data-encore-id="card"], [data-testid="card"], .Card').length >= 1
      );
      const grids = !scrollers.length
        ? Array.from(shelf.querySelectorAll('[data-testid="grid-container"]')).filter(grid =>
            grid.querySelectorAll('[data-encore-id="card"], [data-testid="card"], .Card, [data-testid="browse-card"]').length >= 1
          )
        : [];
      const containers = scrollers.length ? scrollers : grids;
      if (!containers.length) continue;

      const title = shelf.querySelector("h2, h3");
      if (!title || containers.some(c => c.contains(title))) continue;

      mark(shelf, "data-s24-music-shelf");
      let header = title;
      while (header.parentElement && header.parentElement !== shelf) {
        const parent = header.parentElement;
        if (parent.querySelector('[data-testid="card-image"], [data-testid="carousel-scroller"], [data-testid="grid-container"], [data-encore-id="card"]')) break;
        header = parent;
      }
      if (header !== title) {
        mark(header, "data-s24-shelf-header");
        mark(title, "data-s24-legend");
        let top = header;
        while (top.parentElement && top.parentElement !== shelf) top = top.parentElement;
        if (top.parentElement === shelf) mark(top, "data-s24-shelf-top");
        if (shelf.parentElement) mark(shelf.parentElement, "data-s24-shelf-list");
        for (const link of header.querySelectorAll("a")) {
          if (!title.contains(link)) mark(link, "data-s24-shelf-action");
        }
      }

      for (const scroller of scrollers) {
        mark(scroller, "data-s24-music-scroller");
        if (scroller.parentElement && scroller.parentElement !== shelf) mark(scroller.parentElement, "data-s24-scroller-box");
        for (let wrapper = scroller; wrapper && wrapper !== shelf; wrapper = wrapper.parentElement) {
          mark(wrapper, "data-s24-carousel-box");
        }
      }
    }
  }

  function decorate() {
    scheduled = false;
    lastRun = performance.now();
    if (!root.hasAttribute("data-s24")) return;

    const main = document.getElementById("main-view");
    let rightSidebar = null;
    if (main?.parentElement) {
      mark(main.parentElement, "data-s24-layout");
      const isHome = Boolean(main.querySelector('[data-testid="home-page"]'));
      if (main.hasAttribute("data-s24-home") !== isHome) main.toggleAttribute("data-s24-home", isHome);
      const isGenre = location.pathname.includes("/genre/");
      if (main.hasAttribute("data-s24-genre") !== isGenre) main.toggleAttribute("data-s24-genre", isGenre);
      mark(main.querySelector('[data-testid="herocard-click-handler"]')?.parentElement?.parentElement, "data-s24-top-result");

      for (const panel of main.parentElement.children) {
        const area = getComputedStyle(panel).gridArea;
        if (area === "right-sidebar") {
          rightSidebar = panel;
          if (sidebarResize && observedSidebar !== panel) {
            if (observedSidebar) sidebarResize.unobserve(observedSidebar);
            observedSidebar = panel;
            sidebarResize.observe(panel);
          }
          // Only label [Sidebar] when expanded so collapsed narrow strips never clip "[SID".
          if (panel.offsetWidth >= 100) {
            mark(panel, "data-s24-frame", "Sidebar");
            unmark(panel, "data-s24-collapsed");
          } else {
            unmark(panel, "data-s24-frame");
            mark(panel, "data-s24-collapsed");
          }
        }
      }
    }

    const playing = document.querySelector('[data-testid="now-playing-bar"]');
    if (playing && !playing.hasAttribute("data-s24-frame")) playing.setAttribute("data-s24-frame", "Playing");
    mark(playing?.parentElement, "data-s24-playing-box");

    if (main) {
      decorateShelves(main);
      cleanTopbar(main);
      cleanMainSurfaces(main);
    }
    if (rightSidebar) cleanSidebarCards(rightSidebar);

    const home = document.querySelector('[data-testid="home-page"]');
    if (home) {
      const grids = new Set();
      for (const media of home.querySelectorAll("video, canvas")) {
        let item = media.parentElement;
        for (let depth = 0; item?.parentElement && item !== home && depth < 10; depth++, item = item.parentElement) {
          const grid = item.parentElement;
          if (grid === home || grid.closest("[data-s24-music-shelf]")) break;
          const items = Array.from(grid.children).filter(child => child.querySelector("video, canvas"));
          const layout = getComputedStyle(grid).display;
          if ((layout === "grid" || layout === "flex") && items.length >= 2 && items.length >= grid.children.length / 2) {
            grids.add(grid);
            break;
          }
        }
      }
      for (const grid of grids) {
        mark(grid, "data-s24-preview-grid");
        for (const item of grid.children) {
          if (item.querySelector('video, canvas, a[href*="/playlist/"], a[href*="/album/"], a[href*="/episode/"], a[href*="/track/"]')) {
            mark(item, "data-s24-preview-card");
          }
        }
      }
    }

    // Mark the native card or track row containing a pause control, without altering controls.
    const activeCards = new Set();
    for (const button of document.querySelectorAll('button[aria-label^="Pause" i], button[aria-label^="إيقاف مؤقت"]')) {
      if (button.closest('[data-testid="now-playing-bar"]')) continue;
      let card = button.closest('[data-encore-id="card"], [data-testid="shortcut"], [data-testid="tracklist-row"], [role="listitem"]');
      if (!card) {
        let candidate = button.parentElement;
        for (let depth = 0; candidate && depth < 6; depth++, candidate = candidate.parentElement) {
          if (candidate.querySelector("img") && candidate.querySelectorAll('button[aria-label^="Pause" i], button[aria-label^="Play" i]').length === 1) {
            card = candidate;
            break;
          }
        }
      }
      if (card) activeCards.add(card);
    }
    for (const card of document.querySelectorAll("[data-s24-playing]")) {
      if (!activeCards.has(card)) card.removeAttribute("data-s24-playing");
    }
    for (const card of activeCards) mark(card, "data-s24-playing");
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    // The first change in a quiet page is handled on the next frame, bursts at most 5 times a second.
    const wait = lastRun + 200 - performance.now();
    if (wait <= 0) requestAnimationFrame(decorate);
    else setTimeout(() => requestAnimationFrame(decorate), wait);
  }

  // While a song plays, Spotify restyles the progress bar constantly. That needs no decorating.
  function onMutations(records) {
    for (const r of records) {
      if (r.attributeName !== "style" || !r.target.closest('[data-testid="now-playing-bar"], [data-testid="progress-bar"]')) return schedule();
    }
  }

  function observe() {
    new MutationObserver(onMutations).observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-label", "style"]
    });
    new MutationObserver(schedule).observe(root, {
      attributes: true,
      attributeFilter: ["data-s24", "data-s24-style", "data-s24-transparent-headers", "data-s24-transparent-cards"]
    });
    addEventListener("resize", schedule, { passive: true });
    schedule();
  }

  if (document.body) observe();
  else document.addEventListener("DOMContentLoaded", observe, { once: true });
})();
