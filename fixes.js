// The fixes from "Fix an element" (picker.js) and the custom CSS of the current site, in one style element.
// Both only count while a theme is on, so turning the site off always shows the page as it is.
(() => {
  'use strict';
  const root = document.documentElement;
  if (!root || root.localName !== 'html' || typeof W24 === 'undefined') return;

  const isTop = window.top === window;
  if (W24.isBlockedFrame(location.hostname, location.pathname, isTop)) return;

  // Strong enough to win over the surface marks and sites.css.
  const scope = 'html:root:root:root:root';
  const looks = {
    dark: 'background-color: var(--w24-panel, #141414) !important; background-image: none !important; color: var(--w24-text, #cecece) !important; border-color: var(--w24-line, #323232) !important; box-shadow: none !important;',
    clear: 'background-color: transparent !important; background-image: none !important; box-shadow: none !important;',
    hide: 'display: none !important;'
  };
  // Elements that keep their own colors. Only the color is put back where the site relied on inheriting it.
  const keepCss = `
    html[data-w24-measure], html[data-w24-measure] * { transition: none !important; }
    :where(html[data-w24-mode="smart"] [data-w24-keep]) { color: var(--w24-keep-color); color-scheme: var(--w24-keep-scheme); }
    ${scope}[data-w24-mode="smart"] [data-w24-keep="paper"] { background-color: var(--w24-keep-paper) !important; }`;

  let rule = null;
  let sheet = null;
  let shown = '';
  const api = { keepSelector: '', keep };

  const isValid = selector => { try { document.createDocumentFragment().querySelector(selector); return true; } catch { return false; } };

  function build() {
    if (!rule || !(root.hasAttribute('data-w24') || root.hasAttribute('data-w24-bundled'))) return { css: '', keep: '' };
    const fixes = (rule.fixes || []).filter(fix => isValid(fix.selector));
    // The dedicated themes style their own sites completely, so only the universal engine can spare an element.
    const keep = root.hasAttribute('data-w24') ? fixes.filter(fix => fix.action === 'keep').map(fix => fix.selector).join(', ') : '';
    const css = fixes.filter(fix => looks[fix.action]).map(fix => `${scope} :is(${fix.selector}) { ${looks[fix.action]} }`);
    if (keep) css.unshift(keepCss);
    if (rule.customCss) css.push(W24.safeCss(rule.customCss).css);
    return { css: css.join('\n'), keep };
  }

  function sync() {
    const { css, keep: selector } = build();
    api.keepSelector = selector;
    // surfaces.js starts over when this changes.
    if (selector) root.setAttribute('data-w24-keeps', selector);
    else root.removeAttribute('data-w24-keeps');
    if (css !== shown) {
      shown = css;
      sheet ||= Object.assign(document.createElement('style'), { id: 'w24-site-css' });
      sheet.textContent = css;
    }
    if (!sheet) return;
    if (!css) sheet.remove();
    else if (!sheet.isConnected) root.append(sheet);
  }

  // Looks up how elements would look without the theme, by taking it off and putting it back before anything is drawn.
  function keep(elements) {
    const fresh = elements.filter(el => el.isConnected && !el.hasAttribute('data-w24-keep'));
    if (!fresh.length || !root.hasAttribute('data-w24')) return;
    root.setAttribute('data-w24-measure', '');
    root.removeAttribute('data-w24');
    const found = fresh.map(el => {
      const style = getComputedStyle(el);
      let paper = '';
      for (let up = el; up && !paper; up = up.parentElement) {
        const { backgroundColor, backgroundImage } = getComputedStyle(up);
        if (backgroundImage !== 'none' || !/^rgba\(.*, 0\)$|\/ 0\)$|^transparent$/.test(backgroundColor)) paper = up === el ? 'own' : backgroundColor;
      }
      return [el, style.color, style.colorScheme, paper || '#ffffff'];
    });
    root.setAttribute('data-w24', '');
    for (const [el, color, scheme, paper] of found) {
      el.style.setProperty('--w24-keep-color', color);
      el.style.setProperty('--w24-keep-scheme', scheme);
      if (paper !== 'own') el.style.setProperty('--w24-keep-paper', paper);
      el.setAttribute('data-w24-keep', paper === 'own' ? '' : 'paper');
    }
    void getComputedStyle(root).color;
    root.removeAttribute('data-w24-measure');
  }

  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-w24', 'data-w24-bundled'] });
  // Some sites swap the whole document when they move to another page.
  new MutationObserver(() => { if (shown && sheet && !sheet.isConnected) root.append(sheet); }).observe(root, { childList: true });

  globalThis.W24Fixes = api;
  W24.follow(settings => {
    rule = W24.resolve(settings, location.hostname).rule;
    sync();
  });
})();
