// Shared preferences, validation, custom font stacks, deterministic per-site accents,
// full per-site theme profiles, schedules, bundled dedicated app resolution (Discord, Gmail, Keep,
// Spotify, YT Music), and root attribute/CSS-variable application for Universal // system24.
(() => {
  'use strict';

  const key = 'universalSystem24';
  // Where settings were kept while the extension was called General (up to 1.6.0).
  const oldKey = 'generalSystem24';
  const accents = ['cyan', 'red', 'green', 'purple', 'amber'];
  const swatches = {
    cyan: '#79c7d6',
    red: '#ff4545',
    green: '#50c878',
    purple: '#b388ff',
    amber: '#ffab40'
  };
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
  // Settings that only one dedicated theme has. A true/false one puts data-w24-app-<name> on <html>
  // while it is on, a list puts its choice there, and a number sets the CSS property in `css`.
  const appFields = {
    discord: {
      horizontal: true, labels: true, glow: false,
      spacing: { min: 0, max: 32, value: 12, unit: 'px', css: '--d24-spacing' },
      serverIcon: { min: 24, max: 64, value: 40, unit: 'px', css: '--d24-server-icon' },
      messageGap: { min: 0, max: 48, value: 17, unit: 'px', css: '--d24-message-gap' },
      divider: { min: 0, max: 8, value: 4, unit: 'px', css: '--d24-divider' },
      topTitle: { value: 'off', options: { off: 'Centered', left: 'Left', hide: 'Hidden' } },
      loader: { value: 'off', options: { off: 'Discord', system24: 'system24 text', cats: 'Cats' } },
      smallUserPanel: false, asciiTitles: false, roundAvatars: false, hideDecorations: false,
      hideMembers: false, hideActiveNow: false, hideShops: false, hideTyping: false
    },
    gmail: {
      darkMail: true, tabBrackets: true, titleCursor: true, stripes: false,
      rowPadding: { min: 0, max: 14, value: 0, unit: 'px', css: '--g24-row-padding' },
      unreadBar: { min: 0, max: 10, value: 2, unit: 'px', css: '--g24-unread-bar' },
      readOpacity: { min: 30, max: 100, value: 100, unit: '%', css: '--g24-read-opacity' },
      subjectSize: { min: 14, max: 36, value: 20, unit: 'px', css: '--g24-subject-size' },
      hideSnippets: false, hideChips: false, hideTabs: false, hideSidePanel: false, hideFooter: false
    },
    keep: {
      titles: true, titleHover: true, untitledMark: true, hoverFill: true,
      titleAlign: { value: 'center', options: { center: 'Centered', top: 'Top', left: 'Left' } },
      titleSize: { min: 11, max: 26, value: 15, unit: 'px', css: '--k24-title-size' },
      titleBlur: { min: 0, max: 20, value: 7, unit: 'px', css: '--k24-title-blur' },
      titleCover: { min: 0, max: 100, value: 55, unit: '%', css: '--k24-title-cover' },
      noteTint: { min: 0, max: 100, value: 100, unit: '%', css: '--k24-tint-strength' },
      noteArt: { min: 0, max: 60, value: 12, unit: '%', css: '--k24-art-opacity' }
    },
    spotify: {
      transparentCards: true, transparentHeaders: true, bannerPhotos: true, cardBorders: false,
      sectionBorders: true, panelBorders: true, panelLabels: true, borderHover: true, glow: false,
      hoverText: true, roundPlay: false, roundArtists: false, hideInstall: false, hideFooter: false,
      mediaSource: { value: 'video', options: { video: 'Video when there is one', cover: 'Cover' } }, mediaFit: false,
      spacing: { min: 0, max: 32, value: 16, unit: 'px', css: '--s24-spacing' },
      sectionWidth: { min: 50, max: 100, value: 100, unit: '%', css: '--s24-section-width' },
      sectionGap: { min: 0, max: 64, value: 24, unit: 'px', css: '--s24-section-gap' },
      sectionPadding: { min: 0, max: 32, value: 12, unit: 'px', css: '--s24-section-padding' },
      playerPadding: { min: 0, max: 28, value: 12, unit: 'px', css: '--s24-player-padding' },
      progressHeight: { min: 2, max: 14, value: 4, unit: 'px', css: '--s24-progress-height' },
      bannerShade: { min: 0, max: 100, value: 55, unit: '%', css: '--s24-banner-shade' },
      lyricsSize: { min: 50, max: 160, value: 100, unit: '%', css: '--s24-lyrics-size' }
    },
    ytmusic: {
      shelfLegends: true, glow: false, mediaFill: false,
      mediaHideDelay: { min: 1, max: 6, value: 2, unit: 's', css: '--m24-media-hide-delay', bare: true },
      contentWidth: { min: 800, max: 2600, value: 1600, unit: 'px', css: '--m24-content-width' },
      spacing: { min: 0, max: 48, value: 20, unit: 'px', css: '--m24-spacing' },
      headingSize: { min: 12, max: 36, value: 18, unit: 'px' },
      glowSize: { min: 0, max: 40, value: 12, unit: 'px', css: '--m24-glow-size' },
      queueWidth: { min: 300, max: 900, value: 520, unit: 'px', css: '--m24-queue-width' },
      queueHeight: { min: 40, max: 95, value: 85, unit: 'dvh', css: '--m24-queue-height' },
      bottomGap: { min: 0, max: 64, value: 24, unit: 'px', css: '--m24-bottom-gap' },
      libraryColumns: { min: 2, max: 14, value: 9, unit: '', css: '--m24-library-columns' },
      libraryGap: { min: 0, max: 48, value: 18, unit: 'px', css: '--m24-library-gap' },
      libraryTop: { min: 0, max: 64, value: 16, unit: 'px', css: '--m24-library-top' },
      rails: true, sparks: true, pointerBox: true, roundArtists: false, hideChips: false
    }
  };
  const fallback = spec => (typeof spec === 'boolean' ? spec : spec.value);
  const defaultsOf = fields => Object.fromEntries(Object.entries(fields).map(([name, spec]) => [name, fallback(spec)]));
  const appDefaults = Object.fromEntries(Object.entries(appFields).map(([app, fields]) => [app, defaultsOf(fields)]));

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

  // === Theme settings, each of them also available per site ===
  // `css` is the property a setting drives and `attr` the attribute it puts on <html>, both only while
  // the setting is off its default, so a page at the defaults carries neither. `only` lists the themes a
  // setting works in; without it, that is all of them. `as` turns the number into its CSS value.
  const U = 'universal', D = 'discord', G = 'gmail', K = 'keep', S = 'spotify', M = 'ytmusic';
  const ratio = v => String(v / 100);
  const px = v => v + 'px';

  // Whole-number ranges, one step everywhere for exact tuning.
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
    mediaGlowStrength: { min: 10, max: 150, value: 65, unit: '%' },
    surfaceTint: { min: 0, max: 100, value: 60, unit: '%' },
    bracketSize: { min: 4, max: 48, value: 14, unit: 'px', css: '--w24-bracket', as: px, only: [U, G, K, S, D] },
    bracketWidth: { min: 1, max: 6, value: 2, unit: 'px', css: '--w24-bracket-w', as: px, only: [U, G, K, S, D] },
    wallpaperBlur: { min: 0, max: 24, value: 0, unit: 'px', css: '--w24-wall-blur', as: px, attr: 'data-w24-wall-blur' },
    vignette: { min: 0, max: 160, value: 100, unit: '%', css: '--w24-vignette', as: ratio },
    scanlines: { min: 0, max: 800, value: 100, unit: '%', css: '--w24-scanlines', as: ratio },
    ambientGlow: { min: 0, max: 400, value: 100, unit: '%', css: '--w24-ambient', as: ratio },
    beamLength: { min: 20, max: 400, value: 100, unit: '%', css: '--w24-beam-length', as: ratio },
    beamThickness: { min: 50, max: 500, value: 100, unit: '%', css: '--w24-beam-width', as: ratio },
    particleSize: { min: 50, max: 500, value: 100, unit: '%', css: '--w24-particle-size', as: ratio },
    trailWidth: { min: 20, max: 300, value: 100, unit: '%', css: '--w24-trail-width', as: ratio },
    trailFade: { min: 25, max: 300, value: 100, unit: '%', css: '--w24-trail-fade', as: ratio },
    rippleSize: { min: 25, max: 300, value: 100, unit: '%', css: '--w24-ripple-size', as: ratio },
    letterSpacing: { min: -5, max: 25, value: 0, unit: '%', css: '--w24-tracking', as: v => v / 100 + 'em', attr: 'data-w24-tracking', only: [U, D, K, S, M] },
    wordSpacing: { min: 0, max: 60, value: 0, unit: '%', css: '--w24-word-gap', as: v => v / 100 + 'em', attr: 'data-w24-word-gap', only: [U, D, K, S, M] },
    headingScale: { min: 60, max: 160, value: 100, unit: '%', css: '--w24-heading-scale', as: ratio, attr: 'data-w24-heading-scale', only: [U] },
    readingWidth: { min: 0, max: 140, value: 0, unit: 'ch', css: '--w24-measure', as: v => v + 'ch', attr: 'data-w24-measure', only: [U] },
    mediaSaturation: { min: 0, max: 200, value: 100, unit: '%' },
    mediaContrast: { min: 50, max: 150, value: 100, unit: '%' },
    mediaBlur: { min: 0, max: 40, value: 0, unit: 'px' },
    mediaRadius: { min: 0, max: 48, value: 0, unit: 'px', css: '--w24-media-radius', as: px, attr: 'data-w24-media-radius' },
    pageDim: { min: 0, max: 80, value: 0, unit: '%' },
    warmth: { min: 0, max: 100, value: 0, unit: '%' },
    socialColumns: { min: 2, max: 8, value: 3, unit: '', css: '--w24-social-cols', only: [U] },
    socialMinWidth: { min: 200, max: 640, value: 352, unit: 'px', css: '--w24-social-min-w', as: px, only: [U] },
    socialCardWidth: { min: 280, max: 640, value: 420, unit: 'px', css: '--w24-social-card-w', as: px, only: [U] },
    socialRows: { min: 1, max: 3, value: 1, unit: '', css: '--w24-social-rows', attr: 'data-w24-social-rows', only: [U] },
    socialReadWidth: { min: 480, max: 1600, value: 860, unit: 'px', css: '--w24-social-read-w', as: px, only: [U] },
    socialGap: { min: 0, max: 48, value: 16, unit: 'px', css: '--w24-social-gap', as: px, attr: 'data-w24-social-gap', only: [U] },
    socialPadding: { min: 0, max: 40, value: 0, unit: 'px', css: '--w24-social-pad', as: px, attr: 'data-w24-social-pad', only: [U] },
    socialZoom: { min: 60, max: 160, value: 100, unit: '%', css: '--w24-social-zoom', as: ratio, attr: 'data-w24-social-zoom', only: [U] },
    socialCardHeight: { min: 0, max: 1600, value: 0, unit: 'px', css: '--w24-social-card-h', as: v => Math.max(160, v) + 'px', attr: 'data-w24-social-card-h', only: [U] },
    socialWheelSpeed: { min: 25, max: 400, value: 100, unit: '%', css: '--w24-social-wheel', as: ratio, only: [U] }
  };

  // Pick-one settings.
  const weights = { site: 'Default', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semibold', 700: 'Bold' };
  const choices = {
    style: { value: 'hud', options: { hud: 'HUD', classic: 'Classic' } },
    mode: { value: 'smart', options: { smart: 'Smart', overlay: 'Overlay', filter: 'Filter' }, only: [U] },
    fontPreset: { value: 'system24', options: { system24: 'System24 Mono', jetbrains: 'JetBrains Mono', fira: 'Fira Code', cascadia: 'Cascadia Mono', consolas: 'Consolas', ibm: 'IBM Plex Mono', ubuntu: 'Ubuntu Mono', courier: 'Courier New', sans: 'System Sans', serif: 'Georgia Serif', custom: 'Custom font...' } },
    wallpaper: { value: 'circuit', options: { circuit: 'Circuit grid', lines: 'Plain grid', dots: 'Dots', crosses: 'Crosses', none: 'None' }, attr: 'data-w24-wallpaper', only: [U, D, G, K, S] },
    beamDirection: { value: 'both', options: { both: 'Both ways', horizontal: 'Horizontal', vertical: 'Vertical' }, css: '--w24-beam-direction' },
    particleShape: { value: 'square', options: { square: 'Squares', round: 'Dots' }, css: '--w24-particle-shape' },
    rippleShape: { value: 'square', options: { square: 'Square', round: 'Circle' }, css: '--w24-ripple-shape' },
    fpsLimit: { value: 'display', options: { display: 'Display speed', 60: '60 a second', 30: '30 a second', 15: '15 a second' }, css: '--w24-fps', only: [U, D, G, K, S] },
    fontWeight: { value: 'site', options: weights, attr: 'data-w24-weight', css: '--w24-weight', only: [U, D, K, S, M] },
    headingWeight: { value: 'site', options: weights, attr: 'data-w24-heading-weight', css: '--w24-heading-weight', only: [U, D, G, S, M] },
    headingCase: { value: 'site', options: { site: 'Default', uppercase: 'UPPERCASE', lowercase: 'lowercase', capitalize: 'Capitalized' }, attr: 'data-w24-heading-case', css: '--w24-heading-case', only: [U, D, G, S, M] },
    lineHeight: { value: 'site', options: { site: 'Default', 1.3: 'Tight', 1.5: 'Normal', 1.7: 'Relaxed', 2: 'Double' }, attr: 'data-w24-leading', css: '--w24-leading', only: [U, D] },
    underline: { value: 'site', options: { site: 'Default', always: 'Always', hover: 'On hover', never: 'Never' }, attr: 'data-w24-underline', only: [U] },
    buttonStyle: { value: 'outline', options: { outline: 'Outlined', solid: 'Solid', quiet: 'No outline' }, attr: 'data-w24-buttons', only: [U] },
    selection: { value: 'accent', options: { accent: 'Accent', soft: 'Soft accent', invert: 'White', browser: 'Browser default' }, attr: 'data-w24-selection' },
    focusRing: { value: 'thin', options: { thin: 'Thin', thick: 'Thick', glow: 'Glowing', browser: 'Browser default' }, attr: 'data-w24-focus' },
    scrollbar: { value: 'theme', options: { theme: 'Default', thin: 'Thin', none: 'Hidden' }, attr: 'data-w24-scrollbar' },
    socialLayout: { value: 'site', options: { site: 'Default', rail: 'Horizontal stream', grid: 'Multi-column grid', gallery: 'Picture wall', deck: 'Split deck' }, attr: 'data-w24-social-layout', only: [U] },
    socialCardStyle: { value: 'frame', options: { frame: 'Framed', fill: 'Filled', edge: 'Accent edge', plain: 'Plain' }, attr: 'data-w24-social-cards', only: [U] },
    socialMedia: { value: 'show', options: { show: 'Shown', dim: 'Dimmed', blur: 'Blurred', hide: 'Hidden' }, attr: 'data-w24-social-pics', only: [U] }
  };
  const styles = Object.keys(choices.style.options);
  const modes = Object.keys(choices.mode.options);

  // Colors: a preset name, #rrggbb, or for all but the accent '' for the theme's own.
  const colors = {
    accent: { value: 'cyan' },
    lightColor: { value: '' },
    surfaceColor: { value: '' },
    textColor: { value: '', css: '--w24-text-pick', attr: 'data-w24-text-color' },
    headingColor: { value: '', css: '--w24-heading-pick', attr: 'data-w24-heading-color', only: [U, D, G, S, M] },
    linkColor: { value: '', css: '--w24-link-pick', attr: 'data-w24-link-color', only: [U, D, K] },
    lineColor: { value: '', css: '--w24-line-pick', attr: 'data-w24-line-color' }
  };

  const bools = {
    saveResources: { value: false },
    motion: { value: true },
    unfocused: { value: false },
    cursor: { value: true },
    clickRipple: { value: true },
    monospace: { value: true },
    square: { value: true },
    brackets: { value: true },
    linkGlow: { value: true },
    mediaGlow: { value: false },
    mediaBorder: { value: false },
    textGlow: { value: false },
    mediaHover: { value: true, attr: 'data-w24-media-hold' },
    ligatures: { value: true, attr: 'data-w24-no-ligatures', only: [U, D, K, S, M] },
    italics: { value: true, attr: 'data-w24-no-italics', only: [U, D] },
    accentScrollbar: { value: false, attr: 'data-w24-accent-scrollbar' },
    smoothScroll: { value: false, attr: 'data-w24-smooth', only: [U] },
    stillPage: { value: false, attr: 'data-w24-still' },
    fadeBars: { value: false, attr: 'data-w24-fade-bars', only: [U] },
    tableStripes: { value: false, attr: 'data-w24-stripes', only: [U] },
    wrapCode: { value: false, attr: 'data-w24-wrap-code', only: [U, D] },
    socialCompact: { value: false, attr: 'data-w24-social-compact', only: [U] },
    socialTopNav: { value: true, attr: 'data-w24-no-social-top-nav', only: [U] },
    socialHideSidebars: { value: false, attr: 'data-w24-social-clean', only: [U] },
    socialHideMenu: { value: false, attr: 'data-w24-no-social-menu', only: [U] },
    socialHideAds: { value: false, attr: 'data-w24-no-social-ads', only: [U] },
    socialFocus: { value: false, attr: 'data-w24-social-focus', only: [U] },
    socialSnap: { value: false, attr: 'data-w24-social-snap', only: [U] },
    socialWheelScroll: { value: true, attr: 'data-w24-no-social-wheel', only: [U] }
  };

  const themeBoolKeys = Object.keys(bools);
  const themeKeys = [...Object.keys(colors), ...Object.keys(choices), 'customFont', ...Object.keys(ranges), ...themeBoolKeys];
  const themeFields = { ...colors, ...choices, ...ranges, ...bools };
  // Whether a setting does anything in the universal engine ('') or in one of the dedicated themes.
  const supports = (name, app) => !themeFields[name] || !themeFields[name].only || themeFields[name].only.includes(app || U);

  // Settings for the extension as a whole.
  const schedules = { always: 'Always', night: 'Between two hours', dark: 'While the system is dark' };
  const globals = { enabled: true, autoVaryAccent: false, useBundledThemes: true, siteProfiles: true, autoYield: true, onlyChosen: false, themeFrames: true };
  const hours = { nightFrom: 20, nightTo: 7 };

  // What "Fix an element" can do with the elements a selector finds.
  const fixActions = { keep: 'Keeps its own colors', dark: 'Made dark', clear: 'Made see-through', hide: 'Hidden' };
  const limits = { rules: 500, fixes: 100, selector: 400, css: 20000 };
  // 2: a site's own theme holds only what differs from Universal Websites. It used to be a full copy.
  const schema = 2;

  const defaults = {
    schema,
    ...globals,
    schedule: 'always',
    ...hours,
    ...defaultsOf(themeFields),
    customFont: '',
    appOptions: appDefaults,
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

  function clampTo(spec, value) {
    if (value === '' || value === null || value === undefined) return spec.value;
    const num = Number(value);
    return Number.isFinite(num) ? Math.max(spec.min, Math.min(spec.max, Math.round(num))) : spec.value;
  }
  const clamp = (name, value) => clampTo(ranges[name], value);
  const pick = (spec, value) => (Object.hasOwn(spec.options, String(value)) ? String(value) : spec.value);

  // Spreads one theme setting's saved value, or undefined when there is no usable one.
  function cleanField(name, value) {
    if (Object.hasOwn(ranges, name)) return value === undefined || value === null || value === '' || !Number.isFinite(Number(value)) ? undefined : clamp(name, value);
    if (Object.hasOwn(bools, name)) return typeof value === 'boolean' ? value : undefined;
    if (Object.hasOwn(choices, name)) return Object.hasOwn(choices[name].options, String(value)) ? String(value) : undefined;
    if (Object.hasOwn(colors, name)) return value === '' && name !== 'accent' ? '' : normalizeColor(value, undefined);
    return name === 'customFont' && typeof value === 'string' ? sanitizeCustomFont(value) : undefined;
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
    return Object.fromEntries(Object.entries(appFields).map(([app, fields]) => {
      const saved = src[app] && typeof src[app] === 'object' ? src[app] : {};
      return [app, Object.fromEntries(Object.entries(fields).map(([name, spec]) => [name,
        typeof spec === 'boolean' ? (typeof saved[name] === 'boolean' ? saved[name] : spec)
          : spec.options ? pick(spec, saved[name])
          : clampTo(spec, saved[name])]))];
    }));
  }

  function extractTheme(source) {
    const src = source && typeof source === 'object' ? source : defaults;
    return Object.fromEntries(themeKeys.map(name => [name, cleanField(name, src[name]) ?? defaults[name]]));
  }

  function hasThemeFields(rule) {
    if (!rule || typeof rule !== 'object') return false;
    return themeKeys.some(k => Object.hasOwn(rule, k));
  }

  // One entry per selector, the last one winning. Braces would let a selector end its own CSS rule.
  function normalizeFixes(raw) {
    const fixes = new Map();
    for (const fix of Array.isArray(raw) ? raw : []) {
      const selector = typeof fix?.selector === 'string' ? fix.selector.trim() : '';
      if (!selector || selector.length > limits.selector || /[{}]|\/\*/.test(selector) || !Object.hasOwn(fixActions, fix.action)) continue;
      fixes.delete(selector);
      fixes.set(selector, { selector, action: fix.action });
    }
    return [...fixes.values()].slice(-limits.fixes);
  }

  // Whether a site's value is no different from following Universal Websites. An accent still counts while
  // accents vary per site, and so does a light color, because a site's own accent replaces the shared one.
  function followsUniversal(settings, name, value) {
    if (value !== settings[name]) return false;
    return name === 'accent' ? !settings.autoVaryAccent : name === 'lightColor' ? value === '' : true;
  }

  function normalizeSiteRule(rule) {
    if (!rule || typeof rule !== 'object') return null;
    const out = {};
    if (typeof rule.enabled === 'boolean') out.enabled = rule.enabled;
    if (typeof rule.socialEnabled === 'boolean') out.socialEnabled = rule.socialEnabled;
    if (rule.engine === 'bundled' || rule.engine === 'universal') out.engine = rule.engine;
    if (rule.subdomains === true) out.subdomains = true;
    const fixes = normalizeFixes(rule.fixes);
    if (fixes.length) out.fixes = fixes;
    if (typeof rule.customCss === 'string' && rule.customCss.trim()) out.customCss = rule.customCss.slice(0, limits.css);

    for (const name of themeKeys) {
      const value = cleanField(name, rule[name]);
      if (value !== undefined) out[name] = value;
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

    const result = { schema, ...extractTheme(saved), appOptions: normalizeAppOptions(saved.appOptions), siteRules: {} };
    for (const [name, value] of Object.entries(globals)) result[name] = typeof saved[name] === 'boolean' ? saved[name] : value;
    for (const [name, value] of Object.entries(hours)) result[name] = clampTo({ min: 0, max: 23, value }, saved[name]);
    result.autoVaryAccent = autoVary;
    result.schedule = Object.hasOwn(schedules, saved.schedule) ? saved.schedule : defaults.schedule;

    if (saved.siteRules && typeof saved.siteRules === 'object') {
      const entries = Object.entries(saved.siteRules).slice(-limits.rules);
      for (const [rawHost, rawRule] of entries) {
        const host = normalizeHost(rawHost);
        let clean = host ? normalizeSiteRule(rawRule) : null;
        if (clean && saved.schema !== schema) {
          for (const name of themeKeys) if (Object.hasOwn(clean, name) && followsUniversal(result, name, clean[name])) delete clean[name];
          clean = normalizeSiteRule(clean);
        }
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

  // Feeds social.js knows, by host. Entries starting with a dot also cover subdomains. Self-hosted
  // servers that aren't listed here are recognized by their markup once the page is up.
  const socialHosts = {
    x: 'x.com twitter.com mobile.x.com mobile.twitter.com',
    reddit: 'reddit.com old.reddit.com sh.reddit.com new.reddit.com',
    bluesky: 'bsky.app deer.social blacksky.community',
    threads: 'threads.net threads.com',
    mastodon: 'mastodon.social mastodon.online mstdn.social fosstodon.org hachyderm.io infosec.exchange mas.to mastodon.world techhub.social',
    facebook: '.facebook.com',
    instagram: 'instagram.com',
    linkedin: '.linkedin.com',
    tumblr: 'tumblr.com',
    lemmy: 'lemmy.world lemmy.ml lemmy.ca lemmy.zip lemmy.dbzer0.com sh.itjust.works beehaw.org programming.dev feddit.org',
    mbin: 'fedia.io kbin.earth',
    misskey: 'misskey.io',
    truth: 'truthsocial.com',
    gab: 'gab.com',
    primal: 'primal.net',
    substack: 'substack.com',
    medium: 'medium.com',
    forem: 'dev.to',
    quora: '.quora.com',
    digg: 'digg.com',
    ninegag: '9gag.com',
    telegram: 't.me',
    vk: 'vk.com vk.ru',
    ok: 'ok.ru'
  };

  function detectSocialSite(host) {
    const clean = normalizeHost(host);
    for (const [kind, hosts] of Object.entries(socialHosts)) {
      if (hosts.split(' ').some(name => name[0] === '.' ? ('.' + clean).endsWith(name) : name === clean)) return kind;
    }
    return '';
  }

  function detectSiteProfile(host) {
    const clean = normalizeHost(host);
    if (clean === 'github.com' || clean.endsWith('.github.com')) return 'github';
    if (clean === 'google.com' || /^google\.[a-z.]{2,6}$/.test(clean)) return 'google';
    if (clean === 'youtube.com' || clean === 'm.youtube.com') return 'youtube';
    if (clean.endsWith('.wikipedia.org') || clean === 'wikipedia.org') return 'wikipedia';
    const social = detectSocialSite(clean);
    if (social) return social;
    if (clean === 'stackoverflow.com' || clean.endsWith('.stackexchange.com') || clean === 'superuser.com' || clean === 'serverfault.com') return 'stack';
    if (clean === 'developer.mozilla.org') return 'mdn';
    if (clean === 'news.ycombinator.com') return 'hn';
    return '';
  }

  // Maps surfaceTone (0..100, default 50) to greys for the background, panels, and raised parts. A
  // color tints them: its strongest channel gets lighter by at most two thirds, so they stay dark.
  function surfacePalette(tone, color, tint) {
    const t = Math.max(0, Math.min(100, Number(tone) || 0)) / 100;
    const channels = isHex(color) ? [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)) : null;
    const peak = channels ? Math.max(1, ...channels) : 1;
    const strength = channels ? Math.max(0, Math.min(100, Number(tint) || 0)) / 100 : 0;
    const shade = grey => [0, 1, 2].map(i => Math.round(grey + (channels ? grey * 1.65 * channels[i] / peak - grey : 0) * strength));
    const hexOf = rgb => '#' + rgb.map(n => n.toString(16).padStart(2, '0')).join('');
    const out = {};
    for (const [name, base] of [['bg', 0], ['panel', 8], ['raised', 16]]) {
      const rgb = shade(Math.round(base + t * 24));
      out[name] = hexOf(rgb);
      out[name + 'Rgb'] = rgb.join(' ');
    }
    return out;
  }

  // Whether the schedule has the theme on at this moment.
  function isScheduledOn(settings, now, prefersDark) {
    if (settings.schedule === 'dark') return prefersDark;
    if (settings.schedule !== 'night' || settings.nightFrom === settings.nightTo) return true;
    const hour = now.getHours();
    return settings.nightFrom < settings.nightTo
      ? hour >= settings.nightFrom && hour < settings.nightTo
      : hour >= settings.nightFrom || hour < settings.nightTo;
  }
  const systemDark = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

  // The address whose rule counts for a host: its own, or the nearest one above it that covers its subdomains.
  function ruleHostFor(settings, rawHost) {
    const host = normalizeHost(rawHost), rules = settings.siteRules || {};
    if (!host || Object.hasOwn(rules, host)) return host;
    for (const parent of parentsOf(host)) if (Object.hasOwn(rules, parent) && rules[parent].subdomains) return parent;
    return host;
  }

  // docs.example.com -> example.com. Stops before endings that many owners share, such as co.uk.
  function parentsOf(rawHost) {
    const labels = normalizeHost(rawHost).split('.'), parents = [];
    if (/^[\d.]+$/.test(labels.join('.'))) return parents;
    for (let i = 1; i <= labels.length - 2; i++) {
      const rest = labels.slice(i);
      if (rest.length === 2 && rest[1].length === 2 && /^(com?|org|net|gov|edu|ac|ne|or|go|gob|gouv)$/.test(rest[0])) break;
      parents.push(rest.join('.'));
    }
    return parents;
  }

  function resolve(settings, hostname, opts) {
    const options = opts || {};
    const host = normalizeHost(hostname);
    const ruleHost = ruleHostFor(settings, host);
    const rule = (host && settings.siteRules && settings.siteRules[ruleHost]) || null;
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
      social: rule?.socialEnabled === false ? '' : detectSocialSite(host) || (rule?.socialEnabled ? 'generic' : ''),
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
    effective.themeSource = customActive ? 'site' : 'universal';
    effective.fontStack = resolveFontStack(effective.fontPreset, effective.customFont);

    const meta = { effective, rule, ruleHost, customActive, hasSavedCustom, bundledApp, useBundled };
    if (!settings.enabled) {
      return { active: false, reason: 'global-off', ...meta };
    }
    if (!isScheduledOn(settings, options.now || new Date(), options.dark ?? Boolean(systemDark && systemDark.matches))) {
      return { active: false, reason: 'schedule', ...meta };
    }
    if (options.isTop === false && !settings.themeFrames) {
      return { active: false, reason: 'frame', ...meta };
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
    if (settings.onlyChosen && !customActive && !useBundled && !(rule && rule.enabled === true)) {
      return { active: false, reason: 'not-chosen', ...meta };
    }
    if (useBundled) {
      return { active: true, reason: 'bundled', ...meta };
    }
    return { active: true, reason: 'active', ...meta };
  }

  // Merges a change into the rule of a host. A null takes that part out, and an empty rule goes away.
  function patchRule(settings, ruleHost, patch) {
    const merged = { ...settings.siteRules[ruleHost], ...patch };
    for (const [name, value] of Object.entries(merged)) if (value === null || value === undefined) delete merged[name];
    const siteRules = { ...settings.siteRules };
    const clean = normalizeSiteRule(merged);
    if (clean) siteRules[ruleHost] = clean;
    else delete siteRules[ruleHost];
    return { ...settings, siteRules };
  }

  // "Theme this site". A site is only marked as on when it would otherwise be skipped.
  function setSiteEnabled(settings, host, want) {
    const ruleHost = ruleHostFor(settings, host);
    const skipped = settings.onlyChosen || isDedicatedHost(host);
    return patchRule(settings, ruleHost, { enabled: want ? (skipped ? true : null) : false });
  }

  const MANAGED_ATTRS = [
    'data-w24-style', 'data-w24-mode', 'data-w24-accent', 'data-w24-motion',
    'data-w24-unfocused', 'data-w24-cursor', 'data-w24-ripple', 'data-w24-saver',
    'data-w24-mono', 'data-w24-square', 'data-w24-brackets',
    'data-w24-link-glow', 'data-w24-media-glow', 'data-w24-media-border', 'data-w24-text-glow',
    'data-w24-media-dim', 'data-w24-font-scaled', 'data-w24-tone',
    'data-w24-site', 'data-w24-social', 'data-w24-social-view', 'data-w24-no-social', 'data-w24-frame', 'data-w24-base', 'data-w24-veil',
    ...Object.values(themeFields).filter(spec => spec.attr).map(spec => spec.attr)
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
    '--w24-raised', '--w24-raised-rgb', '--w24-pointer', '--w24-media-filter', '--w24-veil',
    ...Object.values(themeFields).filter(spec => spec.css).map(spec => spec.css)
  ];

  // The settings that say in the tables above what they drive.
  function applyFields(root, eff, app) {
    for (const [name, spec] of Object.entries(themeFields)) {
      if (!spec.css && !spec.attr) continue;
      const value = eff[name];
      const on = value !== spec.value && supports(name, app);
      if (spec.css) {
        if (on) root.style.setProperty(spec.css, Object.hasOwn(colors, name) ? hex(value) : spec.as ? spec.as(value) : String(value));
        else root.style.removeProperty(spec.css);
      }
      if (spec.attr) {
        if (on) root.setAttribute(spec.attr, Object.hasOwn(choices, name) ? value : '');
        else root.removeAttribute(spec.attr);
      }
    }
  }

  const mediaChanged = eff => eff.mediaBrightness < 100 || eff.mediaSaturation !== 100 || eff.mediaContrast !== 100 || eff.mediaBlur > 0;

  // One see-through layer over the page: black for the dimmer, multiplied orange for warmth.
  function applyVeil(root, eff, top) {
    const light = 1 - eff.pageDim / 100, warm = eff.warmth / 100;
    const kind = !top || (light === 1 && !warm) ? '' : warm ? 'warm' : 'dim';
    if (!kind) {
      root.removeAttribute('data-w24-veil');
      root.style.removeProperty('--w24-veil');
      return;
    }
    root.setAttribute('data-w24-veil', kind);
    root.style.setProperty('--w24-veil', warm
      ? `rgb(${[1, 1 - .3 * warm, 1 - .65 * warm].map(c => Math.round(255 * c * light)).join(' ')})`
      : `rgb(0 0 0 / ${eff.pageDim}%)`);
  }

  // Reads the light, trail, and ripple settings that every theme's hud.js shares.
  function readEffects(computed) {
    const read = name => computed.getPropertyValue(name).trim();
    const number = (name, fallbackValue) => { const n = parseFloat(read(name)); return Number.isFinite(n) ? n : fallbackValue; };
    return {
      direction: read('--w24-beam-direction') || 'both',
      beamLength: number('--w24-beam-length', 1),
      beamWidth: number('--w24-beam-width', 1),
      particleSize: number('--w24-particle-size', 1),
      roundParticles: read('--w24-particle-shape') === 'round',
      trailWidth: number('--w24-trail-width', 1),
      trailFade: number('--w24-trail-fade', 1),
      rippleSize: number('--w24-ripple-size', 1),
      roundRipples: read('--w24-ripple-shape') === 'round',
      frameMs: 1000 / number('--w24-fps', Infinity)
    };
  }
  // A particle by its top left corner, and a ripple around its center.
  function drawParticle(context, x, y, size, round) {
    if (!round) return context.fillRect(x, y, size, size);
    context.beginPath();
    context.arc(x + size / 2, y + size / 2, size / 2, 0, 6.3);
    context.fill();
  }
  function drawRipple(context, x, y, radius, round) {
    if (!round) return context.strokeRect(x - radius, y - radius, radius * 2, radius * 2);
    context.beginPath();
    context.arc(x, y, radius, 0, 6.3);
    context.stroke();
  }

  function applySharedVars(root, eff, state, saver) {
    const palette = surfacePalette(eff.surfaceTone, eff.surfaceColor ? hex(eff.surfaceColor) : '', eff.surfaceTint);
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
    if (mediaChanged(eff)) {
      root.style.setProperty('--w24-media-filter', `brightness(${eff.mediaBrightness}%) saturate(${eff.mediaSaturation}%) contrast(${eff.mediaContrast}%)` + (eff.mediaBlur ? ` blur(${eff.mediaBlur}px)` : ''));
    } else {
      root.style.removeProperty('--w24-media-filter');
    }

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
    root.toggleAttribute('data-w24-no-social', top && state.rule?.socialEnabled === false);
    if (eff.social && top && universalActive) root.setAttribute('data-w24-social', eff.social);
    else root.removeAttribute('data-w24-social');
    applySharedVars(root, eff, state, saver);
    applyFields(root, eff, bundledOwned ? state.bundledApp : '');
    applyVeil(root, eff, top);

    if (bundledOwned) {
      for (const attr of ['data-w24-style', 'data-w24-mode', 'data-w24-accent', 'data-w24-motion', 'data-w24-unfocused', 'data-w24-cursor', 'data-w24-saver', 'data-w24-site', 'data-w24-frame', 'data-w24-base']) root.removeAttribute(attr);
      root.toggleAttribute('data-w24-mono', eff.monospace);
      root.toggleAttribute('data-w24-link-glow', eff.linkGlow && !saver);
      root.toggleAttribute('data-w24-media-glow', eff.mediaGlow && !saver);
      root.toggleAttribute('data-w24-media-border', eff.mediaBorder);
      root.toggleAttribute('data-w24-media-dim', mediaChanged(eff));
      root.toggleAttribute('data-w24-text-glow', eff.textGlow && !saver);
      root.toggleAttribute('data-w24-ripple', eff.clickRipple && !saver);
      root.toggleAttribute('data-w24-square', eff.square);
      root.toggleAttribute('data-w24-brackets', eff.brackets);
      root.toggleAttribute('data-w24-font-scaled', eff.fontScale !== 100);
      // Each theme keeps its own greys until Darkness is moved off its default.
      root.toggleAttribute('data-w24-tone', eff.surfaceTone !== ranges.surfaceTone.value || eff.surfaceColor !== '');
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
    root.toggleAttribute('data-w24-media-dim', mediaChanged(eff));
    root.toggleAttribute('data-w24-font-scaled', eff.fontScale !== 100);
    root.toggleAttribute('data-w24-frame', !top);

    if (eff.profile) root.setAttribute('data-w24-site', eff.profile);
    else root.removeAttribute('data-w24-site');
  }

  // Saved settings, from the old name's key until something is saved under the new one.
  async function load() {
    const values = await chrome.storage.local.get([key, oldKey]);
    return normalize(values[key] ?? values[oldKey]);
  }

  // Runs `update(settings)` with the saved settings, after every change to them, and when a schedule may switch.
  function follow(update) {
    let settings = defaults, changed = false, timer = 0;
    const use = next => {
      settings = next;
      update(settings);
      clearInterval(timer);
      timer = settings.schedule === 'night' ? setInterval(() => update(settings), 60000) : 0;
    };
    if (systemDark) systemDark.addEventListener('change', () => { if (settings.schedule === 'dark') update(settings); });
    if (typeof chrome === 'undefined' || !chrome.storage) return;
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !changes[key]) return;
      changed = true;
      use(normalize(changes[key].newValue));
    });
    load().then(saved => { if (!changed) use(saved); }).catch(() => { if (!changed) use(defaults); });
  }

  // Ends the short wait that prefs.js starts before the settings are known.
  const reveal = () => document.documentElement.removeAttribute('data-w24-wait');

  // Custom CSS without the rules that would load something from the internet. Returns the CSS and how many
  // rules were left out. The browser parses it first, so escapes and comments can't hide an address.
  function safeCss(text) {
    const sheet = new CSSStyleSheet();
    try { sheet.replaceSync(String(text || '')); } catch { return { css: '', dropped: 0 }; }
    const kept = [];
    let dropped = (String(text || '').match(/@import\b/gi) || []).length;
    for (const rule of sheet.cssRules) {
      const plain = rule.cssText
        .replace(/\\(?:([0-9a-f]{1,6})\s?|([^]))/gi, (_, code, sign) => code ? String.fromCodePoint(Math.min(parseInt(code, 16) || 0xfffd, 0x10ffff)) : sign)
        .replace(/\\/g, '/').replace(/[\t\n\r]/g, '')
        .replace(/(["'])data:.*?\1|\(\s*data:[^)]*\)/gi, '()');
      if (/(?:url|src|image|image-set)\(/i.test(plain) && /\/\/|https?:/i.test(plain)) dropped++;
      else kept.push(rule.cssText);
    }
    return { css: kept.join('\n'), dropped };
  }

  globalThis.W24 = {
    key,
    oldKey,
    accents,
    swatches,
    styles,
    modes,
    fontPresets,
    fontPresetKeys,
    bundledApps,
    bundledAppLabels,
    appFields,
    appDefaults,
    ranges,
    choices,
    colors,
    bools,
    themeFields,
    supports,
    schedules,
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
    fixActions,
    limits,
    normalizeFixes,
    followsUniversal,
    ruleHostFor,
    parentsOf,
    patchRule,
    setSiteEnabled,
    isDedicatedHost,
    isBlockedFrame,
    detectSocialSite,
    detectSiteProfile,
    resolve,
    apply,
    load,
    follow,
    reveal,
    safeCss,
    readEffects,
    drawParticle,
    drawRipple
  };
})();
