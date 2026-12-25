// All saved data lives in chrome.storage.local; open tabs stay in step through onChanged.
const cleanTasks = v => Array.isArray(v)
  ? v.filter(t => typeof t?.text === 'string').map(t => ({ id: String(t.id ?? crypto.randomUUID()), text: t.text, done: !!t.done }))
  : []

const LINKS = [
  { name: 'github', url: 'https://github.com' },
  { name: 'youtube', url: 'https://www.youtube.com' },
  { name: 'reddit', url: 'https://www.reddit.com' },
  { name: 'gmail', url: 'https://mail.google.com' },
  { name: 'discord', url: 'https://discord.com/app' },
  { name: 'wikipedia', url: 'https://en.wikipedia.org' },
]
const PROJECTS = [
  { name: 'CrackOrTrap', url: 'https://github.com/ShadowGrey000/CrackOrTrap', note: 'Cloud + offline scanners with AI malware verdicts' },
  { name: 'T3-Model-Router', url: 'https://github.com/ShadowGrey000/T3-Model-Router', note: 'AI model routing for T3 Code' },
  { name: 'wallpaper-creator', url: 'https://github.com/ShadowGrey000/wallpaper-creator', note: 'Video to editable Wallpaper Engine scenes' },
  { name: 'yt-dlp-studio', url: 'https://github.com/ShadowGrey000/yt-dlp-studio', note: 'Desktop UI + extension for yt-dlp downloads' },
  { name: 'Discord-system24', url: 'https://github.com/ShadowGrey000/Discord-system24-And-Vertical-Servers-Theme-For-Browser', note: 'system24 + vertical servers for Discord Web' },
  { name: 'YTMusic-system24', url: 'https://github.com/ShadowGrey000/YTMusic-system24-Theme-For-Browser', note: 'Terminal-style YouTube Music theme' },
].map(p => ({ ...p, group: 'projects' }))

function cleanShortcuts(v) {
  const list = (Array.isArray(v) ? v : LINKS).filter(s => typeof s?.url === 'string')
  // Lists saved before groups existed get the projects tab added once.
  const ungrouped = !Array.isArray(v) || (list.length > 0 && list.every(s => s.group === undefined))
  return [...list, ...(ungrouped ? PROJECTS : [])]
    .map(s => ({ name: String(s.name ?? ''), url: s.url, group: String(s.group ?? 'links').slice(0, 30), note: String(s.note ?? '').slice(0, 200) }))
}

export const cleaners = {
  settings: cleanSettings,
  tasks: cleanTasks,
  shortcuts: cleanShortcuts,
  notes: v => (typeof v === 'string' ? v : ''),
  background: v => (typeof v === 'string' && v.startsWith('data:image/') ? v : ''),
}
// The background image can be megabytes, so it is read on its own and never holds up the page.
const KEYS = Object.keys(cleaners).filter(k => k !== 'background')

export const data = { background: '' }
const listeners = new Set()
export const onChange = fn => listeners.add(fn)

const pending = new Map()
let timer
let saveError = () => {}
export const onSaveError = fn => { saveError = fn }

function flush() {
  clearTimeout(timer)
  if (!pending.size) return
  const batch = Object.fromEntries(pending)
  pending.clear()
  chrome.storage.local.set(batch).catch(e => saveError(e.message))
}
addEventListener('pagehide', flush)

function mirror() {
  try { localStorage.setItem('settings', JSON.stringify({ ...data.settings, customCss: '' })) } catch {}
}

export function set(key, value) {
  const before = data[key]
  data[key] = cleaners[key](value)
  if (key === 'settings') mirror()
  pending.set(key, data[key])
  clearTimeout(timer)
  timer = setTimeout(flush, 150)
  for (const fn of listeners) fn(key, before, false)
}

export async function load() {
  const saved = await chrome.storage.local.get(KEYS)
  for (const k of KEYS) data[k] = cleaners[k](saved[k])
  mirror()
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return
    for (const [k, { newValue }] of Object.entries(changes)) {
      if (!cleaners[k] || pending.has(k)) continue
      const next = cleaners[k](newValue)
      if (JSON.stringify(next) === JSON.stringify(data[k])) continue
      const before = data[k]
      data[k] = next
      for (const fn of listeners) fn(k, before, true)
    }
  })
}

export async function loadBackground() {
  const saved = await chrome.storage.local.get('background')
  if (!pending.has('background')) data.background = cleaners.background(saved.background)
}

// Settings undo: a drag on a slider counts as one step.
const history = []
let lastPush = { key: '', time: 0 }
export function patch(change) {
  const key = Object.keys(change).join()
  const now = Date.now()
  if (key !== lastPush.key || now - lastPush.time > 800) history.push(data.settings)
  if (history.length > 50) history.shift()
  lastPush = { key, time: now }
  set('settings', { ...data.settings, ...change })
}
export const canUndo = () => history.length > 0
export function undo() {
  if (!history.length) return
  lastPush = { key: '', time: 0 }
  set('settings', history.pop())
}
