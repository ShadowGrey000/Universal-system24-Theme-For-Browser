// The site's profile card as a panel, and the bar across the top.
import { h } from './dom.js'
import { data, patch } from './store.js'
import { presence } from './presence.js'
import { resting } from './rest.js'

const calm = matchMedia('(prefers-reduced-motion: reduce)')
const dot = status => h('i', { cls: 'dot ' + status })

/* ---- top bar ---- */

const bar = document.getElementById('topbar')
const id = h('p', { cls: 'who' })
const swatches = h('div', { cls: 'swatches', role: 'group', 'aria-label': 'Accent color' }, Object.entries(ACCENTS).map(([name, color]) =>
  h('button', {
    type: 'button', 'data-flavor': 'shadow-' + name, style: `--sw: ${color}`,
    onclick: () => patch({ flavor: 'shadow-' + name, colors: { ...FLAVORS['shadow-' + name].colors } }),
  }, h('i'), name)))
bar.append(id, swatches)

export function paintTopbar() {
  const s = data.settings, name = s.name.trim(), hub = s.hubLabel.trim(), p = presence()
  const parts = [
    name && h('span', {}, 'ID: ', h('b', {}, name)),
    hub && h('span', { cls: 'hub' }, hub),
    p && h('span', { cls: 'state' }, dot(p.status), p.status.toUpperCase()),
  ].filter(Boolean)
  id.replaceChildren(...parts)
  for (const b of swatches.children) b.setAttribute('aria-pressed', String(b.dataset.flavor === s.flavor))
}

/* ---- profile panel ---- */

let card = null, timer, songTimer

export function paintPresence() {
  clearInterval(songTimer)
  if (!card) return
  const p = presence()
  card.hidden = !data.settings.discord
  if (!p) return card.replaceChildren(h('p', { cls: 'line' }, 'connecting to discord…'))
  const face = h('span', { cls: 'face-box' }, h('span', { 'aria-hidden': 'true' }, '>_'), dot(p.status))
  if (p.avatar) face.prepend(h('img', { src: p.avatar, alt: '', width: 46, height: 46, referrerpolicy: 'no-referrer', onerror: e => e.target.remove() }))
  card.replaceChildren(face,
    h('span', { cls: 'about' },
      h('span', { cls: 'first' }, h('b', {}, p.name), h('span', { cls: 'pill' }, p.pill)),
      h('span', { cls: 'line', title: p.text }, p.text)))
  if (p.song) {
    const fill = h('i')
    const move = () => { fill.style.width = Math.min(100, Math.max(0, (Date.now() - p.song.start) / (p.song.end - p.song.start) * 100)) + '%' }
    card.append(h('span', { cls: 'song' }, fill))
    move()
    songTimer = setInterval(move, 1000)
  }
}

function tagline(lines, animate) {
  const text = h('span')
  // The hidden copies hold the height of the longest line, so the panel never jumps.
  const el = h('p', { cls: 'tagline', role: 'img', 'aria-label': lines.join('. ') },
    lines.map(l => h('span', { cls: 'hold' }, l + '_')), h('span', { cls: 'typed' }, text, h('i', { cls: 'caret' })))
  if (!animate) {
    text.textContent = lines[0]
    return el
  }
  let line = 0, at = 0, back = false
  const tick = () => {
    if (!el.isConnected) return
    if (resting()) { timer = setTimeout(tick, 1000); return }
    at += back ? -1 : 1
    text.textContent = lines[line].slice(0, at)
    let wait = back ? 22 : 44
    if (!back && at >= lines[line].length) { back = true; wait = 2400 }
    else if (back && at <= 0) { back = false; line = (line + 1) % lines.length; wait = 360 }
    timer = setTimeout(tick, wait)
  }
  timer = setTimeout(tick, 300)
  return el
}

export function profilePanel() {
  clearTimeout(timer)
  const s = data.settings, name = s.name.trim()
  const badges = s.badges.split(',').map(b => b.trim()).filter(Boolean)
  const lines = s.taglines.split('\n').map(l => l.trim()).filter(Boolean)
  card = h('a', { cls: 'discord', href: 'https://discord.com/users/' + s.discordId, ...(s.linksNewTab ? { target: '_blank', rel: 'noopener' } : {}) })
  paintPresence()
  return h('div', { cls: 'profile' },
    name && h('h1', { style: `--len: ${[...name].length}` }, name, h('i', { cls: 'block' })),
    badges.length > 0 && h('p', { cls: 'badges' }, badges.map(b => h('span', {}, `[${b}]`))),
    lines.length > 0 && tagline(lines, s.typewriter && !calm.matches),
    card)
}
