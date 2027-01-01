// Mirrors saved preferences onto <html> at document_start so pages never flash white,
// respects per-site rules and bundled dedicated themes, skips sensitive payment/CAPTCHA
// subframes, and yields automatically if a standalone sibling system24 extension is active.
(() => {
  'use strict';
  const root = document.documentElement;
  if (!root || typeof W24 === 'undefined') return;

  // Non-HTML documents (XML feeds, standalone SVG documents, raw text) stay untouched.
  if (root.localName !== 'html') return;

  const isTop = window.top === window;
  if (W24.isBlockedFrame(location.hostname, location.pathname, isTop)) return;

  const host = location.hostname;
  let currentSettings = null;
  let printing = false;

  function hasExternalSibling() {
    // Attributes placed by our own bundled dedicated theme bridge are NOT external siblings.
    if (root.hasAttribute('data-w24-bundled')) return false;
    for (const attr of W24.siblingAttrs) {
      if (root.hasAttribute(attr)) return true;
    }
    return false;
  }

  function sync(settings) {
    currentSettings = settings;
    if (printing) return;
    const state = W24.resolve(settings, host, { hasSibling: hasExternalSibling(), isTop });
    W24.apply(root, state, isTop);
    if (isTop) noteOff(!state.active);
    // On a site with a dedicated theme, themes/bridge.js shows the page once that theme is on.
    if (state.active && state.useBundled && isTop) setTimeout(W24.reveal, 50);
    else W24.reveal();
  }

  // The settings take a few milliseconds to arrive. Until then the page stays empty and dark: any accent or
  // style picked now would be wrong on some sites, and flash. If they take longer, the defaults have to do.
  // Where the theme is off the page is drawn right away. A note in the tab's own storage for the site tells,
  // because that is all a page can read without waiting. Frames without storage throw.
  const offNote = 'w24-off';
  const wasOff = () => { try { return sessionStorage.getItem(offNote) !== null; } catch { return false; } };
  function noteOff(off) {
    if (off === wasOff()) return;
    try {
      if (off) sessionStorage.setItem(offNote, '');
      else sessionStorage.removeItem(offNote);
    } catch { /* The next page waits again. */ }
  }
  if (!wasOff()) root.setAttribute('data-w24-wait', isTop ? 'dark' : '');
  setTimeout(() => { if (!currentSettings) sync(W24.defaults); }, 400);

  // Paper is white, so pages print in their own colors.
  addEventListener('beforeprint', () => {
    printing = true;
    W24.apply(root, { active: false }, isTop);
  });
  addEventListener('afterprint', () => {
    printing = false;
    if (currentSettings) sync(currentSettings);
  });

  // Watch for a standalone sibling system24 extension claiming <html> after us.
  new MutationObserver(() => {
    if (currentSettings) sync(currentSettings);
  }).observe(root, { attributes: true, attributeFilter: [...W24.siblingAttrs, 'data-w24-bundled'] });

  W24.follow(sync);
})();
