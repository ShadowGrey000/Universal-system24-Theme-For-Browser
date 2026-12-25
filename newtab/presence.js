// Live Discord status through Lanyard, the same service the SHADOW site uses.
// Asks at most twice a minute across all tabs, and only while a tab is visible.
import { data } from './store.js'

const EVERY = 30000
const KEY = 'presence'
let id = '', value = null, timer
const listeners = new Set()
export const onPresence = fn => listeners.add(fn)

// null: off. Otherwise { status, name, handle, avatar, text, pill, song }.
export const presence = () => value
export const validId = v => /^\d{17,20}$/.test(v)

function tell(next) {
  value = next
  for (const fn of listeners) fn()
}

const offline = text => ({ status: 'offline', name: data.settings.name || 'Discord', handle: '', avatar: '', text, pill: 'OFFLINE', song: null })

function read(d) {
  const user = d.discord_user ?? {}
  const status = ['online', 'idle', 'dnd'].includes(d.discord_status) ? d.discord_status : 'offline'
  const acts = d.activities ?? []
  const app = acts.find(a => a.type !== 4), custom = acts.find(a => a.type === 4)
  const out = {
    status, name: user.global_name || user.username || 'Discord', handle: user.username || '',
    avatar: user.avatar ? `https://cdn.discordapp.com/avatars/${id}/${user.avatar}.png?size=96` : '',
    text: { online: 'online', idle: 'away', dnd: 'do not disturb', offline: 'offline' }[status], pill: status.toUpperCase(), song: null,
  }
  if (d.listening_to_spotify && d.spotify) {
    const { start, end } = d.spotify.timestamps ?? {}
    return { ...out, text: `♫ ${d.spotify.song} — ${d.spotify.artist}`, pill: 'SPOTIFY', song: end > start ? { start, end } : null }
  }
  if (app) return { ...out, text: app.details ? `${app.name}: ${app.details}` : app.name, pill: app.type === 0 ? 'PLAYING' : 'LIVE' }
  if (custom?.state) return { ...out, text: [custom.emoji?.id ? '' : custom.emoji?.name, custom.state].filter(Boolean).join(' ') }
  return out
}

function saved() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY))
    return s?.id === id && s.value ? s : null
  } catch { return null }
}

async function poll() {
  clearTimeout(timer)
  if (!id || document.hidden) return
  const asked = id
  let wait = EVERY
  const known = saved()
  const age = known ? Date.now() - known.time : Infinity
  if (age >= 0 && age < EVERY) {
    wait = EVERY - age
    tell(known.value)
  } else {
    if (known && !value) tell(known.value)
    try {
      const res = await fetch(`https://api.lanyard.rest/v1/users/${asked}`, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000) })
      const json = await res.json()
      if (asked !== id) return
      if (json.success) {
        tell(read(json.data))
        try { localStorage.setItem(KEY, JSON.stringify({ id, time: Date.now(), value })) } catch {}
      } else tell(offline(json.error?.code === 'user_not_monitored' ? 'this account is not on Lanyard' : 'status unavailable'))
    } catch {
      if (asked !== id) return
      tell(offline('status unavailable'))
    }
  }
  clearTimeout(timer)
  timer = setTimeout(poll, wait)
}
document.addEventListener('visibilitychange', poll)

export function syncPresence() {
  const s = data.settings
  const shown = s.topbar || s.panels.some(p => p.id === 'profile' && p.on)
  const next = s.discord && shown && validId(s.discordId) ? s.discordId : ''
  if (next === id) return
  const first = !id
  id = next
  clearTimeout(timer)
  if (!id) return tell(null)
  value = saved()?.value ?? null
  tell(value)
  // A short wait while an ID is being typed, so half-typed ones are not looked up.
  first ? poll() : (timer = setTimeout(poll, 600))
}
