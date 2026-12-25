import { h } from './dom.js'
import { data, set, patch } from './store.js'
import { openDock } from './settings.js'
import { profilePanel } from './profile.js'
import { siteIcon } from './icons.js'
import { addGrips } from './resize.js'

const columns = document.getElementById('columns')
const refreshers = {}
let clockTimer

const favicon = url => h('img', {
  cls: 'icon', alt: '', width: 16, height: 16,
  loading: 'lazy', src: chrome.runtime.getURL(`_favicon/?pageUrl=${encodeURIComponent(url)}&size=32`),
})
const linkTarget = () => (data.settings.linksNewTab ? { target: '_blank', rel: 'noopener' } : {})
const row = (url, title) => h('a', { cls: 'row', href: url, title: `${title}\n${url}`, ...linkTarget() },
  favicon(url), h('span', { cls: 'name' }, title || url))
const empty = text => h('p', { cls: 'empty' }, text)
const host = url => { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url } }

/* ---- clock ---- */

const GLYPHS = {
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
  5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111',
  ':': '00100', // one cell wide, drawn below as two dots
}
const SVG = 'http://www.w3.org/2000/svg'

function blockTime(text) {
  const svg = document.createElementNS(SVG, 'svg')
  let x = 0
  const cell = (cx, cy, lit) => {
    const r = document.createElementNS(SVG, 'rect')
    for (const [k, v] of Object.entries({ x: cx * 10, y: cy * 10, width: 9, height: 9, class: lit ? 'lit' : 'unlit' })) r.setAttribute(k, v)
    svg.append(r)
  }
  for (const ch of text) {
    if (ch === ':') {
      cell(x, 1, true); cell(x, 3, true)
      x += 2
    } else {
      for (let i = 0; i < 15; i++) cell(x + (i % 3), Math.floor(i / 3), GLYPHS[ch][i] === '1')
      x += 4
    }
  }
  svg.setAttribute('viewBox', `0 0 ${(x - 1) * 10 - 1} 49`)
  svg.setAttribute('role', 'img')
  svg.setAttribute('aria-label', text)
  return svg
}

function progressSpan(now, kind) {
  const y = now.getFullYear(), m = now.getMonth(), d = now.getDate()
  if (kind === 'year') return [new Date(y, 0, 1), new Date(y + 1, 0, 1)]
  if (kind === 'week') {
    const monday = d - ((now.getDay() + 6) % 7)
    return [new Date(y, m, monday), new Date(y, m, monday + 7)]
  }
  return [new Date(y, m, d), new Date(y, m, d + 1)]
}

function clockPanel() {
  const s = data.settings
  const face = h('div', { cls: 'face ' + s.clockStyle })
  const date = h('p', { cls: 'date' })
  const bar = h('div', { cls: 'bar' })
  let last = ''

  function tick() {
    const now = new Date()
    const two = n => String(n).padStart(2, '0')
    const hours = s.hour24 ? two(now.getHours()) : String(now.getHours() % 12 || 12)
    const time = [hours, two(now.getMinutes()), ...(s.seconds ? [two(now.getSeconds())] : [])].join(':')
    if (time !== last) {
      last = time
      face.replaceChildren(s.clockStyle === 'blocks' ? blockTime(time) : time)
      const hour = now.getHours()
      const greeting = hour < 5 ? 'good night' : hour < 12 ? 'good morning' : hour < 18 ? 'good afternoon' : 'good evening'
      const day = {
        long: now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }),
        short: now.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
        iso: `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`,
        off: '',
      }[s.dateStyle]
      date.replaceChildren(
        ...(s.name.trim() ? [h('strong', {}, `${greeting}, ${s.name.trim()}`)] : []),
        ...(day ? [h('span', {}, s.hour24 ? day : `${day}, ${hour < 12 ? 'AM' : 'PM'}`)] : s.hour24 ? [] : [h('span', {}, hour < 12 ? 'AM' : 'PM')]),
      )
      if (s.progress !== 'off') {
        const [from, to] = progressSpan(now, s.progress)
        const pct = (now - from) / (to - from) * 100
        const left = (to - now) / 3600000
        const remaining = left >= 48 ? `${Math.floor(left / 24)} days left` : left >= 1 ? `${Math.floor(left)}h left` : `${Math.ceil(left * 60)}m left`
        const words = () => [h('span', {}, `${s.progress} ${Math.floor(pct)}%`), h('span', {}, remaining)]
        // Two copies of the text: the filled one is clipped, so letters invert where the bar covers them.
        bar.replaceChildren(h('div', { cls: 'under' }, words()), h('div', { cls: 'over', 'aria-hidden': 'true', style: `clip-path: inset(0 ${100 - pct}% 0 0)` }, words()))
      }
    }
    clockTimer = setTimeout(tick, 1000 - (Date.now() % 1000) + 5)
  }
  tick()
  return [face, date, s.progress !== 'off' && bar]
}

/* ---- search ---- */

const ENGINES = {
  google: 'https://www.google.com/search?q=%s',
  duckduckgo: 'https://duckduckgo.com/?q=%s',
  bing: 'https://www.bing.com/search?q=%s',
  brave: 'https://search.brave.com/search?q=%s',
  youtube: 'https://www.youtube.com/results?search_query=%s',
}
export const ENGINE_NAMES = {
  default: 'default', google: 'google', duckduckgo: 'duckduckgo', bing: 'bing', brave: 'brave', youtube: 'youtube', custom: 'custom',
}

export function toUrl(text) {
  text = text.trim()
  if (/^(https?|chrome|file|about):/i.test(text)) return URL.canParse(text) ? text : ''
  if (/\s/.test(text)) return ''
  if (/^localhost(:\d+)?([/?#]|$)/i.test(text) || /^\d{1,3}(\.\d{1,3}){3}(:\d+)?([/?#]|$)/.test(text)) return 'http://' + text
  if (/^[^\s/?#@]+\.[a-z][a-z0-9-]+(:\d+)?([/?#]|$)/i.test(text) && URL.canParse('https://' + text)) return 'https://' + text
  return ''
}

function go(text, newTab) {
  const { engine, customEngine } = data.settings
  const direct = toUrl(text)
  if (!direct && engine === 'default') {
    chrome.search.query({ text, disposition: newTab ? 'NEW_TAB' : 'CURRENT_TAB' })
    return
  }
  const template = engine === 'custom' ? customEngine : ENGINES[engine]
  const url = direct || template.replaceAll('%s', () => encodeURIComponent(text))
  if (newTab) chrome.tabs.create({ url })
  else chrome.tabs.update({ url })
}

function searchPanel() {
  const s = data.settings
  let hits = [], active = -1, asked = 0
  const list = h('div', { cls: 'hits', id: 'hits', role: 'listbox', hidden: true })
  const input = h('input', {
    id: 'q', type: 'text', placeholder: s.placeholder, 'aria-label': 'Search or type a URL', autocomplete: 'off', spellcheck: 'false',
    role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'hits',
  })
  const paint = () => {
    list.hidden = !hits.length
    input.setAttribute('aria-expanded', String(!!hits.length))
    list.replaceChildren(...hits.map((b, i) => {
      const a = row(b.url, b.title || host(b.url))
      a.id = 'hit-' + i
      a.tabIndex = -1
      a.setAttribute('role', 'option')
      a.setAttribute('aria-selected', String(i === active))
      return a
    }))
    active >= 0 ? input.setAttribute('aria-activedescendant', 'hit-' + active) : input.removeAttribute('aria-activedescendant')
  }
  const close = () => { asked++; hits = []; active = -1; paint() }
  input.addEventListener('input', async () => {
    const q = input.value.trim(), mine = ++asked
    if (!s.suggest || q.length < 2) return close()
    const found = await chrome.bookmarks.search(q)
    if (mine !== asked) return
    hits = found.filter(b => b.url && !/^javascript:/i.test(b.url)).slice(0, 6)
    active = -1
    paint()
  })
  input.addEventListener('keydown', e => {
    if (hits.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault()
      const n = hits.length + 1
      active = (active + 1 + (e.key === 'ArrowDown' ? 1 : -1) + n) % n - 1
      paint()
    } else if (e.key === 'Escape' && (hits.length || input.value)) {
      e.preventDefault()
      hits.length ? close() : (input.value = '')
    }
  })
  input.addEventListener('blur', () => setTimeout(close, 150))

  const engine = h('select', { id: 'engine', 'aria-label': 'Search engine', onchange: e => { patch({ engine: e.target.value }); focusSearch() } },
    Object.entries(ENGINE_NAMES).map(([v, name]) => h('option', { value: v }, name)))
  engine.value = s.engine

  return h('form', {
    cls: 'search', onsubmit: e => {
      e.preventDefault()
      const newTab = s.searchNewTab
      const text = active >= 0 ? hits[active].url : input.value.trim()
      if (!text) return
      if (active >= 0) newTab ? chrome.tabs.create({ url: text }) : chrome.tabs.update({ url: text })
      else go(text, newTab)
    },
  }, h('span', { cls: 'prompt', 'aria-hidden': 'true' }, '>'), input, engine, list)
}

export function focusSearch() {
  const q = document.getElementById('q')
  if (q) { q.focus(); q.select() }
}

/* ---- links ---- */

// Shortcuts are split into tabs by their group. The open tab is remembered in this browser only.
let openGroup = ''
try { openGroup = localStorage.getItem('group') ?? '' } catch {}
const groups = () => [...new Set(data.shortcuts.filter(s => toUrl(s.url)).map(s => s.group.trim() || 'links'))]

export function openTab(n) {
  const name = groups()[n]
  if (!name || !bodies.shortcuts?.isConnected) return
  openGroup = name
  try { localStorage.setItem('group', name) } catch {}
  const focused = bodies.shortcuts.querySelector('[role="tab"]:focus')
  fill('shortcuts', bodies.shortcuts).then(() => focused && bodies.shortcuts.querySelector('[aria-selected="true"]')?.focus())
}

function card(s) {
  const url = toUrl(s.url), name = s.name.trim() || host(url)
  return h('a', { cls: 'card', href: url, title: `${name}\n${url}`, ...linkTarget() },
    (data.settings.icons === 'accent' && siteIcon(host(url))) || favicon(url),
    h('span', { cls: 'about' }, h('b', { cls: 'name' }, name), h('small', {}, s.note.trim() || host(url))),
    h('span', { cls: 'go', 'aria-hidden': 'true' }, '↗'))
}

function shortcutsPanel() {
  const names = groups()
  const now = names.includes(openGroup) ? openGroup : names[0]
  const items = data.shortcuts.filter(s => toUrl(s.url) && (s.group.trim() || 'links') === now)
  const cards = data.settings.shortcutStyle === 'cards'
  const arrows = e => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (by) { e.preventDefault(); openTab((names.indexOf(now) + by + names.length) % names.length) }
  }
  return [
    h('div', { cls: 'tabs' },
      names.length > 1 && h('div', { cls: 'tablist', role: 'tablist', 'aria-label': 'Shortcut groups', onkeydown: arrows }, names.map((name, i) =>
        h('button', { type: 'button', role: 'tab', 'aria-selected': String(name === now), tabindex: name === now ? 0 : -1, onclick: () => openTab(i) }, `[${i + 1}] ${name}`))),
      h('button', { cls: 'edit', type: 'button', onclick: () => openDock('shortcuts') }, items.length ? '+ edit' : '+ add a shortcut')),
    h('div', { cls: cards ? 'cards' : 'tiles' }, items.map(s => (cards ? card(s) : row(toUrl(s.url), s.name.trim() || host(toUrl(s.url)))))),
  ]
}

// Bookmarks as a list of folders beside the links of the open one.
const isLink = n => n.url && !/^javascript:/i.test(n.url)
const allLinks = n => (n.children ? n.children.flatMap(allLinks) : isLink(n) ? [n] : [])
const linkGrid = nodes => h('div', { cls: 'links' }, nodes.map(n => row(n.url, n.title || host(n.url))))
let openFolder = ''
try { openFolder = localStorage.getItem('folder') ?? '' } catch {}

function folderContent(folder) {
  const links = folder.children.filter(isLink)
  return [
    links.length > 0 && linkGrid(links),
    ...folder.children.filter(c => c.children && allLinks(c).length).map(c =>
      h('details', { open: data.settings.foldersOpen }, h('summary', {}, h('span', { cls: 'name' }, c.title || 'folder'), h('span', { cls: 'count' }, allLinks(c).length)), h('div', { cls: 'kids' }, folderContent(c)))),
  ].filter(Boolean)
}

function folderView(roots) {
  roots = roots.filter(r => r.children && allLinks(r).length)
  if (!roots.length) return empty('No bookmarks yet. Press Ctrl+D on any page to add one.')
  const many = roots.length > 1
  // Links that sit directly in a root get an entry of their own, ahead of its folders.
  const groups = roots.map(r => {
    const loose = r.children.filter(isLink)
    return { title: r.title, folders: [
      ...(loose.length ? [{ id: r.id, title: many ? 'unsorted' : r.title, children: loose }] : []),
      ...r.children.filter(c => c.children && allLinks(c).length),
    ] }
  })
  const folders = groups.flatMap(g => g.folders), everything = roots.flatMap(allLinks)
  const pane = h('div', { cls: 'pane' })
  const filter = h('input', { type: 'text', id: 'find-bookmark', placeholder: `filter ${everything.length} bookmarks`, 'aria-label': 'Filter bookmarks', autocomplete: 'off', spellcheck: 'false' })
  const buttons = new Map(folders.map(f => [f, h('button', { type: 'button', cls: 'row', title: f.title, onclick: () => { filter.value = ''; open(f) } },
    h('span', { cls: 'name' }, f.title || 'folder'), h('span', { cls: 'count' }, allLinks(f).length))]))
  const mark = f => buttons.forEach((b, x) => b.setAttribute('aria-current', String(x === f)))
  const open = f => {
    openFolder = f.id
    try { localStorage.setItem('folder', f.id) } catch {}
    mark(f)
    pane.replaceChildren(...folderContent(f))
    pane.scrollTop = 0
  }
  const current = () => folders.find(f => f.id === openFolder) ?? folders[0]
  filter.addEventListener('input', () => {
    const words = filter.value.toLowerCase().split(/\s+/).filter(Boolean)
    if (!words.length) return open(current())
    const found = everything.filter(n => { const t = `${n.title} ${n.url}`.toLowerCase(); return words.every(w => t.includes(w)) })
    mark(null)
    pane.replaceChildren(found.length ? linkGrid(found.slice(0, 200)) : empty('No bookmark matches that.'), ...(found.length > 200 ? [empty(`Showing 200 of ${found.length}. Type more to narrow it down.`)] : []))
    pane.scrollTop = 0
  })
  filter.addEventListener('keydown', e => {
    if (e.key === 'Escape' && filter.value) { e.preventDefault(); filter.value = ''; open(current()) }
    else if (e.key === 'Enter') pane.querySelector('a')?.click()
  })
  const start = current()
  open(start)
  const nav = h('nav', { 'aria-label': 'Bookmark folders' }, groups.flatMap(g => [many && h('h3', {}, g.title), ...g.folders.map(f => buttons.get(f))]).filter(Boolean))
  // Once on the page, bring the remembered folder into view.
  requestAnimationFrame(() => {
    const b = buttons.get(start).getBoundingClientRect(), box = nav.getBoundingClientRect()
    if (b.bottom > box.bottom) nav.scrollTop = b.top - box.top - box.height / 2
  })
  return h('div', { cls: 'folders' },
    h('label', { cls: 'filter' }, h('span', { cls: 'prompt', 'aria-hidden': 'true' }, '>'), filter),
    nav, pane)
}

async function bookmarksPanel() {
  const s = data.settings
  const tree = await chrome.bookmarks.getTree()
  const find = (nodes, id) => { for (const n of nodes) { if (n.id === id) return n; const f = n.children && find(n.children, id); if (f) return f } }
  const chosen = s.bookmarkRoot && find(tree, s.bookmarkRoot)
  if (s.bookmarkStyle === 'folders') return folderView(chosen ? [chosen] : tree[0].children)
  const roots = chosen ? chosen.children ?? [] : tree[0].children
  const build = (n, depth) => {
    if (n.url) return /^javascript:/i.test(n.url) ? null : row(n.url, n.title || host(n.url))
    const kids = n.children.map(c => build(c, depth + 1)).filter(Boolean)
    if (!kids.length) return null
    return h('details', { open: s.foldersOpen && depth < 2 }, h('summary', {}, n.title || 'folder'), h('div', { cls: 'kids' }, kids))
  }
  const rows = roots.map(n => build(n, 0)).filter(Boolean)
  return rows.length ? rows : empty('No bookmarks yet. Press Ctrl+D on any page to add one.')
}

async function topPanel() {
  const sites = (await chrome.topSites.get()).slice(0, data.settings.topCount)
  return sites.length ? sites.map(t => row(t.url, t.title || host(t.url))) : empty('Sites you visit often will show up here.')
}

async function recentPanel() {
  const closed = await chrome.sessions.getRecentlyClosed({ maxResults: 25 })
  const rows = closed.flatMap(c => {
    const tab = c.tab
    if (tab) return /^chrome:\/\/newtab/.test(tab.url) ? [] : [{ id: tab.sessionId, url: tab.url, title: tab.title || host(tab.url) }]
    const n = c.window.tabs?.length ?? 0
    return n ? [{ id: c.window.sessionId, url: c.window.tabs[0].url, title: `window with ${n} ${n === 1 ? 'tab' : 'tabs'}` }] : []
  }).slice(0, data.settings.recentCount)
  return rows.length
    ? rows.map(r => h('button', { cls: 'row', type: 'button', title: `Reopen ${r.title}`, onclick: () => chrome.sessions.restore(r.id) }, favicon(r.url), h('span', { cls: 'name' }, r.title)))
    : empty('Tabs you close will show up here.')
}

/* ---- tasks and notes ---- */

function tasksPanel() {
  const list = h('ul', { cls: 'tasks' })
  const paint = () => {
    const done = data.tasks.filter(t => t.done).length
    list.replaceChildren(...data.tasks.map(t => h('li', { cls: t.done ? 'done' : null },
      h('label', { cls: 'row' },
        h('input', { type: 'checkbox', checked: t.done, onchange: e => set('tasks', data.tasks.map(x => (x.id === t.id ? { ...x, done: e.target.checked } : x))) }),
        h('span', { cls: 'name' }, t.text)),
      h('button', { type: 'button', cls: 'remove', 'aria-label': `Delete ${t.text}`, title: 'Delete', onclick: () => set('tasks', data.tasks.filter(x => x.id !== t.id)) }, '×'))))
    clear.hidden = !done
    clear.textContent = `clear ${done} done`
  }
  const clear = h('button', { type: 'button', cls: 'row quiet', onclick: () => set('tasks', data.tasks.filter(t => !t.done)) })
  const input = h('input', { id: 'new-task', type: 'text', placeholder: 'add a task', 'aria-label': 'Add a task', autocomplete: 'off' })
  const form = h('form', {
    cls: 'add', onsubmit: e => {
      e.preventDefault()
      const text = input.value.trim()
      if (!text) return
      input.value = ''
      set('tasks', [...data.tasks, { id: crypto.randomUUID(), text, done: false }])
    },
  }, h('span', { cls: 'glyph', 'aria-hidden': 'true' }, '+'), input)
  refreshers.tasks = paint
  paint()
  return [form, list, clear]
}

function notesPanel() {
  const area = h('textarea', { id: 'notes', placeholder: 'write anything, it saves as you type', 'aria-label': 'Notes', spellcheck: 'false', oninput: e => set('notes', e.target.value) })
  area.value = data.notes
  // Only another tab's edit replaces the text, so typing never moves the cursor.
  refreshers.notes = remote => { if (remote) area.value = data.notes }
  return area
}

/* ---- layout ---- */

const BUILD = {
  profile: profilePanel,
  clock: clockPanel, search: searchPanel, shortcuts: shortcutsPanel, bookmarks: bookmarksPanel,
  top: topPanel, recent: recentPanel, tasks: tasksPanel, notes: notesPanel,
}

async function fill(id, body) {
  let content
  try { content = await BUILD[id]() } catch (e) { content = empty(`Could not load this panel: ${e.message}`) }
  body.replaceChildren(...[content].flat().filter(Boolean))
}

const bodies = {}
export function refreshPanel(key, remote) {
  if (key === 'shortcuts' && bodies.shortcuts?.isConnected) {
    document.getElementById('hint-tabs').hidden = groups().length < 2
    fill('shortcuts', bodies.shortcuts)
  }
  else refreshers[key]?.(remote)
}

export function renderPanels() {
  clearTimeout(clockTimer)
  for (const k in refreshers) delete refreshers[k]
  for (const k in bodies) delete bodies[k]
  const typed = document.getElementById('q')?.value
  document.getElementById('hint-tabs').hidden = !data.settings.panels.some(p => p.id === 'shortcuts' && p.on) || groups().length < 2
  const used = COLUMNS.filter(c => data.settings.panels.some(p => p.on && p.col === c))
  columns.dataset.columns = used.join(' ')
  columns.replaceChildren(...used.map(col => h('div', { cls: 'column', 'data-col': col },
    data.settings.panels.filter(p => p.on && p.col === col).map(p => {
      const body = bodies[p.id] = h('div', { cls: 'body' })
      fill(p.id, body).then(() => { if (p.id === 'search' && typed) document.getElementById('q').value = typed })
      return h('fieldset', { cls: 'panel' + (p.grow ? ' grow' : ''), 'data-panel': p.id, 'aria-label': p.label || p.id },
        p.label && h('legend', { draggable: 'true', title: 'Drag to move this panel' }, p.label), body)
    }))))
  addGrips()
}

// Panels move by dragging their label.
let dragged = null
const clearMarks = () => columns.querySelectorAll('.drop-before, .drop-after').forEach(el => el.classList.remove('drop-before', 'drop-after'))
columns.addEventListener('dragstart', e => {
  if (!e.target.matches?.('legend')) return
  dragged = e.target.parentElement.dataset.panel
  e.dataTransfer.effectAllowed = 'move'
  e.dataTransfer.setData('text/plain', dragged)
})
columns.addEventListener('dragend', () => { dragged = null; clearMarks() })
const dropSpot = e => {
  const el = e.target.closest?.('.panel')
  if (!el) return null
  const box = el.getBoundingClientRect()
  return { el, after: e.clientY > box.top + box.height / 2 }
}
columns.addEventListener('dragover', e => {
  if (!dragged) return
  e.preventDefault()
  clearMarks()
  const spot = dropSpot(e)
  if (spot && spot.el.dataset.panel !== dragged) spot.el.classList.add(spot.after ? 'drop-after' : 'drop-before')
})
columns.addEventListener('drop', e => {
  if (!dragged) return
  e.preventDefault()
  const spot = dropSpot(e)
  const col = e.target.closest?.('.column')?.dataset.col
  if (!col || spot?.el.dataset.panel === dragged) return
  const panels = data.settings.panels.filter(p => p.id !== dragged)
  const moved = { ...data.settings.panels.find(p => p.id === dragged), col }
  const at = spot ? panels.findIndex(p => p.id === spot.el.dataset.panel) + (spot.after ? 1 : 0) : panels.length
  panels.splice(at, 0, moved)
  dragged = null
  patch({ panels })
})
