// Defaults, validation and styling. Runs before first paint, so it is a plain script.
{
  const COLUMNS = ['left', 'center', 'right']

  const DEFAULTS = {
    version: 3,
    flavor: 'shadow-cyan',
    colors: { ...FLAVORS['shadow-cyan'].colors },
    borderAlpha: 20,

    font: 'Cascadia Mono',
    fontSize: 14,
    fontWeight: '400',
    tracking: 0,
    lowercase: true,

    gap: 12,
    border: 1,
    radius: 0,
    pad: 12,
    row: 30,
    labels: true,
    labelColor: 'normal',
    hoverBorder: true,
    corners: true,
    animations: true,
    cursor: 'full',
    smoothness: '60',
    restAway: true,

    grid: true,
    glow: 24,
    beams: 11,
    particles: 36,
    mouseGlow: true,
    scanlines: true,
    hudFrame: true,

    bgDim: 40,
    bgBlur: 0,
    panelAlpha: 84,
    panelBlur: 0,

    fullWidth: false,
    maxWidth: 1600,
    leftWidth: 320,
    rightWidth: 290,
    fillHeight: true,
    hints: true,
    topbar: true,
    swatches: true,
    panels: [
      { id: 'profile', on: true, col: 'left', grow: false, label: 'profile' },
      { id: 'notes', on: true, col: 'left', grow: true, label: 'notes' },
      { id: 'clock', on: true, col: 'center', grow: false, label: 'clock' },
      { id: 'search', on: true, col: 'center', grow: false, label: 'search' },
      { id: 'shortcuts', on: true, col: 'center', grow: false, label: 'shortcuts' },
      { id: 'bookmarks', on: true, col: 'center', grow: true, label: 'bookmarks' },
      { id: 'tasks', on: true, col: 'right', grow: true, label: 'tasks' },
      { id: 'top', on: true, col: 'right', grow: false, label: 'most visited' },
      { id: 'recent', on: true, col: 'right', grow: false, label: 'recently closed' },
    ],

    clockStyle: 'blocks',
    clockSize: 100,
    hour24: true,
    seconds: false,
    dateStyle: 'long',
    progress: 'day',

    name: '',
    hubLabel: 'PERSONAL HUB',
    badges: '',
    taglines: 'welcome back\npress ctrl + , to make this page yours',
    typewriter: true,
    discord: false,
    discordId: '',

    engine: 'default',
    customEngine: 'https://www.google.com/search?q=%s',
    placeholder: 'search or type a url',
    searchNewTab: false,
    suggest: true,

    linksNewTab: false,
    icons: 'accent',
    bookmarkStyle: 'folders',
    bookmarkRoot: '',
    foldersOpen: true,
    topCount: 6,
    recentCount: 6,
    shortcutStyle: 'cards',
    shortcutWidth: 240,

    // Empty means "follow the palette above".
    themeLines: false,
    theme: { line: '', frame: '', toolbar: '', tabText: '', inactiveText: '', omniboxText: '', buttons: '', ntp: '' },

    customCss: '',
  }

  // The look before version 2. Settings also offers it as a preset.
  const CLASSIC = {
    flavor: 'system24', colors: { ...FLAVORS.system24.colors },
    font: 'DM Mono', fontSize: 15, fontWeight: '300', tracking: -5,
    border: 2, labelColor: 'dim', corners: false, cursor: 'off',
    grid: false, glow: 0, beams: 0, particles: 0, mouseGlow: false, scanlines: false, hudFrame: false,
    panelAlpha: 100, leftWidth: 290, icons: 'color', shortcutStyle: 'tiles', shortcutWidth: 150,
  }

  // Saves from version 1 hold every setting. Values still at the old default move to the new one; changed values stay.
  function upgrade(raw) {
    if (!(raw.version >= 2)) {
      const old = { ...CLASSIC, name: '', themeLines: true }
      raw = Object.fromEntries(Object.entries(raw).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(old[k])))
    }
    // Version 3 swapped the places of bookmarks and notes.
    if (!(raw.version >= 3) && Array.isArray(raw.panels)) {
      const panels = [...raw.panels]
      const a = panels.findIndex(p => p?.id === 'bookmarks'), b = panels.findIndex(p => p?.id === 'notes')
      if (a >= 0 && b >= 0) {
        const { col, grow } = panels[a]
        ;[panels[a], panels[b]] = [{ ...panels[b], col, grow }, { ...panels[a], col: panels[b].col, grow: panels[b].grow }]
      }
      raw = { ...raw, panels }
    }
    return raw
  }

  const PANEL_HEIGHT = [72, 1600] // a panel's `size`; 0 means automatic

  const LIMITS = {
    borderAlpha: [0, 100], fontSize: [11, 22], tracking: [-12, 10],
    gap: [0, 40], border: [0, 6], radius: [0, 24], pad: [4, 32], row: [22, 48],
    glow: [0, 100], beams: [0, 40], particles: [0, 150],
    bgDim: [0, 95], bgBlur: [0, 40], panelAlpha: [0, 100], panelBlur: [0, 40],
    maxWidth: [700, 3000], leftWidth: [180, 900], rightWidth: [180, 900],
    clockSize: [40, 160], topCount: [1, 10], recentCount: [1, 20], shortcutWidth: [90, 320],
  }

  const CHOICES = {
    fontWeight: ['300', '400', '500'],
    labelColor: ['dim', 'normal', 'accent'],
    clockStyle: ['blocks', 'text'],
    dateStyle: ['long', 'short', 'iso', 'off'],
    progress: ['day', 'week', 'year', 'off'],
    engine: ['default', 'google', 'duckduckgo', 'bing', 'brave', 'youtube', 'custom'],
    icons: ['accent', 'color', 'gray', 'off'],
    shortcutStyle: ['cards', 'tiles'],
    bookmarkStyle: ['folders', 'tree'],
    cursor: ['full', 'trail', 'off'],
    smoothness: ['30', '60', 'full'],
  }

  const isHex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)

  // Turns anything (old saves, imported files) into complete, valid settings.
  function cleanSettings(raw) {
    raw = upgrade(raw && typeof raw === 'object' ? raw : {})
    const out = {}
    for (const [key, def] of Object.entries(DEFAULTS)) {
      const v = raw[key]
      if (key === 'colors' || key === 'theme') {
        out[key] = {}
        for (const k in def) out[key][k] = isHex(v?.[k]) || (key === 'theme' && v?.[k] === '') ? v[k] : def[k]
      } else if (key === 'panels') {
        const seen = new Set()
        out.panels = []
        // Panels a save doesn't know yet go in at their default place.
        const list = Array.isArray(v) ? [...v] : []
        def.forEach((d, i) => { if (!list.some(p => p?.id === d.id)) list.splice(i, 0, d) })
        for (const p of list) {
          const base = def.find(d => d.id === p?.id)
          if (!base || seen.has(p.id)) continue
          seen.add(p.id)
          out.panels.push({
            id: p.id,
            on: typeof p.on === 'boolean' ? p.on : base.on,
            col: COLUMNS.includes(p.col) ? p.col : base.col,
            grow: typeof p.grow === 'boolean' ? p.grow : base.grow,
            size: p.size > 0 ? Math.round(Math.min(PANEL_HEIGHT[1], Math.max(PANEL_HEIGHT[0], p.size))) : 0,
            label: typeof p.label === 'string' ? p.label.slice(0, 40) : base.label,
          })
        }
      } else if (LIMITS[key]) {
        const [min, max] = LIMITS[key]
        out[key] = Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def
      } else if (CHOICES[key]) {
        out[key] = CHOICES[key].includes(v) ? v : def
      } else {
        out[key] = typeof v === typeof def ? v : def
      }
    }
    out.version = DEFAULTS.version
    if (out.flavor !== 'custom' && !Object.hasOwn(FLAVORS, out.flavor)) out.flavor = 'custom'
    return out
  }

  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
  function luminance(hex) {
    const [r, g, b] = rgb(hex).map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  function contrast(a, b) {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
  }

  function applyLook(s) {
    const root = document.documentElement
    const c = s.colors
    const vars = {
      'on-accent': contrast(c.accent2, c.bg4) > contrast(c.accent2, c.text1) ? c.bg4 : c.text1,
      'border-alpha': s.borderAlpha + '%',
      font: `${JSON.stringify(s.font)}, "DM Mono", Consolas, monospace`,
      size: s.fontSize + 'px',
      weight: s.fontWeight,
      tracking: s.tracking / 100 + 'ch',
      gap: s.gap + 'px',
      border: s.border + 'px',
      radius: s.radius + 'px',
      pad: s.pad + 'px',
      row: s.row + 'px',
      label: { dim: c.text5, normal: c.text4, accent: c.accent1 }[s.labelColor],
      glow: s.glow / 100,
      'bg-dim': s.bgDim + '%',
      'bg-blur': s.bgBlur + 'px',
      'panel-alpha': s.panelAlpha + '%',
      'panel-blur': s.panelBlur + 'px',
      'max-width': s.fullWidth ? '100vw' : s.maxWidth + 'px',
      left: s.leftWidth + 'px',
      right: s.rightWidth + 'px',
      'clock-size': s.clockSize / 100,
      'shortcut-width': s.shortcutWidth + 'px',
    }
    for (const k in c) vars[k] = c[k]
    for (const k in vars) root.style.setProperty('--' + k, vars[k])
    root.style.colorScheme = luminance(c.bg4) > 0.4 ? 'light' : 'dark'
    for (const k of ['labels', 'lowercase', 'hoverBorder', 'animations', 'fillHeight', 'hints', 'corners', 'grid', 'scanlines', 'hudFrame', 'topbar', 'swatches']) {
      root.classList.toggle('no-' + k.toLowerCase(), !s[k])
    }
    root.dataset.icons = s.icons
  }

  // The colors Chrome's own UI gets: an override, or a role from the palette.
  // The address bar is missing on purpose: Chrome derives it from the toolbar and ignores the theme's value.
  function themeColors(s) {
    const c = s.colors, t = s.theme
    return {
      line: t.line || c.accent2,
      // The selected tab takes the toolbar color, so the strip behind it must differ unless lines mark the tab.
      frame: t.frame || (s.themeLines ? c.bg4 : c.bg2),
      toolbar: t.toolbar || c.bg4,
      tabText: t.tabText || c.accent1,
      inactiveText: t.inactiveText || c.text3,
      omniboxText: t.omniboxText || c.text1,
      buttons: t.buttons || c.accent1,
      ntp: t.ntp || c.bg4,
    }
  }

  // Chrome tiles these images from a fixed point, in normal and maximized windows alike (measured in Chrome 159):
  // tabs start at row 22, inactive tabs end at row 49, and the toolbar starts at row 56.
  // Vertical tabs repeat the images down the side strip, so lines only suit tabs along the top.
  // Each image is one flat color with a few full-width lines: [first row, rows, color].
  function themeImages(s) {
    if (!s.themeLines) return {}
    const t = themeColors(s)
    return {
      frame: { color: t.frame, lines: [[54, 2, t.line]] },
      toolbar: { color: t.toolbar, lines: [[22, 2, t.line]] },
      tab_background: { color: t.frame, lines: [] },
    }
  }

  function themeManifest(s) {
    const t = themeColors(s)
    const pick = {
      frame: t.frame, frame_inactive: t.frame, frame_incognito: t.frame, frame_incognito_inactive: t.frame,
      background_tab: t.frame, background_tab_inactive: t.frame,
      background_tab_incognito: t.frame, background_tab_incognito_inactive: t.frame,
      toolbar: t.toolbar, tab_text: t.tabText,
      tab_background_text: t.inactiveText, tab_background_text_inactive: t.inactiveText,
      tab_background_text_incognito: t.inactiveText, tab_background_text_incognito_inactive: t.inactiveText,
      bookmark_text: s.colors.text3, toolbar_button_icon: t.buttons, omnibox_text: t.omniboxText,
      ntp_background: t.ntp, ntp_text: s.colors.text2, ntp_link: s.colors.accent1,
    }
    // Without their own entries, Chrome lightens the frame image in unfocused and incognito windows.
    const uses = {
      frame: ['frame', 'frame_inactive', 'frame_incognito', 'frame_incognito_inactive'],
      toolbar: ['toolbar'],
      tab_background: ['tab_background', 'tab_background_incognito'],
    }
    const images = Object.fromEntries(Object.keys(themeImages(s)).flatMap(k => uses[k].map(u => ['theme_' + u, `images/${k}.png`])))
    return {
      manifest_version: 3,
      name: 'system24',
      version: '1.2.0',
      description: 'Browser colors from the system24 Discord theme.',
      theme: { images, colors: Object.fromEntries(Object.entries(pick).map(([k, v]) => [k, rgb(v)])), properties: { ntp_logo_alternate: 1 } },
    }
  }

  Object.assign(globalThis, { COLUMNS, DEFAULTS, CLASSIC, LIMITS, PANEL_HEIGHT, CHOICES, isHex, cleanSettings, applyLook, themeColors, themeImages, themeManifest })

  if (globalThis.document) {
    // localStorage holds a copy of the settings only so the first frame has the right colors.
    let copy = null
    try { copy = JSON.parse(localStorage.getItem('settings')) } catch {}
    applyLook(cleanSettings(copy))
  }
}
