# Security

Only the latest version is maintained.

## What the extension can do

- **Sites:** runs on `http://*/*` and `https://*/*` to apply universal system24 styling, while skipping payment and CAPTCHA subframes and yielding automatically to dedicated sibling `*-system24` extensions.
- **Permissions:**
  - `storage`: saves your global and per-site preferences locally via `chrome.storage.local`.
  - `activeTab`: lets the popup read the active tab's hostname for per-site toggles and run optional local diagnostics only while the popup is open.
  - `bookmarks`, `topSites`, `sessions`, `tabs`, `favicon`, `search`: used by the New Tab page, to fill its panels, show site icons and search with your default engine. `tabs` also tells the keyboard shortcuts and the full-page settings which site you are on.
- **No network access on websites:** there are no `host_permissions`, and content scripts and the popup make no network requests (`fetch`, `XMLHttpRequest`, `WebSocket`, beacons, remote fonts, or remote scripts). The one thing loaded is an image: **Media only** on Spotify shows the current cover in a larger size from Spotify's own image server.
- **Service worker:** `background.js` only answers the keyboard shortcuts. The browser starts it for a key press and ends it again.
- **Custom CSS and fixes:** they are stored with your settings. Custom CSS is parsed by the browser first, and every rule that would load something from the internet is left out, so a backup file from someone else can't use it to send anything.
- **A note on sites that are off:** on a site where the theme is off, an empty `w24-off` entry is kept in that tab's `sessionStorage`, so the page can be drawn without waiting for your settings. The site can read it, and it is removed when the theme is on again or the tab closes.
- **New Tab page:** makes no network requests unless you turn on **Show live Discord status**. It then sends the Discord user ID you entered to `api.lanyard.rest` (at most twice a minute, only while visible) and loads the avatar from `cdn.discordapp.com`.
- **Page access:** content scripts inspect computed colors, sizes, font families, and layout roles locally in the browser to apply styling attributes (`data-w24-*`) and two decorative HUD layers (`backdrop` and `trail`). Inner nodes of rich-text `contenteditable` editors are left untouched. No page text, form input, cookies, or browsing history is stored or transmitted.
- **Web-accessible resources:** `hud/*.webp` wallpapers and `hud/*.svg` cursors are exposed so websites can render the HUD background and CSP-safe cursors. A page could probe those URLs to detect that the extension is installed.

## Reporting a problem

Please do not open a public issue for a security vulnerability. Use private security reporting (or contact the maintainer directly) with steps to reproduce and your browser and extension versions.
