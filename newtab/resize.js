// Resizing by dragging: a panel's bottom edge sets its height, a side column's inner edge sets its width.
import { h } from './dom.js'
import { data, patch } from './store.js'

const columns = document.getElementById('columns')
const MIN = PANEL_HEIGHT[0]
const panelEls = () => [...columns.querySelectorAll('.panel')]
const idOf = el => el.dataset.panel

function size(el, px) {
  el.classList.toggle('sized', px > 0)
  px > 0 ? el.style.setProperty('--height', px + 'px') : el.style.removeProperty('--height')
}

// Heights are plain styles, so changing one keeps every panel's content and scroll position.
export function applySizes() {
  for (const el of panelEls()) size(el, data.settings.panels.find(p => p.id === idOf(el)).size)
}

const saveHeights = heights => patch({ panels: data.settings.panels.map(p => (heights.has(p.id) ? { ...p, size: Math.round(heights.get(p.id)) } : p)) })
const fits = () => data.settings.fillHeight && innerHeight > 800 && columns.clientWidth > 980

// While the page fits the window, a growing panel takes free space first, then room from stretchy panels, then from sized ones.
function heightDrag(panel) {
  const start = panel.getBoundingClientRect().height
  const all = [...panel.parentElement.querySelectorAll('.panel')]
  const at = all.indexOf(panel)
  const others = [...all.slice(at + 1), ...all.slice(0, at)].map(el => ({ el, tall: el.getBoundingClientRect().height, sized: el.classList.contains('sized') }))
  const spare = panel.parentElement.getBoundingClientRect().bottom - all.at(-1).getBoundingClientRect().bottom
    + others.filter(o => !o.sized && o.el.classList.contains('grow')).reduce((sum, o) => sum + Math.max(0, o.tall - parseFloat(getComputedStyle(o.el).minHeight)), 0)
  const limited = fits()
  return move => {
    const heights = new Map()
    let want = Math.min(PANEL_HEIGHT[1], Math.max(MIN, start + move))
    let short = limited ? want - start - spare : 0
    for (const o of others) {
      if (!o.sized) continue
      const give = Math.max(0, Math.min(short, o.tall - MIN))
      if (give > 0) { heights.set(idOf(o.el), o.tall - give); short -= give }
      size(o.el, heights.get(idOf(o.el)) ?? data.settings.panels.find(p => p.id === idOf(o.el)).size)
    }
    if (short > 0) want = Math.max(MIN, want - short)
    heights.set(idOf(panel), want)
    size(panel, want)
    return () => saveHeights(heights)
  }
}

function widthDrag(side) {
  const key = side + 'Width', [min, max] = LIMITS[key]
  const start = columns.querySelector(`[data-col="${side}"]`).getBoundingClientRect().width
  const widest = Math.min(max, columns.clientWidth * 0.36) // the same cap as in newtab.css
  return move => {
    const width = Math.round(Math.max(min, Math.min(widest, start + (side === 'left' ? move : -move))))
    document.documentElement.style.setProperty('--' + side, width + 'px')
    return () => patch({ [key]: width })
  }
}

function grip(cls, axis, begin, reset) {
  const el = h('div', { cls: 'grip ' + cls, 'aria-hidden': 'true', title: 'Drag to resize, double-click to reset' })
  el.addEventListener('dblclick', reset)
  el.addEventListener('pointerdown', e => {
    if (e.button !== 0) return
    e.preventDefault()
    const from = e[axis], drag = begin()
    let save = null
    el.setPointerCapture(e.pointerId)
    el.classList.add('held')
    const stop = new AbortController()
    const on = (target, type, fn) => target.addEventListener(type, fn, { signal: stop.signal, capture: true })
    const end = keep => {
      stop.abort()
      el.classList.remove('held')
      if (keep && save) return save()
      applySizes()
      applyLook(data.settings)
    }
    on(el, 'pointermove', ev => { if (save || Math.abs(ev[axis] - from) > 2) save = drag(ev[axis] - from) })
    on(el, 'pointerup', () => end(true))
    on(el, 'pointercancel', () => end(false))
    on(window, 'keydown', ev => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); end(false) } })
  })
  return el
}

export function addGrips() {
  applySizes()
  for (const el of panelEls()) el.append(grip('tall', 'clientY', () => heightDrag(el), () => saveHeights(new Map([[idOf(el), 0]]))))
  if (!columns.querySelector('[data-col="center"]')) return
  for (const side of ['left', 'right']) {
    columns.querySelector(`[data-col="${side}"]`)?.append(grip('wide ' + side, 'clientX', () => widthDrag(side), () => patch({ [side + 'Width']: DEFAULTS[side + 'Width'] })))
  }
}
