# Guide to every setting

Install steps are in the [README](../README.md#install). This page explains what each control does.

- [How the popup is organized](#how-the-popup-is-organized)
- [Look](#look)
- [HUD lights and cursor](#hud-lights-and-cursor)
- [Fonts, glow, media and geometry](#fonts-glow-media-and-geometry)
- [Built-in themes and site memory](#built-in-themes-and-site-memory)
- [Settings for each built-in theme](#settings-for-each-built-in-theme)
- [New tab page](#new-tab-page)
- [Resetting](#resetting)

## How the popup is organized

![The settings popup from top to bottom](preview/popup-general.webp)

**Active**, at the top right, pauses the extension everywhere.

Below it, a card shows the site you are on and which theme it uses:

| Badge | Meaning |
| --- | --- |
| `[USING GENERAL]` | The site follows **General Websites** |
| `[CUSTOM THEME]` | The site has its own theme |
| `[BUILT-IN · DISCORD]` and similar | One of the five built-in themes is running |
| `[SITE OFF]`, `[GLOBAL OFF]` | Paused here, or paused everywhere |
| `[SIBLING]` | A separate system24 extension is handling this site |
| `[NATIVE HUD]` | The site already has this look, so it is skipped |
| `[NEW TAB]` | You are on the system24 new tab page |
| `[RESTRICTED]` | A browser page or store that extensions can't change |

Then there are two tabs with the same controls:

- **General Websites** is the look for every site without its own theme.
- **This Site** is only for the site you are on.

### Giving a site its own theme

<img src="preview/popup-site.webp" alt="The popup on github.com with a custom green theme" width="300">

1. Open the site, then the popup.
2. Check **Custom theme for this site**. It starts as a copy of what you see now.
3. Change anything. Only this site is affected.

Uncheck the box to follow **General Websites** again. The site's theme is remembered, and checking the box brings it back. **Copy from General** starts it over from your general look, and **Forget site theme** deletes it.

On Discord, Gmail, Keep, Spotify and YouTube Music you can skip step 2: the first change creates the site's theme.

## Look

| Setting | What it does |
| --- | --- |
| **Auto-vary accent per uncustomized site** | Gives each site one of the five accents. A site always gets the same one. Only under **General Websites**. |
| **Accent color** | Cyan, red, green, purple, amber, or any color from the picker. |
| **Style** | **HUD** has the grid, lights and accent cursor. **Classic** is flat and still. |
| **Engine mode** | How websites are recolored; see below. The built-in themes don't use it. |
| **Panel transparency** | How much of the grid shows through panels. 0% is solid. HUD only. |
| **Save resources (calm mode)** | Turns off movement, the accent cursor, click ripples and every glow at once. Your choices come back when you turn it off. |

### Engine modes

- **Smart system24** (default) recolors each part of the page: backgrounds, text, borders, buttons and icons.
- **Overlay only** keeps the site's own colors and adds the font, corners, cursor and glow. Use it when Smart makes a site hard to read.
- **Filter fallback** inverts the whole page and turns photos and videos back to their real colors. It is cruder, but handles pages Smart can't.

## HUD lights and cursor

These appear only in the HUD style.

| Setting | Range | Default |
| --- | --- | --- |
| **Moving grid & beams** | on or off | on |
| **Keep moving unfocused**: continue while you use another window | on or off | off |
| **Light color**: follow the accent, or use another color | any | follow accent |
| **Light brightness** | 0–150% | 75% |
| **Light speed** | 5–400% | 100% |
| **Grid & scanlines**: how visible they are | 0–100% | 100% |
| **Panel glow** | 0–100% | 20% |
| **Light beams**: how many | 0–24 | 11 |
| **Particles**: how many | 0–80 | 32 |
| **Accent cursor & trail** | on or off | on |
| **Square click ripples** | on or off | on |
| **Cursor trail length** | 0–45 | 26 |

YouTube Music draws about a third of the chosen number of beams, to keep playback smooth.

Drag a slider, or type an exact number in the box beside it.

## Fonts, glow, media and geometry

| Setting | What it does | Default |
| --- | --- | --- |
| **Override website font** | Uses your font instead of the site's. Icons are left alone. | on |
| **Font family** | Ten choices, or **Custom font...** with the name of any font installed on your computer. If a font isn't installed, the next similar one is used. | System24 Mono |
| **Link glow on hover (no underline)** | Links glow under the mouse instead of getting an underline. | on |
| **Glow around videos & photos** | An accent glow around media, but not small icons or logos. Turning it on shows a strength slider, 10–150%. | off |
| **Borders around videos & photos** | A thin accent line around media, using **Border thickness**. | off |
| **Text glow on hover** | Headings and controls glow under the mouse. | off |
| **Darkness (OLED → Charcoal)** | 0% is pure black, 100% is dark gray. | 50% |
| **Image & video brightness** | Dims media, 50–100%. | 100% |
| **Text size scale** | 80–130%. | 100% |
| **Border thickness** | 0–4 px. | 1 px |
| **Corner radius** | 0–16 px. Works while **Override corner radius** is on. | 0 px |
| **Override corner radius** | Uses your corner radius everywhere. Off keeps each site's own corners. | on |
| **Panel corner brackets** | The small accent corners on panels. | on |

## Built-in themes and site memory

At the bottom of **General Websites**:

| Setting | What it does |
| --- | --- |
| **Built-in Discord, Gmail, Keep, Spotify, YTMusic** | Off treats those five like any other website. |
| **Built-in top-site polish** | Extra fixes for GitHub, Google, YouTube, Wikipedia, Reddit, Stack Overflow, MDN and Hacker News. |
| **Yield to standalone sibling themes** | Steps aside on a site where a separate system24 extension is running. |
| **New Tab settings** | Opens the new tab page's settings. |
| **Sync New Tab accent** | Copies your general accent to the new tab page once. |
| **Remembered sites** | Every site with its own theme or that you paused. **Remove** forgets one, **Clear all remembered sites** forgets them all. |

## Settings for each built-in theme

![The popup on each of the five built-in themes](preview/popup-apps.webp)

Open the site, then the popup. The menu beside the theme's name switches between **Dedicated theme** and **Universal engine**, which treats the site like any other.

**Discord**
- **Top horizontal server bar:** servers along the top instead of the left side.
- **Panel labels:** the small names on panel frames.
- **Accent button glow**

**Gmail**
- **Dark email bodies:** darkens the emails themselves. Turn it off to read an email in its original colors.

**Google Keep**
- **Title-only notes (hover to reveal):** blurs notes until you point at them, which helps when others can see your screen.

**Spotify**
- **Transparent fill around song thumbnails** and **Transparent profile & page headers:** remove Spotify's colored boxes and header washes.
- **Artist & playlist banner photos**
- **Song & card lines**, **Section / shelf lines**, **Main panel frame lines:** which outlines are drawn.
- **Panel labels**, **Accent border on hover**, **Accent text glow**

**YouTube Music**
- **Shelf legends:** puts each shelf's title on its frame.
- **Accent glow**
- **Toggle Media-Only View:** shows only the video or cover. Press `Escape` to leave.
- **Fill window in media view:** fills the whole window instead of fitting inside it.
- **Media controls hide delay:** 1–6 seconds.

## New tab page

![The new tab page](preview/newtab.webp)

| Key | What it does |
| --- | --- |
| `Ctrl+,` | Open or close settings |
| `/` | Jump to search. Browsers put the cursor in the address bar on a new tab, so click the page once first. |
| `1` to `9` | Switch between groups of shortcuts |
| `f` | Use the full window width |
| `Escape` | Close settings |

Drag a panel by its label to move it. Drag the edge below a panel or beside a side column to resize it, and double-click an edge to reset it. The colored buttons at the top change the accent.

### Its settings

![New tab settings, colors](preview/newtab-settings.webp)

![New tab settings: layout, panel style and background](preview/newtab-settings-more.webp)

| Section | What is in it |
| --- | --- |
| **colors** | **Whole look** switches between the HUD-like **Shadow site** and **Classic system24**. Flavors include Catppuccin, Nord, Rosé Pine, Tokyo Night and a light one. Every color can be changed. |
| **text** | Font, size, weight, letter spacing |
| **panel style** | Gaps, borders, corners, labels, mouse pointer, and how smoothly the background moves |
| **background** | Glow, beams, particles, grid, or your own image |
| **layout** | Which panels show, their names, order and sizes, and the page width |
| **profile** | Name, badges, taglines, and an optional live Discord status |
| **clock** | Style, size, 12 or 24 hours, date, progress bar |
| **search** | Search engine, or your own search address |
| **links** | Site icons, bookmark folder, how many recent and most visited sites |
| **shortcuts** | Add, edit, group and sort shortcuts |
| **browser theme** | Colors for the browser's own tabs and toolbar; see below |
| **custom css** | Your own styles |
| **backup** | Save or restore settings, shortcuts, tasks, notes and the background image as one file |

**Browser theme needs one more folder.** It saves into a `theme` folder that this extension doesn't include. Get it from the ZIP in the [New Tab releases](https://github.com/ShadowGrey000/NewTab-system24-Theme-For-Browser/releases/latest), then follow the two steps in that section.

**If custom CSS hides the page:** on `chrome://extensions`, open this extension's **Details**, then **Extension options**. Custom CSS is skipped there, so you can fix it.

## Resetting

- **Reset all** in the popup returns every website setting to its default and forgets all remembered sites. It happens at once, without asking. The new tab page is not affected.
- **Reset all settings** under **backup** on the new tab page resets that page. Shortcuts, tasks and notes are kept, and **Undo** brings the settings back.
