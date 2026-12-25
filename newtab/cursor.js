// The SHADOW site's pointer: a sharp vector arrow, a square that follows links, a light trail and click ripples.
import { data } from './store.js'
import { h } from './dom.js'

const root = document.documentElement
const fine = matchMedia('(hover: hover) and (pointer: fine)')
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const CLICKABLE = 'a, button, label, select, summary, legend, input[type="checkbox"], input[type="range"], input[type="color"], input[type="file"]'
const TYPING = 'textarea, input[type="text"], input[type="url"], .grip' // these keep their usual text or resize cursor

const canvas = h('canvas', { id: 'trail', width: 1, height: 1, hidden: true })
const ctx = canvas.getContext('2d')
const arrow = h('div', { id: 'pointer' })
arrow.innerHTML = '<svg viewBox="0 0 28 28"><path class="body" d="M2 2v22l6.5-5.8L13 26l3.4-1.8-4.5-7.7H21z"/><path class="shine" d="M4.5 6.2v12.2l3.9-3.6h6.8z"/></svg>'
const box = h('div', { id: 'reticle' })
document.body.append(h('div', { 'aria-hidden': 'true' }, canvas, box, arrow))

let mode = 'off', rgb = '', frame = 0, last = 0
let x = 0, y = 0, bx = 0, by = 0, shown = false, sized = false
let trail = [], sparks = [], ripples = []

function resize() {
  const ratio = Math.min(devicePixelRatio || 1, 2)
  canvas.width = innerWidth * ratio
  canvas.height = innerHeight * ratio
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  sized = true
}

function hide() {
  shown = false
  root.classList.remove('own-cursor')
}

// Runs only while something is still moving or fading.
function draw(now) {
  const step = Math.min((now - last) / 16.7, 3)
  last = now
  ctx.clearRect(0, 0, innerWidth, innerHeight)
  bx += (x - bx) * Math.min(1, 0.22 * step)
  by += (y - by) * Math.min(1, 0.22 * step)
  box.style.translate = `${bx}px ${by}px`

  const fade = list => list.filter(p => (p.life -= 0.055 * step) > 0)
  trail = fade(trail)
  sparks = fade(sparks)
  ripples = fade(ripples)

  ctx.lineCap = 'round'
  for (let i = 1; i < trail.length; i++) {
    const t = i / trail.length, alpha = t * trail[i].life
    for (const [strength, size] of [[0.26, 10], [0.85, 3.2]]) {
      ctx.strokeStyle = `rgba(${rgb}, ${alpha * strength})`
      ctx.lineWidth = Math.max(0.8, t * size)
      ctx.beginPath()
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y)
      ctx.lineTo(trail[i].x, trail[i].y)
      ctx.stroke()
    }
  }
  for (const s of sparks) {
    s.x += s.vx * step
    s.y += s.vy * step
    ctx.fillStyle = `rgba(${rgb}, ${s.life * 0.85})`
    ctx.fillRect(s.x, s.y, s.size, s.size)
  }
  ctx.lineWidth = 1.4
  for (const r of ripples) {
    r.r += 2.6 * step
    ctx.strokeStyle = `rgba(${rgb}, ${r.life * 0.85})`
    ctx.strokeRect(r.x - r.r, r.y - r.r, r.r * 2, r.r * 2)
  }
  const busy = trail.length || sparks.length || ripples.length || Math.hypot(x - bx, y - by) > 0.3
  frame = busy ? requestAnimationFrame(draw) : 0
  if (!busy) canvas.hidden = true // an empty layer this size still costs time on every frame
}
function wake() {
  if (frame) return
  if (!sized) resize()
  canvas.hidden = false
  last = performance.now()
  frame = requestAnimationFrame(draw)
}

addEventListener('pointermove', e => {
  if (mode === 'off' || e.pointerType !== 'mouse') return
  const speed = shown ? Math.hypot(e.clientX - x, e.clientY - y) : 0
  if (!shown) { bx = e.clientX; by = e.clientY; trail = [] }
  shown = true
  x = e.clientX
  y = e.clientY
  arrow.style.translate = `${x}px ${y}px`
  root.classList.toggle('own-cursor', mode === 'full')
  root.classList.toggle('on-text', !!e.target.closest?.(TYPING))
  root.classList.toggle('on-link', !!e.target.closest?.(CLICKABLE))
  if (calm.matches) return
  trail.push({ x: x + 2, y: y + 2, life: 1 })
  if (trail.length > 26) trail.shift()
  if (speed > 8 && sparks.length < 36) {
    const near = n => (Math.random() - 0.5) * n
    sparks.push({ x: x + 2 + near(4), y: y + 2 + near(4), vx: near(1.1), vy: near(1.1), size: 1.5 + Math.random() * 1.8, life: 1 })
  }
  wake()
}, { passive: true })

addEventListener('pointerdown', e => {
  if (mode === 'off' || e.pointerType !== 'mouse' || calm.matches) return
  ripples.push({ x: e.clientX + 2, y: e.clientY + 2, r: 4, life: 1 })
  wake()
})
root.addEventListener('pointerleave', hide)
addEventListener('dragstart', hide) // the browser draws its own cursor while dragging
addEventListener('blur', hide)
addEventListener('resize', () => { sized = false; if (frame) resize() })

export function syncCursor() {
  const s = data.settings
  mode = fine.matches ? s.cursor : 'off'
  rgb = [1, 3, 5].map(i => parseInt(s.colors.accent2.slice(i, i + 2), 16)).join(', ')
  if (mode !== 'full') root.classList.remove('own-cursor')
}
