import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const read = name => fs.readFileSync(path.join(dir, name), 'utf8').replace(/\r\n/g, '\n');
const manifest = JSON.parse(read('manifest.json'));
const [universal, ...bundledEntries] = manifest.content_scripts;

// 1. Manifest V3 least-privilege boundaries, bundled theme entries, & asset existence.
assert.equal(manifest.manifest_version, 3);
// Everything after activeTab belongs to the New Tab page (bookmarks, top sites, recently closed, tabs, icons, search).
assert.deepEqual(manifest.permissions, ['storage', 'activeTab', 'bookmarks', 'topSites', 'sessions', 'tabs', 'favicon', 'search']);
assert.equal(manifest.host_permissions, undefined);
assert.equal(manifest.background, undefined);
assert.deepEqual(universal.matches, ['http://*/*', 'https://*/*']);
assert.equal(universal.all_frames, true);
assert.equal(universal.run_at, 'document_start');
assert.equal(bundledEntries.length, 5, 'Expected 5 bundled dedicated theme entries (Discord, Gmail, Keep, Spotify, YTMusic)');
for (const entry of bundledEntries) {
  assert.equal(entry.run_at, 'document_start');
  // Chrome does not run separate entries in manifest order, so each one must bring the settings it needs.
  assert.deepEqual(entry.js.slice(0, 2), ['settings.js', 'themes/bridge.js'], 'Bundled entry must load settings.js, then themes/bridge.js');
  assert(entry.css.includes('themes/bridge.css'), 'Bundled entry missing themes/bridge.css');
}
assert.deepEqual(manifest.web_accessible_resources, [{
  resources: ['hud/*.webp', 'hud/*.svg'],
  matches: ['http://*/*', 'https://*/*']
}]);

const allContentScripts = [...new Set(manifest.content_scripts.flatMap(e => e.js))];
const allContentCss = [...new Set(manifest.content_scripts.flatMap(e => e.css))];
const allScripts = [...allContentScripts, 'popup.js'];

const requiredFiles = [
  ...allScripts,
  ...allContentCss,
  'popup.html',
  'popup.css',
  'THIRD_PARTY.md',
  ...Object.values(manifest.icons),
  ...Object.values(manifest.action.default_icon)
];
for (const name of requiredFiles) {
  assert(fs.existsSync(path.join(dir, name)), 'missing file: ' + name);
}

// 2. Script syntax and absence of network calls, dynamic eval, or raw HTML sinks across universal + bundled scripts.
for (const name of allScripts) {
  const source = read(name);
  new vm.Script(source, { filename: name });
  assert(
    !/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|eval|importScripts)\s*\(|\bnew\s+Function\b|\b(innerHTML|outerHTML)\b|document\.write\s*\(/.test(source),
    'disallowed network, eval, or HTML sink in ' + name
  );
}

// 3. Offline CSS self-containment, brace balance, no :has() in universal CSS, strict root gating,
//    and zero injected text/characters on general websites.
function checkBraces(name, css) {
  let depth = 0;
  for (const ch of css) {
    if (ch === '{') depth++;
    else if (ch === '}') depth--;
    assert(depth >= 0, `unbalanced closing brace in ${name}`);
  }
  assert.equal(depth, 0, `unbalanced braces in ${name}`);
}

function splitTopLevelCommas(selectorList) {
  const result = [];
  let depth = 0, start = 0;
  for (let i = 0; i < selectorList.length; i++) {
    const ch = selectorList[i];
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (ch === ',' && depth === 0) {
      result.push(selectorList.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = selectorList.slice(start).trim();
  if (tail) result.push(tail);
  return result;
}

const extractSelectors = css =>
  css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/@keyframes[^{]+\{(?:[^{}]*\{[^}]*\})*\s*\}/g, '')
    .replace(/@media[^{]+\{([\s\S]*?)\n\}/g, '$1')
    .match(/[^{}]+(?=\{)/g)
    .map(text => text.trim())
    .filter(text => text && !text.startsWith('@'))
    .flatMap(splitTopLevelCommas);

for (const name of [...allContentCss, 'popup.css']) {
  const css = read(name);
  assert(!/@import|url\(["']?https?:/.test(css), 'remote resource in ' + name);
  checkBraces(name, css);
}

for (const name of universal.css) {
  const css = read(name);
  for (const raw of extractSelectors(css)) {
    const sel = raw.trim();
    assert(
      /^(:where\()?html\[data-w24\]|^(html\[data-w24-motion\] )?\[data-w24-(backdrop|trail)\]/.test(sel),
      `ungated rule in ${name}: ${sel}`
    );
    assert(!sel.includes(':has('), `:has() selector in ${name}: ${sel}`);
  }
}

// Keep's bundled theme.css must be cleanly gated under html[data-k24] for instant disable.
for (const raw of extractSelectors(read('themes/keep/theme.css'))) {
  assert(raw.startsWith('html[data-k24]'), 'ungated rule in themes/keep/theme.css: ' + raw);
}

// Verify zero generated text / brackets / cursors are injected onto general website elements.
assert(!/(^|[{;\s])content\s*:/m.test(read('theme.css')), 'theme.css must not inject generated pseudo-element content');
assert(!/(^|[{;\s])content\s*:/m.test(read('sites.css')), 'sites.css must not inject generated pseudo-element content');
assert(!/(^|[{;\s])content\s*:/m.test(read('shadow.js')), 'shadow.js must not inject generated pseudo-element content');
assert(!/data-w24-badge|data-w24-heading|data-w24-blink/.test(read('surfaces.js')), 'surfaces.js must not inject badge/heading text marks');

// 4. Settings normalization, custom fonts, linkGlow, mediaGlow, bundled apps, & site resolution.
const ctx = vm.createContext({});
vm.runInContext(read('settings.js'), ctx);
const { W24 } = ctx;

const clone = v => JSON.parse(JSON.stringify(v));
assert.deepEqual(clone(W24.normalize()), clone(W24.defaults));
assert.deepEqual(clone(W24.normalize({ accent: 'invalid', style: 'nope', mode: 'bogus', fontPreset: 'nope', enabled: 'yes' })), clone(W24.defaults));

// Custom font sanitization & resolution
assert.equal(W24.sanitizeCustomFont('Iosevka; background: red {}'), 'Iosevka background: red');
assert(W24.resolveFontStack('fira', '').startsWith('"Fira Code"'));
assert(W24.resolveFontStack('custom', 'Hack, Inter').startsWith('"Hack", "Inter"'));
assert.equal(W24.resolveFontStack('custom', ''), W24.fontPresets.system24);

// Legacy v1.1 accentMode: 'auto' migration
assert.equal(W24.normalize({ accentMode: 'auto' }).autoVaryAccent, true);
assert.equal(W24.normalize({ accentMode: 'global' }).autoVaryAccent, false);

// Exact 1-unit precision & range clamping
for (const [input, expected] of [[0, 0], ['17', 17], [99, 99], [100, 100], [999, 100], [-5, 0], ['abc', 22], ['', 22]]) {
  assert.equal(W24.normalize({ transparency: input }).transparency, expected);
}
for (const [input, expected] of [[0, 0], [63, 63], [150, 150], [500, 150], [-1, 0], ['bad', 75]]) {
  assert.equal(W24.normalize({ lightBrightness: input }).lightBrightness, expected);
}
for (const [input, expected] of [[1, 5], [5, 5], [142, 142], [400, 400], [999, 400], ['bad', 100]]) {
  assert.equal(W24.normalize({ lightSpeed: input }).lightSpeed, expected);
}
assert.equal(W24.normalize({ mediaGlow: true, mediaGlowStrength: 120, linkGlow: false }).mediaGlowStrength, 120);
assert.equal(W24.normalize({ mediaGlowStrength: 999 }).mediaGlowStrength, 150);
assert.equal(W24.normalize({ mediaGlowStrength: 1 }).mediaGlowStrength, 10);
assert.equal(W24.surfacePalette(0).bg, '#000000');
assert.equal(W24.surfacePalette(50).panelRgb, '20 20 20');
assert.equal(W24.surfacePalette(50).raisedRgb, '28 28 28');

assert.equal(W24.normalize({ appOptions: { ytmusic: { mediaFill: true, mediaHideDelay: 4 } } }).appOptions.ytmusic.mediaFill, true);
assert.equal(W24.normalize({ appOptions: { ytmusic: { mediaFill: true, mediaHideDelay: 4 } } }).appOptions.ytmusic.mediaHideDelay, 4);

// Bundled dedicated apps resolve cleanly as active built-in themes
for (const [host, expectedApp] of [
  ['discord.com', 'discord'],
  ['mail.google.com', 'gmail'],
  ['keep.google.com', 'keep'],
  ['open.spotify.com', 'spotify'],
  ['music.youtube.com', 'ytmusic']
]) {
  const st = W24.resolve(W24.defaults, host);
  assert.equal(st.active, true, `${host} should be active via bundled theme`);
  assert.equal(st.reason, 'bundled');
  assert.equal(st.bundledApp, expectedApp);
  assert.equal(st.useBundled, true);
}

// Per-site override to universal engine on a bundled host works
const univOverride = W24.normalize({ siteRules: { 'discord.com': { engine: 'universal' } } });
assert.equal(W24.resolve(univOverride, 'discord.com').useBundled, false);
assert.equal(W24.resolve(univOverride, 'discord.com').reason, 'active');

// Site-level custom theme vs General Websites fallback
const base = W24.normalize({
  accent: 'cyan',
  fontPreset: 'jetbrains',
  linkGlow: true,
  mediaGlow: false,
  siteRules: {
    'www.Example.com': { enabled: false },
    'github.com': { custom: true, accent: 'purple', fontPreset: 'custom', customFont: 'Iosevka', mediaGlow: true, mediaGlowStrength: 95, linkGlow: false },
    'reddit.com': { custom: false, accent: '#ff55aa', transparency: 60 }
  }
});

const gh = W24.resolve(base, 'github.com');
assert.equal(gh.customActive, true);
assert.equal(gh.effective.accent, 'purple');
assert.equal(gh.effective.fontPreset, 'custom');
assert.equal(gh.effective.customFont, 'Iosevka');
assert(gh.effective.fontStack.startsWith('"Iosevka"'));
assert.equal(gh.effective.mediaGlow, true);
assert.equal(gh.effective.mediaGlowStrength, 95);
assert.equal(gh.effective.linkGlow, false);

const rd = W24.resolve(base, 'reddit.com');
assert.equal(rd.customActive, false);
assert.equal(rd.hasSavedCustom, true);
assert.equal(rd.effective.accent, 'cyan');
assert.equal(rd.effective.fontPreset, 'jetbrains');

// Native HUD site skipped by default; sibling yields; global off wins everywhere
assert.equal(W24.resolve(base, 'shadowgrey000.vercel.app').reason, 'dedicated');
assert.equal(W24.resolve(base, 'example.org', { hasSibling: true }).reason, 'sibling');
assert.equal(W24.resolve(W24.normalize({ enabled: false }), 'discord.com').active, false);

// Sensitive payment / CAPTCHA subframes blocked, top-level allowed
assert.equal(W24.isBlockedFrame('js.stripe.com', '/v3/elements', false), true);
assert.equal(W24.isBlockedFrame('www.google.com', '/recaptcha/api2/anchor', false), true);
assert.equal(W24.isBlockedFrame('www.google.com', '/search', true), false);

// Spotify line & transparency switches normalize, reach <html>, and have a popup control.
const spotifyKeys = Object.keys(W24.appDefaults.spotify);
const flipped = Object.fromEntries(spotifyKeys.map(k => [k, !W24.appDefaults.spotify[k]]));
assert.deepEqual(clone(W24.normalize({ appOptions: { spotify: flipped } }).appOptions.spotify), flipped);
for (const k of spotifyKeys) {
  assert(read('themes/bridge.js').includes(`opts.${k}`), 'bridge.js ignores Spotify option ' + k);
  assert(read('popup.html').includes(`id="app-spotify-${k}"`), 'missing popup control for Spotify option ' + k);
}
assert(!/:has\(/.test(read('themes/spotify/theme.css').replace(/\/\*[\s\S]*?\*\//g, '')), ':has() in Spotify CSS restyles the whole page on every hover');

// New Tab page: files exist, scripts parse, and only the opt-in Discord status goes online.
for (const page of [manifest.chrome_url_overrides.newtab, manifest.options_page]) {
  for (const [, f] of read(page).matchAll(/(?:src|href)="([^"#]+)"/g)) assert(fs.existsSync(path.join(dir, 'newtab', f.split('?')[0])), 'missing New Tab file: ' + f);
}
for (const [, f] of read('newtab/newtab.css').matchAll(/url\(([^)]+)\)/g)) assert(fs.existsSync(path.join(dir, 'newtab', f)), 'missing New Tab file: ' + f);
for (const f of fs.readdirSync(path.join(dir, 'newtab')).filter(f => f.endsWith('.js'))) {
  const code = read('newtab/' + f);
  execFileSync(process.execPath, ['--input-type=module', '--check'], { input: code });
  for (const [, dep] of code.matchAll(/from '\.\/([^']+)'/g)) assert(fs.existsSync(path.join(dir, 'newtab', dep)), 'missing New Tab module: ' + dep);
  assert(!/\beval\(|new Function\(/.test(code), f + ' runs text as code');
  if (f !== 'presence.js') assert(!/\bfetch\(|XMLHttpRequest|WebSocket/.test(code), f + ' makes a network request');
}

// Dedicated themes follow the shared General Websites settings.
for (const app of ['discord', 'gmail', 'keep', 'spotify', 'ytmusic']) {
  const hud = read(`themes/${app}/hud.js`);
  for (const name of ['--w24-beam-count', '--w24-particle-count', '--w24-trail-length', '--w24-light-speed-num', 'data-w24-ripple']) {
    assert(hud.includes(name), `themes/${app}/hud.js ignores ${name}`);
  }
}

// 5. Popup covers both main panels, font customization, linkGlow, mediaGlow, bundled app controls, & assets.
const popup = read('popup.html');
for (const requiredId of [
  'enabled', 'siteEnabled', 'siteCustom', 'tabGeneral', 'tabSite', 'panelGeneral', 'panelSite',
  'autoVaryAccent', 'useBundledThemes', 'siteProfiles', 'autoYield', 'bundledAppCard', 'siteEngine',
  'app-discord-horizontal', 'app-gmail-darkMail', 'app-keep-titles', 'app-spotify-sectionBorders', 'app-ytmusic-mediaFill', 'app-ytmusic-toggleMedia',
  'themeEditorTpl'
]) {
  assert(popup.includes(`id="${requiredId}"`), 'missing popup element id: ' + requiredId);
}
for (const field of W24.themeKeys) {
  assert(popup.includes(`data-field="${field}"`), 'missing theme editor field for ' + field);
}
for (const id of Object.keys(W24.ranges)) {
  assert(popup.includes(`data-field-num="${id}"`), 'missing exact numeric input for ' + id);
  assert(new RegExp(`data-field="${id}"[^>]*step="1"`).test(popup), `range ${id} should use step="1"`);
}

const hudCss = read('hud.css');
for (const accent of W24.accents) {
  assert(hudCss.includes(`hud/${accent}.webp`), 'missing hud wallpaper rule for ' + accent);
  assert(hudCss.includes(`hud/cursor-${accent}.svg`), 'missing hud cursor rule for ' + accent);
  assert(fs.existsSync(path.join(dir, 'hud', `${accent}.webp`)), 'missing wallpaper file for ' + accent);
  assert(fs.existsSync(path.join(dir, 'hud', `cursor-${accent}.svg`)), 'missing cursor SVG for ' + accent);
}

// 6. Documentation links & version consistency
const anchors = file => new Set([...read(file).matchAll(/^#+ (.+)$/gm)]
  .map(([, text]) => text.toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s/g, '-')));
for (const file of ['README.md', 'docs/guide.md']) {
  for (const [, link] of read(file).matchAll(/(?:\]\(|src=")((?!https?:)[^)"]+)/g)) {
    const [target, anchor] = link.split('#');
    const linked = target ? path.posix.join(path.posix.dirname(file), target) : file;
    assert(fs.existsSync(path.join(dir, linked)), `${file} links to missing path: ${link}`);
    if (anchor) assert(anchors(linked).has(anchor), `${file} links to missing heading: ${link}`);
  }
}
assert(read('CHANGELOG.md').includes(`## ${manifest.version}\n`), 'CHANGELOG missing version ' + manifest.version);

console.log(`General // system24 ${manifest.version}: all static, bundled-theme & logic checks passed.`);
