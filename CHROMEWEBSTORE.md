# Chrome Web Store listing: Universal // system24

> Last updated: 2027-01-01, for version 1.10.0. Not submitted yet.

Everything to paste into the [developer dashboard](https://chrome.google.com/webstore/devconsole). Only the owner can submit: it needs a Google developer account with a one-time registration fee and a contact email that is shown publicly.

## Store listing

**Name:** Universal // system24

**Short description** (from `manifest.json`): Dark terminal look for every website, with your accent color, themes for five popular apps, and a matching new tab page.

**Category:** Accessibility, or the closest one offered for themes and appearance

**Language:** English

**Detailed description:**

```
Gives every website a dark terminal look: square panels, monospace text, and one accent color you choose.

FEATURES
• Themes every website, with extra care for busy ones such as GitHub, YouTube, Wikipedia and Reddit
• Hand-made themes for Discord, Gmail, Google Keep, Spotify and YouTube Music
• A new tab page with a clock, search, shortcuts, bookmarks, tasks and notes
• Two styles: one with moving lights, one flat and still
• More than 100 settings, for all websites or only one
• Fix an element: click any part of a page that looks wrong to make it dark, hide it, or give it back its own colors
• Social feeds in columns, sideways, or as a picture wall
• A schedule, for example only at night

HOW TO USE
1. Open any website. It is themed right away.
2. Click the extension's icon to change the color and everything else.
3. Uncheck "Theme this site" on a site you want to leave alone.

This extension replaces the new tab page.

PRIVACY
No account, no tracking, no ads. Your settings stay on your computer.

PERMISSIONS
• "Read and change all your data on all websites": needed to recolor the pages you open. Page text, what you type and your history are never saved or sent.
• Bookmarks, most visited and recently closed sites: shown on the new tab page.

Not affiliated with any of the sites it themes.

SUPPORT
https://github.com/ShadowGrey000/Universal-system24-Theme-For-Browser/issues
```

**Single purpose:** Gives websites and the new tab page one consistent dark terminal look that the user can adjust.

## Graphics

| Asset | Size | Status | File |
| --- | --- | --- | --- |
| Store icon | 128×128 PNG | Ready | `icons/icon128.png` |
| Screenshot 1: a themed page and the element picker | 1280×800 | Ready | `docs/store/1-fix-an-element.png` |
| Screenshot 2: settings | 1280×800 | Ready | `docs/store/2-settings.png` |
| Screenshot 3: new tab page | 1280×800 | Ready | `docs/store/3-new-tab.png` |
| Small promo tile | 440×280 | Missing, recommended | |

The screenshots show a made-up shop, so no other company's content is in them.

## Permission reasons

| Permission | Reason |
| --- | --- |
| `storage` | Saves the user's theme settings, per-site settings, and the tasks, notes and shortcuts of the new tab page on their computer. |
| `activeTab` | Lets the settings popup show which website is open, to change the look of that site only. |
| `tabs` | The new tab page shows the titles and addresses of recently closed tabs. The keyboard shortcuts and the full-page settings need the address of the current tab to change the right site. |
| `bookmarks` | The new tab page shows the user's bookmarks and suggests them while searching. |
| `topSites` | The new tab page shows the most visited sites. |
| `sessions` | The new tab page lists recently closed tabs and reopens them. |
| `favicon` | The new tab page shows site icons next to links. |
| `search` | The search box of the new tab page uses the browser's default search engine. |
| Content scripts on `http://*/*` and `https://*/*` | The purpose is to recolor every website the user visits, which needs the computed colors of each page. Payment and CAPTCHA frames are skipped. |

**Remote code:** No. All code is in the package.

## Privacy and data use

**Collects user data:** No. Nothing is sent to the developer. Settings are only stored on the device, without sync.

Two things go online at the user's request and are described in the policy: searches from the new tab page go to the chosen search engine, and the live Discord status, off by default, sends the Discord user ID the user entered to `api.lanyard.rest`. **Media only** on Spotify loads a larger cover from Spotify.

- [x] Data is not sold to third parties
- [x] Data is not used for anything unrelated to the single purpose
- [x] Data is not used for creditworthiness or lending

**Privacy policy URL:** https://github.com/ShadowGrey000/Universal-system24-Theme-For-Browser/blob/main/PRIVACY.md (live once this is pushed)

## Distribution

**Visibility:** Public. **Regions:** all.
**Publisher name and contact email:** to be filled in by the owner.
**Support:** https://github.com/ShadowGrey000/Universal-system24-Theme-For-Browser/issues

## Before submitting

1. Use the ZIP from the GitHub release. `manifest.json` has to be at its top level, so zip the contents of the `Universal-system24` folder, not the folder.
2. Remove the `theme` folder from that ZIP. The store takes one extension per package, and a browser theme is a separate listing.
3. Settings don't move from the unpacked extension to the store version, because the browser sees two extensions. Save a backup in the old one and load it in the new one.

## What a reviewer might ask

- **One purpose:** the new tab page and the website themes are one look with shared colors. If the review objects, the new tab page also exists as its own extension and could be left out here.
- **Names:** Discord, Gmail, Keep, Spotify and YouTube Music are only named to say what the themes are for.

## Versions

| Version | Date | Status |
| --- | --- | --- |
| 1.10.0 | 2027-01-01 | Draft |
