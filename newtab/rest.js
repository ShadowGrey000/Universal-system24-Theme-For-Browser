// Movement rests while another app is in use, so a new tab left open on a second screen costs almost nothing.
import { data } from './store.js'

let away = false
const listeners = new Set()
export const onRest = fn => listeners.add(fn)
export const resting = () => away && !!data.settings?.restAway

export function syncRest() {
  document.documentElement.classList.toggle('resting', resting())
}

// Chrome's focus event can come late when switching to another app, so the page also asks every two seconds.
async function check() {
  if (document.hidden || !data.settings?.restAway) return
  const next = await chrome.windows.getLastFocused().then(w => !w.focused, () => false)
  if (next === away) return
  away = next
  syncRest()
  for (const fn of listeners) fn()
}
setInterval(check, 2000)
chrome.windows.onFocusChanged.addListener(check)
addEventListener('focus', check)
document.addEventListener('visibilitychange', check)
