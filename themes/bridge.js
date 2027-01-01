// Unified runtime bridge driving all five bundled dedicated system24 themes
// (Discord, Gmail, Keep, Spotify, YT Music) directly from Universal // system24 settings.
(() => {
  'use strict';
  const root = document.documentElement;
  if (!root || root.localName !== 'html' || typeof W24 === 'undefined') return;
  if (window.top !== window) return;

  const host = location.hostname;
  const app = W24.detectBundledApp(host);
  if (!app) return;

  // Gmail print & "show original" windows stay on white.
  if (app === 'gmail') {
    const view = new URLSearchParams(location.search).get('view');
    if (view && !['cm', 'btop'].includes(view)) return;
  }

  // If a standalone sibling extension already claimed this document before us, stay out of its way.
  const externalClaim = () => {
    if (root.hasAttribute('data-w24-bundled')) return false;
    const map = {
      discord: ['data-d24'],
      gmail: ['data-g24'],
      keep: ['data-k24-style', 'data-k24'],
      spotify: ['data-s24'],
      ytmusic: ['data-m24']
    };
    return (map[app] || []).some(a => root.hasAttribute(a));
  };

  if (externalClaim()) return;

  let currentSettings = null;
  let printing = false;
  let ytPauseWhenAway = false;
  let ytPauseTimer = 0;
  let ytPopups = 0;
  let keepNoteSize = '';

  // Settings that only this theme has (appFields in settings.js), as attributes and CSS properties.
  const optionAttr = name => 'data-w24-app-' + name.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());
  function applyOptions(opts) {
    for (const [name, spec] of Object.entries(W24.appFields[app])) {
      const value = opts ? opts[name] : undefined;
      if (typeof spec === 'boolean') {
        root.toggleAttribute(optionAttr(name), value === true);
      } else if (spec.options) {
        if (opts && value !== spec.value) root.setAttribute(optionAttr(name), value);
        else root.removeAttribute(optionAttr(name));
      } else if (spec.css) {
        // At its default a number stays unset, so the theme's own value counts.
        if (opts && value !== spec.value) root.style.setProperty(spec.css, spec.bare ? String(value) : value + spec.unit);
        else root.style.removeProperty(spec.css);
      }
    }
  }

  function clearAppAttrs() {
    applyOptions(null);
    root.removeAttribute('data-w24-bundled');
    root.removeAttribute('data-w24-bundled-style');
    if (app === 'discord') {
      for (const a of ['data-d24', 'data-d24-horizontal', 'data-d24-labels', 'data-d24-glow', 'data-d24-motion', 'data-d24-pause', 'data-d24-cursor', 'data-d24-style', 'data-d24-accent']) root.removeAttribute(a);
    } else if (app === 'gmail') {
      for (const a of ['data-g24', 'data-g24-accent', 'data-g24-dark-mail', 'data-g24-motion', 'data-g24-unfocused', 'data-g24-cursor']) root.removeAttribute(a);
    } else if (app === 'keep') {
      for (const a of ['data-k24', 'data-k24-style', 'data-k24-accent', 'data-k24-motion', 'data-k24-unfocused', 'data-k24-cursor', 'data-k24-titles', 'data-k24-keys']) root.removeAttribute(a);
    } else if (app === 'spotify') {
      for (const a of [
        'data-s24', 'data-s24-style', 'data-s24-accent', 'data-s24-motion', 'data-s24-unfocused',
        'data-s24-cursor', 'data-s24-glow', 'data-s24-transparent-cards', 'data-s24-transparent-headers', 'data-s24-banner-photos',
        'data-s24-card-borders', 'data-s24-section-borders', 'data-s24-panel-borders',
        'data-s24-panel-labels', 'data-s24-border-hover'
      ]) root.removeAttribute(a);
    } else if (app === 'ytmusic') {
      for (const a of ['data-m24', 'data-m24-saver', 'data-m24-glow', 'data-m24-legends', 'data-m24-media-fill', 'data-m24-media', 'data-m24-media-ui', 'data-m24-view', 'data-m24-hud-motion', 'data-m24-hud-cursor', 'data-m24-paused', 'data-m24-style', 'data-m24-accent']) root.removeAttribute(a);
    }
  }

  function updateYtPause() {
    if (app !== 'ytmusic') return;
    clearTimeout(ytPauseTimer);
    if (!ytPauseWhenAway) return root.toggleAttribute('data-m24-paused', false);
    if (document.hidden) return root.toggleAttribute('data-m24-paused', true);
    if (document.hasFocus() || ytPopups) return root.toggleAttribute('data-m24-paused', false);
    ytPauseTimer = setTimeout(() => root.toggleAttribute('data-m24-paused', true), 1000);
  }

  function applyApp(settings) {
    currentSettings = settings;
    if (printing) return;
    applyTheme(settings);
    W24.reveal();
  }

  function applyTheme(settings) {
    const state = W24.resolve(settings, host, { hasSibling: false });
    if (!state.active || !state.useBundled) {
      clearAppAttrs();
      return;
    }

    const eff = state.effective;
    const saver = Boolean(eff.saveResources);
    const customAccent = W24.isHex(eff.accent);
    const accentAttr = customAccent ? 'custom' : eff.accent;
    const opts = settings.appOptions[app];
    applyOptions(opts);

    root.setAttribute('data-w24-bundled', app);
    root.setAttribute('data-w24-bundled-style', eff.style);

    const fontPx = Math.round(13 * (eff.fontScale / 100));

    if (app === 'discord') {
      const isApp = /^\/channels(?:\/|$)/.test(location.pathname);
      root.toggleAttribute('data-d24', isApp);
      root.setAttribute('data-d24-style', eff.style);
      root.setAttribute('data-d24-accent', accentAttr);
      root.toggleAttribute('data-d24-horizontal', opts.horizontal !== false);
      root.toggleAttribute('data-d24-labels', opts.labels !== false);
      root.toggleAttribute('data-d24-glow', (Boolean(opts.glow) || eff.textGlow) && !saver);
      root.toggleAttribute('data-d24-motion', eff.motion && !saver);
      root.toggleAttribute('data-d24-pause', !eff.unfocused);
      root.toggleAttribute('data-d24-cursor', eff.cursor && !saver);
      root.style.setProperty('--d24-custom', customAccent ? eff.accent : '');
      root.style.setProperty('--d24-border-width', eff.borderWidth + 'px');
      root.style.setProperty('--d24-font-size', Math.max(12, Math.min(18, Math.round(14 * (eff.fontScale / 100)))) + 'px');
    } else if (app === 'gmail') {
      root.toggleAttribute('data-g24', true);
      root.setAttribute('data-g24-accent', accentAttr);
      root.toggleAttribute('data-g24-dark-mail', opts.darkMail !== false);
      root.style.setProperty('--g24-panel-alpha', (eff.style === 'classic' ? 100 : (100 - eff.transparency)) + '%');
      root.toggleAttribute('data-g24-motion', eff.style === 'hud' && eff.motion && !saver);
      root.toggleAttribute('data-g24-unfocused', eff.unfocused);
      root.toggleAttribute('data-g24-cursor', eff.style === 'hud' && eff.cursor && !saver);
    } else if (app === 'keep') {
      root.toggleAttribute('data-k24', true);
      root.setAttribute('data-k24-style', eff.style);
      root.setAttribute('data-k24-accent', accentAttr);
      root.toggleAttribute('data-k24-motion', eff.motion && !saver);
      root.toggleAttribute('data-k24-unfocused', eff.unfocused);
      root.toggleAttribute('data-k24-cursor', eff.cursor && !saver);
      root.toggleAttribute('data-k24-titles', opts.titles !== false);
      // Keep places notes by their measured height, so have it measure again after a size change.
      const noteSize = [eff.fontScale, eff.borderWidth, eff.letterSpacing, eff.wordSpacing, eff.fontWeight].join('/');
      if (keepNoteSize && keepNoteSize !== noteSize) requestAnimationFrame(() => dispatchEvent(new Event('resize')));
      keepNoteSize = noteSize;
    } else if (app === 'spotify') {
      root.toggleAttribute('data-s24', true);
      root.setAttribute('data-s24-style', eff.style);
      root.setAttribute('data-s24-accent', accentAttr);
      root.toggleAttribute('data-s24-motion', eff.motion && !saver);
      root.toggleAttribute('data-s24-unfocused', eff.unfocused);
      root.toggleAttribute('data-s24-cursor', eff.cursor && !saver);
      root.toggleAttribute('data-s24-glow', (Boolean(opts.glow) || eff.textGlow) && !saver);
      root.setAttribute('data-s24-transparent-cards', String(opts.transparentCards !== false));
      root.setAttribute('data-s24-transparent-headers', String(opts.transparentHeaders !== false));
      root.setAttribute('data-s24-banner-photos', String(opts.bannerPhotos !== false));
      root.setAttribute('data-s24-card-borders', String(opts.cardBorders === true));
      root.setAttribute('data-s24-section-borders', String(opts.sectionBorders !== false));
      root.setAttribute('data-s24-panel-borders', String(opts.panelBorders !== false));
      root.setAttribute('data-s24-panel-labels', String(opts.panelLabels !== false));
      root.setAttribute('data-s24-border-hover', String(opts.borderHover !== false));
      root.style.setProperty('--s24-section-border-color', eff.style === 'hud' ? '#323232' : '#505050');
      root.style.setProperty('--s24-section-border-width', eff.borderWidth + 'px');
      root.style.setProperty('--s24-font-size', Math.max(11, Math.min(16, fontPx)) + 'px');
    } else if (app === 'ytmusic') {
      root.toggleAttribute('data-m24', true);
      root.toggleAttribute('data-m24-saver', saver);
      root.toggleAttribute('data-m24-glow', (Boolean(opts.glow) || eff.textGlow) && !saver);
      root.toggleAttribute('data-m24-legends', opts.shelfLegends !== false);
      root.toggleAttribute('data-m24-media-fill', opts.mediaFill === true);
      root.setAttribute('data-m24-view', location.pathname.startsWith('/library') ? 'library' : 'other');
      root.toggleAttribute('data-m24-hud-motion', eff.motion && !saver);
      root.toggleAttribute('data-m24-hud-cursor', eff.cursor && !saver);
      root.setAttribute('data-m24-style', eff.style);
      root.setAttribute('data-m24-accent', accentAttr);
      root.style.setProperty('--m24-border-width', eff.borderWidth + 'px');
      root.style.setProperty('--m24-radius', eff.borderRadius + 'px');
      root.style.setProperty('--m24-font-size', Math.max(11, Math.min(18, fontPx)) + 'px');
      root.style.setProperty('--m24-heading-size', Math.max(12, Math.min(40, Math.round(opts.headingSize * (eff.fontScale / 100)))) + 'px');
      ytPauseWhenAway = !eff.unfocused;
      updateYtPause();
    }
  }

  // Keep keyboard-reveal support (uncovers focused note via keyboard without sticking after Escape).
  if (app === 'keep') {
    addEventListener('keydown', event => {
      if (!root.hasAttribute('data-k24')) return;
      if (event.key === 'Escape') root.removeAttribute('data-k24-keys');
      else if (/^(Tab|Arrow\w+|[jk])$/i.test(event.key)) root.setAttribute('data-k24-keys', '');
    }, true);
    addEventListener('pointerdown', () => root.removeAttribute('data-k24-keys'), true);
  }

  // Discord & YT Music SPA route listeners.
  if (app === 'discord' || app === 'ytmusic') {
    let lastPath = location.pathname;
    setInterval(() => {
      if (location.pathname === lastPath) return;
      lastPath = location.pathname;
      if (currentSettings) applyApp(currentSettings);
    }, 500);
  }
  if (app === 'ytmusic') {
    addEventListener('focus', updateYtPause);
    addEventListener('blur', updateYtPause);
    document.addEventListener('visibilitychange', updateYtPause);
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onConnect) {
      chrome.runtime.onConnect.addListener(port => {
        if (port.name !== 'm24-popup') return;
        ytPopups++;
        updateYtPause();
        port.onDisconnect.addListener(() => {
          ytPopups--;
          updateYtPause();
        });
      });
    }
  }

  // Pages print in their own colors. prefs.js does the same for the settings all themes share.
  addEventListener('beforeprint', () => {
    printing = true;
    clearAppAttrs();
  });
  addEventListener('afterprint', () => {
    printing = false;
    if (currentSettings) applyApp(currentSettings);
  });

  // prefs.js falls back to the defaults after the same time.
  setTimeout(() => { if (!currentSettings) applyApp(W24.defaults); }, 400);
  W24.follow(applyApp);
})();
