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
// The service worker only answers the keyboard shortcuts.
assert.deepEqual(manifest.background, { service_worker: 'background.js', type: 'module' });
assert(Object.values(manifest.commands).filter(command => command.suggested_key).length <= 4, 'browsers allow four suggested shortcuts');
assert(manifest.description.length <= 132, 'the Chrome Web Store allows 132 characters');
assert.deepEqual(universal.matches, ['http://*/*', 'https://*/*']);
assert.equal(universal.all_frames, true);
assert.equal(universal.run_at, 'document_start');
assert.equal(bundledEntries.length, 5, 'Expected 5 bundled dedicated theme entries (Discord, Gmail, Keep, Spotify, YTMusic)');
for (const entry of bundledEntries) {
  assert.equal(entry.run_at, 'document_start');
  // Chrome does not run separate entries in manifest order, so each one must bring the settings it needs.
  assert.deepEqual(entry.js.slice(0, 2), ['settings.js', 'themes/bridge.js'], 'Bundled entry must load settings.js, then themes/bridge.js');
  for (const css of ['tweaks.css', 'themes/bridge.css', 'themes/options.css']) assert([...universal.css, ...entry.css].includes(css), 'Bundled entry missing ' + css);
}
assert.deepEqual(manifest.web_accessible_resources, [{
  resources: ['hud/*.webp', 'hud/*.svg'],
  matches: ['http://*/*', 'https://*/*']
}]);

const allContentScripts = [...new Set(manifest.content_scripts.flatMap(e => e.js))];
const allContentCss = [...new Set(manifest.content_scripts.flatMap(e => e.css))];
const popup = read('popup.html');
const popupScripts = [...popup.matchAll(/<script src="([^"]+)"/g)].map(([, src]) => src);
assert.deepEqual(popupScripts, ['settings.js', 'controls.js', 'popup.js']);
const allScripts = [...new Set([...allContentScripts, ...popupScripts])];

const requiredFiles = [
  ...allScripts,
  ...allContentCss,
  'popup.html',
  'popup.css',
  'theme/manifest.json',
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

{
  const worker = read('background.js');
  execFileSync(process.execPath, ['--input-type=module', '--check'], { input: worker });
  assert.deepEqual([...worker.matchAll(/import\b.*/g)].map(([line]) => line), ["import './settings.js';"]);
  assert(!/\b(fetch|XMLHttpRequest|WebSocket|eval)\b|addListener[^]*addListener/.test(worker), 'background.js does more than answer shortcuts');
}

// 3. Offline CSS self-containment, brace balance, no :has() in universal CSS, strict root gating,
//    and zero injected text/characters on websites without their own theme.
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
      /^(:where\()?html\[data-w24\]|^(html\[data-w24-motion\] )?\[data-w24-(backdrop|trail)\]/.test(sel) || (name === 'tweaks.css' && /^html(:root:root)?\[data-w24-[a-z-]+/.test(sel)),
      `ungated rule in ${name}: ${sel}`
    );
    assert(!sel.includes(':has('), `:has() selector in ${name}: ${sel}`);
  }
}

// Keep's bundled theme.css must be cleanly gated under html[data-k24] for instant disable.
for (const raw of extractSelectors(read('themes/keep/theme.css'))) {
  assert(raw.startsWith('html[data-k24]'), 'ungated rule in themes/keep/theme.css: ' + raw);
}

// Verify zero generated text / brackets / cursors are injected into the elements of other websites.
assert(!/(^|[{;\s])content\s*:/m.test(read('theme.css')), 'theme.css must not inject generated pseudo-element content');
assert(!/(^|[{;\s])content\s*:/m.test(read('sites.css')), 'sites.css must not inject generated pseudo-element content');
assert(!/(^|[{;\s])content\s*:/m.test(read('social.css')), 'social.css must not inject generated pseudo-element content');
assert(!/(^|[{;\s])content\s*:(?! "";)/m.test(read('tweaks.css')), 'tweaks.css must not inject text');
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

// Site-level custom theme vs Universal Websites fallback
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

// A site's theme holds only what differs. Full copies from before 1.10.0 lose what equals Universal Websites,
// without changing how the site looks.
const copies = { accent: 'red', lightColor: 'green', transparency: 40, siteRules: { 'a.com': { ...W24.extractTheme({ accent: 'red', lightColor: 'green', transparency: 40 }), custom: true, borderWidth: 3 }, 'b.com': { ...W24.extractTheme({ accent: 'red', lightColor: 'green', transparency: 40 }), custom: false } } };
const compact = W24.normalize(copies);
assert.deepEqual(clone(compact.siteRules), { 'a.com': { custom: true, lightColor: 'green', borderWidth: 3 }, 'b.com': { custom: false, lightColor: 'green' } });
const asCopied = W24.resolve({ ...compact, siteRules: { 'a.com': W24.normalizeSiteRule(copies.siteRules['a.com']) } }, 'a.com').effective;
assert.deepEqual(clone(W24.extractTheme(W24.resolve(compact, 'a.com').effective)), clone(W24.extractTheme(asCopied)));
assert.equal(W24.normalize({ ...copies, autoVaryAccent: true }).siteRules['a.com'].accent, 'red', 'an accent still counts while accents vary');
assert.equal(W24.normalize({ ...compact, siteRules: { 'a.com': { custom: true, accent: 'red' } } }).siteRules['a.com'].accent, 'red', 'only old settings are compacted');

// A rule can cover subdomains. The closest rule wins, and endings shared by many owners are never offered.
const wide = W24.normalize({ siteRules: { 'example.com': { subdomains: true, accent: 'red' }, 'docs.example.com': { accent: 'green' }, 'narrow.org': { accent: 'red' } } });
for (const [host, accent] of [['example.com', 'red'], ['www.example.com', 'red'], ['a.b.example.com', 'red'], ['docs.example.com', 'green'], ['notexample.com', 'cyan'], ['a.narrow.org', 'cyan']]) assert.equal(W24.resolve(wide, host).effective.accent, accent, 'subdomain rule for ' + host);
assert.deepEqual(clone(W24.parentsOf('a.b.example.co.uk')), ['b.example.co.uk', 'example.co.uk']);
for (const host of ['example.com', 'localhost', '192.168.0.1', 'example.co.uk']) assert.deepEqual(clone(W24.parentsOf(host)), [], host);
assert.equal(W24.resolve(W24.setSiteEnabled(wide, 'a.example.com', false), 'b.example.com').reason, 'site-off');
assert.equal(W24.setSiteEnabled(W24.setSiteEnabled(W24.defaults, 'a.com', false), 'a.com', true).siteRules['a.com'], undefined);
// The newest of too many rules stay.
const many = W24.normalize({ siteRules: Object.fromEntries(Array.from({ length: 501 }, (_, i) => [`s${i}.com`, { enabled: false }])) }).siteRules;
assert.deepEqual([Object.keys(many).length, 's0.com' in many, 's500.com' in many], [500, false, true]);

// Fixes: one per selector, and nothing that could end its CSS rule.
assert.deepEqual(clone(W24.normalizeFixes([{ selector: ' .a ', action: 'hide' }, { selector: '.a', action: 'dark' }, { selector: '.b{}', action: 'hide' }, { selector: '.c', action: 'explode' }, { selector: '/*', action: 'hide' }, null])), [{ selector: '.a', action: 'dark' }]);
assert.equal(W24.normalizeSiteRule({ fixes: [], customCss: '  ' }), null);
assert.equal(W24.normalizeSiteRule({ customCss: 'x'.repeat(30000) }).customCss.length, 20000);

// Social site detection & per-site social feed layout resolution
for (const [host, expected] of [
  ['x.com', 'x'],
  ['twitter.com', 'x'],
  ['www.reddit.com', 'reddit'],
  ['bsky.app', 'bluesky'],
  ['www.threads.net', 'threads'],
  ['threads.com', 'threads'],
  ['mastodon.social', 'mastodon'],
  ['m.facebook.com', 'facebook'],
  ['www.instagram.com', 'instagram'],
  ['de.linkedin.com', 'linkedin'],
  ['www.tumblr.com', 'tumblr'],
  ['lemmy.world', 'lemmy'],
  ['truthsocial.com', 'truth'],
  ['es.quora.com', 'quora'],
  ['dev.to', 'forem'],
  ['9gag.com', 'ninegag'],
  ['t.me', 'telegram'],
  ['notfacebook.com', ''],
  ['example.org', '']
]) {
  assert.equal(W24.detectSocialSite(host), expected, 'social host detection for ' + host);
}
const socialCfg = W24.normalize({
  socialLayout: 'rail',
  socialCardWidth: 460,
  siteRules: {
    'reddit.com': { custom: true, socialLayout: 'grid', socialColumns: 4, socialHideSidebars: true }
  }
});
assert.equal(W24.resolve(socialCfg, 'x.com').effective.social, 'x');
assert.equal(W24.resolve(socialCfg, 'x.com').effective.socialLayout, 'rail');
assert.equal(W24.resolve(socialCfg, 'x.com').effective.socialCardWidth, 460);
assert.equal(W24.resolve(socialCfg, 'reddit.com').effective.socialLayout, 'grid');
assert.equal(W24.resolve(socialCfg, 'reddit.com').effective.socialColumns, 4);
assert.equal(W24.resolve(socialCfg, 'reddit.com').effective.socialHideSidebars, true);
const opted = W24.normalize({ socialLayout: 'grid', siteRules: {
  'example.org': { socialEnabled: true },
  'x.com': { socialEnabled: false, custom: true, socialCompact: true }
} });
assert.equal(W24.resolve(opted, 'www.example.org').effective.social, 'generic');
assert.equal(W24.resolve(opted, 'example.org').customActive, false);
assert.equal(W24.resolve(opted, 'elsewhere.org').effective.social, '');
assert.equal(W24.resolve(opted, 'x.com').effective.social, '');
assert.equal(W24.resolve(opted, 'x.com').effective.socialCompact, true);
assert.equal(W24.defaults.socialCompact, false);
assert.equal(W24.normalize({ socialLayout: 'gallery', socialColumns: 99, socialRows: 0 }).socialColumns, 8);
assert.equal(W24.normalize({ socialRows: 0 }).socialRows, 1);
assert.equal(W24.normalize({ socialLayout: 'gallery' }).socialLayout, 'gallery');
assert.equal(W24.normalize({ socialMedia: 'nonsense' }).socialMedia, 'show');
assert.equal(W24.normalizeSiteRule({ socialEnabled: 'yes' }), null);

// Native HUD site skipped by default; sibling yields; global off wins everywhere
assert.equal(W24.resolve(base, 'shadowgrey000.vercel.app').reason, 'dedicated');
assert.equal(W24.resolve(base, 'example.org', { hasSibling: true }).reason, 'sibling');
assert.equal(W24.resolve(W24.normalize({ enabled: false }), 'discord.com').active, false);

// Sensitive payment / CAPTCHA subframes blocked, top-level allowed
assert.equal(W24.isBlockedFrame('js.stripe.com', '/v3/elements', false), true);
assert.equal(W24.isBlockedFrame('www.google.com', '/recaptcha/api2/anchor', false), true);
assert.equal(W24.isBlockedFrame('www.google.com', '/search', true), false);

// Schedule, "only sites I choose", and embedded frames
const at = hour => ({ now: new Date(2026, 0, 1, hour), dark: false });
const night = W24.normalize({ schedule: 'night', nightFrom: 20, nightTo: 7 });
for (const [hour, on] of [[19, false], [20, true], [0, true], [6, true], [7, false], [12, false]]) assert.equal(W24.resolve(night, 'example.org', at(hour)).active, on, `night schedule at ${hour}`);
assert.equal(W24.resolve(W24.normalize({ schedule: 'dark' }), 'example.org', at(12)).reason, 'schedule');
assert.equal(W24.resolve(W24.normalize({ schedule: 'dark' }), 'example.org', { dark: true }).active, true);
const chosen = W24.normalize({ onlyChosen: true, siteRules: { 'a.com': { enabled: true }, 'b.com': { custom: true, accent: 'red' } } });
for (const [host, on] of [['example.org', false], ['a.com', true], ['b.com', true], ['discord.com', true]]) assert.equal(W24.resolve(chosen, host).active, on, 'only chosen sites: ' + host);
assert.equal(W24.resolve(W24.normalize({ themeFrames: false }), 'example.org', { isTop: false }).reason, 'frame');

// Settings saved while the extension was called General are read until new ones are saved.
for (const [saved, accent] of [[{ generalSystem24: { accent: 'red' } }, 'red'], [{ generalSystem24: { accent: 'red' }, universalSystem24: { accent: 'green' } }, 'green'], [{}, 'cyan']]) {
  ctx.chrome = { storage: { local: { get: async () => saved } } };
  assert.equal((await W24.load()).accent, accent);
}
delete ctx.chrome;

// Every setting: another value survives saving, for all sites and for one, and reaches the page or its theme.
const otherValue = spec => typeof spec === 'boolean' ? !spec
  : spec.options ? Object.keys(spec.options).find(option => option !== spec.value)
  : 'min' in spec ? (spec.value === spec.max ? spec.min : spec.max)
  : typeof spec.value === 'boolean' ? !spec.value : '#123456';
const styleSources = [...allContentCss, ...allContentScripts.filter(name => name !== 'settings.js')].map(read).join('\n');
const effectsReader = read('settings.js').match(/function readEffects[\s\S]*?\n  \}/)[0];
const uses = name => new RegExp(name + '(?![\\w-])').test(styleSources) || new RegExp(name + '(?![\\w-])').test(effectsReader);
for (const [name, spec] of Object.entries(W24.themeFields)) {
  const value = otherValue(spec);
  assert.equal(W24.normalize({ [name]: value })[name], value, 'setting is not saved: ' + name);
  assert.equal(W24.normalize({ siteRules: { 'a.com': { [name]: value } } }).siteRules['a.com'][name], value, 'site setting is not saved: ' + name);
  for (const target of [spec.css, spec.attr].filter(Boolean)) assert(uses(target), `nothing uses ${target} (${name})`);
}
const bridge = read('themes/bridge.js');
for (const [app, fields] of Object.entries(W24.appFields)) {
  const others = Object.fromEntries(Object.entries(fields).map(([name, spec]) => [name, otherValue(spec)]));
  assert.deepEqual(clone(W24.normalize({ appOptions: { [app]: others } }).appOptions[app]), others);
  for (const [name, spec] of Object.entries(fields)) {
    const attr = 'data-w24-app-' + name.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());
    assert(bridge.includes('opts.' + name) || uses(spec.css || attr), `nothing uses the ${app} setting ${name}`);
  }
}
for (const name of ['theme', 'media']) assert(!/:has\(/.test(read(`themes/spotify/${name}.css`).replace(/\/\*[\s\S]*?\*\//g, '')), ':has() in Spotify CSS restyles the whole page on every hover');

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

// Dedicated themes follow the shared Universal Websites settings.
for (const app of ['discord', 'gmail', 'keep', 'spotify', 'ytmusic']) {
  const hud = read(`themes/${app}/hud.js`);
  for (const name of ['--w24-beam-count', '--w24-particle-count', '--w24-trail-length', '--w24-light-speed-num', 'data-w24-ripple']) {
    assert(hud.includes(name), `themes/${app}/hud.js ignores ${name}`);
  }
}

// 5. The popup describes every setting once, and its code finds every element it asks for.
vm.runInContext(read('controls.js'), ctx);
const { labels, sections, needs, hudOnly, offWhenSaving, presets, presetKeeps, apps } = clone(ctx.W24Controls);
const same = (a, b, message) => assert.deepEqual([...a].sort(), [...b].sort(), message);
same(sections.flatMap(section => section.items), W24.themeKeys, 'each theme setting belongs in exactly one popup section');
same(Object.keys(labels), W24.themeKeys, 'each theme setting needs a name');
same(Object.keys(apps), Object.keys(W24.appFields));
for (const app of Object.keys(apps)) same(Object.keys(apps[app]), Object.keys(W24.appFields[app]), `each ${app} setting needs a name`);
for (const name of [...Object.entries(needs).flat(), ...hudOnly, ...offWhenSaving, ...presetKeeps]) assert(W24.themeKeys.includes(name), 'controls.js names an unknown setting: ' + name);
for (const [preset, values] of Object.entries(presets)) {
  for (const [name, value] of Object.entries(values)) assert.equal(W24.normalize({ [name]: value })[name], value, `preset ${preset} has an unusable ${name}`);
}
const popupIds = new Set([...popup.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id));
for (const [, id] of read('popup.js').matchAll(/\$\('([^']+)'\)/g)) assert(popupIds.has(id), 'popup.js looks for a missing element: ' + id);
assert(/min-width: *7\d\dpx|width: *7\d\dpx/.test(read('popup.css')), 'the popup should use the width Chrome allows');
for (const [, id] of popup.matchAll(/aria-controls="([^"]+)"/g)) assert(popupIds.has(id), 'missing popup element: ' + id);
for (const name of ['enabled', 'autoVaryAccent', 'useBundledThemes', 'siteProfiles', 'autoYield', 'onlyChosen', 'themeFrames', 'schedule', 'nightFrom', 'nightTo']) {
  assert(popupIds.has(name), 'missing popup control for ' + name);
}

// The browser theme folder: a plain theme, without code or permissions.
const browserTheme = JSON.parse(read('theme/manifest.json'));
assert.equal(browserTheme.manifest_version, 3);
assert(browserTheme.theme && browserTheme.theme.colors);
same(Object.keys(browserTheme).filter(name => !['manifest_version', 'name', 'version', 'description', 'theme', 'icons'].includes(name)), []);
for (const [, rgb] of Object.entries(browserTheme.theme.colors)) assert(rgb.length >= 3 && rgb.every(Number.isFinite));

const hudCss = read('hud.css');
for (const accent of W24.accents) {
  assert(hudCss.includes(`hud/${accent}.webp`), 'missing hud wallpaper rule for ' + accent);
  assert(hudCss.includes(`hud/cursor-${accent}.svg`), 'missing hud cursor rule for ' + accent);
  assert(fs.existsSync(path.join(dir, 'hud', `${accent}.webp`)), 'missing wallpaper file for ' + accent);
  assert(fs.existsSync(path.join(dir, 'hud', `cursor-${accent}.svg`)), 'missing cursor SVG for ' + accent);
}

for (const [, file] of read('tweaks.css').matchAll(/extension_id__\/([^"]+)"/g)) assert(fs.existsSync(path.join(dir, file)), 'missing wallpaper: ' + file);

// The old name stays only where old installs, settings, and the changelog need it.
for (const file of execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: dir, encoding: 'utf8' }).split('\n')) {
  if (!/\.(js|css|html|json|md|yml)$/.test(file) || ['CHANGELOG.md', 'README.md', 'docs/guide.md'].includes(file)) continue;
  assert(!/General (\/\/ system24|Websites)|General-system24/.test(read(file)), 'old name in ' + file);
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

console.log(`Universal // system24 ${manifest.version}: all static, bundled-theme & logic checks passed.`);
