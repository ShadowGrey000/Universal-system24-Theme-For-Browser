// Open Shadow DOM stylesheet manager for Universal // system24.
// Uses a single shared constructed CSSStyleSheet (adoptedStyleSheets) so styling crosses
// into web components (YouTube, Reddit, GitHub, etc.) without page CSP violations,
// and turns off instantaneously across every shadow root when the theme is disabled.
(() => {
  'use strict';
  const root = document.documentElement;
  if (!root || root.localName !== 'html') return;

  const attached = new Set();
  const fallbacks = new Map();
  let sharedSheet = null;
  let lastCss = null;

  try {
    if (typeof CSSStyleSheet === 'function' && 'replaceSync' in CSSStyleSheet.prototype) {
      sharedSheet = new CSSStyleSheet();
    }
  } catch {
    sharedSheet = null;
  }

  function buildCss() {
    if (!root.hasAttribute('data-w24')) return '';
    const mode = root.getAttribute('data-w24-mode') || 'smart';
    const mono = root.hasAttribute('data-w24-mono');
    const square = root.hasAttribute('data-w24-square');
    const linkGlow = root.hasAttribute('data-w24-link-glow');
    const mediaGlow = root.hasAttribute('data-w24-media-glow');
    const mediaBorder = root.hasAttribute('data-w24-media-border');
    const parts = [
      ':host { color-scheme: dark; }',
      '::selection { background: var(--w24-accent, #79c7d6) !important; color: #0c0c0c !important; }',
      ':is(input, textarea, [contenteditable="true"]) { caret-color: var(--w24-accent, #79c7d6) !important; }',
      ':focus-visible { outline: 1px solid var(--w24-accent, #79c7d6) !important; outline-offset: 1px; }',
      '::-webkit-scrollbar { width: 10px; height: 10px; }',
      '::-webkit-scrollbar-track { background: var(--w24-bg, #0c0c0c); }',
      '::-webkit-scrollbar-thumb { background: #323232; border: 2px solid var(--w24-bg, #0c0c0c); }',
      '::-webkit-scrollbar-thumb:hover { background: var(--w24-accent, #79c7d6); }'
    ];

    if (mono) {
      parts.push(
        ':host, :not(:where(i, svg, svg *, math, math *, canvas, .notranslate, [data-w24-icon-font], [data-w24-icon-font] *, [class*="icon" i], [class*="material" i], [class*="symbols" i], [class*="fa-" i], [class^="fa" i], [class*="glyph" i], [class*="codicon" i], [class*="octicon" i])) { font-family: var(--w24-font, "Cascadia Mono", Consolas, monospace) !important; }'
      );
    }

    if (square) {
      parts.push(
        ':not(:where(svg, svg *, canvas, video, [data-w24-keep-radius])), :not(:where(svg, svg *, canvas, video, [data-w24-keep-radius]))::before, :not(:where(svg, svg *, canvas, video, [data-w24-keep-radius]))::after { border-radius: var(--w24-radius, 0px) !important; }'
      );
    }

    if (linkGlow) {
      parts.push(
        ':is(a, [role="link"]):hover, :is(a, [role="link"]):hover * { text-decoration: none !important; text-decoration-line: none !important; }',
        ':is(a, [role="link"]):hover { color: var(--w24-accent, #79c7d6) !important; text-shadow: 0 0 8px color-mix(in srgb, var(--w24-accent, #79c7d6) 85%, transparent), 0 0 18px color-mix(in srgb, var(--w24-accent, #79c7d6) 45%, transparent) !important; }'
      );
    }

    if (mediaGlow) {
      parts.push(
        ':is(video, [data-w24-photo], [data-w24-media-frame]) { box-shadow: 0 0 var(--w24-media-glow-px, 14px) color-mix(in srgb, var(--w24-accent, #79c7d6) var(--w24-media-glow-a, 48%), transparent), 0 0 var(--w24-media-glow-px2, 28px) color-mix(in srgb, var(--w24-accent, #79c7d6) var(--w24-media-glow-b, 24%), transparent) !important; }'
      );
    }

    if (mediaBorder) {
      const target = ':is(video, [data-w24-photo], [data-w24-media-frame]:not([data-w24-media-frame="tight"]))';
      parts.push(
        `${target} { outline: max(1px, var(--w24-border-width, 1px)) solid color-mix(in srgb, var(--w24-accent, #79c7d6) 65%, transparent) !important; outline-offset: calc(-1 * max(1px, var(--w24-border-width, 1px))) !important; }`,
        `${target}:hover { outline-color: var(--w24-accent, #79c7d6) !important; }`,
        '[data-w24-media-frame]:not([data-w24-media-frame="tight"]) [data-w24-photo] { outline: none !important; }',
        '[data-w24-media-frame="tight"] [data-w24-photo] { border-radius: var(--w24-photo-radius, 0); }'
      );
    }

    if (root.hasAttribute('data-w24-media-dim') && mode !== 'filter') {
      parts.push(':is(img, video) { filter: var(--w24-media-filter, none); transition: filter 120ms ease; }');
      if (!root.hasAttribute('data-w24-media-hold')) parts.push(':is(img, video):hover { filter: none; }');
    }
    // The choices tweaks.css makes for the page itself.
    if (root.hasAttribute('data-w24-media-radius')) parts.push(':is(video, [data-w24-photo], [data-w24-media-frame]):not(#w24-a) { border-radius: var(--w24-media-radius) !important; }');
    const selection = root.getAttribute('data-w24-selection');
    if (selection === 'soft') parts.push('::selection { background: color-mix(in srgb, var(--w24-accent) 32%, transparent) !important; color: inherit !important; }');
    if (selection === 'invert') parts.push('::selection { background: #ededed !important; }');
    if (selection === 'browser') parts.push('::selection { background: Highlight !important; color: HighlightText !important; }');
    if (root.hasAttribute('data-w24-heading-color')) parts.push(':is(h1, h2, h3, h4, h5, h6), :is(h1, h2, h3, h4, h5, h6) :is(a, span) { color: var(--w24-heading-pick) !important; }');
    if (root.hasAttribute('data-w24-still')) parts.push('*, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; }');

    if (mode === 'smart') {
      parts.push(
        'a { color: var(--w24-link, var(--w24-accent, #79c7d6)); }',
        ':is(input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="image"]), textarea, select, [role="textbox"]) { background-color: var(--w24-bg, #0c0c0c) !important; color: var(--w24-text, #cecece) !important; border-color: var(--w24-line, #323232) !important; }',
        ':is(input[type="checkbox"], input[type="radio"], input[type="range"], progress) { accent-color: var(--w24-accent, #79c7d6) !important; }',
        ':where([data-w24-fix~="page"]) { background-color: transparent !important; background-image: none !important; }',
        ':where([data-w24-fix~="clear"]) { background-color: transparent !important; background-image: none !important; box-shadow: none !important; }',
        ':where([data-w24-fix~="bg-clear"]) { background-color: transparent !important; box-shadow: none !important; }',
        ':where([data-w24-fix~="matte-key"]) { background-color: transparent !important; box-shadow: none !important; filter: var(--w24-matte-filter) !important; }',
        ':where([data-w24-fix~="surface"]) { background-color: var(--w24-surface, #141414) !important; border-color: var(--w24-line, #323232) !important; box-shadow: none !important; }',
        ':where([data-w24-fix~="solid"]) { background-color: var(--w24-panel, #141414) !important; border-color: var(--w24-line, #323232) !important; }',
        ':where([data-w24-fix~="raised"]) { background-color: var(--w24-raised-surface, var(--w24-raised, #1c1c1c)) !important; border-color: var(--w24-line, #323232) !important; box-shadow: none !important; }',
        ':where([data-w24-fix~="edge"]) { border-color: var(--w24-line, #323232) !important; box-shadow: inset 0 0 0 var(--w24-border-width, 1px) var(--w24-line, #323232) !important; }',
        ':where(:is(a, button, [role="button"], [role="menuitem"], [role="option"], [role="tab"])[data-w24-fix~="raised"]:hover) { background-color: var(--w24-accent-soft, #203338) !important; border-color: var(--w24-accent, #79c7d6) !important; color: var(--w24-accent, #79c7d6) !important; }',
        ':where(:is(a, button, [role="button"], [role="menuitem"], [role="option"], [role="tab"])[data-w24-fix~="edge"]:hover) { box-shadow: inset 0 0 0 var(--w24-border-width, 1px) var(--w24-accent, #79c7d6) !important; }',
        ':where([data-w24-fix~="tint"]) { background-color: var(--w24-accent-soft, #203338) !important; border-color: var(--w24-accent, #79c7d6) !important; }',
        ':where([data-w24-fix~="btn"]) { background-color: var(--w24-accent-soft, #203338) !important; background-image: none !important; color: var(--w24-accent, #79c7d6) !important; border: var(--w24-border-width, 1px) solid var(--w24-accent, #79c7d6) !important; box-shadow: none !important; }',
        ':where([data-w24-fix~="grad-clear"]) { background-image: none !important; }',
        ':where([data-w24-fix~="line"]) { border-color: var(--w24-line, #323232) !important; }',
        ':where([data-w24-fix~="text"]) { color: var(--w24-text, #cecece) !important; }',
        ':where([data-w24-fix~="bright"]) { color: var(--w24-bright, #ededed) !important; }',
        ':where([data-w24-fix~="dim"]) { color: var(--w24-dim, #969696) !important; }',
        ':where([data-w24-fix~="link"]) { color: var(--w24-link, var(--w24-accent, #79c7d6)) !important; }',
        ':where([data-w24-fix~="fill"]) { fill: var(--w24-dim, #969696) !important; }',
        ':where([data-w24-fix~="stroke"]) { stroke: var(--w24-dim, #969696) !important; }',
        ':where([data-w24-fix~="mask"]) { background-color: var(--w24-dim, #969696) !important; }',
        ':where([data-w24-fix~="icon-img"]) { filter: brightness(0) invert(.78) !important; }',
        ':where([data-w24-fix~="logo-invert"]) { filter: invert(.92) hue-rotate(180deg) !important; }',
        ':where([data-w24-fix~="sticky"]) { background-color: rgb(var(--w24-bg-rgb, 12 12 12) / .92) !important; border-color: var(--w24-line, #323232) !important; }'
      );
    }

    return parts.join('\n');
  }

  function syncCss() {
    const css = buildCss();
    if (css === lastCss) return;
    lastCss = css;

    if (sharedSheet) {
      try {
        sharedSheet.replaceSync(css);
      } catch {
        // Fallback below handles any non-adopted shadow roots.
      }
    }
    for (const [shadowRoot, styleEl] of fallbacks) {
      if (!shadowRoot.host || !shadowRoot.host.isConnected) {
        fallbacks.delete(shadowRoot);
        attached.delete(shadowRoot);
        continue;
      }
      styleEl.textContent = css;
    }
  }

  function attach(shadowRoot) {
    if (!shadowRoot || attached.has(shadowRoot)) return false;
    attached.add(shadowRoot);
    syncCss();

    if (sharedSheet && Array.isArray(shadowRoot.adoptedStyleSheets)) {
      try {
        if (!shadowRoot.adoptedStyleSheets.includes(sharedSheet)) {
          shadowRoot.adoptedStyleSheets = [...shadowRoot.adoptedStyleSheets, sharedSheet];
        }
        return true;
      } catch {
        // Fall through to inline <style> fallback.
      }
    }
    try {
      const styleEl = document.createElement('style');
      styleEl.setAttribute('data-w24-shadow', '');
      styleEl.textContent = lastCss || '';
      shadowRoot.append(styleEl);
      fallbacks.set(shadowRoot, styleEl);
      return true;
    } catch {
      return false;
    }
  }

  function pruneDisconnected() {
    for (const sr of attached) {
      if (!sr.host || !sr.host.isConnected) {
        attached.delete(sr);
        fallbacks.delete(sr);
      }
    }
  }

  new MutationObserver(syncCss).observe(root, {
    attributes: true,
    attributeFilter: ['data-w24', 'data-w24-mode', 'data-w24-mono', 'data-w24-square', 'data-w24-style', 'data-w24-link-glow', 'data-w24-media-glow', 'data-w24-media-border',
      'data-w24-media-dim', 'data-w24-media-hold', 'data-w24-media-radius', 'data-w24-selection', 'data-w24-heading-color', 'data-w24-still']
  });

  syncCss();

  globalThis.W24Shadow = {
    attach,
    sync: syncCss,
    prune: pruneDisconnected,
    count: () => attached.size
  };
})();
