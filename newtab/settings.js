import { h } from './dom.js'
import { data, set, patch, undo, canUndo, cleaners } from './store.js'
import { ENGINE_NAMES, toUrl } from './panels.js'
import { validId } from './presence.js'

const dock = document.getElementById('dock')
let current = 'flavor'
let body, undoButton, status
const syncers = [] // each updates one control from the current settings

export const dockOpen = () => !dock.hidden

/* ---- controls ---- */

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
let nextId = 0

// One labelled row. `keys` lets the row offer "reset" once it differs from the default.
function field(label, hint, control, keys = []) {
  const id = control.id || (control.id = 'set-' + nextId++)
  const reset = h('button', {
    type: 'button', cls: 'reset', title: `Reset ${label}`, 'aria-label': `Reset ${label}`,
    onclick: () => patch(Object.fromEntries(keys.map(k => [k, structuredClone(DEFAULTS[k])]))),
  }, 'reset')
  const sync = () => { reset.hidden = !keys.length || keys.every(k => same(data.settings[k], DEFAULTS[k])) }
  syncers.push(sync)
  sync()
  return h('div', { cls: 'field' }, h('div', { cls: 'words' }, h('label', { for: id }, label), hint && h('small', {}, hint)), h('div', { cls: 'control' }, reset, control))
}

function range(key, label, unit = '', hint, scale = 1) {
  const [min, max] = LIMITS[key]
  const out = h('output', {})
  const input = h('input', { type: 'range', id: 'set-' + key, min, max, step: key.endsWith('Width') ? 10 : 1, oninput: e => patch({ [key]: +e.target.value }) })
  const sync = () => {
    const v = data.settings[key]
    if (+input.value !== v) input.value = v
    input.style.setProperty('--fill', (v - min) / (max - min) * 100 + '%')
    out.textContent = +(v * scale).toFixed(2) + unit
  }
  syncers.push(sync)
  sync()
  const f = field(label, hint, input, [key])
  f.querySelector('.control').append(out)
  return f
}

// A panel's height. The slider's far left means automatic.
function heightRange(id) {
  const auto = PANEL_HEIGHT[0] - 12, max = PANEL_HEIGHT[1]
  const panel = () => data.settings.panels.find(p => p.id === id)
  const out = h('output', {})
  const put = size => patch({ panels: data.settings.panels.map(p => (p.id === id ? { ...p, size } : p)) })
  const input = h('input', { type: 'range', id: 'height-' + id, min: auto, max, step: 10, oninput: e => put(+e.target.value <= auto ? 0 : +e.target.value) })
  const name = panel().label.trim() || id
  const f = field(`${name[0].toUpperCase() + name.slice(1)} height`, undefined, input)
  const sync = () => {
    const { on, size } = panel()
    f.hidden = !on
    input.value = size || auto
    input.style.setProperty('--fill', ((size || auto) - auto) / (max - auto) * 100 + '%')
    out.textContent = size ? size + 'px' : 'auto'
  }
  syncers.push(sync)
  sync()
  f.querySelector('.control').append(out)
  return f
}

function toggle(key, label, hint) {
  const input = h('input', { type: 'checkbox', id: 'set-' + key, onchange: e => patch({ [key]: e.target.checked }) })
  const sync = () => { input.checked = data.settings[key] }
  syncers.push(sync)
  sync()
  return field(label, hint, input, [key])
}

function choice(key, label, names, hint) {
  const input = h('select', { id: 'set-' + key, onchange: e => patch({ [key]: e.target.value }) },
    Object.entries(names).map(([v, n]) => h('option', { value: v }, n)))
  const sync = () => { input.value = data.settings[key] }
  syncers.push(sync)
  sync()
  return field(label, hint, input, [key])
}

function text(key, label, hint, props = {}, tag = 'input') {
  const input = h(tag, { type: tag === 'input' ? 'text' : null, id: 'set-' + key, spellcheck: 'false', autocomplete: 'off', oninput: e => patch({ [key]: e.target.value }), ...props })
  const sync = () => { if (document.activeElement !== input) input.value = data.settings[key] }
  syncers.push(sync)
  sync()
  return field(label, hint, input, [key])
}

// A color swatch with a hex box beside it.
function color(label, get, put, onReset, isDefault) {
  const id = 'set-' + nextId++
  const pick = h('input', { type: 'color', id, oninput: e => put(e.target.value) })
  const hex = h('input', {
    type: 'text', cls: 'hex', maxlength: 7, spellcheck: 'false', 'aria-label': `${label} hex code`,
    oninput: e => { const v = e.target.value.trim().replace(/^#?/, '#'); if (isHex(v)) put(v.toLowerCase()) },
    onblur: () => { hex.value = get() },
  })
  const reset = h('button', { type: 'button', cls: 'reset', 'aria-label': `Reset ${label}`, onclick: onReset }, 'reset')
  const sync = () => {
    pick.value = get()
    if (document.activeElement !== hex) hex.value = get()
    reset.hidden = isDefault()
  }
  syncers.push(sync)
  sync()
  return h('div', { cls: 'field' }, h('div', { cls: 'words' }, h('label', { for: id }, label)), h('div', { cls: 'control' }, reset, hex, pick))
}

const title = t => h('h3', {}, t)
const note = (...t) => h('p', { cls: 'note' }, ...t)
const button = (label, onclick, cls = '') => h('button', { type: 'button', cls: 'button ' + cls, onclick }, label)
const say = message => { status.textContent = message }

/* ---- sections ---- */

const COLOR_NAMES = {
  Backgrounds: { bg4: 'Page and panels', bg3: 'Raised areas', bg2: 'Buttons', bg1: 'Buttons when pressed' },
  Text: { text1: 'Brightest text', text2: 'Headings', text3: 'Normal text', text4: 'Quiet text', text5: 'Dim labels' },
  Accents: { accent1: 'Links and accent text', accent2: 'Accent fills', red: 'Red', green: 'Green', yellow: 'Yellow' },
  Lines: { tint: 'Borders and hover' },
}

function flavorSection() {
  const list = h('div', { cls: 'flavors', role: 'group', 'aria-label': 'Flavor' }, Object.entries(FLAVORS).map(([id, f]) => {
    const c = f.colors
    const b = h('button', {
      type: 'button', cls: 'flavor', style: `background:${c.bg4};color:${c.text2};border-color:${c.bg1}`,
      onclick: () => patch({ flavor: id, colors: { ...c } }),
    }, h('span', {}, f.name), h('span', { cls: 'chips', 'aria-hidden': 'true' }, ['accent2', 'red', 'green', 'blue', 'yellow'].map(k => h('i', { style: `background:${c[k]}` }))))
    const sync = () => {
      const on = data.settings.flavor === id
      b.setAttribute('aria-pressed', String(on))
      b.style.outlineColor = on ? c.accent2 : 'transparent'
    }
    syncers.push(sync)
    sync()
    return b
  }))
  const baseline = () => FLAVORS[data.settings.flavor]?.colors
  const put = (k, v) => {
    const colors = { ...data.settings.colors, [k]: v }
    const match = Object.entries(FLAVORS).find(([, f]) => same(f.colors, colors))
    patch({ colors, flavor: match ? match[0] : 'custom' })
  }
  const preset = (name, look, done) => button(name, () => { patch(structuredClone(look)); say(done) })
  const site = Object.fromEntries(Object.keys(CLASSIC).map(k => [k, DEFAULTS[k]]))
  return [
    title('Whole look'),
    note('Sets colors, font, panel style, effects and cursor together. Undo reverts it.'),
    h('div', { cls: 'pair' }, preset('Shadow site', site, 'Using the Shadow site look.'), preset('Classic system24', CLASSIC, 'Using the classic system24 look.')),
    title('Flavor'), list,
    ...Object.entries(COLOR_NAMES).flatMap(([group, names]) => [title(group), ...Object.entries(names).map(([k, label]) =>
      color(label, () => data.settings.colors[k], v => put(k, v), () => put(k, (baseline() ?? DEFAULTS.colors)[k]),
        () => data.settings.colors[k] === (baseline() ?? DEFAULTS.colors)[k]))]),
    range('borderAlpha', 'Border strength', '%'),
  ]
}

function textSection() {
  const fonts = ['Cascadia Mono', 'DM Mono', 'JetBrains Mono', 'Cascadia Code', 'Fira Code', 'IBM Plex Mono', 'Consolas', 'Courier New', 'Segoe UI']
  return [
    text('font', 'Font', 'DM Mono is included. Cascadia Mono comes with Windows 11. Other fonts must be installed.', { list: 'fonts' }),
    h('datalist', { id: 'fonts' }, fonts.map(f => h('option', { value: f }))),
    range('fontSize', 'Text size', 'px'),
    choice('fontWeight', 'Text weight', { 300: 'light', 400: 'regular', 500: 'medium' }),
    range('tracking', 'Letter spacing', 'ch', undefined, 0.01),
    toggle('lowercase', 'Lowercase dates and labels'),
  ]
}

const styleSection = () => [
  title('Panels'),
  range('gap', 'Gap between panels', 'px'),
  range('border', 'Border thickness', 'px'),
  range('radius', 'Rounded corners', 'px'),
  range('pad', 'Space inside panels', 'px'),
  range('row', 'Row height', 'px'),
  toggle('hoverBorder', 'Accent border on hover'),
  toggle('corners', 'Accent corners and label squares'),
  title('Labels'),
  toggle('labels', 'Show panel labels'),
  choice('labelColor', 'Label color', { dim: 'dim', normal: 'normal', accent: 'accent' }),
  title('Motion'),
  choice('cursor', 'Mouse pointer', { full: 'site pointer + trail', trail: 'normal + trail', off: 'normal' }),
  toggle('animations', 'Fade hover changes'),
  choice('smoothness', 'Background smoothness', { 30: '30 fps, lightest', 60: '60 fps', full: 'every screen refresh' }, 'Higher uses more power. The mouse pointer always runs at full speed.'),
  toggle('restAway', 'Pause movement while another app is in use'),
]

async function shrinkImage(file) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 2560 / Math.max(bitmap.width, bitmap.height))
  const canvas = new OffscreenCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale))
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.85 })
  return new Promise((done, fail) => {
    const r = new FileReader()
    r.onload = () => done(r.result)
    r.onerror = () => fail(r.error)
    r.readAsDataURL(blob)
  })
}

function backgroundSection() {
  const file = h('input', {
    type: 'file', accept: 'image/*', id: 'set-image', onchange: async e => {
      const f = e.target.files[0]
      if (!f) return
      try {
        set('background', await shrinkImage(f))
        if (data.settings.panelAlpha === 100) patch({ panelAlpha: 70 })
        say('Background image added.')
      } catch { say('That file could not be read as an image. Try a PNG, JPEG or WebP.') }
      e.target.value = ''
    },
  })
  const remove = button('Remove image', () => { set('background', ''); say('Background image removed.') })
  const sync = () => { remove.hidden = !data.background }
  syncers.push(sync)
  sync()
  return [
    title('Effects'),
    note('These use your accent color. Movement stops if your system asks for reduced motion.'),
    range('glow', 'Accent glow', '%'),
    range('beams', 'Light beams'),
    range('particles', 'Drifting particles'),
    toggle('grid', 'Grid lines'),
    toggle('mouseGlow', 'Glow under the mouse'),
    toggle('scanlines', 'Scanlines and dark edges'),
    toggle('hudFrame', 'Frame at the window edges', 'Shown when the window has room for it.'),
    title('Image'),
    field('Background image', 'Stays on this computer. Large images are scaled to 2560px.', file),
    remove,
    range('bgDim', 'Darken image', '%'),
    range('bgBlur', 'Blur image', 'px'),
    title('Panels over the image'),
    range('panelAlpha', 'Panel opacity', '%'),
    range('panelBlur', 'Blur behind panels', 'px', 'Needs panel opacity below 100%.'),
  ]
}

function layoutSection() {
  const map = h('div', { cls: 'map' })
  const change = (id, props) => patch({ panels: data.settings.panels.map(p => (p.id === id ? { ...p, ...props } : p)) })
  const move = (id, dir) => {
    const panels = [...data.settings.panels]
    const at = panels.findIndex(p => p.id === id), p = panels[at]
    if (dir === 'left' || dir === 'right') {
      panels.splice(at, 1)
      panels.push({ ...p, col: COLUMNS[COLUMNS.indexOf(p.col) + (dir === 'left' ? -1 : 1)] })
    } else {
      const step = dir === 'up' ? -1 : 1
      let to = at + step
      while (panels[to].col !== p.col) to += step
      ;[panels[at], panels[to]] = [panels[to], panels[at]]
    }
    patch({ panels })
    const again = map.querySelector(`[data-id="${id}"] [data-dir="${dir}"]`)
    ;(again?.disabled ? map.querySelector(`[data-id="${id}"] [data-dir]:not(:disabled)`) : again)?.focus()
  }
  let drawn = ''
  const sync = () => {
    // Renaming only touches the text box being typed in, so skip redraws for it.
    const shape = JSON.stringify(data.settings.panels.map(({ label, ...p }) => p))
    if (shape === drawn) {
      for (const p of data.settings.panels) {
        const box = map.querySelector(`[data-id="${p.id}"] .rename`)
        if (box !== document.activeElement) box.value = p.label
      }
      return
    }
    drawn = shape
    map.replaceChildren(...COLUMNS.flatMap((col, c) => {
      const inCol = data.settings.panels.filter(p => p.col === col)
      return [title(col[0].toUpperCase() + col.slice(1) + ' column'), ...(inCol.length ? inCol.map((p, i) => {
        const arrow = (dir, sign, off) => h('button', { type: 'button', cls: 'arrow', 'data-dir': dir, disabled: off, 'aria-label': `Move ${p.id} ${dir}`, title: `Move ${dir}`, onclick: () => move(p.id, dir) }, sign)
        return h('div', { cls: 'slot', 'data-id': p.id },
          h('input', { type: 'checkbox', checked: p.on, 'aria-label': `Show ${p.id}`, title: 'Show this panel', onchange: e => change(p.id, { on: e.target.checked }) }),
          h('input', { type: 'text', cls: 'rename', value: p.label, maxlength: 40, 'aria-label': `Label for ${p.id}`, oninput: e => change(p.id, { label: e.target.value }) }),
          h('label', { title: 'Stretch to fill the free height' }, h('input', { type: 'checkbox', checked: p.grow, onchange: e => change(p.id, { grow: e.target.checked }) }), 'fill'),
          h('span', { cls: 'arrows' }, arrow('left', '←', c === 0), arrow('up', '↑', i === 0), arrow('down', '↓', i === inCol.length - 1), arrow('right', '→', c === 2)))
      }) : [note('Empty, so this column is hidden.')])]
    }))
  }
  syncers.push(sync)
  sync()
  const widest = range('maxWidth', 'Widest page', 'px')
  const hideWidest = () => { widest.hidden = data.settings.fullWidth }
  syncers.push(hideWidest)
  hideWidest()
  return [
    note('Turn panels on or off, rename them and move them. You can also drag a panel by its label on the page.'),
    map,
    title('Page width'),
    toggle('fullWidth', 'Full width', 'Panels fill the whole window. Press f on the page to switch.'),
    widest,
    title('Panel sizes'),
    note('You can also drag the edges between panels on the page. Double-click an edge to reset it. Panels in the same column share its width.'),
    range('leftWidth', 'Left column width', 'px'),
    range('rightWidth', 'Right column width', 'px'),
    ...DEFAULTS.panels.map(p => heightRange(p.id)),
    button('Reset all sizes', () => {
      patch({ leftWidth: DEFAULTS.leftWidth, rightWidth: DEFAULTS.rightWidth, panels: data.settings.panels.map(p => ({ ...p, size: 0 })) })
      say('Panel sizes are back to automatic.')
    }),
    title('Page height'),
    toggle('fillHeight', 'Fit to window height', 'Long panels scroll inside instead of the whole page.'),
    title('Bars'),
    toggle('topbar', 'Show the top bar'),
    toggle('swatches', 'Show accent colors in the top bar'),
    toggle('hints', 'Show key hints at the bottom', 'With this off, press Ctrl+, to open settings.'),
  ]
}

function profileSection() {
  const lines = text('taglines', 'Taglines', 'One per line, typed out in turn.', {}, 'textarea')
  const discordId = text('discordId', 'Discord user ID', 'The account must have joined the Lanyard Discord server.', { inputmode: 'numeric', maxlength: 20 })
  const input = discordId.querySelector('input')
  const sync = () => {
    discordId.hidden = !data.settings.discord
    input.setAttribute('aria-invalid', String(!validId(data.settings.discordId)))
  }
  syncers.push(sync)
  sync()
  return [
    text('name', 'Name', 'Used in the profile, the top bar and the greeting. Leave empty for none.'),
    text('hubLabel', 'Top bar label'),
    text('badges', 'Badges', 'Separate with commas.'),
    lines,
    toggle('typewriter', 'Type the taglines out'),
    title('Discord'),
    toggle('discord', 'Show live Discord status', 'Asks api.lanyard.rest while this page is visible. Turn off to make no requests.'),
    discordId,
  ]
}

const clockSection = () => [
  choice('clockStyle', 'Style', { blocks: 'blocks', text: 'plain text' }),
  range('clockSize', 'Size', '%'),
  toggle('hour24', '24-hour time'),
  toggle('seconds', 'Show seconds'),
  choice('dateStyle', 'Date', { long: 'long', short: 'short', iso: 'yyyy-mm-dd', off: 'off' }),
  choice('progress', 'Progress bar', { day: 'day', week: 'week', year: 'year', off: 'off' }),
]

function searchSection() {
  const custom = text('customEngine', 'Custom search URL', 'Put %s where the search words go.', { type: 'url' })
  const input = custom.querySelector('input')
  const problem = h('p', { cls: 'problem', role: 'alert' })
  const sync = () => {
    const { engine, customEngine } = data.settings
    custom.hidden = engine !== 'custom'
    const bad = engine === 'custom' && !(/^https?:\/\//i.test(customEngine) && customEngine.includes('%s') && URL.canParse(customEngine))
    problem.textContent = bad ? 'Enter a URL that starts with https:// and contains %s.' : ''
    input.setAttribute('aria-invalid', String(bad))
  }
  syncers.push(sync)
  sync()
  return [
    choice('engine', 'Search engine', ENGINE_NAMES), custom, problem,
    text('placeholder', 'Placeholder text'),
    toggle('suggest', 'Suggest bookmarks while typing'),
    toggle('searchNewTab', 'Open results in a new tab'),
    note('Chrome puts the cursor in its address bar on every new tab. Click the page once, then / jumps to this search box.'),
  ]
}

function linksSection() {
  const folder = h('select', { id: 'set-bookmarkRoot', onchange: e => patch({ bookmarkRoot: e.target.value }) }, h('option', { value: '' }, 'all bookmarks'))
  chrome.bookmarks.getTree().then(([root]) => {
    const walk = (nodes, depth) => {
      for (const n of nodes) {
        if (n.url) continue
        folder.append(h('option', { value: n.id }, '\u00a0\u00a0'.repeat(depth) + (n.title || 'folder')))
        walk(n.children ?? [], depth + 1)
      }
    }
    walk(root.children, 0)
    folder.value = data.settings.bookmarkRoot
  })
  syncers.push(() => { folder.value = data.settings.bookmarkRoot })
  return [
    toggle('linksNewTab', 'Open links in a new tab'),
    choice('icons', 'Site icons', { accent: 'accent on cards', color: 'color', gray: 'gray', off: 'off' }),
    title('Bookmarks'),
    choice('bookmarkStyle', 'Style', { folders: 'folders + columns', tree: 'one long list' }),
    field('Folder to show', undefined, folder, ['bookmarkRoot']),
    toggle('foldersOpen', 'Start with subfolders open'),
    title('Lists'),
    range('topCount', 'Most visited sites'),
    range('recentCount', 'Recently closed tabs'),
  ]
}

function shortcutsSection() {
  const list = h('div', { cls: 'shortcuts' })
  let count = -1
  const edit = (i, props) => set('shortcuts', data.shortcuts.map((s, n) => (n === i ? { ...s, ...props } : s)))
  const swap = (i, j) => {
    const next = [...data.shortcuts]
    ;[next[i], next[j]] = [next[j], next[i]]
    set('shortcuts', next)
    draw()
  }
  const draw = () => {
    count = data.shortcuts.length
    list.replaceChildren(...data.shortcuts.map((s, i) => {
      const check = v => url.setAttribute('aria-invalid', String(!!v.trim() && !toUrl(v)))
      const url = h('input', { type: 'text', value: s.url, placeholder: 'example.com', 'aria-label': `Address of shortcut ${i + 1}`, spellcheck: 'false', oninput: e => { check(e.target.value); edit(i, { url: e.target.value }) } })
      check(s.url)
      return h('div', { cls: 'slot wide' },
        h('input', { type: 'text', cls: 'short-name', value: s.name, placeholder: 'name', 'aria-label': `Name of shortcut ${i + 1}`, oninput: e => edit(i, { name: e.target.value }) }), url,
        h('span', { cls: 'arrows' },
          h('button', { type: 'button', cls: 'arrow', disabled: i === 0, 'aria-label': 'Move up', onclick: () => swap(i, i - 1) }, '↑'),
          h('button', { type: 'button', cls: 'arrow', disabled: i === count - 1, 'aria-label': 'Move down', onclick: () => swap(i, i + 1) }, '↓'),
          h('button', { type: 'button', cls: 'arrow', 'aria-label': `Delete ${s.name || 'shortcut'}`, onclick: () => { set('shortcuts', data.shortcuts.filter((_, n) => n !== i)); draw() } }, '×')),
        h('input', { type: 'text', cls: 'short-name', value: s.group, placeholder: 'tab', maxlength: 30, list: 'groups', 'aria-label': `Tab of shortcut ${i + 1}`, oninput: e => edit(i, { group: e.target.value }) }),
        h('input', { type: 'text', value: s.note, placeholder: 'description (optional)', maxlength: 200, 'aria-label': `Description of shortcut ${i + 1}`, oninput: e => edit(i, { note: e.target.value }) }))
    }))
  }
  draw()
  syncers.push(() => { if (count !== data.shortcuts.length) draw() })
  return [
    note('Each one has a name and address, then its tab and a description. Shortcuts with the same tab name are shown together; press 1 to 9 on the page to switch tabs.'),
    h('datalist', { id: 'groups' }, [...new Set(data.shortcuts.map(s => s.group))].map(g => h('option', { value: g }))),
    list,
    button('Add shortcut', () => { set('shortcuts', [...data.shortcuts, { name: '', url: '', group: data.shortcuts.at(-1)?.group ?? 'links' }]); draw(); list.lastChild.querySelector('input').focus() }),
    note('A shortcut appears on the page once its address is valid. An empty name uses the site name.'),
    choice('shortcutStyle', 'Style', { cards: 'cards', tiles: 'compact' }),
    range('shortcutWidth', 'Narrowest shortcut', 'px', 'Lower fits more per row.'),
  ]
}

function drawImage({ color, lines }) {
  const canvas = new OffscreenCanvas(60, 400)
  const g = canvas.getContext('2d')
  g.fillStyle = color
  g.fillRect(0, 0, 60, 400)
  for (const [y, h, c] of lines) { g.fillStyle = c; g.fillRect(0, y, 60, h) }
  return canvas.convertToBlob()
}

// Guards against overwriting some other project's manifest.json.
async function isThemeFolder(folder) {
  try {
    const file = await (await folder.getFileHandle('manifest.json')).getFile()
    return !!JSON.parse(await file.text()).theme
  } catch { return false }
}

function themeSection() {
  const names = {
    line: 'Accent lines', frame: 'Tab strip and inactive tabs', toolbar: 'Selected tab and toolbar', tabText: 'Selected tab text', inactiveText: 'Inactive tab text',
    omniboxText: 'Address bar text', buttons: 'Toolbar icons', ntp: "Chrome's own new tab page",
  }
  const demo = h('div', { cls: 'browser', 'aria-hidden': 'true' },
    h('div', { cls: 'tabs' }, h('span', { cls: 'on' }, 'New tab'), h('span', {}, 'system24'), h('span', {}, 'Vencord')),
    h('div', { cls: 'tools' }, h('b', {}, '← → ↻'), h('span', {}, 'github.com/refact0r/system24')))
  const sync = () => { for (const [k, v] of Object.entries(themeColors(data.settings))) demo.style.setProperty('--t-' + k, v); demo.classList.toggle('lined', data.settings.themeLines) }
  syncers.push(sync)
  sync()

  async function save() {
    const files = { 'manifest.json': new Blob([JSON.stringify(themeManifest(data.settings), null, 2) + '\n'], { type: 'application/json' }) }
    for (const [name, image] of Object.entries(themeImages(data.settings))) files[`images/${name}.png`] = await drawImage(image)
    if (!window.showDirectoryPicker) return say('This browser cannot save into folders. Open settings in Chrome to save the theme.')
    try {
      const folder = await showDirectoryPicker({ id: 'theme', mode: 'readwrite' })
      if (!(await isThemeFolder(folder))) return say(`"${folder.name}" is not a theme folder, so nothing was saved. Pick the project's theme folder.`)
      const images = await folder.getDirectoryHandle('images', { create: true })
      for (const [path, blob] of Object.entries(files)) {
        const [name, parent] = path.startsWith('images/') ? [path.slice(7), images] : [path, folder]
        const w = await (await parent.getFileHandle(name, { create: true })).createWritable()
        await w.write(blob)
        await w.close()
      }
      say('Theme saved. Now do step 2 to load it.')
    } catch (e) { if (e.name !== 'AbortError') say(`The theme was not saved: ${e.message}`) }
  }
  return [
    note("These colors are for Chrome's tabs and toolbar. They follow your flavor until you change one. Chrome picks the address bar color itself, from the toolbar."),
    demo,
    toggle('themeLines', 'Accent lines around the active tab', 'Only for tabs along the top. Keep this off with vertical tabs.'),
    ...Object.entries(names).map(([k, label]) => color(label, () => themeColors(data.settings)[k],
      v => patch({ theme: { ...data.settings.theme, [k]: v } }),
      () => patch({ theme: { ...data.settings.theme, [k]: '' } }),
      () => !data.settings.theme[k])),
    title('Apply to Chrome'),
    note('Chrome does not let a page recolor the browser directly, so changes take two steps.'),
    h('ol', {},
      h('li', {}, 'Save into the ', h('code', {}, 'theme'), " folder inside this extension's folder.", button('Save to theme folder', save, 'main')),
      h('li', {}, 'On the extensions page, choose "Load unpacked" and pick the ', h('code', {}, 'theme'), ' folder again.', button('Open extensions page', () => chrome.tabs.create({ url: 'chrome://extensions' })))),
  ]
}

function cssSection() {
  const area = h('textarea', { id: 'set-css', cls: 'code', spellcheck: 'false', 'aria-label': 'Custom CSS', placeholder: '.panel[data-panel="clock"] {\n  border-style: dashed;\n}', oninput: e => patch({ customCss: e.target.value }) })
  const sync = () => { if (document.activeElement !== area) area.value = data.settings.customCss }
  syncers.push(sync)
  sync()
  return [
    note('Applied to this page as you type. Every setting is a CSS variable, such as ', h('code', {}, '--accent2'), ' or ', h('code', {}, '--gap'), '.'),
    area,
    note('If a rule hides the page, open this extension\'s "Extension options" from chrome://extensions. Custom CSS is skipped there.'),
  ]
}

function download(name, content) {
  const a = h('a', { href: URL.createObjectURL(new Blob([content], { type: 'application/json' })), download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}

function backupSection() {
  const file = h('input', {
    type: 'file', accept: '.json,application/json', id: 'set-import', onchange: async e => {
      const f = e.target.files[0]
      if (!f) return
      try {
        const file = JSON.parse(await f.text())
        // The popup's backup holds this page too.
        const saved = file?.app === 'system24-newtab' ? file : file?.newTab
        if (!saved || typeof saved !== 'object') throw 0
        for (const k of Object.keys(cleaners)) if (k in saved && k !== 'settings') set(k, saved[k])
        if (saved.settings) patch(cleaners.settings(saved.settings))
        say('Backup restored.')
      } catch { say('That file is not a system24 new tab backup. Nothing was changed.') }
      e.target.value = ''
    },
  })
  let armed = 0
  const wipe = button('Reset all settings', () => {
    if (Date.now() - armed > 4000) {
      armed = Date.now()
      wipe.textContent = 'Click again to reset'
      setTimeout(() => { wipe.textContent = 'Reset all settings' }, 4000)
      return
    }
    armed = 0
    wipe.textContent = 'Reset all settings'
    patch(structuredClone(DEFAULTS))
    say('Settings are back to default. Undo brings them back.')
  }, 'danger')
  return [
    title('Back up'),
    note('Saves settings, shortcuts, tasks, notes and the background image to one file. The backup in the extension\'s popup holds all of this and your website themes, and can be restored here too.'),
    button('Download backup', () => download('system24-newtab-backup.json', JSON.stringify({ app: 'system24-newtab', ...data }, null, 2)), 'main'),
    title('Restore'),
    field('Backup file', 'Replaces what you have now.', file),
    title('Start over'),
    note('Resets every setting. Shortcuts, tasks, notes and the background image are kept.'),
    wipe,
  ]
}

const SECTIONS = {
  flavor: ['colors', flavorSection], text: ['text', textSection], style: ['panel style', styleSection], background: ['background', backgroundSection],
  layout: ['layout', layoutSection], profile: ['profile', profileSection], clock: ['clock', clockSection], search: ['search', searchSection], links: ['links', linksSection],
  shortcuts: ['shortcuts', shortcutsSection], theme: ['browser theme', themeSection], css: ['custom css', cssSection], backup: ['backup', backupSection],
}

/* ---- dock ---- */

function show(id) {
  current = id
  syncers.length = 0
  status.textContent = ''
  body.replaceChildren(...SECTIONS[id][1]())
  body.scrollTop = 0
  for (const b of dock.querySelectorAll('nav button')) b.setAttribute('aria-current', String(b.dataset.section === id))
}

export function openDock(section = current) {
  if (!body) {
    body = h('div', { cls: 'dock-body', id: 'dock-body' })
    status = h('p', { cls: 'status', role: 'status' })
    undoButton = h('button', { type: 'button', cls: 'button', onclick: undo }, 'Undo')
    dock.append(h('fieldset', { cls: 'panel', 'aria-label': 'Settings' }, h('legend', {}, 'settings'),
      h('nav', { 'aria-label': 'Settings sections' }, Object.entries(SECTIONS).map(([id, [name]]) => h('button', { type: 'button', 'data-section': id, onclick: () => show(id) }, name))),
      body,
      h('div', { cls: 'dock-foot' }, status, undoButton, h('button', { type: 'button', cls: 'button', onclick: closeDock }, 'Close'))))
  }
  dock.hidden = false
  document.documentElement.classList.add('docked')
  undoButton.disabled = !canUndo()
  show(section)
  dock.querySelector('nav [aria-current="true"]').focus()
}

export function closeDock() {
  dock.hidden = true
  document.documentElement.classList.remove('docked')
  document.getElementById('hint-settings').focus()
}

export function refreshDock() {
  if (!body || dock.hidden) return
  undoButton.disabled = !canUndo()
  for (const f of syncers) f()
}
