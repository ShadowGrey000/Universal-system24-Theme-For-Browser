# Guide to every setting

Install steps are in the [README](../README.md#install). This page explains what each control does.

- [How the popup is organized](#how-the-popup-is-organized)
- [Fixing a page yourself](#fixing-a-page-yourself)
- [Theme settings](#theme-settings)
- [Sites and schedule](#sites-and-schedule)
- [Settings of each dedicated theme](#settings-of-each-dedicated-theme)
- [Backup and reset](#backup-and-reset)
- [New tab page](#new-tab-page)

## How the popup is organized

![Four sections of the settings popup: look, moving lights, pictures and video, sites and schedule](preview/popup-universal.webp)

At the top are two tabs with the same theme settings:

- **Universal Websites** is the look for every site without its own theme.
- **This Site** is only for the site you are on.

On the left is the list of sections, with a search box that looks through all of them. Every setting you have changed shows a **↺** that puts it back. **Reset section** does that for the whole section.

**Active**, at the top right, pauses the extension everywhere. **Full page** opens the same settings in a tab, with more room:

![The settings as a full page](preview/popup-full.webp)

The strip below shows the site you are on and which theme it uses:

| Badge | Meaning |
| --- | --- |
| `[UNIVERSAL]` | The site follows **Universal Websites** |
| `[CUSTOM]` | The site has its own theme |
| `[DEDICATED]` | One of the five dedicated themes is running |
| `[DEDICATED · CUSTOM]` | A dedicated theme with its own colors and settings |
| `[SITE OFF]`, `[OFF]` | Paused here, or paused everywhere |
| `[SCHEDULED OFF]` | The schedule has the theme off right now |
| `[NOT CHOSEN]` | **Only theme sites I choose** is on, and this site isn't one of them |
| `[OTHER EXTENSION]` | A separate system24 extension is handling this site |
| `[OWN HUD]` | The site already has this look, so it is skipped |
| `[NEW TAB]` | You are on the system24 new tab page |
| `[NOT THEMED]` | A browser page or store that extensions can't change |

### Giving a site its own theme

<img src="preview/popup-site.webp" alt="The popup on github.com with a custom green theme" width="700">

1. Open the site, then the popup.
2. Check **Custom theme for this site**.
3. Change anything. Only this site is affected, and whatever you leave alone keeps following **Universal Websites**, also when you change it there later.

Uncheck the box to follow **Universal Websites** again. The site's theme is remembered, and checking the box brings it back. **Start over** takes out every change, and **Forget** deletes the theme. Both keep the site's fixes and CSS.

On Discord, Gmail, Keep, Spotify and YouTube Music you can skip step 2: the first change to a theme setting creates the site's theme.

## Fixing a page yourself

No automatic theme gets every page right. When one part looks wrong, for example a box that stayed white or an icon that disappeared:

![The Fix an element panel, with a product card selected](preview/fix-element.webp)

1. Click **Fix an element** in the popup, or press `Alt+Shift+F`.
2. Click the part that looks wrong. **Wider** and **Narrower**, or the up and down arrow keys, select the element around it or go back. **All elements like it** includes every similar one on the page.
3. Choose what should happen:

| Choice | Use it when |
| --- | --- |
| **Keep its own colors** | The theme broke it. The element and everything in it get the site's colors back. The font and corners still follow your settings. |
| **Make it dark** | It stayed bright. |
| **Make it see-through** | It is a box or bar that covers the background. |
| **Hide it** | You don't want to see it at all. |

The dedicated themes style their sites completely, so **Keep its own colors** isn't offered there.

Everything saved for a site is under **This Site**, **Fixes & CSS**:

- **Use this site's settings for** decides whether its theme, fixes, CSS and on or off count only for this address or also for its subdomains. An address with its own settings always uses those.
- **Fixed elements** lists the fixes. Change what one does, or remove it.
- **Custom CSS** is for your own styles. They are only used while the site's theme is on, so if a rule hides the page, uncheck **Theme this site**. Rules that would load something from the internet are left out.

A fix finds its element by its name in the page. When a site is redesigned, a fix can stop working or reach something else; remove it and pick the element again.

## Theme settings

These are in both tabs. Drag a slider, or type an exact number in the box beside it. A setting that can't do anything on a dedicated theme is hidden there, and one that needs another setting is dimmed until that one is on.

### Look

**Presets** set a whole look with one click: system24 (the default), Classic, Calm, Neon, OLED, Soft, Reader and Night. They keep your accent, font and engine mode.

**Engine mode** decides how websites are recolored. The dedicated themes don't use it.

- **Smart** (default) recolors each part of the page: backgrounds, text, borders, buttons and icons.
- **Overlay** keeps the site's own colors and adds the font, corners, pointer and glow. Use it when Smart makes a site hard to read.
- **Filter** inverts the whole page and turns photos and videos back to their real colors. It is cruder, but handles pages Smart can't.

| Setting | Note | Values | Default |
| --- | --- | --- | --- |
| **Accent color** | Links, buttons, lights | any color | Cyan |
| **Style** | HUD is lit, Classic is flat | HUD, Classic | HUD |
| **Engine mode** | Try Filter where Smart fails | Smart, Overlay, Filter | Smart |
| **Save resources** | Turns off all movement and glow | on or off | off |

### Panels & lines

**Panel transparency** only counts in the HUD style.

| Setting | Note | Values | Default |
| --- | --- | --- | --- |
| **Panel transparency** | How much of the background shows through | 0 to 100% | 22% |
| **Darkness** | From pure black to charcoal | 0 to 100% | 50% |
| **Panel color** | Tints the greys | any color | the theme's own |
| **Panel color strength** |  | 0 to 100% | 60% |
| **Panel glow** |  | 0 to 100% | 20% |
| **Line color** | Borders and dividers | any color | the theme's own |
| **Line thickness** |  | 0 to 4 px | 1 px |
| **Main buttons** |  | Outlined, Solid, No outline | Outlined |
| **Set corner radius** | Off keeps each site's own corners | on or off | on |
| **Corner radius** |  | 0 to 16 px | 0 px |
| **Corner brackets** | Accent marks on the main panels | on or off | on |
| **Bracket length** |  | 4 to 48 px | 14 px |
| **Bracket thickness** |  | 1 to 6 px | 2 px |

### Background

Only in the HUD style.

| Setting | Note | Values | Default |
| --- | --- | --- | --- |
| **Wallpaper** | The pattern behind the panels | Circuit grid, Plain grid, Dots, Crosses, None | Circuit grid |
| **Wallpaper strength** |  | 0 to 100% | 100% |
| **Wallpaper blur** |  | 0 to 24 px | 0 px |
| **Dark edges** | Fades the wallpaper toward the sides | 0 to 160% | 100% |
| **Scanlines** | Fine horizontal lines | 0 to 800% | 100% |
| **Corner glow** | The two large soft lights | 0 to 400% | 100% |

### Moving lights

Only in the HUD style. YouTube Music draws about a third of the chosen number of beams, to keep playback smooth.

| Setting | Note | Values | Default |
| --- | --- | --- | --- |
| **Moving lights** | Beams and particles | on or off | on |
| **Keep moving in the background** | Also while another window is in front | on or off | off |
| **Light color** |  | any color | the accent |
| **Frame limit** | Lower uses less power | Display speed, 15 a second, 30 a second, 60 a second | Display speed |
| **Light brightness** |  | 0 to 150% | 75% |
| **Light speed** |  | 5 to 400% | 100% |
| **Beams** |  | 0 to 24 | 11 |
| **Beam length** |  | 20 to 400% | 100% |
| **Beam thickness** |  | 50 to 500% | 100% |
| **Beam direction** |  | Both ways, Horizontal, Vertical | Both ways |
| **Particles** |  | 0 to 80 | 32 |
| **Particle size** |  | 50 to 500% | 100% |
| **Particle shape** |  | Squares, Dots | Squares |

### Pointer

Only in the HUD style.

| Setting | Note | Values | Default |
| --- | --- | --- | --- |
| **Accent pointer and trail** |  | on or off | on |
| **Click ripples** |  | on or off | on |
| **Trail length** |  | 0 to 45 | 26 |
| **Ripple size** |  | 25 to 300% | 100% |
| **Trail thickness** |  | 20 to 300% | 100% |
| **Ripple shape** |  | Square, Circle | Square |
| **Trail fade speed** | Also how fast ripples end | 25 to 300% | 100% |

### Text

Icons keep their own font. If a font isn't installed, the next similar one is used.

| Setting | Note | Values | Default |
| --- | --- | --- | --- |
| **Override website font** |  | on or off | on |
| **Font** | Must be installed | ten choices, or a custom one | System24 Mono |
| **Custom font name** |  | any installed font | none |
| **Text size** |  | 80 to 130% | 100% |
| **Text color** |  | any color | the theme's own |
| **Text weight** |  | Default, Light, Regular, Medium, Semibold, Bold | Default |
| **Line spacing** |  | Default, Tight, Normal, Relaxed, Double | Default |
| **Letter spacing** |  | -5 to 25% | 0% |
| **Word spacing** |  | 0 to 60% | 0% |
| **Longest text line** | In characters; 0 leaves it to the site | 0 to 140 characters | off |
| **Ligatures** | Joined signs such as => in code fonts | on or off | on |
| **Italics** |  | on or off | on |

### Headings & links

| Setting | Note | Values | Default |
| --- | --- | --- | --- |
| **Heading color** |  | any color | the theme's own |
| **Heading weight** |  | Default, Light, Regular, Medium, Semibold, Bold | Default |
| **Heading letters** |  | Default, UPPERCASE, lowercase, Capitalized | Default |
| **Heading size** |  | 60 to 160% | 100% |
| **Link color** |  | any color | the theme's own |
| **Underline links** |  | Default, Always, On hover, Never | Default |
| **Link glow on hover** | Replaces the underline | on or off | on |
| **Text glow on hover** | Buttons, tabs, and headings | on or off | off |

### Pictures & video

| Setting | Note | Values | Default |
| --- | --- | --- | --- |
| **Brightness** | Pictures and videos | 50 to 100% | 100% |
| **Color** | 0 is black and white | 0 to 200% | 100% |
| **Contrast** |  | 50 to 150% | 100% |
| **Blur** | Hides pictures on a shared screen | 0 to 40 px | 0 px |
| **Original on hover** | Undoes the four above under the pointer | on or off | on |
| **Picture corner radius** |  | 0 to 48 px | 0 px |
| **Borders** |  | on or off | off |
| **Glow** |  | on or off | off |
| **Glow strength** |  | 10 to 150% | 65% |

### Social feeds

Set the default under **Universal Websites** or choose a layout for the current website under **This Site**. These sites have built-in support:

- **Social networks:** X (Twitter), Bluesky, Threads, Mastodon, Facebook, Instagram, LinkedIn, Tumblr, Truth Social, Gab, Primal, Misskey, Pleroma and Akkoma, VK, OK.ru
- **Communities:** Reddit (new and old), Lemmy, Mbin, Digg, 9GAG, Quora
- **Writing and channels:** Substack, Medium, DEV and other Forem sites, Telegram channels (`t.me/s/…`)

Mastodon, Misskey, Lemmy, Mbin, Pleroma and Forem servers on other addresses are recognized when the page opens. Pages that already show posts in columns, like Pinterest, are left alone. Single posts, messages and settings pages keep their own layout.

To add another website, open **This Site → Social feeds**, check **Use social feeds on this site**, and choose a layout. The extension looks for repeated posts, articles or cards. Pages without a recognizable list keep their own layout. If a dedicated theme is active, select **Universal engine** first. Unchecking the box restores the site's normal layout and keeps your layout settings.

| Layout | What it does |
| --- | --- |
| **Horizontal stream** | Posts side by side. Scroll over them or use the left and right arrow keys. |
| **Multi-column grid** | Posts in columns, scrolling down as usual. |
| **Picture wall** | Only the pictures and videos, packed closely. Posts without any are left out. |
| **Split deck** | One vertical feed next to the site's own panels. Threads uses two columns when they fit. |

The popup shows only the settings that the chosen layout uses.

| Setting | Note | Values | Default |
| --- | --- | --- | --- |
| **Feed layout** | Default keeps the site's own layout | Default, Horizontal stream, Multi-column grid, Picture wall, Split deck | Default |
| **Columns** | Grid and picture wall. A maximum. There are fewer when space is tight. | 2 to 8 | 3 |
| **Smallest column** | Grid and picture wall. Lower it to fit more columns. | 200 to 640 px | 352 px |
| **Card width** | Horizontal stream | 280 to 640 px | 420 px |
| **Rows** | Horizontal stream. Stacks posts on top of each other. | 1 to 3 | 1 |
| **Feed width** | Split deck | 480 to 1600 px | 860 px |
| **Space between cards** | Compact grid and picture wall use 12 px across and 8 px down until you change it. | 0 to 48 px | 16 px |
| **Extra space inside cards** | Grid and horizontal stream | 0 to 40 px | 0 px |
| **Post size** | Text and pictures together. Not in picture wall. | 60 to 160% | 100% |
| **Tallest card** | 0 is no limit. Longer posts scroll inside their card. | 0 to 1600 px | 0 px |
| **Card style** | Grid and horizontal stream | Framed, Filled, Accent edge, Plain | Framed |
| **Pictures in posts** | Dimmed and blurred pictures clear when you point at them. | Shown, Dimmed, Blurred, Hidden | Shown |
| **Compact grid** | Stacks the next post under the shortest column. Removes the top and bottom card borders. | on or off | off |
| **Fade other posts** | While the pointer is on one post | on or off | off |
| **Hide promoted posts** | Only posts the site itself labels as promoted | on or off | off |
| **Hide left menu** | Gives the feed more room on sites with a menu on the left. | on or off | off |
| **Hide right sidebar** | Gives the feed more room on sites with a separate right panel. | on or off | off |
| **Move X menu to top bar** | Fits the signed-in X navigation and Post button on one row. Other sites keep their own menus. | on or off | on |
| **Mouse wheel scrolls sideways** | Horizontal stream. Tall cards still scroll vertically first. | on or off | on |
| **Wheel speed** | Horizontal stream | 25 to 400% | 100% |
| **Snap to cards** | Horizontal stream. Stops with a whole card at the edge. | on or off | off |

Truth Social, Tumblr and Threads only show the posts near your place on the page, so **Horizontal stream** switches to the grid there. The site controls how many posts are loaded. If a stream stops loading, use the site's **Load more** button at its end, or switch to another layout.

### Page & comfort

**Dim the page** and **Warmth** sit on top of the whole page and let every click through.

| Setting | Note | Values | Default |
| --- | --- | --- | --- |
| **Dim the page** | Darkens everything, also pictures | 0 to 80% | 0% |
| **Warmth** | Less blue light in the evening | 0 to 100% | 0% |
| **Selected text** |  | Accent, Soft accent, White, Browser default | Accent |
| **Keyboard focus outline** |  | Thin, Thick, Glowing, Browser default | Thin |
| **Scrollbars** |  | Default, Thin, Hidden | Default |
| **Accent scrollbars** |  | on or off | off |
| **Smooth scrolling** | For jumps inside a page | on or off | off |
| **Stop page animations** | The site's own, not the theme's | on or off | off |
| **Fade pinned bars** | Bars that follow you, until hovered | on or off | off |
| **Striped tables** |  | on or off | off |
| **Wrap long code lines** |  | on or off | off |

## Sites and schedule

These are for the extension as a whole, under **Universal Websites**.

| Setting | What it does | Default |
| --- | --- | --- |
| **Vary the accent per site** | Each site without its own theme gets one of the five accents, always the same one. | off |
| **Dedicated themes** | Off treats Discord, Gmail, Keep, Spotify and YouTube Music like any other website. | on |
| **Extra polish for popular sites** | Fixes for GitHub, Google, YouTube, Wikipedia, X, Reddit, Bluesky, Threads, Mastodon, Stack Overflow, MDN and Hacker News. | on |
| **Step aside for other system24 extensions** | Leaves a site alone while a separate system24 extension runs there. | on |
| **Only theme sites I choose** | Other sites keep their own look. Open a site and check **Theme this site** to add it. The dedicated themes stay on. | off |
| **Theme embedded frames** | Also themes players, comments and other pages inside a page. | on |
| **When to theme** | Always, between two hours of the day, or while your system is in dark mode. | Always |
| **Keyboard shortcuts** | Shows the keys. **Change shortcuts** opens the browser's page for them. | `Alt+Shift+U`, `S`, `F` |
| **New Tab settings** | Opens the new tab page's settings. | |
| **Copy my accent to it** | Copies your universal accent to the new tab page once. | |
| **Remembered sites** | Every site with its own theme or that you turned off. **Forget** removes one. | |

## Settings of each dedicated theme

![The popup on each of the five sites with a dedicated theme, and a search for glow](preview/popup-apps.webp)

They are under **Universal Websites** at any time, and under **This Site** while you are on the site. There, the menu beside the theme's name switches between **Dedicated theme** and **Universal engine**, which treats the site like any other.

### Discord

| Setting | Note | Values | Default |
| --- | --- | --- | --- |
| **Server bar along the top** |  | on or off | on |
| **Panel labels** |  | on or off | on |
| **Glow on buttons** |  | on or off | off |
| **Space between panels** |  | 0 to 32 px | 12 px |
| **Server icon size** |  | 24 to 64 px | 40 px |
| **Space between messages** |  | 0 to 48 px | 17 px |
| **Unread line thickness** |  | 0 to 8 px | 4 px |
| **Title in the top bar** |  | Centered, Left, Hidden | Centered |
| **Loading screen** |  | Discord, system24 text, Cats | Discord |
| **Small user panel** |  | on or off | off |
| **ASCII channel titles** |  | on or off | off |
| **Round avatars** |  | on or off | off |
| **Hide avatar decorations** |  | on or off | off |
| **Hide the member list** |  | on or off | off |
| **Hide Active Now** |  | on or off | off |
| **Hide Nitro, Shop, and Quests** | In the direct message list | on or off | off |
| **Hide who is typing** |  | on or off | off |

### Gmail

| Setting | Note | Values | Default |
| --- | --- | --- | --- |
| **Dark email bodies** | Off shows messages on white | on or off | on |
| **[Brackets] on category tabs** |  | on or off | on |
| **Blinking cursor after subjects** |  | on or off | on |
| **Striped message list** |  | on or off | off |
| **Extra row height** |  | 0 to 14 px | 0 px |
| **Unread mark thickness** |  | 0 to 10 px | 2 px |
| **Read message strength** | Lower makes unread mail stand out | 30 to 100% | 100% |
| **Subject size** | In an open conversation | 14 to 36 px | 20 px |
| **Hide message previews** |  | on or off | off |
| **Hide attachment chips** |  | on or off | off |
| **Hide category tabs** |  | on or off | off |
| **Hide the right side panel** |  | on or off | off |
| **Hide the footer** |  | on or off | off |

### Google Keep

| Setting | Note | Values | Default |
| --- | --- | --- | --- |
| **Only show note titles** | The note appears on hover | on or off | on |
| **Show notes on hover** | Off: only when opened | on or off | on |
| **Mark untitled notes** |  | on or off | on |
| **Accent fill on hover** |  | on or off | on |
| **Title position** |  | Centered, Top, Left | Centered |
| **Title size** |  | 11 to 26 px | 15 px |
| **Blur behind titles** |  | 0 to 20 px | 7 px |
| **Cover behind titles** |  | 0 to 100% | 55% |
| **Note color strength** |  | 0 to 100% | 100% |
| **Note picture strength** |  | 0 to 60% | 12% |

### Spotify

**Media only** is the framed play icon at the right end of the playing bar. The music video or Canvas (Spotify's short looping clip) fills the window. If there is none, the cover is centered over the theme background. Move the mouse to show the playing bar, and press `Escape` or click the button again to leave. Under **This Site** there is also **Switch the media-only view**.

The video comes from Spotify's Now Playing sidebar, so keep that open. For a music video, switch the track to video in Spotify first.

| Setting | Note | Values | Default |
| --- | --- | --- | --- |
| **See-through cards** | Around song and album covers | on or off | on |
| **See-through page headers** |  | on or off | on |
| **Artist and playlist photos** |  | on or off | on |
| **Photo darkness** |  | 0 to 100% | 55% |
| **Lines around songs and cards** |  | on or off | off |
| **Lines around sections** |  | on or off | on |
| **Lines around panels** |  | on or off | on |
| **Panel labels** | [Main], [Nav], [Library] | on or off | on |
| **Accent lines on hover** |  | on or off | on |
| **Accent text on hover** |  | on or off | on |
| **Strong text glow** |  | on or off | off |
| **Round play buttons** |  | on or off | off |
| **Round artist pictures** |  | on or off | off |
| **Space between panels** |  | 0 to 32 px | 16 px |
| **Section width** |  | 50 to 100% | 100% |
| **Space between sections** |  | 0 to 64 px | 24 px |
| **Space inside sections** |  | 0 to 32 px | 12 px |
| **Player bar padding** |  | 0 to 28 px | 12 px |
| **Progress bar height** |  | 2 to 14 px | 4 px |
| **Lyrics size** |  | 50 to 160% | 100% |
| **Media only shows** |  | Video when there is one, Cover | Video when there is one |
| **Media only: fit whole video** | Off fills the window and crops | on or off | off |
| **Hide "Install app"** |  | on or off | off |
| **Hide the page footer** |  | on or off | off |

### YouTube Music

Under **This Site** there is also **Switch the media-only view**, which shows only the video or cover. Press `Escape` to leave it.

| Setting | Note | Values | Default |
| --- | --- | --- | --- |
| **Titles on section frames** |  | on or off | on |
| **Accent glow** |  | on or off | off |
| **Accent glow size** |  | 0 to 40 px | 12 px |
| **Page width** |  | 800 to 2600 px | 1600 px |
| **Space around sections** |  | 0 to 48 px | 20 px |
| **Section title size** |  | 12 to 36 px | 18 px |
| **Queue width** |  | 300 to 900 px | 520 px |
| **Queue height** |  | 40 to 95% of the window | 85% of the window |
| **Space under the queue** |  | 0 to 64 px | 24 px |
| **Library columns** |  | 2 to 14 | 9 |
| **Library spacing** |  | 0 to 48 px | 18 px |
| **Space above the library** |  | 0 to 64 px | 16 px |
| **Media view fills the window** |  | on or off | off |
| **Hide media controls after** |  | 1 to 6 s | 2 s |
| **Instrument rails** | The panels at the edges in HUD style | on or off | on |
| **Pointer sparks** |  | on or off | on |
| **Box around the pointer** | Over things you can click | on or off | on |
| **Round artist pictures** |  | on or off | off |
| **Hide the mood buttons** |  | on or off | off |

## Backup and reset

- **Save to a file** and **Load from a file**, under **Backup**, move every setting in the popup, including the ones for single sites, and the New Tab page with its tasks, notes, shortcuts and background image. Backups made on the New Tab page load here too, and the other way around. Loading opens the full page first, because a popup closes when you pick a file.
- **Reset everything**, at the bottom, returns every setting to its default and forgets all remembered sites. It asks you to click twice.
- **Undo**, at the bottom, or `Ctrl+Z`, takes back up to 20 changes, also after closing the popup. The list is empty again after the browser restarts. It doesn't cover the new tab page.
- The new tab page isn't affected by **Reset everything**. **Reset all settings** under its own **backup** section resets that page. Shortcuts, tasks and notes are kept, and **Undo** brings the settings back.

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

**Browser theme** colors Chrome's own tabs and toolbar; the folder for it is included. In that section, press **Save to theme folder** and pick the `theme` folder inside this extension's folder. Then open `chrome://extensions`, click **Load unpacked** and pick that same `theme` folder. To use the default colors, skip the first step. Updating with the install command keeps the theme you saved.

**If custom CSS hides the page:** on `chrome://extensions`, open this extension's **Details**, then **Extension options**. Custom CSS is skipped there, so you can fix it.
