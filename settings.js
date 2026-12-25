// Shared preferences, validation, custom font stacks, deterministic per-site accents,
// full per-site theme profiles, bundled dedicated app resolution (Discord, Gmail, Keep,
// Spotify, YT Music), and root attribute/CSS-variable application for General // system24.
(() => {
  'use strict';

  const key = 'generalSystem24';
  const accents = ['cyan', 'red', 'green', 'purple', 'amber'];
  const swatches = {
    cyan: '#79c7d6',
    red: '#ff4545',
    green: '#50c878',
    purple: '#b388ff',
    amber: '#ffab40'
  };
  const styles = ['hud', 'classic'];
  const modes = ['smart', 'overlay', 'filter'];

  const fontPresets = {
    system24: '"Cascadia Mono", "DM Mono", "JetBrains Mono", Consolas, "Liberation Mono", monospace',
    jetbrains: '"JetBrains Mono", "Cascadia Mono", Consolas, monospace',
    fira: '"Fira Code", "Cascadia Mono", Consolas, monospace',
    cascadia: '"Cascadia Mono", Consolas, monospace',
    consolas: 'Consolas, "Courier New", monospace',
    ibm: '"IBM Plex Mono", "Cascadia Mono", Consolas, monospace',
    ubuntu: '"Ubuntu Mono", "DejaVu Sans Mono", monospace',
    courier: '"Courier New", Courier, monospace',
    sans: '"Segoe UI", Inter, system-ui, -apple-system, sans-serif',
    serif: 'Georgia, Cambria, "Times New Roman", serif',
    custom: ''
  };
  const fontPresetKeys = Object.keys(fontPresets);

  // Built-in hand-crafted dedicated system24 themes bundled directly inside this extension.
  const bundledApps = {
    'discord.com': 'discord',
    'mail.google.com': 'gmail',
    'keep.google.com': 'keep',
    'open.spotify.com': 'spotify',
    'music.youtube.com': 'ytmusic'
  };
  const bundledAppLabels = {
    discord: 'Discord // system24',
    gmail: 'Gmail // system24',
    keep: 'Keep // system24',
    spotify: 'Spotify // system24',
    ytmusic: 'YT Music // system24'
  };
  const appDefaults = {
    discord: { horizontal: true, labels: true, glow: false },
    gmail: { darkMail: true },
    keep: { titles: true },
    spotify: {
      transparentCards: true,
      transparentHeaders: true,
      bannerPhotos: true,
      cardBorders: false,
      sectionBorders: true,
      panelBorders: true,
      panelLabels: true,
      borderHover: true,
      glow: false
    },
    ytmusic: { shelfLegends: true, glow: false, mediaFill: false, mediaHideDelay: 2 }
  };

  // Sites that are already natively system24 HUD (skipped unless explicitly forced on).
  const dedicatedHosts = ['shadowgrey000.vercel.app'];

  // Root attributes set by standalone sibling system24 extensions.
  const siblingAttrs = [
    'data-g24',
    'data-d24',
    'data-s24',
    'data-m24',
    'data-k24',
    'data-k24-style',
    'data-k24-accent',
    'data-n24'
  ];

  // Subframes that should never be altered (payment, CAPTCHA, auth widgets).
  const blockedFramePattern = /(^|\.)(stripe\.com|paypal\.com|braintreegateway\.com|adyen\.com|hcaptcha\.com|recaptcha\.net|challenges\.cloudflare\.com|arkoselabs\.com|funcaptcha\.com)$/i;
  const blockedFramePath = /\/recaptcha\/|\/turnstile\/|\/hcaptcha/i;

  // High-accuracy integer ranges (step 1 everywhere for exact fine-grained tuning).
  const ranges = {
    transparency: { min: 0, max: 100, value: 22, unit: '%' },
    lightBrightness: { min: 0, max: 150, value: 75, unit: '%' },
    lightSpeed: { min: 5, max: 400, value: 100, unit: '%' },
    gridIntensity: { min: 0, max: 100, value: 100, unit: '%' },
    panelGlow: { min: 0, max: 100, value: 20, unit: '%' },
    beamCount: { min: 0, max: 24, value: 11, unit: '' },
    particleCount: { min: 0, max: 80, value: 32, unit: '' },
    trailLength: { min: 0, max: 45, value: 26, unit: '' },
    fontScale: { min: 80, max: 130, value: 100, unit: '%' },
    borderWidth: { min: 0, max: 4, value: 1, unit: 'px' },
    borderRadius: { min: 0, max: 16, value: 0, unit: 'px' },
    surfaceTone: { min: 0, max: 100, value: 50, unit: '%' },
    mediaBrightness: { min: 50, max: 100, value: 100, unit: '%' },
    mediaGlowStrength: { min: 10, max: 150, value: 65, unit: '%' }
  };

  const themeBoolKeys = [
    'saveResources', 'motion', 'unfocused', 'cursor', 'clickRipple',
    'monospace', 'square', 'brackets', 'linkGlow', 'mediaGlow', 'mediaBorder', 'textGlow'
  ];
  const themeKeys = [
    'style', 'mode', 'accent', 'lightColor', 'fontPreset', 'customFont',
    ...Object.keys(ranges),
    ...themeBoolKeys
  ];

  const defaults = {
    enabled: true,
    autoVaryAccent: false,
    useBundledThemes: true,
    style: 'hud',
    mode: 'smart',
    accent: 'cyan',
    lightColor: '',
    fontPreset: 'system24',
    customFont: '',
    transparency: ranges.transparency.value,
    lightBrightness: ranges.lightBrightness.value,
    lightSpeed: ranges.lightSpeed.value,
    gridIntensity: ranges.gridIntensity.value,
    panelGlow: ranges.panelGlow.value,
    beamCount: ranges.beamCount.value,
    particleCount: ranges.particleCount.value,
    trailLength: ranges.trailLength.value,
    fontScale: ranges.fontScale.value,
    borderWidth: ranges.borderWidth.value,
    borderRadius: ranges.borderRadius.value,
    surfaceTone: ranges.surfaceTone.value,
    mediaBrightness: ranges.mediaBrightness.value,
    mediaGlowStrength: ranges.mediaGlowStrength.value,
    motion: true,
    unfocused: false,
    cursor: true,
    clickRipple: true,
    saveResources: false,
    monospace: true,
    square: true,
    brackets: true,
    linkGlow: true,
    mediaGlow: false,
    mediaBorder: false,
    textGlow: false,
    siteProfiles: true,
    autoYield: true,
    appOptions: {
      discord: { ...appDefaults.discord },
      gmail: { ...appDefaults.gmail },
      keep: { ...appDefaults.keep },
      spotify: { ...appDefaults.spotify },
      ytmusic: { ...appDefaults.ytmusic }
    },
    siteRules: {}
  };

  const isHex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
  const hex = value => Object.hasOwn(swatches, value) ? swatches[value] : (isHex(value) ? value.toLowerCase() : swatches.cyan);
  const normalizeColor = (value, fallback) =>
    Object.hasOwn(swatches, value) ? value : isHex(value) ? value.toLowerCase() : fallback;

  const GENERIC_FAMILIES = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-sans-serif', 'ui-serif', 'ui-monospace']);

  function sanitizeCustomFont(raw) {
    if (typeof raw !== 'string') return '';
    return raw.replace(/[;{}<>\\"\r\n]/g, '').trim().slice(0, 80);
  }

  function resolveFontStack(preset, customFont) {
    const keyName = fontPresetKeys.includes(preset) ? preset : 'system24';
    if (keyName !== 'custom') return fontPresets[keyName];
    const clean = sanitizeCustomFont(customFont);
    if (!clean) return fontPresets.system24;
    const parts = clean
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
      .map(name => GENERIC_FAMILIES.has(name.toLowerCase()) ? name.toLowerCase() : `"${name}"`);
    if (!parts.length) return fontPresets.system24;
    return `${parts.join(', ')}, "Cascadia Mono", Consolas, monospace`;
  }

  function clamp(name, value) {
    const spec = ranges[name];
    if (value === '' || value === null || value === undefined) return spec.value;
    const num = Number(value);
    return Number.isFinite(num) ? Math.max(spec.min, Math.min(spec.max, Math.round(num))) : spec.value;
  }

  function normalizeHost(raw) {
    if (typeof raw !== 'string') return '';
    const host = raw.trim().toLowerCase().replace(/^www\./, '');
    return /^[a-z0-9.-]+$/.test(host) ? host : '';
  }

  function detectBundledApp(rawHost) {
    const host = normalizeHost(rawHost);
    return Object.hasOwn(bundledApps, host) ? bundledApps[host] : '';
  }

  // Deterministic per-host preset accent (FNV-1a hash) so each uncustomized domain gets a consistent distinct color.
  function autoAccentForHost(rawHost) {
    const host = normalizeHost(rawHost);
    if (!host) return defaults.accent;
    let hash = 2166136261;
    for (let i = 0; i < host.length; i++) {
      hash ^= host.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return accents[(hash >>> 0) % accents.length];
  }

  function normalizeAppOptions(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const d = src.discord && typeof src.discord === 'object' ? src.discord : {};
    const g = src.gmail && typeof src.gmail === 'object' ? src.gmail : {};
    const k = src.keep && typeof src.keep === 'object' ? src.keep : {};
    const s = src.spotify && typeof src.spotify === 'object' ? src.spotify : {};
    const y = src.ytmusic && typeof src.ytmusic === 'object' ? src.ytmusic : {};
    const delay = Number(y.mediaHideDelay);
    return {
      discord: {
        horizontal: d.horizontal !== false,
        labels: d.labels !== false,
        glow: d.glow === true
      },
      gmail: {
        darkMail: g.darkMail !== false
      },
      keep: {
        titles: k.titles !== false
      },
      spotify: {
        transparentCards: s.transparentCards !== false,
        transparentHeaders: s.transparentHeaders !== false,
        bannerPhotos: s.bannerPhotos !== false,
        cardBorders: s.cardBorders === true,
        sectionBorders: s.sectionBorders !== false,
        panelBorders: s.panelBorders !== false,
        panelLabels: s.panelLabels !== false,
        borderHover: s.borderHover !== false,
        glow: s.glow === true
      },
      ytmusic: {
        shelfLegends: y.shelfLegends !== false,
        glow: y.glow === true,
        mediaFill: y.mediaFill === true,
        mediaHideDelay: Number.isFinite(delay) ? Math.max(1, Math.min(6, Math.round(delay))) : 2
      }
    };
  }

  function extractTheme(source) {
    const src = source && typeof source === 'object' ? source : defaults;
    const out = {
      style: styles.includes(src.style) ? src.style : defaults.style,
      mode: modes.includes(src.mode) ? src.mode : defaults.mode,
      accent: normalizeColor(src.accent, defaults.accent),
      lightColor: normalizeColor(src.lightColor, ''),
      fontPreset: fontPresetKeys.includes(src.fontPreset) ? src.fontPreset : defaults.fontPreset,
      customFont: sanitizeCustomFont(src.customFont)
    };
    for (const name of Object.keys(ranges)) {
      out[name] = clamp(name, src[name]);
    }
    for (const flag of themeBoolKeys) {
      out[flag] = typeof src[flag] === 'boolean' ? src[flag] : defaults[flag];
    }
    return out;
  }

  function hasThemeFields(rule) {
    if (!rule || typeof rule !== 'object') return false;
    return themeKeys.some(k => Object.hasOwn(rule, k));
  }

  function normalizeSiteRule(rule) {
    if (!rule || typeof rule !== 'object') return null;
    const out = {};
    if (typeof rule.enabled === 'boolean') out.enabled = rule.enabled;
    if (rule.engine === 'bundled' || rule.engine === 'universal') out.engine = rule.engine;

    if (styles.includes(rule.style)) out.style = rule.style;
    if (modes.includes(rule.mode)) out.mode = rule.mode;
    const cleanAccent = normalizeColor(rule.accent, '');
    if (cleanAccent) out.accent = cleanAccent;
    if (rule.lightColor === '') {
      out.lightColor = '';
    } else {
      const cleanLight = normalizeColor(rule.lightColor, '');
      if (cleanLight) out.lightColor = cleanLight;
    }
    if (fontPresetKeys.includes(rule.fontPreset)) out.fontPreset = rule.fontPreset;
    if (typeof rule.customFont === 'string') out.customFont = sanitizeCustomFont(rule.customFont);

    for (const name of Object.keys(ranges)) {
      if (rule[name] !== undefined && rule[name] !== null && rule[name] !== '') {
        const num = Number(rule[name]);
        if (Number.isFinite(num)) out[name] = clamp(name, num);
      }
    }
    for (const flag of themeBoolKeys) {
      if (typeof rule[flag] === 'boolean') out[flag] = rule[flag];
    }

    const hasCustomTheme = hasThemeFields(out);
    if (typeof rule.custom === 'boolean') {
      if (rule.custom || hasCustomTheme) out.custom = rule.custom;
    } else if (hasCustomTheme) {
      out.custom = true;
    }

    return Object.keys(out).length ? out : null;
  }

  function normalize(input) {
    const saved = input && typeof input === 'object' ? input : {};
    const autoVary = typeof saved.autoVaryAccent === 'boolean'
      ? saved.autoVaryAccent
      : saved.accentMode === 'auto';

    const result = {
      enabled: saved.enabled !== false,
      autoVaryAccent: autoVary,
      useBundledThemes: saved.useBundledThemes !== false,
      style: styles.includes(saved.style) ? saved.style : defaults.style,
      mode: modes.includes(saved.mode) ? saved.mode : defaults.mode,
      accent: normalizeColor(saved.accent, defaults.accent),
      lightColor: normalizeColor(saved.lightColor, ''),
      fontPreset: fontPresetKeys.includes(saved.fontPreset) ? saved.fontPreset : defaults.fontPreset,
      customFont: sanitizeCustomFont(saved.customFont),
      motion: saved.motion !== false,
      unfocused: saved.unfocused === true,
      cursor: saved.cursor !== false,
      clickRipple: saved.clickRipple !== false,
      saveResources: saved.saveResources === true,
      monospace: saved.monospace !== false,
      square: saved.square !== false,
      brackets: saved.brackets !== false,
      linkGlow: saved.linkGlow !== false,
      mediaGlow: saved.mediaGlow === true,
      mediaBorder: saved.mediaBorder === true,
      textGlow: saved.textGlow === true,
      siteProfiles: saved.siteProfiles !== false,
      autoYield: saved.autoYield !== false,
      appOptions: normalizeAppOptions(saved.appOptions),
      siteRules: {}
    };

    for (const name of Object.keys(ranges)) {
      result[name] = clamp(name, saved[name]);
    }

    if (saved.siteRules && typeof saved.siteRules === 'object') {
      const entries = Object.entries(saved.siteRules).slice(0, 500);
      for (const [rawHost, rawRule] of entries) {
        const host = normalizeHost(rawHost);
        const clean = host ? normalizeSiteRule(rawRule) : null;
        if (host && clean) result.siteRules[host] = clean;
      }
    }
    return result;
  }

  function isDedicatedHost(host) {
    const clean = normalizeHost(host);
    return dedicatedHosts.includes(clean);
  }

  function isBlockedFrame(hostname, pathname, isTop) {
    if (isTop) return false;
    const host = (hostname || '').toLowerCase();
    return blockedFramePattern.test(host) || blockedFramePath.test(pathname || '');
  }

  function detectSiteProfile(host) {
    const clean = normalizeHost(host);
    if (clean === 'github.com' || clean.endsWith('.github.com')) return 'github';
    if (clean === 'google.com' || /^google\.[a-z.]{2,6}$/.test(clean)) return 'google';
    if (clean === 'youtube.com' || clean === 'm.youtube.com') return 'youtube';
    if (clean.endsWith('.wikipedia.org') || clean === 'wikipedia.org') return 'wikipedia';
    if (clean === 'reddit.com' || clean === 'old.reddit.com' || clean === 'sh.reddit.com') return 'reddit';
    if (clean === 'stackoverflow.com' || clean.endsWith('.stackexchange.com') || clean === 'superuser.com' || clean === 'serverfault.com') return 'stack';
    if (clean === 'developer.mozilla.org') return 'mdn';
    if (clean === 'news.ycombinator.com') return 'hn';
    return '';
  }

  // Maps surfaceTone (0..100, default 50) to RGB greyscale values for bg, panel, raised.
  function surfacePalette(tone) {
    const t = Math.max(0, Math.min(100, Number(tone) || 0)) / 100;
    const bgV = Math.round(t * 24);
    const panelV = Math.round(8 + t * 24);
    const raisedV = Math.round(16 + t * 24);
    const hexByte = n => n.toString(16).padStart(2, '0');
    const gray = n => '#' + hexByte(n).repeat(3);
    return {
      bg: gray(bgV),
      bgRgb: `${bgV} ${bgV} ${bgV}`,
      panel: gray(panelV),
      panelRgb: `${panelV} ${panelV} ${panelV}`,
      raised: gray(raisedV),
      raisedRgb: `${raisedV} ${raisedV} ${raisedV}`
    };
  }

  function resolve(settings, hostname, opts) {
    const options = opts || {};
    const host = normalizeHost(hostname);
    const rule = host && settings.siteRules ? settings.siteRules[host] : null;
    const customActive = Boolean(rule && rule.custom === true);
    const hasSavedCustom = Boolean(rule && hasThemeFields(rule));
    const bundledApp = detectBundledApp(host);
    const useBundled = Boolean(
      bundledApp &&
      settings.useBundledThemes &&
      !(rule && rule.engine === 'universal')
    );

    const effective = {
      ...settings,
      host,
      profile: settings.siteProfiles ? detectSiteProfile(host) : '',
      bundledApp,
      useBundled
    };

    let accentSource = 'global';
    if (customActive) {
      for (const k of themeKeys) {
        if (Object.hasOwn(rule, k)) effective[k] = rule[k];
      }
      if (rule.accent) {
        accentSource = 'site';
      } else if (settings.autoVaryAccent && host) {
        effective.accent = autoAccentForHost(host);
        accentSource = 'auto';
      }
    } else if (settings.autoVaryAccent && host) {
      effective.accent = autoAccentForHost(host);
      accentSource = 'auto';
    }

    effective.accentSource = accentSource;
    effective.themeSource = customActive ? 'site' : 'general';
    effective.fontStack = resolveFontStack(effective.fontPreset, effective.customFont);

    const meta = { effective, rule, customActive, hasSavedCustom, bundledApp, useBundled };
    if (!settings.enabled) {
      return { active: false, reason: 'global-off', ...meta };
    }
    if (options.hasSibling && settings.autoYield) {
      return { active: false, reason: 'sibling', ...meta };
    }
    if (rule && rule.enabled === false) {
      return { active: false, reason: 'site-off', ...meta };
    }
    if (settings.autoYield && isDedicatedHost(host) && !(rule && rule.enabled === true)) {
      return { active: false, reason: 'dedicated', ...meta };
    }
    if (useBundled) {
      return { active: true, reason: 'bundled', ...meta };
    }
    return { active: true, reason: 'active', ...meta };
  }

  const MANAGED_ATTRS = [
    'data-w24-style', 'data-w24-mode', 'data-w24-accent', 'data-w24-motion',
    'data-w24-unfocused', 'data-w24-cursor', 'data-w24-ripple', 'data-w24-saver',
    'data-w24-mono', 'data-w24-square', 'data-w24-brackets',
    'data-w24-link-glow', 'data-w24-media-glow', 'data-w24-media-border', 'data-w24-text-glow',
    'data-w24-media-dim', 'data-w24-font-scaled', 'data-w24-tone',
    'data-w24-site', 'data-w24-frame', 'data-w24-base'
  ];

  const MANAGED_PROPS = [
    '--w24-custom', '--w24-font', '--w24-light-color', '--w24-light-brightness',
    '--w24-light-brightness-num', '--w24-light-speed', '--w24-light-speed-num',
    '--w24-panel-alpha', '--w24-grid-opacity', '--w24-panel-glow', '--w24-panel-glow-num',
    '--w24-beam-count', '--w24-particle-count', '--w24-trail-length',
    '--w24-font-scale', '--w24-font-scale-num', '--w24-border-width', '--w24-radius',
    '--w24-media-brightness', '--w24-media-glow-px', '--w24-media-glow-px2',
    '--w24-media-glow-a', '--w24-media-glow-b', '--w24-media-glow-ha', '--w24-media-glow-hb',
    '--w24-bg', '--w24-bg-rgb', '--w24-panel', '--w24-panel-rgb',
    '--w24-raised', '--w24-raised-rgb', '--w24-pointer'
  ];

  function applySharedVars(root, eff, state, saver) {
    const palette = surfacePalette(eff.surfaceTone);
    const customAccent = isHex(eff.accent);
    if (customAccent) root.style.setProperty('--w24-custom', eff.accent);
    else root.style.removeProperty('--w24-custom');

    const siteForcedLight = Boolean(state && state.customActive && state.rule && Object.hasOwn(state.rule, 'lightColor'));
    const effectiveLightColor = (eff.accentSource !== 'global' && !siteForcedLight) ? '' : eff.lightColor;
    if (effectiveLightColor) root.style.setProperty('--w24-light-color', hex(effectiveLightColor));
    else root.style.removeProperty('--w24-light-color');

    root.style.setProperty('--w24-font', eff.fontStack || fontPresets.system24);
    root.style.setProperty('--w24-bg', palette.bg);
    root.style.setProperty('--w24-bg-rgb', palette.bgRgb);
    root.style.setProperty('--w24-panel', palette.panel);
    root.style.setProperty('--w24-panel-rgb', palette.panelRgb);
    root.style.setProperty('--w24-raised', palette.raised);
    root.style.setProperty('--w24-raised-rgb', palette.raisedRgb);

    root.style.setProperty('--w24-panel-alpha', (100 - eff.transparency) + '%');
    root.style.setProperty('--w24-light-brightness', eff.lightBrightness + '%');
    root.style.setProperty('--w24-light-brightness-num', String(eff.lightBrightness));
    root.style.setProperty('--w24-light-speed', eff.lightSpeed + '%');
    root.style.setProperty('--w24-light-speed-num', String(eff.lightSpeed));
    root.style.setProperty('--w24-grid-opacity', (eff.gridIntensity / 100).toFixed(2));
    root.style.setProperty('--w24-panel-glow', saver ? '0%' : eff.panelGlow + '%');
    root.style.setProperty('--w24-panel-glow-num', saver ? '0' : String(eff.panelGlow));
    root.style.setProperty('--w24-beam-count', String(eff.beamCount));
    root.style.setProperty('--w24-particle-count', String(eff.particleCount));
    root.style.setProperty('--w24-trail-length', String(eff.trailLength));
    root.style.setProperty('--w24-font-scale', eff.fontScale + '%');
    root.style.setProperty('--w24-font-scale-num', (eff.fontScale / 100).toFixed(2));
    root.style.setProperty('--w24-border-width', eff.borderWidth + 'px');
    root.style.setProperty('--w24-radius', eff.borderRadius + 'px');
    root.style.setProperty('--w24-media-brightness', (eff.mediaBrightness / 100).toFixed(2));

    const gs = Math.max(0.15, eff.mediaGlowStrength / 65);
    root.style.setProperty('--w24-media-glow-px', Math.round(14 * gs) + 'px');
    root.style.setProperty('--w24-media-glow-px2', Math.round(28 * gs) + 'px');
    root.style.setProperty('--w24-media-glow-a', Math.min(95, Math.round(48 * gs)) + '%');
    root.style.setProperty('--w24-media-glow-b', Math.min(70, Math.round(24 * gs)) + '%');
    root.style.setProperty('--w24-media-glow-ha', Math.min(100, Math.round(74 * gs)) + '%');
    root.style.setProperty('--w24-media-glow-hb', Math.min(85, Math.round(38 * gs)) + '%');
  }

  function apply(root, state, isTop) {
    const top = isTop !== false;
    const active = Boolean(state && state.active);
    const eff = (state && state.effective) || defaults;
    const bundledOwned = Boolean(active && state && state.useBundled);

    // When a built-in dedicated theme owns this host, keep universal data-w24 OFF
    // while still supplying the shared CSS vars and switches its theme and themes/bridge.css follow.
    const universalActive = active && !bundledOwned;
    root.toggleAttribute('data-w24', universalActive);

    if (!active) {
      for (const attr of MANAGED_ATTRS) root.removeAttribute(attr);
      for (const prop of MANAGED_PROPS) root.style.removeProperty(prop);
      return;
    }

    const saver = Boolean(eff.saveResources);
    applySharedVars(root, eff, state, saver);

    if (bundledOwned) {
      for (const attr of MANAGED_ATTRS) root.removeAttribute(attr);
      root.toggleAttribute('data-w24-mono', eff.monospace);
      root.toggleAttribute('data-w24-link-glow', eff.linkGlow && !saver);
      root.toggleAttribute('data-w24-media-glow', eff.mediaGlow && !saver);
      root.toggleAttribute('data-w24-media-border', eff.mediaBorder);
      root.toggleAttribute('data-w24-media-dim', eff.mediaBrightness < 100);
      root.toggleAttribute('data-w24-text-glow', eff.textGlow && !saver);
      root.toggleAttribute('data-w24-ripple', eff.clickRipple && !saver);
      root.toggleAttribute('data-w24-square', eff.square);
      root.toggleAttribute('data-w24-brackets', eff.brackets);
      root.toggleAttribute('data-w24-font-scaled', eff.fontScale !== 100);
      // Each theme keeps its own greys until Darkness is moved off its default.
      root.toggleAttribute('data-w24-tone', eff.surfaceTone !== ranges.surfaceTone.value);
      return;
    }

    const customAccent = isHex(eff.accent);
    root.setAttribute('data-w24-style', eff.style);
    root.setAttribute('data-w24-mode', eff.mode);
    root.setAttribute('data-w24-accent', customAccent ? 'custom' : eff.accent);
    root.toggleAttribute('data-w24-motion', eff.style === 'hud' && eff.motion && !saver && top);
    root.toggleAttribute('data-w24-unfocused', eff.unfocused);
    root.toggleAttribute('data-w24-cursor', eff.style === 'hud' && eff.cursor && !saver && top);
    root.toggleAttribute('data-w24-ripple', eff.clickRipple && !saver);
    root.toggleAttribute('data-w24-saver', saver);
    root.toggleAttribute('data-w24-mono', eff.monospace);
    root.toggleAttribute('data-w24-square', eff.square);
    root.toggleAttribute('data-w24-brackets', eff.brackets && top);
    root.toggleAttribute('data-w24-link-glow', eff.linkGlow && !saver);
    root.toggleAttribute('data-w24-media-glow', eff.mediaGlow && !saver);
    root.toggleAttribute('data-w24-media-border', eff.mediaBorder);
    root.toggleAttribute('data-w24-text-glow', eff.textGlow && !saver);
    root.toggleAttribute('data-w24-media-dim', eff.mediaBrightness < 100);
    root.toggleAttribute('data-w24-font-scaled', eff.fontScale !== 100);
    root.toggleAttribute('data-w24-frame', !top);

    if (eff.profile) root.setAttribute('data-w24-site', eff.profile);
    else root.removeAttribute('data-w24-site');
  }

  globalThis.W24 = {
    key,
    accents,
    swatches,
    styles,
    modes,
    fontPresets,
    fontPresetKeys,
    bundledApps,
    bundledAppLabels,
    appDefaults,
    ranges,
    themeBoolKeys,
    themeKeys,
    dedicatedHosts,
    siblingAttrs,
    defaults,
    isHex,
    hex,
    sanitizeCustomFont,
    resolveFontStack,
    normalizeHost,
    detectBundledApp,
    autoAccentForHost,
    surfacePalette,
    normalizeAppOptions,
    extractTheme,
    hasThemeFields,
    normalizeSiteRule,
    normalize,
    isDedicatedHost,
    isBlockedFrame,
    detectSiteProfile,
    resolve,
    apply
  };
})();
