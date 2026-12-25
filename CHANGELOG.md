# Changelog

## 1.6.0

- **Glow around videos & photos** no longer draws a border, only the glow.
- Added **Borders around videos & photos**, a separate switch (off by default) for all websites and the five dedicated themes. It uses your accent color and **Border thickness**, with a minimum of 1px.
- The glow now shows on YouTube and other sites that crop their videos and thumbnails.
- **YouTube:** no focus line around the player when a video opens.

## 1.5.0

- **YouTube:** removed the black and grey boxes around the video on Shorts and watch pages (default and theater view). In the HUD style, YouTube's ambient light is hidden so the grid runs up to the picture. Fullscreen bars are plain black.
- **Discord, Gmail, Keep, Spotify and YT Music** now follow every **General Websites** theme setting, including light color, brightness and speed, grid, panel glow, beams, particles, trail length, click ripples, darkness, image brightness, text size, border thickness, corner radius, brackets and text glow. **Engine mode** is the exception: it only applies to the universal theme, and the popup now hides it on these sites.
- **This Site** can be edited right away on those five sites. The first change starts a custom theme for that site only.
- YT Music draws about a third of the chosen number of beams, to keep playback smooth.
- Discord panels show corner brackets when **Panel corner brackets** is on, which is the default. HUD panels in Gmail, Keep and Spotify have a faint glow; set **Panel glow** to 0 to remove it.

## 1.4.0

- Added the **system24 New Tab** page (from `NewTab-system24` 1.5.0) under `newtab/`, with buttons in the popup to open its settings and to copy your accent color to it. It needs these extra permissions: `bookmarks`, `topSites`, `sessions`, `tabs`, `favicon`, `search`.
- **Spotify:** covers no longer sit on a filled box. Profile, artist, album, playlist, song, podcast and genre pages lost their colored header washes and the colored bar that appears on scroll. Search category tiles, the lyrics card, Settings switches and the "Page not found" screen follow the theme.
- **Spotify:** new switches in **This Site** for transparent song tiles, transparent page headers, banner photos, song & card lines, section lines, panel frame lines, panel labels and the accent border on hover. Song & card lines are off by default.
- **Spotify:** removed the `[ ]` added around filter chips and the blinking cursor after page titles. The collapsed sidebar no longer shows a cut-off `[SID` label.
- Fixed built-in themes sometimes not starting at all. Chrome could run a theme's script before the settings it depends on, most often right after installing.
- Spotify's page scan runs at most five times a second and ignores the playback progress bar.

## 1.3.1

- Synced bundled **YT Music // system24** (`themes/ytmusic/`) to upstream **v2.2.3**: smoother GPU HUD backdrop/cursor (offscreen canvas pacing, scroll-hold pausing, shared orbs layer, native arrow cursor, automatic backdrop pause in full-window media fill), themed Classic & HUD **Media-only view**, floating **Fill window / Fit window** + **Exit media** bar, live `m24-popup` focus hold while editing settings, and **Fill window in media view** toggle in the popup.

## 1.3.0

- Bundled all five dedicated system24 themes directly inside `General // system24` under `themes/` (**Discord**, **Gmail**, **Google Keep**, **Spotify**, and **YouTube Music**) with a unified `themes/bridge.js` + `themes/bridge.css` layer and per-app signature controls inside the **This Site** panel.
- Added customizable fonts (`fontPreset` with 10 curated presets plus a `customFont` text input for any installed font) across both **General Websites**, **This Site**, Shadow DOM, and all five bundled dedicated apps.
- Added **Link glow on hover (no underline)** (`linkGlow`), removing underlines when hovering links and adding an accent text glow.
- Added **Glow around videos & photos** (`mediaGlow` + 1% **Video & photo glow strength** `10–150%`), framing photos, videos, and clipped media containers without adding boxes around tiny icons, logos, or doodles.
- Fixed flat dark-gray matte rectangles behind Google Doodles and dark-mode logos (`#22242a` / `#202124`) by clearing CSS `background-color` on image/sprite containers and applying an automatic GPU SVG `<filter>` matte keyer so the HUD grid shines cleanly behind the artwork.

## 1.2.0

- Removed all injected pseudo-element text and glyphs from websites (`[` `]` brackets on ARIA tabs and blinking heading cursors), keeping typography strictly font-only without adding characters to page content.
- Separated the entire extension popup into two main panels: **General Websites** (for all uncustomized sites) and **This Site** (controlled by checking or unchecking **Custom theme for this site**), with full independent per-site theme profiles, persistent remembered site settings, **Copy from General**, and **Forget site theme**.
- Upgraded the universal surface engine (`surfaces.js`, `theme.css`, `hud.css`, `shadow.js`, `sites.css`) to override dark charcoal and blue-gray panels, sidebars, composer boxes, action toolbars, citation chips, buttons, borders, and dark-gray gradient fades (such as Google Search AI Overview cards and similar dark-mode web app widgets) onto translucent system24 surfaces with crisp 1px hairlines and no nested alpha double-stacking.

## 1.1.0

- Added 1-unit precision (`step="1"`) plus synced exact numeric inputs for **Panel transparency** (`0–100%`), **Light brightness** (`0–150%`), **Light speed** (`5–400%`), and every numeric adjustment slider; wired Light brightness & speed into both CSS ambient glows and canvas beams/particles.
- Added per-site accent colors with persistent site memory: 1-click preset swatches & custom hex picker on the current-site card, **Per-site accent color** modes (`Same on all sites`, `Remember per site`, `Auto-vary + remember`), per-site style override (`HUD`/`Classic`), and color indicators in the Site Memory list.
- Added extensive new adjustments: **Save resources (calm mode)**, **Grid & scanlines** (`0–100%`), **Panel glow** (`0–100%`), **Light beams** (`0–24`), **Particles** (`0–80`), **Cursor trail length** (`0–45`), **Square click ripples**, **Darkness (OLED → Charcoal)** (`0–100%`), **Image & video brightness** (`50–100%`), **Text size scale** (`80–130%`), **Border thickness** (`0–4px`), **Corner radius** (`0–16px`), and **Text glow on hover**.

## 1.0.0

- Initial release of General // system24.
- Universal `smart`, `overlay`, and `filter` modes with both `HUD` and `Classic` styles.
- Five preset accents (Cyan, Red, Green, Purple, Amber) plus custom `#rrggbb` accent and independent HUD light color, brightness, speed, and panel transparency.
- Frame-budgeted computed-style surface/text/border/SVG/icon-font engine (`surfaces.js`) and CSP-safe open Shadow DOM stylesheet sync (`shadow.js`).
- Grid-aligned HUD backdrop, particles, CSP-safe preset SVG cursors, and pointer trail/click ripples (`hud.js`).
- Per-site toggles & mode overrides in the popup, safe local diagnostics, built-in polish profiles for 8 heavy daily sites, and automatic yielding to dedicated sibling `*-system24` extensions.
