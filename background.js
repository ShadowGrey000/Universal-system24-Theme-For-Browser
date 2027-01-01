// The keyboard shortcuts. The browser starts this for a key press and ends it again shortly after.
import './settings.js';

async function flash(tabId, text) {
  await chrome.action.setBadgeBackgroundColor({ color: '#203338' });
  await chrome.action.setBadgeText({ tabId, text });
  setTimeout(() => chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {}), 1500);
}

chrome.commands.onCommand.addListener(async (command, tab) => {
  try {
    if (!tab || !/^https?:/.test(tab.url || '')) return;
    if (command === 'fix-element') {
      const answer = await chrome.tabs.sendMessage(tab.id, { type: 'w24-pick' }, { frameId: 0 });
      if (!answer?.started) await flash(tab.id, 'OFF');
    }
    if (command === 'toggle-site') {
      const host = new URL(tab.url).hostname;
      const settings = await W24.load();
      const { active, reason } = W24.resolve(settings, host, { dark: true });
      // Off for another reason than this site's own rule: a key press should not change that.
      if (!active && !['site-off', 'not-chosen', 'dedicated'].includes(reason)) return await flash(tab.id, 'OFF');
      await chrome.storage.local.set({ [W24.key]: W24.setSiteEnabled(settings, host, !active) });
      await flash(tab.id, active ? 'OFF' : 'ON');
    }
  } catch {
    // The page was open before the extension was, or doesn't allow extensions.
    if (tab) await flash(tab.id, '!').catch(() => {});
  }
});
