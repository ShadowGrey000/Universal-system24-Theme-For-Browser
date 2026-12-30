// What the popup shows: the order, names, and explanations of every setting. Ranges, choices, and
// defaults come from settings.js, so a setting is described once here and defined once there.
(() => {
  'use strict';

  // [name, explanation]
  const labels = {
    accent: ['Accent color', 'Links, buttons, lights'],
    style: ['Style', 'HUD is lit, Classic is flat'],
    mode: ['Engine mode', 'Try Filter where Smart fails'],
    saveResources: ['Save resources', 'Turns off all movement and glow'],
    transparency: ['Panel transparency', 'How much of the background shows through'],
    surfaceTone: ['Darkness', 'From pure black to charcoal'],
    surfaceColor: ['Panel color', 'Tints the greys'],
    surfaceTint: ['Panel color strength', ''],
    panelGlow: ['Panel glow', ''],
    lineColor: ['Line color', 'Borders and dividers'],
    borderWidth: ['Line thickness', ''],
    square: ['Set corner radius', 'Off keeps each site\'s own corners'],
    borderRadius: ['Corner radius', ''],
    brackets: ['Corner brackets', 'Accent marks on the main panels'],
    bracketSize: ['Bracket length', ''],
    bracketWidth: ['Bracket thickness', ''],
    buttonStyle: ['Main buttons', ''],
    wallpaper: ['Wallpaper', 'The pattern behind the panels'],
    gridIntensity: ['Wallpaper strength', ''],
    wallpaperBlur: ['Wallpaper blur', ''],
    vignette: ['Dark edges', 'Fades the wallpaper toward the sides'],
    scanlines: ['Scanlines', 'Fine horizontal lines'],
    ambientGlow: ['Corner glow', 'The two large soft lights'],
    motion: ['Moving lights', 'Beams and particles'],
    unfocused: ['Keep moving in the background', 'Also while another window is in front'],
    lightColor: ['Light color', ''],
    lightBrightness: ['Light brightness', ''],
    lightSpeed: ['Light speed', ''],
    beamCount: ['Beams', ''],
    beamLength: ['Beam length', ''],
    beamThickness: ['Beam thickness', ''],
    beamDirection: ['Beam direction', ''],
    particleCount: ['Particles', ''],
    particleSize: ['Particle size', ''],
    particleShape: ['Particle shape', ''],
    fpsLimit: ['Frame limit', 'Lower uses less power'],
    cursor: ['Accent pointer and trail', ''],
    trailLength: ['Trail length', ''],
    trailWidth: ['Trail thickness', ''],
    trailFade: ['Trail fade speed', 'Also how fast ripples end'],
    clickRipple: ['Click ripples', ''],
    rippleSize: ['Ripple size', ''],
    rippleShape: ['Ripple shape', ''],
    monospace: ['Override website font', ''],
    fontPreset: ['Font', 'Must be installed'],
    customFont: ['Custom font name', ''],
    fontScale: ['Text size', ''],
    textColor: ['Text color', ''],
    fontWeight: ['Text weight', ''],
    letterSpacing: ['Letter spacing', ''],
    wordSpacing: ['Word spacing', ''],
    lineHeight: ['Line spacing', ''],
    readingWidth: ['Longest text line', 'In characters; 0 leaves it to the site'],
    ligatures: ['Ligatures', 'Joined signs such as => in code fonts'],
    italics: ['Italics', ''],
    headingColor: ['Heading color', ''],
    headingWeight: ['Heading weight', ''],
    headingCase: ['Heading letters', ''],
    headingScale: ['Heading size', ''],
    linkColor: ['Link color', ''],
    underline: ['Underline links', ''],
    linkGlow: ['Link glow on hover', 'Replaces the underline'],
    textGlow: ['Text glow on hover', 'Buttons, tabs, and headings'],
    mediaBrightness: ['Brightness', 'Pictures and videos'],
    mediaSaturation: ['Color', '0 is black and white'],
    mediaContrast: ['Contrast', ''],
    mediaBlur: ['Blur', 'Hides pictures on a shared screen'],
    mediaHover: ['Original on hover', 'Undoes the four above under the pointer'],
    mediaRadius: ['Picture corner radius', ''],
    mediaBorder: ['Borders', ''],
    mediaGlow: ['Glow', ''],
    mediaGlowStrength: ['Glow strength', ''],
    pageDim: ['Dim the page', 'Darkens everything, also pictures'],
    warmth: ['Warmth', 'Less blue light in the evening'],
    selection: ['Selected text', ''],
    focusRing: ['Keyboard focus outline', ''],
    scrollbar: ['Scrollbars', ''],
    accentScrollbar: ['Accent scrollbars', ''],
    smoothScroll: ['Smooth scrolling', 'For jumps inside a page'],
    stillPage: ['Stop page animations', 'The site\'s own, not the theme\'s'],
    fadeBars: ['Fade pinned bars', 'Bars that follow you, until hovered'],
    tableStripes: ['Striped tables', ''],
    wrapCode: ['Wrap long code lines', ''],
    socialLayout: ['Feed layout', 'Default keeps the site layout'],
    socialColumns: ['Columns', 'Maximum across. Fewer when space is tight.'],
    socialMinWidth: ['Smallest column', 'Lower fits more columns'],
    socialCompact: ['Compact grid', 'Stack cards closely without horizontal dividers'],
    socialCardWidth: ['Card width', ''],
    socialRows: ['Rows', 'Stack posts in the stream'],
    socialReadWidth: ['Feed width', ''],
    socialGap: ['Space between cards', ''],
    socialPadding: ['Extra space inside cards', ''],
    socialZoom: ['Post size', 'Text and pictures together'],
    socialCardHeight: ['Tallest card', '0 is no limit. Longer posts scroll.'],
    socialCardStyle: ['Card style', ''],
    socialMedia: ['Pictures in posts', 'Dimmed and blurred clear on hover'],
    socialFocus: ['Fade other posts', 'While the pointer is on one'],
    socialHideAds: ['Hide promoted posts', 'Where the site labels them'],
    socialHideMenu: ['Hide left menu', 'Give the feed more room where available'],
    socialHideSidebars: ['Hide right sidebar', 'Give the feed more room where available'],
    socialTopNav: ['Move X menu to top bar', 'For the signed-in X navigation menu'],
    socialWheelScroll: ['Mouse wheel scrolls sideways', ''],
    socialWheelSpeed: ['Wheel speed', ''],
    socialSnap: ['Snap to cards', 'Stop with a whole card at the edge']
  };

  const sections = [
    { id: 'look', title: 'Look', items: ['accent', 'style', 'mode', 'saveResources'] },
    { id: 'panels', title: 'Panels & lines', items: ['transparency', 'surfaceTone', 'surfaceColor', 'surfaceTint', 'panelGlow', 'lineColor', 'borderWidth', 'buttonStyle', 'square', 'borderRadius', 'brackets', 'bracketSize', 'bracketWidth'] },
    { id: 'background', title: 'Background', hud: true, items: ['wallpaper', 'gridIntensity', 'wallpaperBlur', 'vignette', 'scanlines', 'ambientGlow'] },
    { id: 'lights', title: 'Moving lights', hud: true, items: ['motion', 'unfocused', 'lightColor', 'fpsLimit', 'lightBrightness', 'lightSpeed', 'beamCount', 'beamLength', 'beamThickness', 'beamDirection', 'particleCount', 'particleSize', 'particleShape'] },
    { id: 'pointer', title: 'Pointer', hud: true, items: ['cursor', 'clickRipple', 'trailLength', 'rippleSize', 'trailWidth', 'rippleShape', 'trailFade'] },
    { id: 'text', title: 'Text', items: ['monospace', 'fontPreset', 'customFont', 'fontScale', 'textColor', 'fontWeight', 'lineHeight', 'letterSpacing', 'wordSpacing', 'readingWidth', 'ligatures', 'italics'] },
    { id: 'headings', title: 'Headings & links', items: ['headingColor', 'headingWeight', 'headingCase', 'headingScale', 'linkColor', 'underline', 'linkGlow', 'textGlow'] },
    { id: 'media', title: 'Pictures & video', items: ['mediaBrightness', 'mediaSaturation', 'mediaContrast', 'mediaBlur', 'mediaHover', 'mediaRadius', 'mediaBorder', 'mediaGlow', 'mediaGlowStrength'] },
    { id: 'social', title: 'Social feeds', items: ['socialLayout', 'socialColumns', 'socialMinWidth', 'socialCardWidth', 'socialRows', 'socialReadWidth', 'socialGap', 'socialPadding', 'socialZoom', 'socialCardHeight', 'socialCardStyle', 'socialMedia', 'socialCompact', 'socialFocus', 'socialHideAds', 'socialHideMenu', 'socialHideSidebars', 'socialTopNav', 'socialWheelScroll', 'socialSnap', 'socialWheelSpeed'] },
    { id: 'page', title: 'Page & comfort', items: ['pageDim', 'warmth', 'selection', 'focusRing', 'scrollbar', 'accentScrollbar', 'smoothScroll', 'stillPage', 'fadeBars', 'tableStripes', 'wrapCode'] }
  ];
  // Outside the HUD sections, but without effect in the Classic style.
  const hudOnly = ['transparency'];
  // A setting that only counts while another one is on.
  const needs = {
    surfaceTint: 'surfaceColor', borderRadius: 'square', bracketSize: 'brackets', bracketWidth: 'brackets',
    unfocused: 'motion', lightColor: 'motion', fpsLimit: 'motion', lightBrightness: 'motion', lightSpeed: 'motion',
    beamCount: 'motion', beamLength: 'motion', beamThickness: 'motion', beamDirection: 'motion',
    particleCount: 'motion', particleSize: 'motion', particleShape: 'motion',
    trailLength: 'cursor', trailWidth: 'cursor', trailFade: 'cursor', clickRipple: 'cursor', rippleSize: 'clickRipple', rippleShape: 'clickRipple',
    fontPreset: 'monospace', customFont: 'monospace', mediaGlowStrength: 'mediaGlow', socialWheelSpeed: 'socialWheelScroll'
  };
  // The feed layouts each social setting belongs to. The popup leaves the rest out.
  const every = ['rail', 'grid', 'gallery', 'deck'];
  const feedLayouts = {
    socialColumns: ['grid', 'gallery'], socialMinWidth: ['grid', 'gallery'], socialCompact: ['grid'],
    socialCardWidth: ['rail'], socialRows: ['rail'], socialWheelScroll: ['rail'], socialWheelSpeed: ['rail'], socialSnap: ['rail'],
    socialReadWidth: ['deck'], socialGap: ['rail', 'grid', 'gallery'], socialPadding: ['rail', 'grid'], socialCardStyle: ['rail', 'grid'],
    socialZoom: ['rail', 'grid', 'deck'], socialCardHeight: ['rail', 'grid', 'deck'], socialMedia: every,
    socialFocus: every, socialHideAds: every, socialHideMenu: every, socialHideSidebars: every, socialTopNav: every
  };
  // Turned off by "Save resources".
  const offWhenSaving = ['motion', 'cursor', 'panelGlow', 'linkGlow', 'mediaGlow', 'textGlow'];

  // One-click looks. Each starts from the defaults and leaves the accent, font, and engine mode alone.
  const presetKeeps = ['accent', 'lightColor', 'fontPreset', 'customFont', 'mode', 'saveResources', ...sections.find(section => section.id === 'social').items];
  const presets = {
    system24: {},
    classic: { style: 'classic' },
    calm: { motion: false, cursor: false, panelGlow: 8, gridIntensity: 45, ambientGlow: 50 },
    neon: { lightBrightness: 130, panelGlow: 70, ambientGlow: 220, beamCount: 20, beamThickness: 160, particleCount: 60, trailWidth: 160, mediaGlow: true, textGlow: true },
    oled: { surfaceTone: 0, transparency: 0, wallpaper: 'none', ambientGlow: 0, vignette: 0, panelGlow: 0, scanlines: 0 },
    soft: { borderRadius: 10, mediaRadius: 10, brackets: false, surfaceTone: 72, wallpaper: 'dots', particleShape: 'round', rippleShape: 'round' },
    reader: { motion: false, cursor: false, monospace: false, brackets: false, linkGlow: false, lineHeight: '1.7', readingWidth: 80, gridIntensity: 20, underline: 'always', fontScale: 105 },
    night: { warmth: 45, pageDim: 15, mediaBrightness: 75, lightBrightness: 45, panelGlow: 8 }
  };

  const apps = {
    discord: {
      horizontal: ['Server bar along the top', ''], labels: ['Panel labels', ''], glow: ['Glow on buttons', ''],
      spacing: ['Space between panels', ''], serverIcon: ['Server icon size', ''], messageGap: ['Space between messages', ''], divider: ['Unread line thickness', ''],
      topTitle: ['Title in the top bar', ''], loader: ['Loading screen', ''],
      smallUserPanel: ['Small user panel', ''], asciiTitles: ['ASCII channel titles', ''], roundAvatars: ['Round avatars', ''], hideDecorations: ['Hide avatar decorations', ''],
      hideMembers: ['Hide the member list', ''], hideActiveNow: ['Hide Active Now', ''], hideShops: ['Hide Nitro, Shop, and Quests', 'In the direct message list'], hideTyping: ['Hide who is typing', '']
    },
    gmail: {
      darkMail: ['Dark email bodies', 'Off shows messages on white'], tabBrackets: ['[Brackets] on category tabs', ''], titleCursor: ['Blinking cursor after subjects', ''], stripes: ['Striped message list', ''],
      rowPadding: ['Extra row height', ''], unreadBar: ['Unread mark thickness', ''], readOpacity: ['Read message strength', 'Lower makes unread mail stand out'], subjectSize: ['Subject size', 'In an open conversation'],
      hideSnippets: ['Hide message previews', ''], hideChips: ['Hide attachment chips', ''], hideTabs: ['Hide category tabs', ''], hideSidePanel: ['Hide the right side panel', ''], hideFooter: ['Hide the footer', '']
    },
    keep: {
      titles: ['Only show note titles', 'The note appears on hover'], titleHover: ['Show notes on hover', 'Off: only when opened'], untitledMark: ['Mark untitled notes', ''], hoverFill: ['Accent fill on hover', ''],
      titleAlign: ['Title position', ''], titleSize: ['Title size', ''], titleBlur: ['Blur behind titles', ''], titleCover: ['Cover behind titles', ''],
      noteTint: ['Note color strength', ''], noteArt: ['Note picture strength', '']
    },
    spotify: {
      transparentCards: ['See-through cards', 'Around song and album covers'], transparentHeaders: ['See-through page headers', ''], bannerPhotos: ['Artist and playlist photos', ''], bannerShade: ['Photo darkness', ''],
      cardBorders: ['Lines around songs and cards', ''], sectionBorders: ['Lines around sections', ''], panelBorders: ['Lines around panels', ''], panelLabels: ['Panel labels', '[Main], [Nav], [Library]'], borderHover: ['Accent lines on hover', ''],
      hoverText: ['Accent text on hover', ''], glow: ['Strong text glow', ''], roundPlay: ['Round play buttons', ''], roundArtists: ['Round artist pictures', ''],
      spacing: ['Space between panels', ''], sectionWidth: ['Section width', ''], sectionGap: ['Space between sections', ''], sectionPadding: ['Space inside sections', ''], playerPadding: ['Player bar padding', ''], progressHeight: ['Progress bar height', ''], lyricsSize: ['Lyrics size', ''],
      mediaSource: ['Media only shows', ''], mediaFit: ['Media only: fit whole video', 'Off fills the window and crops'],
      hideInstall: ['Hide "Install app"', ''], hideFooter: ['Hide the page footer', '']
    },
    ytmusic: {
      shelfLegends: ['Titles on section frames', ''], glow: ['Accent glow', ''], glowSize: ['Accent glow size', ''],
      contentWidth: ['Page width', ''], spacing: ['Space around sections', ''], headingSize: ['Section title size', ''],
      queueWidth: ['Queue width', ''], queueHeight: ['Queue height', ''], bottomGap: ['Space under the queue', ''],
      libraryColumns: ['Library columns', ''], libraryGap: ['Library spacing', ''], libraryTop: ['Space above the library', ''],
      mediaFill: ['Media view fills the window', ''], mediaHideDelay: ['Hide media controls after', ''],
      rails: ['Instrument rails', 'The panels at the edges in HUD style'], sparks: ['Pointer sparks', ''], pointerBox: ['Box around the pointer', 'Over things you can click'],
      roundArtists: ['Round artist pictures', ''], hideChips: ['Hide the mood buttons', '']
    }
  };

  globalThis.W24Controls = { labels, sections, hudOnly, needs, feedLayouts, offWhenSaving, presetKeeps, presets, apps };
})();
