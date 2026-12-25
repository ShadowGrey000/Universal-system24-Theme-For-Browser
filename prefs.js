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
  let currentSettings = W24.defaults;
  let loaded = false;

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
    const state = W24.resolve(settings, host, { hasSibling: hasExternalSibling() });
    W24.apply(root, state, isTop);
  }

  // Apply defaults synchronously at document_start to eliminate light flash before storage resolves.
  sync(W24.defaults);

  // Watch for a standalone sibling system24 extension claiming <html> after us.
  new MutationObserver(() => {
    sync(currentSettings);
  }).observe(root, { attributes: true, attributeFilter: [...W24.siblingAttrs, 'data-w24-bundled'] });

  if (typeof chrome !== 'undefined' && chrome.storage) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !changes[W24.key]) return;
      loaded = true;
      sync(W24.normalize(changes[W24.key].newValue));
    });

    chrome.storage.local.get(W24.key).then(values => {
      if (!loaded) sync(W24.normalize(values[W24.key]));
    }).catch(() => {});
  }
})();
