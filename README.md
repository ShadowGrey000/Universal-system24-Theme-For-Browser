# Universal // system24

One browser extension that gives every website the dark **system24** terminal look: square panels, monospace text, one accent color you choose, and an optional moving grid of lights behind the page. It also has hand-made themes for Discord, Gmail, Google Keep, Spotify and YouTube Music, and a matching new tab page.

It works in Chrome, Edge, Brave, Vivaldi and other Chromium browsers, version 120 or newer.

![Wikipedia, YouTube, GitHub, Discord, Google Keep and the new tab page, each in the system24 look](docs/preview/overview.webp)

**[Install](#install)** · **[Previews](#previews)** · **[How to use it](#how-to-use-it)** · **[Every setting explained](docs/guide.md)** · **[If something looks wrong](#if-something-looks-wrong)**

## What it does

- **Themes every website.** It reads the colors a page uses and recolors them to dark panels with your accent. Busy sites get extra care: GitHub, Google, YouTube, Wikipedia, X, Reddit, Bluesky, Threads, Mastodon, Stack Overflow, MDN and Hacker News.
- **Social feeds your way.** Show posts as a horizontal stream, a multi-column grid, a picture wall or a split deck on more than 20 social sites, including X, Reddit, Bluesky, Threads, Mastodon, Facebook, Instagram, LinkedIn and Tumblr. You can add other sites yourself. See [Social feeds](docs/guide.md#social-feeds).
- **Five hand-made themes.** Discord, Gmail, Keep, Spotify and YouTube Music each have their own layout work, such as a server bar along the top of Discord.
- **A new tab page** with a clock, search, shortcuts, bookmarks, tasks and notes.
- **Two styles.** *HUD* has the moving grid, light beams and a glowing cursor. *Classic* is flat and still.
- **Fix what looks wrong yourself.** Click any part of a page to make it dark or see-through, hide it, or give it back its own colors. You can also add your own CSS for a site.
- **Lots of settings, per site.** 104 for the look of every website and 83 more for the five hand-made themes. Choose one look for everything, then give any site its own.
- **A theme for the browser itself.** The [`theme`](theme) folder colors Chrome's tabs and toolbar to match.
- **Private.** No account, no tracking, and no network requests on the sites you visit, apart from a larger cover on Spotify. See [Privacy](#privacy).

## Install

### 1. Get the files with one command

Windows, in PowerShell:

```powershell
irm https://raw.githubusercontent.com/ShadowGrey000/Universal-system24-Theme-For-Browser/main/install.ps1 | iex
```

macOS and Linux, in a terminal:

```sh
curl -fsSL https://raw.githubusercontent.com/ShadowGrey000/Universal-system24-Theme-For-Browser/main/install.sh | sh
```

It downloads the latest release into a `Universal-system24` folder in your home folder. It changes nothing else.

**Without a command:** download the ZIP from the [latest release](https://github.com/ShadowGrey000/Universal-system24-Theme-For-Browser/releases/latest) and extract it to a folder you will keep.

### 2. Add it to your browser

Browsers don't let a command do this part, so you do it once:

1. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
2. Click **Load unpacked** and select the `Universal-system24` folder.
3. Refresh the tabs you already have open.
4. Open a new tab. If the browser asks about the changed new tab page, choose **Keep it**.
5. Optional: to color the browser's own tabs and toolbar too, click **Load unpacked** again and select the `theme` folder inside `Universal-system24`.
6. Optional: click the puzzle icon in the toolbar and pin **Universal // system24**, so its settings are one click away.

**Coming from 1.6.0, when it was called General?** Run the command as before. It updates your `General-system24` folder in place, and your settings carry over. Don't rename that folder.

Keep the folder where it is. The browser loads the extension from it, and moving it makes the browser treat it as a new extension with empty settings.

**Coming from the separate system24 extensions?** This one includes the Discord, Gmail, Keep, Spotify, YouTube Music and New Tab extensions, so you can remove them. New Tab data doesn't move by itself: download a backup in the old page's settings first, then restore it in the new one.

### Update

Run the same command again, click the reload icon on the extension's card, and refresh your open tabs. Your settings are kept, and so is a browser theme you saved. If you used the ZIP, replace the files in your folder instead.

### Uninstall

Removing the extension also deletes its settings and your New Tab tasks and notes. To keep those, first download a backup under the New Tab page's **backup** settings.

Click **Remove** on the extension's card and delete the `Universal-system24` folder. The command can delete the folder for you.

Windows:

```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/ShadowGrey000/Universal-system24-Theme-For-Browser/main/install.ps1))) -Uninstall
```

macOS and Linux:

```sh
curl -fsSL https://raw.githubusercontent.com/ShadowGrey000/Universal-system24-Theme-For-Browser/main/install.sh | sh -s -- --uninstall
```

## Previews

These show the real extension. Wikipedia, GitHub, YouTube, MDN, Spotify and YouTube Music are the live sites, signed out. Discord, Gmail and Keep need an account, so those are sample pages with invented names and messages.

### Any website

Before and after:

![A Wikipedia article in its normal white look, and the same article in system24](docs/preview/before-after.webp)

| Five accents, or any color | Classic style |
| :---: | :---: |
| ![The same article cycling through cyan, red, green, purple and amber](docs/preview/accents.webp) | ![The article in the flat Classic style](docs/preview/classic.webp) |
| **GitHub** | **YouTube**, with the video glow on |
| ![A GitHub repository with a green accent](docs/preview/github.webp) | ![A YouTube video with a red accent and a glow around the player](docs/preview/youtube.webp) |

### Built-in themes

| Discord | Gmail |
| :---: | :---: |
| ![Discord with the server bar along the top and labeled panels](docs/preview/discord.webp) | ![The Gmail inbox](docs/preview/gmail.webp) |
| **Google Keep**, title-only notes with one revealed | **Gmail**, dark emails and compose |
| ![Keep showing only note titles, with one note revealed under the mouse](docs/preview/keep.webp) | ![An open conversation and a new message window](docs/preview/gmail-compose.webp) |
| **Spotify** | **YouTube Music** |
| ![A Spotify album page](docs/preview/spotify.webp) | ![The YouTube Music home page](docs/preview/ytmusic.webp) |

### New tab page

| HUD | Classic |
| :---: | :---: |
| ![The new tab page: clock, search, shortcuts, bookmarks, tasks and notes](docs/preview/newtab.webp) | ![The new tab page in the classic look](docs/preview/newtab-classic.webp) |

### Settings

The popup, with four of its sections:

![The settings popup: look, moving lights, pictures and video, sites and schedule](docs/preview/popup-universal.webp)

**Social feeds**, with the settings for a grid and for a horizontal stream:

![The Social feeds section with the multi-column grid chosen, and with the horizontal stream chosen](docs/preview/popup-social.webp)

Each dedicated theme has its own settings, and the search box finds any of them:

![The popup on Discord, Gmail, Keep, Spotify and YouTube Music, and a search for glow](docs/preview/popup-apps.webp)

The new tab page's settings, opened with `Ctrl+,`:

![New tab settings with color flavors](docs/preview/newtab-settings.webp)

## How to use it

Click the extension's icon in the toolbar. Every change applies to your open tabs right away.

| I want to... | Do this |
| --- | --- |
| Change the color everywhere | **Universal Websites**, then click a swatch or pick any color |
| Switch between moving lights and a flat look | **Universal Websites**, **Style** |
| Give one site its own look | Open the site, check **Custom theme for this site**, then change anything below it |
| Go back to the shared look | Uncheck **Custom theme for this site**. The site's own look is remembered for next time |
| Turn the theme off on one site | Uncheck **Theme this site** |
| Repair a part of a page that looks wrong | **Fix an element**, then click that part |
| Use one look for a site and its subdomains | **This Site**, **Fixes & CSS**, **Use this site's settings for** |
| Take back a change | **Undo** at the bottom, or `Ctrl+Z` |
| Turn everything off for a moment | Uncheck **Active** at the top |
| Give each site a different color automatically | **Sites & schedule**, **Vary the accent per site** |
| Try a whole different look | **Look**, then one of the **Presets** |
| See social feeds in columns or sideways | **Social feeds**, then **Feed layout** |
| Read more easily | The **Reader** preset, or **Text size** and **Line spacing** under **Text** |
| Theme only at night, or only some sites | **Sites & schedule** |
| Save battery | **Save resources** under **Look** |
| Find a setting | Type in **Search settings** |
| Change Discord, Gmail, Keep, Spotify or YouTube Music | Its own section under **Dedicated themes** |
| Fill the window with the Spotify video or cover | **Media only**, the framed play icon at the right end of the playing bar. `Esc` leaves it |
| Change the new tab page | Press `Ctrl+,` on it |

**Keyboard shortcuts:** `Alt+Shift+U` opens the popup, `Alt+Shift+S` turns the theme on or off for the site you are on, and `Alt+Shift+F` starts **Fix an element**. On a Mac, `Alt` is the Option key. You can change them under **Sites & schedule**.

**[The guide](docs/guide.md)** explains every setting, the three engine modes and the new tab page.

## If something looks wrong

- **Nothing changed after installing or updating.** Refresh the tab. After an update, also click the reload icon on the extension's card first. The popup shows the version that is running.
- **One part of a website looks wrong.** Open the popup there, click **Fix an element**, and click that part.
- **A whole website looks broken.** Open the popup there and check **Custom theme for this site** and set **Engine mode** to **Overlay**, which leaves the site's own colors alone, or uncheck **Theme this site**. Then [open an issue](https://github.com/ShadowGrey000/Universal-system24-Theme-For-Browser/issues/new/choose) with the text from the **Diagnostics** button.
- **A built-in theme breaks after the site changes.** Set the theme engine next to its name in **This Site** to **Universal engine** until an update is out.
- **The popup says [OTHER EXTENSION].** A separate system24 extension is also running on that site, so this one stepped aside. Remove the separate one.
- **It feels slow.** Set **Frame limit** to 30, lower **Beams** and **Particles**, turn off **Moving lights**, or use **Save resources**.
- **Some pages never change.** Browsers don't let extensions touch their own pages, such as `chrome://settings`, or their extension stores. Payment and CAPTCHA frames are skipped on purpose.

## Privacy

- Nothing runs in the background, apart from a moment when you press one of its keyboard shortcuts. It makes no network requests on the sites you visit, except that **Media only** on Spotify loads the current cover from Spotify in a larger size. Your settings stay in your browser.
- It runs on all `http` and `https` pages because it has to recolor them. It never saves or sends page text, form input or history. On a site where the theme is off, it leaves an empty note called `w24-off` in that tab's storage for the site, so the page isn't held back while it loads. The site could read that note.
- `bookmarks`, `topSites`, `sessions`, `tabs`, `favicon` and `search` are for the new tab page; `tabs` also tells the keyboard shortcuts and the full-page settings which site you are on. `storage` keeps your settings, and `activeTab` lets the popup see which site you are on.
- The one exception is off until you turn it on: **Show live Discord status** on the new tab page asks `api.lanyard.rest` for the Discord ID you entered.

Details are in [SECURITY.md](SECURITY.md).

## What has been tested

Version 1.7.0 was checked in Chrome on Windows: every setting on a test page for each theme, and the main ones on Wikipedia, GitHub, Hacker News, Spotify and YouTube Music. A few settings act on things that need an account, such as Discord's loading screen or Spotify's lyrics, and were only checked for being applied. Other Chromium browsers have not been checked. Discord, Gmail and Keep were checked on sample pages, not in signed-in accounts.

Version 1.7.1 changes only the backgrounds of Discord calls, brought over from Discord // system24 1.3.1. They have not been checked in a live call.

Version 1.8.0 adds **Media only** on Spotify. It was checked on a sample page, not in a signed-in account.

Version 1.10.0 was checked in Chromium on Windows with automatic tests on sample pages, including the five dedicated themes. They have not been checked again in signed-in accounts.

Version 1.9.0 adds **Social feeds**. The layouts were checked in Chrome, signed out, on public pages of X, Reddit, Bluesky, Threads, Mastodon, Misskey, Pleroma, Truth Social, Gab, Primal, LinkedIn, Tumblr, Mbin, Digg, 9GAG, Quora, Substack, Medium, DEV, Telegram and OK.ru. Facebook, Instagram, VK and Lemmy have not been checked on a live feed, and neither have signed-in feeds on any site.

## For developers

There is no build step: load this folder unpacked and edit the files.

```sh
node verify.mjs
```

checks the manifest, scripts, styles, settings logic and documentation links. GitHub runs it on every push.

The browser tests need `playwright-core` and its Chromium:

```sh
npm install --no-save playwright-core
npx playwright-core install chromium
node verify-engine.mjs
```

`verify-engine.mjs` loads the real extension and checks colors, page loading, printing, fixes, site rules, undo, backup, shortcuts and the dedicated themes. Add test names to run only those, such as `node verify-engine.mjs popup print`.

`node verify-social.mjs` uses your installed Chrome to check the social layouts on local feed fixtures. The tests cover popup settings, manually added sites, side panels, picture wall, promoted posts, groups of posts that load and unload, compact grids, narrow windows, wheel scrolling, Reddit icons and returning from an X post. `node verify-social.mjs 1/3` runs one of three parts. Neither script uses live accounts or the internet, and GitHub runs both on every push.

| Path | What it is |
| --- | --- |
| [manifest.json](manifest.json) | Permissions and which files run where |
| [settings.js](settings.js), [prefs.js](prefs.js) | Defaults, limits, per-site rules, and applying them to the page |
| [theme.css](theme.css), [hud.css](hud.css), [sites.css](sites.css), [social.css](social.css), [tweaks.css](tweaks.css) | The universal look, the HUD style, fixes for single sites, wide/horizontal social feeds, and settings every theme shares |
| [surfaces.js](surfaces.js), [shadow.js](shadow.js), [social.js](social.js) | Finding and recoloring surfaces, shadow DOM traversal, and wide/horizontal social feed layouts |
| [fixes.js](fixes.js), [picker.js](picker.js) | Fixed elements and custom CSS of a site, and the panel that picks an element |
| [background.js](background.js) | The keyboard shortcuts |
| [hud.js](hud.js), [hud/](hud/) | Light beams, particles, cursors and wallpapers |
| [themes/](themes/) | The five built-in themes, connected to the settings by [bridge.js](themes/bridge.js) |
| [newtab/](newtab/) | The new tab page |
| [popup.html](popup.html), [popup.css](popup.css), [popup.js](popup.js) | The settings popup |
| [controls.js](controls.js) | The names, sections and presets the popup shows |
| [theme/](theme/) | The theme for the browser's own tabs and toolbar |
| [install.ps1](install.ps1), [install.sh](install.sh) | The install command, tested by [test-install.sh](test-install.sh) |

To release: update the version in `manifest.json`, add a section to [CHANGELOG.md](CHANGELOG.md), and push a tag such as `v1.8.0`. GitHub builds the ZIP, publishes it and tests both installers.

## Related themes

Each of these is also available on its own:
[Discord](https://github.com/ShadowGrey000/Discord-system24-And-Vertical-Servers-Theme-For-Browser) ·
[Gmail](https://github.com/ShadowGrey000/Gmail-system24-Theme-For-Browser) ·
[Keep](https://github.com/ShadowGrey000/Keep-system24-Theme-For-Browser) ·
[Spotify](https://github.com/ShadowGrey000/Spotify-system24-Theme-For-Browser) ·
[YouTube Music](https://github.com/ShadowGrey000/YTMusic-system24-Theme-For-Browser) ·
[New Tab](https://github.com/ShadowGrey000/NewTab-system24-Theme-For-Browser) ·
[T3 Code](https://github.com/ShadowGrey000/T3-Code-system24-Theme)

## License and credits

Copyright © 2026 ShadowGrey000. All Rights Reserved. Free for personal, non-commercial use. See [LICENSE](LICENSE) for details.

The look comes from refact0r's [system24](https://github.com/refact0r/system24). The Discord theme includes code from system24 and midnight; [THIRD_PARTY.md](THIRD_PARTY.md) has all credits and licenses. Not affiliated with any of the sites it themes.
