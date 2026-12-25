// The moving backdrop from the SHADOW site: light beams on the grid, drifting squares, a glow under the pointer.
// The grid and scanlines are CSS; everything that moves shares the one timer below.
import { data } from './store.js'
import { resting, onRest } from './rest.js'

const GRID = 48 // matches .grid in newtab.css
const layer = document.getElementById('fx')
const canvas = layer.querySelector('canvas')
const ctx = canvas.getContext('2d')
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const mouse = { x: 0, y: 0, on: false }
let width = 0, height = 0, beams = [], motes = [], rgb = '', frame = 0, timer = 0, last = 0, drift = 0

// Every frame repaints the whole window, so fast screens skip some. The wait ends just before the wanted refresh.
const WAIT = { 30: 29, 60: 12, full: 0 }
function next() {
  const wait = WAIT[data.settings.smoothness]
  if (wait) timer = setTimeout(() => { frame = requestAnimationFrame(draw) }, wait)
  else frame = requestAnimationFrame(draw)
}
function stop() {
  clearTimeout(timer)
  cancelAnimationFrame(frame)
}

// The soft glows sway between two spots, each at its own pace in seconds. CSS animations would redraw at the screen's full rate.
const orbs = [...layer.querySelectorAll('.orb')].map((el, i) => ({ el, pace: [19, 23, 15][i], from: i === 1 ? 1 : 0 }))
function sway(step) {
  drift += step / 60
  for (const { el, pace, from } of orbs) {
    const t = 0.5 - 0.5 * Math.cos(Math.PI * (drift / pace + from))
    el.style.transform = `translate(${-6 + 22 * t}%, ${-5 + 19 * t}%) scale(${1 + 0.12 * t})`
  }
}

const rand = (min, max) => min + Math.random() * (max - min)
const line = size => Math.floor(rand(0, size) / GRID) * GRID

// A beam runs along one axis: `at` is its head, `row` the grid line it follows.
function newBeam(anywhere) {
  const flat = Math.random() > 0.45, dir = Math.random() > 0.5 ? 1 : -1
  const span = flat ? width : height
  return { flat, dir, speed: rand(1.6, 4), len: rand(90, 230), alpha: rand(0.28, 0.7), row: line(flat ? height : width), at: anywhere ? rand(0, span) : dir > 0 ? 0 : span }
}
const newMote = () => ({ x: rand(0, width), y: rand(0, height), vx: rand(-0.17, 0.17), vy: rand(-0.55, -0.15), size: rand(1.2, 3), phase: rand(0, 6.28), speed: rand(0.015, 0.04) })

function fit(list, count, make) {
  while (list.length < count) list.push(make(true))
  list.length = count
}

function resize() {
  const ratio = Math.min(devicePixelRatio || 1, 2)
  width = innerWidth
  height = innerHeight
  canvas.width = width * ratio
  canvas.height = height * ratio
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  for (const b of beams) if (b.row > (b.flat ? height : width)) b.row = line(b.flat ? height : width)
}

function draw(now) {
  const step = Math.min((now - last) / 16.7, 3) // same speed on any refresh rate
  last = now
  if (data.settings.glow) sway(step)
  ctx.clearRect(0, 0, width, height)

  if (mouse.on && data.settings.mouseGlow) {
    const g = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 240)
    g.addColorStop(0, `rgba(${rgb}, 0.12)`)
    g.addColorStop(0.5, `rgba(${rgb}, 0.04)`)
    g.addColorStop(1, `rgba(${rgb}, 0)`)
    ctx.fillStyle = g
    ctx.fillRect(mouse.x - 240, mouse.y - 240, 480, 480)
  }

  beams.forEach((b, i) => {
    b.at += b.speed * b.dir * step
    const tail = b.at - b.len * b.dir
    const g = b.flat ? ctx.createLinearGradient(tail, 0, b.at, 0) : ctx.createLinearGradient(0, tail, 0, b.at)
    g.addColorStop(0, `rgba(${rgb}, 0)`)
    g.addColorStop(1, `rgba(${rgb}, ${b.alpha})`)
    ctx.fillStyle = g
    const from = Math.min(tail, b.at)
    b.flat ? ctx.fillRect(from, b.row, b.len, 1.5) : ctx.fillRect(b.row, from, 1.5, b.len)
    ctx.fillStyle = `rgba(${rgb}, ${Math.min(1, b.alpha + 0.35)})`
    b.flat ? ctx.fillRect(b.at - 1.5, b.row - 1, 3, 3) : ctx.fillRect(b.row - 1, b.at - 1.5, 3, 3)
    if (b.dir > 0 ? tail > (b.flat ? width : height) : tail < 0) beams[i] = newBeam(false)
  })

  for (const m of motes) {
    m.x = (m.x + m.vx * step + width) % width
    m.y = (m.y + m.vy * step + height) % height
    m.phase += m.speed * step
    ctx.fillStyle = `rgba(${rgb}, ${0.42 + 0.22 * Math.sin(m.phase)})`
    ctx.fillRect(m.x, m.y, m.size, m.size)
  }
  next()
}

export function syncFx() {
  const s = data.settings
  rgb = [1, 3, 5].map(i => parseInt(s.colors.accent2.slice(i, i + 2), 16)).join(', ')
  if (!width) resize()
  fit(beams, s.beams, newBeam)
  fit(motes, s.particles, newMote)
  stop()
  if (!calm.matches && (s.glow || s.beams || s.particles || s.mouseGlow)) {
    if (resting()) return // keeps the last picture
    last = performance.now()
    frame = requestAnimationFrame(draw)
  } else ctx.clearRect(0, 0, width, height)
}
onRest(syncFx)

addEventListener('resize', resize)
calm.addEventListener('change', syncFx)
addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = e.pointerType === 'mouse' }, { passive: true })
document.documentElement.addEventListener('pointerleave', () => { mouse.on = false })

/* ---- frame: the instrument rails at the window's edges ---- */

// One corner's rail, drawn for the top left. CSS mirrors it into the other three corners.
function rail(corner) {
  const NS = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('class', 'rail ' + corner)
  svg.setAttribute('viewBox', '0 0 30 300')
  const rect = (cls, x, y, w, h) => {
    const r = document.createElementNS(NS, 'rect')
    for (const [k, v] of Object.entries({ class: cls, x, y, width: w, height: h })) r.setAttribute(k, v)
    svg.append(r)
  }
  rect('lit', 0, 0, 12, 2); rect('lit', 0, 0, 2, 12); rect('part', 9, 9, 13, 13)
  rect('box', 0.5, 36.5, 29, 148); rect('lit', 9, 46, 12, 12); rect('part', 9, 68, 12, 62); rect('part', 9, 138, 12, 36)
  rect('box', 0.5, 192.5, 29, 100)
  if (corner === 'tl' || corner === 'br') {
    [8, 12, 6, 10, 13, 7, 9, 5, 12, 8, 11, 6, 9].forEach((w, i) => rect('part', 22 - w, 202 + i * 6.5, w, 3))
  } else {
    for (let i = 0; i < 24; i++) rect(i === 0 ? 'lit' : 'part', 9 + (i % 2) * 8, 202 + Math.floor(i / 2) * 7, 3, 3)
  }
  return svg
}
layer.append(...['tl', 'tr', 'bl', 'br'].map(rail))
