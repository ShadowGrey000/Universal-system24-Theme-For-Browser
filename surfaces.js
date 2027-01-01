// Universal computed-style surface, text, border, icon, media, doodle matte-keying,
// and landmark engine for Universal // system24. Budgeted per frame with batched reads
// before writes, open Shadow DOM traversal, icon-font protection, dark/gray panel override,
// photo/video glow framing, and clean teardown on disable. Never injects text onto pages.
(() => {
  'use strict';
  const root = document.documentElement;
  if (!root || root.localName !== 'html') return;

  const isTop = window.top === window;
  const BUDGET = 6; // ms of DOM inspection work per frame
  const SETTLE_MAX = 2000; // ms a changing page can put off a full recheck

  const SKIP_TAGS = new Set([
    'SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'TEMPLATE',
    'HEAD', 'TITLE', 'BASE', 'BR', 'WBR', 'PARAM', 'SOURCE', 'TRACK'
  ]);
  const SKIP_SELECTOR = 'iframe, video, audio, canvas, [data-w24-backdrop], [data-w24-trail], [data-w24-shadow], [data-w24-filters]';
  const CODE_SELECTOR = 'pre, code, .hljs, .highlight, .CodeMirror, .monaco-editor, .cm-editor, .prism-code';
  const EDITOR_SELECTOR = '.CodeMirror, .monaco-editor, .cm-editor';
  const BUTTON_SELECTOR = 'button, input[type="submit"], input[type="button"], [role="button"]';
  const INTERACTIVE_CHIP_SELECTOR = 'a, [role="tab"], [role="toolbar"], [role="menuitem"], [role="option"]';
  const PROGRESS_SELECTOR = 'progress, [role="progressbar"], [role="slider"]';
  const DIALOG_SELECTOR = 'dialog[open], [role="dialog"], [role="alertdialog"]';
  const DOODLE_SELECTOR = '.lnXdpd, #hplogo img, .k1zIA img, .rSk4se img, img[src*="/logos/"]';
  const FRAME_TAGS = new Set(['MAIN', 'ASIDE', 'ARTICLE']);
  const ICON_FONT_RE = /icon|symbol|awesome|glyph|icomoon|feather|lucide|codicon|octicon|entypo|foundation|material|remix|tabler|ionicons|dashicons|katex|mathjax|fontello|linea/i;
  const PUA_ONLY_RE = /^[\uE000-\uF8FF\u{F0000}-\u{FFFFD}\s\u200B-\u200D\uFEFF]+$/u;
  const PHOTO_SRC_RE = /\.(jpe?g|webp|avif|gif|bmp)(\?|$|#)/i;
  // Reddit's communityIcon PNGs and avatars are full-color artwork, even at 24px.
  const REDDIT_MEDIA_RE = /^(?:https?:)?\/\/(?:styles\.redditmedia\.com|(?:[ab]\.)?thumbs\.redditmedia\.com|(?:i|preview|external-preview)\.redd\.it)\//i;
  const AVATAR_PATH_RE = /\/(?:community[-_]?icon|subreddit[-_]?icon|avatars?|snoovatar|profile_images)(?:[._/?#-]|$)/i;
  const ICON_SRC_RE = /(icon|sprite|glyph|chevron|arrow|caret|close|menu|search|check|star|bell|gear|cog)/i;
  const LOGO_SRC_RE = /(logo|wordmark|brand|lockup|doodle)/i;
  const GRADIENT_STOP_RE = /(?:rgba?|oklab|oklch|lab|lch|color)\([^)]+\)/gi;
  const NUMBER_RE = /-?[\d.]+(?:e[-+]?\d+)?/gi;
  const MODERN_COLOR_RE = /^(?:oklab|oklch|lab|lch|color)\(/;

  const observedShadows = new WeakSet();
  const pendingVideoLoad = new WeakSet();
  let sampledImages = new WeakMap();
  let surfaceBgMap = new WeakMap();
  let frameCount = 0;

  // Shared hidden inline SVG <defs> for GPU dark-matte keying (CSP-safe, zero data: URIs).
  const SVG_NS = 'http://www.w3.org/2000/svg';
  let filterSvg = null;
  let filterDefs = null;
  const builtFilters = new Set();

  function ensureMatteFilter(r, g, b) {
    const id = `w24-matte-${r}-${g}-${b}`;
    if (!filterSvg || !filterSvg.isConnected) {
      filterSvg = document.createElementNS(SVG_NS, 'svg');
      filterSvg.setAttribute('data-w24-filters', '');
      filterSvg.setAttribute('aria-hidden', 'true');
      filterSvg.setAttribute('width', '0');
      filterSvg.setAttribute('height', '0');
      filterSvg.style.cssText = 'position:fixed;width:0;height:0;pointer-events:none;overflow:hidden;';
      filterDefs = document.createElementNS(SVG_NS, 'defs');
      filterSvg.append(filterDefs);
      builtFilters.clear();
      root.append(filterSvg);
    }
    if (builtFilters.has(id)) return id;
    builtFilters.add(id);

    const filter = document.createElementNS(SVG_NS, 'filter');
    filter.setAttribute('id', id);
    filter.setAttribute('color-interpolation-filters', 'sRGB');

    const flood = document.createElementNS(SVG_NS, 'feFlood');
    flood.setAttribute('flood-color', `rgb(${r}, ${g}, ${b})`);
    flood.setAttribute('result', 'matte');

    const blend = document.createElementNS(SVG_NS, 'feBlend');
    blend.setAttribute('in', 'SourceGraphic');
    blend.setAttribute('in2', 'matte');
    blend.setAttribute('mode', 'difference');
    blend.setAttribute('result', 'diff');

    const matrix = document.createElementNS(SVG_NS, 'feColorMatrix');
    matrix.setAttribute('in', 'diff');
    matrix.setAttribute('type', 'matrix');
    matrix.setAttribute('result', 'mask');
    matrix.setAttribute('values', '0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  6.5 6.5 6.5 0 -0.07');

    const comp = document.createElementNS(SVG_NS, 'feComposite');
    comp.setAttribute('in', 'SourceGraphic');
    comp.setAttribute('in2', 'mask');
    comp.setAttribute('operator', 'in');

    filter.append(flood, blend, matrix, comp);
    filterDefs.append(filter);
    return id;
  }

  function removeMatteFilters() {
    if (filterSvg) {
      filterSvg.remove();
      filterSvg = null;
      filterDefs = null;
      builtFilters.clear();
    }
  }

  // Samples perimeter pixels of a same-origin logo/doodle image to detect a flat dark-gray
  // baked background box (e.g. Google's #22242a / #202124 dark-mode doodle matte).
  function sampleDarkMatte(img) {
    if (!img.complete || !img.naturalWidth || !img.naturalHeight) return null;
    if (img.naturalWidth < 80 || img.naturalHeight < 36 || img.naturalWidth > 1400 || img.naturalHeight > 700) return null;
    const sw = Math.min(160, img.naturalWidth);
    const sh = Math.min(80, img.naturalHeight);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0, sw, sh);
      const data = ctx.getImageData(0, 0, sw, sh).data;
      const at = (x, y) => {
        const i = (y * sw + x) * 4;
        return [data[i], data[i + 1], data[i + 2], data[i + 3]];
      };
      const corners = [[1, 1], [sw - 2, 1], [1, sh - 2], [sw - 2, sh - 2]];
      const edges = [
        [Math.floor(sw * 0.2), 1], [Math.floor(sw * 0.5), 1], [Math.floor(sw * 0.8), 1],
        [Math.floor(sw * 0.2), sh - 2], [Math.floor(sw * 0.5), sh - 2], [Math.floor(sw * 0.8), sh - 2],
        [1, Math.floor(sh * 0.25)], [1, Math.floor(sh * 0.75)],
        [sw - 2, Math.floor(sh * 0.25)], [sw - 2, Math.floor(sh * 0.75)]
      ];
      const cornerPixels = corners.map(([x, y]) => at(x, y));
      const close = (p, q) =>
        p[3] >= 245 && q[3] >= 245 &&
        Math.abs(p[0] - q[0]) <= 6 && Math.abs(p[1] - q[1]) <= 6 && Math.abs(p[2] - q[2]) <= 6;

      // Require at least 3 of 4 corners to agree on the same opaque dark-gray matte color.
      let ref = null;
      for (const cand of cornerPixels) {
        if (cand[3] < 245) continue;
        if (cornerPixels.filter(p => close(cand, p)).length >= 3) {
          ref = cand;
          break;
        }
      }
      if (!ref) return null;

      const [mr, mg, mb] = ref;
      const light = (0.2126 * mr + 0.7152 * mg + 0.0722 * mb) / 255;
      const chroma = Math.max(mr, mg, mb) - Math.min(mr, mg, mb);
      if (light < 0.05 || light > 0.28 || chroma > 18) return null;

      // At least 70% of perimeter edge samples must also match the matte color.
      let edgeMatches = 0;
      for (const [x, y] of edges) {
        if (close(ref, at(x, y))) edgeMatches++;
      }
      if (edgeMatches < 7) return null;

      // Ensure the interior contains actual varied artwork, not a solid color box.
      let varied = 0, total = 0;
      for (let y = Math.floor(sh * 0.2); y < Math.floor(sh * 0.8); y += 3) {
        for (let x = Math.floor(sw * 0.12); x < Math.floor(sw * 0.88); x += 4) {
          total++;
          const [r, g, b] = at(x, y);
          if (Math.abs(r - mr) + Math.abs(g - mg) + Math.abs(b - mb) > 30) varied++;
        }
      }
      if (!total || varied / total < 0.12) return null;
      return [mr, mg, mb];
    } catch {
      return 'cors';
    }
  }

  // Chrome reports oklch(), oklab(), lab(), lch() and color() as they were written. One pixel of a canvas
  // turns them into sRGB. The alpha is read from the text, because a faint pixel loses its color.
  const modernColors = new Map();
  let pixel = null;
  function toSrgb(value) {
    if (modernColors.has(value)) return modernColors.get(value);
    if (!pixel) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      pixel = canvas.getContext('2d', { willReadFrequently: true });
    }
    let out = null;
    const alpha = value.match(/\/\s*([-\d.e+]+)(%?)\s*\)$/i);
    if (pixel) {
      pixel.fillStyle = '#010203';
      pixel.fillStyle = value.replace(/\s*\/[^)]*\)$/, ')');
      if (pixel.fillStyle !== '#010203') {
        pixel.fillRect(0, 0, 1, 1);
        const [r, g, b] = pixel.getImageData(0, 0, 1, 1).data;
        out = [r, g, b, alpha ? Number(alpha[1]) / (alpha[2] ? 100 : 1) : 1];
      }
    }
    // An animation can go through thousands of colors.
    if (modernColors.size > 500) modernColors.clear();
    modernColors.set(value, out);
    return out;
  }

  // Parses any computed color into normalized { r, g, b, a, light, chroma }.
  function parseColor(value) {
    if (!value || value === 'transparent' || value === 'none') return null;
    let r, g, b, a = 1;
    if (value.startsWith('color(srgb ')) {
      const nums = value.match(NUMBER_RE);
      if (!nums || nums.length < 3) return null;
      r = Number(nums[0]) * 255;
      g = Number(nums[1]) * 255;
      b = Number(nums[2]) * 255;
      if (nums.length >= 4) a = Number(nums[3]);
    } else if (/^rgba?\(/.test(value)) {
      const nums = value.match(NUMBER_RE);
      if (!nums || nums.length < 3) return null;
      r = Number(nums[0]);
      g = Number(nums[1]);
      b = Number(nums[2]);
      if (nums.length >= 4) a = Number(nums[3]);
    } else if (MODERN_COLOR_RE.test(value)) {
      const srgb = toSrgb(value);
      if (!srgb) return null;
      [r, g, b, a] = srgb;
    } else {
      return null;
    }
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b) || !Number.isFinite(a)) return null;
    const light = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    return { r, g, b, a, light, chroma };
  }

  function hasFadeGradient(bgImg) {
    if (!bgImg || !bgImg.includes('gradient(')) return false;
    const stops = bgImg.match(GRADIENT_STOP_RE);
    if (!stops) return false;
    let hasTransparent = false;
    let hasDarkGraySolid = false;
    let hasSaturated = false;
    for (const stop of stops) {
      const c = parseColor(stop);
      if (!c) continue;
      if (c.a > 0.3 && c.light > 0.72 && c.chroma < 48) return true;
      if (c.a < 0.15) hasTransparent = true;
      if (c.a > 0.6 && c.light > 0.04 && c.light < 0.36 && c.chroma < 28) hasDarkGraySolid = true;
      if (c.a > 0.25 && c.chroma >= 35) hasSaturated = true;
    }
    return hasTransparent && hasDarkGraySolid && !hasSaturated;
  }

  function hasVisibleBorder(style) {
    for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
      const bs = style['border' + side + 'Style'];
      if (!bs || bs === 'none' || bs === 'hidden') continue;
      const bw = parseFloat(style['border' + side + 'Width']);
      if (!bw) continue;
      const bc = parseColor(style['border' + side + 'Color']);
      if (bc && bc.a > 0.15) return true;
    }
    return false;
  }

  function isSemanticDanger(c) {
    return c.r > 175 && c.g < 95 && c.b < 95 && c.chroma > 85;
  }

  function isSemanticStatusBadge(node, bg) {
    if (bg.chroma < 70) return false;
    const w = node.offsetWidth, h = node.offsetHeight;
    if (!w || !h) return false;
    if (w <= 22 && h <= 22) return true;
    if (w <= 120 && h <= 30 && (bg.g > 150 || isSemanticDanger(bg) || (bg.r > 190 && bg.g > 130 && bg.b < 80))) {
      return !node.matches(BUTTON_SELECTOR);
    }
    return false;
  }

  function isPageWrapper(node, style, isShadow) {
    if (isShadow || !isTop) return false;
    if (style.position === 'fixed' || style.position === 'sticky') return false;
    if (node.matches(DIALOG_SELECTOR)) return false;
    if (FRAME_TAGS.has(node.tagName) || node.getAttribute('role') === 'main' || node.getAttribute('role') === 'complementary') {
      return false;
    }
    let parent = node.parentElement;
    let depth = 0;
    while (parent && parent !== document.body && depth < 4) {
      parent = parent.parentElement;
      depth++;
    }
    if (parent !== document.body) return false;
    const w = node.offsetWidth, h = node.offsetHeight;
    return w >= innerWidth * 0.88 && h >= Math.min(innerHeight * 0.72, 420);
  }

  function isOverlayLayer(node, style) {
    if (style.position === 'fixed' || style.position === 'sticky') return true;
    const role = node.getAttribute('role');
    if (role && ['menu', 'menubar', 'listbox', 'tooltip', 'dialog', 'alertdialog', 'navigation', 'banner'].includes(role)) {
      return true;
    }
    const z = parseInt(style.zIndex, 10);
    return Number.isFinite(z) && z >= 20 && style.position === 'absolute';
  }

  function findSurfaceAncestor(node, pendingSurface) {
    let cur = node.parentElement;
    while (cur && cur !== document.body) {
      if (pendingSurface.has(cur)) return cur;
      const fix = cur.getAttribute('data-w24-fix');
      if (fix && fix.split(' ').includes('surface')) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  function detectIconFont(node, style) {
    if (node.hasAttribute('data-w24-icon-font')) return true;
    if (node.childElementCount > 0) return false;
    const family = style.fontFamily || '';
    if (ICON_FONT_RE.test(family)) return true;
    const txt = node.textContent;
    if (txt && txt.length <= 6 && PUA_ONLY_RE.test(txt)) return true;
    return false;
  }

  function inspectSvg(node, style, marks) {
    const has = name => marks.includes(name);
    const svg = node.localName === 'svg' ? node : node.ownerSVGElement;
    if (!svg) return marks;
    const rect = svg.getBoundingClientRect();
    if (rect.width > 96 || rect.height > 96) return marks;
    const fill = parseColor(style.fill);
    if (!has('fill') && fill && fill.a > 0.3 && fill.light < 0.42 && fill.chroma < 52) {
      marks.push('fill');
    }
    const stroke = parseColor(style.stroke);
    if (!has('stroke') && stroke && stroke.a > 0.3 && stroke.light < 0.42 && stroke.chroma < 52) {
      marks.push('stroke');
    }
    return marks;
  }

  function tagPhoto(node, w, h, isDoodle, isSvgSrc, writes) {
    if (!['data-w24-media-glow', 'data-w24-media-border', 'data-w24-media-radius'].some(attr => root.hasAttribute(attr))) return;
    if (isDoodle || isSvgSrc || w < 96 || h < 64) return;
    if (node.hasAttribute('data-w24-doodle')) return;
    if (node.closest('header, nav, [role="banner"]') && h <= 104) return;
    if (!node.hasAttribute('data-w24-photo')) {
      writes.push([node, 'data-w24-photo', '']);
    }
    // The glow goes on the outermost box that crops the picture, or it would be cut off with it.
    let outer = null, gap = 0;
    for (let box = node.parentElement, i = 0; box && box !== document.body && i < 8; box = box.parentElement, i++) {
      const bw = box.offsetWidth, bh = box.offsetHeight;
      if (!bw || !bh) continue;
      const diff = Math.max(Math.abs(bw - w), Math.abs(bh - h));
      if (diff > 12) break;
      const bs = getComputedStyle(box);
      if (/hidden|clip/.test(bs.overflowX + bs.overflowY)) {
        outer = box;
        gap = diff;
        if (parseFloat(bs.borderTopLeftRadius)) node.style.setProperty('--w24-photo-radius', bs.borderTopLeftRadius);
      }
    }
    if (outer && !outer.hasAttribute('data-w24-media-frame')) {
      writes.push([outer, 'data-w24-media-frame', gap <= 1 ? 'tight' : '']);
    }
  }

  // YouTube resizes its own player between views, so sites.css lights that one.
  function inspectVideo(node, writes) {
    if (root.getAttribute('data-w24-site') === 'youtube') return;
    if (!node.readyState && !pendingVideoLoad.has(node)) {
      pendingVideoLoad.add(node);
      node.addEventListener('loadeddata', () => {
        if (root.hasAttribute('data-w24') && node.isConnected) {
          single.add(node);
          schedule();
        }
      }, { once: true });
    }
    tagPhoto(node, node.offsetWidth, node.offsetHeight, false, false, writes);
  }

  // A reused image can switch from a placeholder to artwork via src, srcset or picture.
  // Capture load in each tree so classification follows the browser's selected currentSrc.
  function onImageLoad({ target }) {
    if (target.localName !== 'img' || !root.hasAttribute('data-w24') || !target.isConnected) return;
    sampledImages.delete(target);
    single.add(target);
    schedule();
  }

  function inspectImage(node, style, marks, writes, mode) {
    const src = node.currentSrc || node.getAttribute('src') || '';
    const w = node.offsetWidth, h = node.offsetHeight;
    if (!w || !h) return marks;

    const isSvgSrc = /\.svg(\?|$|#)|^data:image\/svg\+xml/i.test(src);
    const artwork = REDDIT_MEDIA_RE.test(src) || AVATAR_PATH_RE.test(src);
    const isGoogleDoodle = node.matches(DOODLE_SELECTOR);
    const isLogoCandidate = !artwork && (isGoogleDoodle || LOGO_SRC_RE.test(src) || LOGO_SRC_RE.test(node.id || '') || Boolean(node.closest('header, nav, [role="banner"]')));

    if (mode === 'smart') {
      if (artwork && marks.includes('matte-key')) {
        marks.splice(marks.indexOf('matte-key'), 1);
        node.style.removeProperty('--w24-matte-filter');
        writes.push([node, 'data-w24-doodle', null]);
      }
      // Clear flat neutral/dark-gray CSS backgrounds painted directly behind images/doodles.
      const bg = parseColor(style.backgroundColor);
      if (bg && bg.a > 0.25 && bg.chroma < 32 && !marks.includes('bg-clear')) {
        marks.push('bg-clear');
      }

      if (!artwork && !PHOTO_SRC_RE.test(src)) {
        if (w <= 36 && h <= 36 && (ICON_SRC_RE.test(src) || isSvgSrc)) {
          if (!marks.includes('icon-img')) marks.push('icon-img');
        } else if (isSvgSrc && w <= 260 && h <= 84 && isLogoCandidate) {
          if (!marks.includes('logo-invert')) marks.push('logo-invert');
        }
      }

      // Detect baked flat dark-gray matte boxes behind Google Doodles and dark-mode logos/banners.
      if (isLogoCandidate && !isSvgSrc && node.complete && node.naturalWidth > 0) {
        let filterId = sampledImages.get(node);
        if (filterId === undefined) {
          const matte = sampleDarkMatte(node);
          if (Array.isArray(matte)) {
            filterId = ensureMatteFilter(matte[0], matte[1], matte[2]);
          } else if (matte === 'cors' && isGoogleDoodle && /dark|night/i.test(src)) {
            filterId = ensureMatteFilter(34, 36, 42);
          } else {
            filterId = '';
          }
          sampledImages.set(node, filterId);
        }
        if (filterId) {
          if (node.style.getPropertyValue('--w24-matte-filter') !== `url(#${filterId})`) {
            node.style.setProperty('--w24-matte-filter', `url(#${filterId})`);
          }
          if (!marks.includes('matte-key')) marks.push('matte-key');
          if (!node.hasAttribute('data-w24-doodle')) writes.push([node, 'data-w24-doodle', '']);
        }
      }
    }

    if (isGoogleDoodle && !node.hasAttribute('data-w24-doodle')) {
      writes.push([node, 'data-w24-doodle', '']);
    }
    tagPhoto(node, w, h, isGoogleDoodle || marks.includes('matte-key') || marks.includes('icon-img') || marks.includes('logo-invert'), isSvgSrc, writes);
    return marks;
  }

  function inspectSmart(node, writes, isShadow, pendingSurface) {
    if (node === document.body) return;
    const style = getComputedStyle(node);
    const mode = root.getAttribute('data-w24-mode');
    if (mode !== 'smart') return;

    // 1. Protect icon fonts before anything else.
    if (root.hasAttribute('data-w24-mono') && !(node instanceof SVGElement)) {
      if (detectIconFont(node, style) && !node.hasAttribute('data-w24-icon-font')) {
        writes.push([node, 'data-w24-icon-font', '']);
      }
    }

    const oldAttr = node.getAttribute('data-w24-fix') || '';
    const kept = oldAttr
      ? oldAttr.split(' ').filter(m => m && !['sticky', 'icon-img', 'logo-invert'].includes(m))
      : [];
    const has = (...names) => names.some(n => kept.includes(n));

    if (node instanceof SVGElement) {
      const next = inspectSvg(node, style, kept).join(' ');
      if (next !== oldAttr) writes.push([node, 'data-w24-fix', next || null]);
      return;
    }

    if (node.localName === 'img') {
      const next = inspectImage(node, style, kept, writes, 'smart').join(' ');
      if (next !== oldAttr) writes.push([node, 'data-w24-fix', next || null]);
      return;
    }

    const bg = parseColor(style.backgroundColor);
    const bgImg = style.backgroundImage || 'none';
    const hasUrlBg = bgImg !== 'none' && bgImg.includes('url(');
    const isBtn = node.matches(BUTTON_SELECTOR);
    const overlay = isOverlayLayer(node, style);
    const inEditor = !isShadow && Boolean(node.closest(EDITOR_SELECTOR));
    const w = node.offsetWidth;
    const h = node.offsetHeight;
    const tinyBar = (w > 0 && w <= 8) || (h > 0 && h <= 8);
    const isProgress = node.matches(PROGRESS_SELECTOR);
    const hasBorder = hasVisibleBorder(style);
    const hasShadow = Boolean(style.boxShadow && style.boxShadow !== 'none');

    // Clear flat dark-gray/neutral CSS background-color behind url() sprite/logo/doodle elements.
    if (hasUrlBg && !has('bg-clear') && bg && bg.a > 0.25 && bg.chroma < 28 && !inEditor) {
      kept.push('bg-clear');
    }

    // 2. Background surface classification (light sites AND dark/charcoal/blue-gray panels alike).
    if (
      !has('page', 'clear', 'surface', 'solid', 'raised', 'tint', 'btn', 'mask') &&
      bg && bg.a > 0.22 && !hasUrlBg && !inEditor && !tinyBar && !isProgress
    ) {
      const mask = style.maskImage || style.webkitMaskImage || 'none';
      if (mask !== 'none' && bg.light < 0.44) {
        kept.push('mask');
      } else if (bg.light > 0.52) {
        if (isPageWrapper(node, style, isShadow)) {
          kept.push('page');
        } else if (isBtn && bg.chroma > 55 && !isSemanticDanger(bg)) {
          kept.push('btn');
        } else if (overlay) {
          kept.push('solid');
          if (!hasBorder) kept.push('edge');
        } else if (bg.chroma > 46 && !isSemanticStatusBadge(node, bg)) {
          kept.push('tint');
        } else {
          const anc = findSurfaceAncestor(node, pendingSurface);
          const ancBg = anc ? surfaceBgMap.get(anc) : null;
          const sameBg = Boolean(ancBg && Math.abs(bg.r - ancBg.r) <= 4 && Math.abs(bg.g - ancBg.g) <= 4 && Math.abs(bg.b - ancBg.b) <= 4);
          if (anc && !isBtn && ((sameBg && !hasBorder && !hasShadow) || (bg.light > 0.87 && w >= anc.offsetWidth * 0.88 && h >= anc.offsetHeight * 0.82))) {
            kept.push('clear');
          } else if (bg.light > 0.87) {
            kept.push('surface');
            pendingSurface.add(node);
            surfaceBgMap.set(node, bg);
            if (!hasBorder && (hasShadow || isBtn || (w >= 80 && h >= 32 && w < innerWidth * 0.85))) {
              kept.push('edge');
            }
          } else {
            kept.push('raised');
            if (!hasBorder && (isBtn || hasShadow || (w >= 28 && h >= 18 && w < innerWidth * 0.85))) {
              kept.push('edge');
            }
          }
        }
      } else {
        const isBlackScrim = bg.light < 0.02 && bg.a < 0.88;
        const isFaintWash = bg.a < 0.30;
        const isSmallColorSwatch = bg.chroma > 55 && w <= 56 && h <= 56 && !isBtn;
        const isColoredTag = bg.light > 0.24 && bg.chroma > 60 && !isBtn && (w < 160 || h < 60);

        if (!isBlackScrim && !isFaintWash && !isSmallColorSwatch && !isColoredTag) {
          if (isPageWrapper(node, style, isShadow)) {
            kept.push('page');
          } else if (isBtn && isSemanticDanger(bg)) {
            // Preserve semantic red destructive buttons as-is.
          } else if (isBtn && bg.chroma > 55) {
            kept.push('btn');
          } else if (!isSemanticStatusBadge(node, bg)) {
            if (overlay) {
              kept.push('solid');
              if (!hasBorder) kept.push('edge');
            } else if (isBtn) {
              kept.push('raised');
              if (!hasBorder) kept.push('edge');
            } else {
              const anc = findSurfaceAncestor(node, pendingSurface);
              const ancBg = anc ? surfaceBgMap.get(anc) : null;
              const sameBg = Boolean(ancBg && Math.abs(bg.r - ancBg.r) <= 4 && Math.abs(bg.g - ancBg.g) <= 4 && Math.abs(bg.b - ancBg.b) <= 4);
              const isChip = (h > 0 && h <= 52 && w > 0 && w <= 420) || node.matches(INTERACTIVE_CHIP_SELECTOR);
              if (anc && sameBg && !hasBorder && !hasShadow && !node.matches(INTERACTIVE_CHIP_SELECTOR)) {
                kept.push('clear');
              } else if (isChip && bg.light >= 0.04) {
                kept.push('raised');
                if (!hasBorder && bg.light >= 0.05) kept.push('edge');
              } else if (anc) {
                if (w >= anc.offsetWidth * 0.88 && h >= anc.offsetHeight * 0.82 && bg.light <= 0.20) {
                  kept.push('clear');
                } else if (bg.light >= 0.04) {
                  kept.push('raised');
                  if (!hasBorder && w >= 28 && h >= 20) kept.push('edge');
                }
              } else if (w >= 80 && h >= 32) {
                kept.push('surface');
                pendingSurface.add(node);
                surfaceBgMap.set(node, bg);
                if (!hasBorder && (hasShadow || w < innerWidth * 0.85)) {
                  kept.push('edge');
                }
              } else if (bg.light >= 0.06 && w >= 18 && h >= 14) {
                kept.push('raised');
                if (!hasBorder) kept.push('edge');
              }
            }
          }
        }
      }
    }

    // 3. Clear white/light & dark-gray neutral linear-gradient fade masks.
    if (!has('grad-clear') && !hasUrlBg && bgImg !== 'none' && hasFadeGradient(bgImg)) {
      kept.push('grad-clear');
    }

    // 4. Pseudo-element opaque light overlays.
    for (const side of ['before', 'after']) {
      if (has('over-' + side)) continue;
      const ps = getComputedStyle(node, '::' + side);
      if (!ps.content || ps.content === 'none') continue;
      const pbg = parseColor(ps.backgroundColor);
      if (pbg && pbg.a > 0.45 && pbg.light > 0.68 && pbg.chroma < 48) {
        kept.push('over-' + side);
      }
    }

    // 5. Bright, dark-gray, or off-palette borders -> crisp system24 hairlines.
    if (!has('line', 'btn', 'tint')) {
      for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
        const bw = parseFloat(style['border' + side + 'Width']);
        if (!bw || bw > 4) continue;
        const bc = parseColor(style['border' + side + 'Color']);
        if (bc && bc.a > 0.25 && (bc.light > 0.14 || (bc.chroma > 10 && !isSemanticDanger(bc)))) {
          kept.push('line');
          break;
        }
      }
    }

    // 6. Text contrast & accent link normalization (protecting code syntax highlighting).
    const inCode = !isShadow && Boolean(node.closest(CODE_SELECTOR));
    const fg = parseColor(style.color);
    if (!has('text', 'bright', 'dim', 'link', 'btn') && fg && fg.a > 0.25) {
      const isLink = node.localName === 'a' || Boolean(node.closest('a'));
      if (fg.light < 0.48) {
        if (!inCode || fg.light < 0.32) {
          if (isLink && fg.chroma > 48) {
            kept.push('link');
          } else if (fg.chroma > 70 && !isSemanticDanger(fg) && !inCode) {
            kept.push('link');
          } else if (/^H[1-6]$/.test(node.tagName) || node.tagName === 'TH' || Number(style.fontWeight) >= 600 && fg.light < 0.26) {
            kept.push('bright');
          } else if (fg.light >= 0.30 && fg.chroma < 45) {
            kept.push('dim');
          } else {
            kept.push('text');
          }
        }
      } else if (isLink && !inCode && fg.chroma > 70 && fg.b > fg.r + 35 && fg.b > 140) {
        kept.push('link');
      }
    }

    // 7. Sticky/fixed bar detection for readable opaque HUD headers.
    if ((style.position === 'sticky' || style.position === 'fixed') && h > 0 && h <= 160 && w >= innerWidth * 0.5) {
      kept.push('sticky');
    }

    const nextFix = kept.join(' ');
    if (nextFix !== oldAttr) writes.push([node, 'data-w24-fix', nextFix || null]);

    // 8. Top-level structural panel framing & modals (pure CSS geometry — zero added text).
    if (isTop && !isShadow) {
      if (node.matches(DIALOG_SELECTOR) && !node.hasAttribute('data-w24-dialog')) {
        writes.push([node, 'data-w24-dialog', '']);
      }

      if (
        frameCount < 12 &&
        !node.hasAttribute('data-w24-frame') &&
        !node.parentElement?.closest('[data-w24-frame]') &&
        (FRAME_TAGS.has(node.tagName) || node.getAttribute('role') === 'main' || node.getAttribute('role') === 'complementary') &&
        w >= 220 &&
        h >= 120 &&
        !(node.tagName === 'ARTICLE' && document.querySelector('main, [role="main"]'))
      ) {
        frameCount++;
        writes.push([node, 'data-w24-frame', '']);
      }
    }
  }

  function inspectFilterMedia(node, writes) {
    if (node instanceof SVGElement) return;
    const style = getComputedStyle(node);
    const hasBgImg = style.backgroundImage && style.backgroundImage.includes('url(');
    if (hasBgImg && !node.hasAttribute('data-w24-media')) {
      writes.push([node, 'data-w24-media', '']);
    }
    if (node.localName === 'img') {
      inspectImage(node, style, [], writes, 'filter');
    }
  }

  function inspectOverlayOnly(node, writes) {
    if (node instanceof SVGElement) return;
    const style = getComputedStyle(node);
    if (root.hasAttribute('data-w24-mono') && detectIconFont(node, style) && !node.hasAttribute('data-w24-icon-font')) {
      writes.push([node, 'data-w24-icon-font', '']);
    }
    if (node.localName === 'img') {
      inspectImage(node, style, [], writes, 'overlay');
    }
  }

  // Queue + TreeWalker scheduler.
  const queue = [];
  const single = new Set();
  const restyled = new Set();
  let frame = 0;
  let settleTimer = 0;
  let settleStart = 0;
  let walker = null;
  let walkerIsShadow = false;
  // Styling a shadow root between two reads makes the browser work out its styles again each time.
  // So these wait until the frame has nothing left to read.
  const hosts = [];

  function schedule() {
    if (!frame && root.hasAttribute('data-w24') && (queue.length || single.size || keeps.size)) {
      frame = requestAnimationFrame(work);
    }
  }

  // Elements the user wants left alone (fixes.js), with everything inside them.
  const keeps = new Set();
  function isKept(node) {
    const selector = globalThis.W24Fixes ? W24Fixes.keepSelector : '';
    const kept = selector ? node.closest(selector) : null;
    if (kept && !kept.hasAttribute('data-w24-keep')) keeps.add(kept);
    return Boolean(kept);
  }

  function shouldSkip(node) {
    if (node.nodeType === 1 && isKept(node)) return true;
    if (node.nodeType !== 1 || SKIP_TAGS.has(node.tagName) || node.matches(SKIP_SELECTOR)) return true;
    if (node.isContentEditable && node.parentElement && node.parentElement.isContentEditable) return true;
    return false;
  }

  function hookShadow(host) {
    if (!host || !host.shadowRoot) return;
    const sr = host.shadowRoot;
    if (globalThis.W24Shadow) W24Shadow.attach(sr);
    if (observedShadows.has(sr)) return;
    observedShadows.add(sr);
    sr.addEventListener('load', onImageLoad, true);

    new MutationObserver(records => {
      if (!root.hasAttribute('data-w24')) return;
      for (const rec of records) {
        if (rec.type === 'attributes') {
          if (rec.target.nodeType === 1 && !shouldSkip(rec.target)) single.add(rec.target);
        } else {
          for (const added of rec.addedNodes) enqueue(added, true);
        }
      }
      schedule();
    }).observe(sr, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });

    for (const child of sr.children) enqueue(child, true);
  }

  function enqueue(node, isShadow) {
    if (!node || node.nodeType !== 1 || !root.hasAttribute('data-w24')) return;
    if (isKept(node)) return schedule();
    if (node.localName !== 'video' && shouldSkip(node)) return;
    queue.push({ node, isShadow: Boolean(isShadow) });
    if (node.shadowRoot) hookShadow(node);
    schedule();
  }

  function near(node, limit = 30) {
    const parts = [node];
    for (let i = 0; i < parts.length && parts.length < limit; i++) {
      for (const child of parts[i].children) {
        if (child.localName === 'video' || !shouldSkip(child)) parts.push(child);
      }
    }
    for (const part of parts) single.add(part);
  }

  function insideRestyled(el) {
    for (let up = el.parentElement; up; up = up.parentElement) if (restyled.has(up)) return true;
    return false;
  }

  // Waits until the changes stop, but on a page that never stops moving at most SETTLE_MAX.
  function onRestyle(node) {
    if (shouldSkip(node)) return;
    near(node, 20);
    const now = performance.now();
    if (!restyled.size) settleStart = now;
    restyled.add(node);
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      for (const el of restyled) {
        if (el.isConnected && !insideRestyled(el)) queue.push({ node: el, isShadow: el.getRootNode() instanceof ShadowRoot });
      }
      restyled.clear();
      schedule();
    }, Math.max(0, Math.min(320, settleStart + SETTLE_MAX - now)));
  }

  function visitNode(node, writes, isShadow, pendingSurface) {
    if (node.localName === 'video') {
      inspectVideo(node, writes);
      return;
    }
    if (shouldSkip(node)) return;
    if (node.shadowRoot && !observedShadows.has(node.shadowRoot)) hosts.push(node);
    const mode = root.getAttribute('data-w24-mode');
    if (mode === 'smart') inspectSmart(node, writes, isShadow, pendingSurface);
    else if (mode === 'filter') inspectFilterMedia(node, writes);
    else if (mode === 'overlay') inspectOverlayOnly(node, writes);
  }

  function work() {
    frame = 0;
    if (!root.hasAttribute('data-w24')) {
      queue.length = 0;
      single.clear();
      walker = null;
      return;
    }
    const deadline = performance.now() + BUDGET;
    const writes = [];
    const pendingSurface = new WeakSet();
    const seen = new WeakSet();

    for (const node of single) {
      single.delete(node);
      if (node.isConnected && !seen.has(node)) {
        seen.add(node);
        visitNode(node, writes, node.getRootNode() instanceof ShadowRoot, pendingSurface);
      }
      if (performance.now() > deadline) break;
    }

    while (performance.now() < deadline && (walker || queue.length)) {
      if (!walker) {
        const entry = queue.shift();
        if (!entry || !entry.node.isConnected) continue;
        if (!seen.has(entry.node)) {
          seen.add(entry.node);
          visitNode(entry.node, writes, entry.isShadow, pendingSurface);
        }
        if (shouldSkip(entry.node)) continue;
        walkerIsShadow = entry.isShadow;
        walker = document.createTreeWalker(entry.node, NodeFilter.SHOW_ELEMENT, el => {
          if (el.localName === 'video') return isKept(el) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
          if (shouldSkip(el) || el.parentNode.localName === 'video') return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        });
      }
      if (!walker.currentNode.isConnected) {
        walker = null;
        continue;
      }
      const next = walker.nextNode();
      if (next) {
        if (!seen.has(next)) {
          seen.add(next);
          visitNode(next, writes, walkerIsShadow, pendingSurface);
        }
      } else {
        walker = null;
      }
    }

    for (const [el, attr, val] of writes) {
      if (val === null) el.removeAttribute(attr);
      else el.setAttribute(attr, val);
    }

    for (const host of hosts.splice(0)) hookShadow(host);
    if (keeps.size) {
      W24Fixes.keep([...keeps]);
      keeps.clear();
    }

    if (!frame && (walker || queue.length || single.size)) {
      frame = requestAnimationFrame(work);
    }
  }

  function clearMarks(container) {
    if (!container || !container.querySelectorAll) return;
    const attrs = ['data-w24-fix', 'data-w24-frame', 'data-w24-dialog', 'data-w24-icon-font', 'data-w24-media', 'data-w24-photo', 'data-w24-media-frame', 'data-w24-doodle', 'data-w24-keep'];
    if (container.nodeType === 1) {
      for (const a of attrs) container.removeAttribute(a);
      container.style.removeProperty('--w24-matte-filter');
      container.style.removeProperty('--w24-photo-radius');
    }
    const extra = ['--w24-matte-filter', '--w24-photo-radius', '--w24-keep-color', '--w24-keep-scheme', '--w24-keep-paper'];
    const selector = attrs.map(a => '[' + a + ']').join(',');
    for (const el of container.querySelectorAll(selector)) {
      for (const a of attrs) el.removeAttribute(a);
      if (el.style) for (const name of extra) el.style.removeProperty(name);
    }
    for (const el of container.querySelectorAll('*')) {
      if (el.shadowRoot) clearMarks(el.shadowRoot);
    }
  }

  function rescanAll() {
    queue.length = 0;
    single.clear();
    keeps.clear();
    walker = null;
    sampledImages = new WeakMap();
    surfaceBgMap = new WeakMap();
    frameCount = 0;
    removeMatteFilters();
    if (document.body) {
      clearMarks(document.body);
      if (root.hasAttribute('data-w24')) {
        enqueue(document.body, false);
      }
    }
    if (globalThis.W24Shadow) W24Shadow.prune();
  }

  function start() {
    if (!document.body) return;
    document.addEventListener('load', onImageLoad, true);

    new MutationObserver(records => {
      if (!root.hasAttribute('data-w24')) return;
      for (const rec of records) {
        if (rec.type === 'attributes') {
          if (rec.target.nodeType === 1 && !shouldSkip(rec.target)) onRestyle(rec.target);
        } else {
          for (const added of rec.addedNodes) enqueue(added, false);
        }
      }
      schedule();
    }).observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style']
    });

    let scrollTimer = 0;
    addEventListener('scroll', () => {
      if (scrollTimer || !root.hasAttribute('data-w24')) return;
      scrollTimer = setTimeout(() => {
        scrollTimer = 0;
        if (root.getAttribute('data-w24-mode') !== 'smart') return;
        for (const bar of document.querySelectorAll('[data-w24-fix~="sticky"], header, nav')) {
          near(bar, 15);
        }
        schedule();
      }, 140);
    }, { passive: true, capture: true });

    let lastKey = '';
    const stateKey = () => [
      root.hasAttribute('data-w24'),
      root.getAttribute('data-w24-mode'),
      root.getAttribute('data-w24-style'),
      root.hasAttribute('data-w24-mono'),
      root.hasAttribute('data-w24-brackets'),
      root.hasAttribute('data-w24-media-glow'),
      root.hasAttribute('data-w24-media-border'),
      root.hasAttribute('data-w24-media-radius'),
      root.hasAttribute('data-w24-square'),
      root.getAttribute('data-w24-keeps')
    ].join('|');

    lastKey = stateKey();
    new MutationObserver(() => {
      const nextKey = stateKey();
      if (nextKey === lastKey) return;
      lastKey = nextKey;
      rescanAll();
    }).observe(root, {
      attributes: true,
      attributeFilter: ['data-w24', 'data-w24-mode', 'data-w24-style', 'data-w24-mono', 'data-w24-brackets', 'data-w24-media-glow', 'data-w24-media-border', 'data-w24-media-radius', 'data-w24-square', 'data-w24-keeps']
    });

    if (root.hasAttribute('data-w24')) {
      enqueue(document.body, false);
      addEventListener('load', () => {
        if (root.hasAttribute('data-w24') && document.body) {
          for (const el of document.body.querySelectorAll('*')) {
            if (el.shadowRoot && !observedShadows.has(el.shadowRoot)) hookShadow(el);
          }
          enqueue(document.body, false);
        }
      }, { once: true });
    }
  }

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });

  // Expose lightweight runtime status for popup diagnostics.
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, sender, reply) => {
      if (!msg || msg.type !== 'w24-diagnose' || sender.id !== chrome.runtime.id) return;
      if (!isTop) return;
      const bundled = root.getAttribute('data-w24-bundled') || '';
      const externalSiblings = (!bundled && typeof W24 !== 'undefined')
        ? W24.siblingAttrs.filter(a => root.hasAttribute(a))
        : [];
      const cs = getComputedStyle(root);
      const accentVar = bundled ? ({
        discord: '--d24-accent',
        gmail: '--g24-accent',
        keep: '--k24-accent',
        spotify: '--s24-accent',
        ytmusic: '--m24-accent'
      }[bundled] || '--w24-accent') : '--w24-accent';
      reply({
        host: location.hostname,
        active: root.hasAttribute('data-w24') || Boolean(bundled),
        bundledApp: bundled,
        style: root.getAttribute('data-w24-bundled-style') || root.getAttribute('data-w24-style') || '',
        mode: bundled ? 'dedicated' : (root.getAttribute('data-w24-mode') || ''),
        accent: cs.getPropertyValue(accentVar).trim() || cs.getPropertyValue('--w24-accent').trim() || '',
        font: cs.getPropertyValue('--w24-font').trim() || '',
        siteProfile: root.getAttribute('data-w24-site') || '',
        socialSite: root.getAttribute('data-w24-social') || '',
        socialLayout: root.getAttribute('data-w24-social-layout') || 'site',
        socialView: root.getAttribute('data-w24-social-view') || '',
        markedElements: document.querySelectorAll('[data-w24-fix]').length,
        framedPanels: document.querySelectorAll('[data-w24-frame]').length,
        iconFontsProtected: document.querySelectorAll('[data-w24-icon-font]').length,
        shadowRoots: globalThis.W24Shadow ? W24Shadow.count() : 0,
        siblingsDetected: externalSiblings
      });
    });
  }
})();
