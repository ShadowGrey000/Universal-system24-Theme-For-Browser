import { data, load, loadBackground, onChange, onSaveError, patch } from './store.js'
import { renderPanels, refreshPanel, focusSearch, openTab } from './panels.js'
import { openDock, closeDock, dockOpen, refreshDock } from './settings.js'
import { applySizes } from './resize.js'
import { syncRest } from './rest.js'
import { syncFx } from './fx.js'
import { syncCursor } from './cursor.js'
import { syncPresence, onPresence } from './presence.js'
import { paintTopbar, paintPresence } from './profile.js'

const safeMode = new URLSearchParams(location.search).has('safe')
const customStyle = document.head.appendChild(document.createElement('style'))

// Settings that only change styling, so panels keep their state while a slider moves.
const LOOK_ONLY = new Set([
  'flavor', 'colors', 'borderAlpha', 'font', 'fontSize', 'fontWeight', 'tracking', 'lowercase',
  'gap', 'border', 'radius', 'pad', 'row', 'labels', 'labelColor', 'hoverBorder', 'animations',
  'bgDim', 'bgBlur', 'panelAlpha', 'panelBlur', 'fullWidth', 'maxWidth', 'leftWidth', 'rightWidth', 'fillHeight',
  'hints', 'clockSize', 'shortcutWidth', 'theme', 'themeLines', 'customCss',
  'corners', 'cursor', 'smoothness', 'restAway', 'grid', 'glow', 'beams', 'particles', 'mouseGlow', 'scanlines', 'hudFrame', 'topbar', 'swatches', 'hubLabel',
])

function look() {
  applyLook(data.settings)
  customStyle.textContent = safeMode ? '' : data.settings.customCss
  document.getElementById('hint-wide').setAttribute('aria-pressed', String(data.settings.fullWidth))
  tabIcon()
  syncRest()
  syncFx()
  syncCursor()
  syncPresence()
  paintTopbar()
}

// The browser tab's icon follows the accent color.
function tabIcon() {
  const { accent2, bg4 } = data.settings.colors
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="${bg4}" d="M0 0h32v32H0z"/><path fill="none" stroke="${accent2}" stroke-width="3" d="M2.5 2.5h27v27h-27z"/><path fill="${accent2}" d="M10 9h12v14H10z"/></svg>`
  document.querySelector('link[rel="icon"]').href = 'data:image/svg+xml,' + encodeURIComponent(svg)
}

function background() {
  const el = document.getElementById('backdrop')
  el.style.backgroundImage = data.background ? `url("${data.background}")` : ''
  document.documentElement.classList.toggle('has-image', !!data.background)
}

onSaveError(message => {
  document.getElementById('save-error')?.remove()
  const el = document.createElement('p')
  el.id = 'save-error'
  el.role = 'alert'
  el.textContent = `Your last change was not saved: ${message}`
  document.body.append(el)
})

onPresence(() => { paintTopbar(); paintPresence() })
await load()
look()
renderPanels()
loadBackground().then(() => { background(); refreshDock() })

onChange((key, before, remote) => {
  if (key === 'settings') {
    look()
    const s = data.settings
    const plain = v => JSON.stringify(v, (k, x) => (k === 'size' ? undefined : x)) // panel heights are only styling
    const changed = Object.keys(s).filter(k => plain(s[k]) !== plain(before[k]))
    applySizes()
    if (changed.some(k => !LOOK_ONLY.has(k))) renderPanels()
  } else if (key === 'background') background()
  else refreshPanel(key, remote)
  refreshDock(key, remote)
})

const toggleWide = () => patch({ fullWidth: !data.settings.fullWidth })
document.getElementById('hint-search').onclick = focusSearch
document.getElementById('hint-wide').onclick = toggleWide
document.getElementById('hint-settings').onclick = () => (dockOpen() ? closeDock() : openDock())

addEventListener('keydown', e => {
  const typing = e.target.closest?.('input, textarea, select')
  if ((e.ctrlKey || e.metaKey) && e.key === ',') {
    e.preventDefault()
    dockOpen() ? closeDock() : openDock()
  } else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault()
    focusSearch()
  } else if (/^[1-9]$/.test(e.key) && !typing && !dockOpen() && !e.ctrlKey && !e.metaKey && !e.altKey) openTab(e.key - 1)
  else if (e.key === 'f' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) toggleWide()
  else if (e.key === 'Escape' && dockOpen() && !e.defaultPrevented) closeDock()
})

// chrome:// and file: links are blocked as plain links, so open them through the tabs API.
addEventListener('click', e => {
  const a = e.target.closest?.('a[href]')
  if (!a || !/^(chrome|file|about|edge|brave):/i.test(a.href)) return
  e.preventDefault()
  if (a.target === '_blank' || e.ctrlKey || e.metaKey) chrome.tabs.create({ url: a.href, active: false })
  else chrome.tabs.update({ url: a.href })
})

if (location.hash === '#settings') openDock()
