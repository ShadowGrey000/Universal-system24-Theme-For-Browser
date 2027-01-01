// Browser tests of the real extension: colors, page load, printing, fixes, site rules, popup, and backup.
// Needs playwright-core and its Chromium (npx playwright-core install chromium), because Chrome itself
// no longer loads an extension from the command line. Nothing reaches the internet.
// `node verify-engine.mjs popup load` runs only the tests whose names are given, so they can run side by side.
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const dir = fileURLToPath(new URL('.', import.meta.url)).replace(/[\\/]$/, '');

const pages = {
  // A light page the way Tailwind 4 and other newer frameworks write their colors.
  '/colors': `<style>body{background:oklch(1 0 0);color:oklch(.21 .034 264)}section{width:600px;height:200px;margin:20px;padding:10px}</style>
    <section id="oklch" style="background:oklch(.985 .002 247)"><p id="text" style="color:oklch(.373 .034 259)">Text</p></section>
    <section id="oklab" style="background:color-mix(in oklab, white 95%, black)">Text</section>
    <section id="lab" style="background:lab(97 0 0)">Text</section>
    <section id="p3" style="background:color(display-p3 .96 .96 .96)">Text</section>
    <section id="rgb" style="background:#f7f7f7">Text</section>
    <section id="faint" style="background:oklch(.5 .1 200 / 5%)">Text</section>
    <button id="blue" style="background:oklch(.546 .245 262.881);color:white;width:120px;height:40px">Buy</button>`,
  '/busy': `<div id="ticker" style="width:300px;height:300px"><section><div><div><div><div id="deep" style="width:200px;height:80px">Text</div></div></div></div></section></div>
    <script>let n = 0; setInterval(() => { ticker.style.setProperty('--n', n++); }, 50);</script>`,
  '/fixes': `<style nonce="page">body{color:#222;background:#fff}.card{width:400px;height:90px;margin:10px;background:#fafafa}.card a{color:#06c}#plain{height:40px}</style>
    <main><div class="card" id="first"><h2>One</h2><a href="#">Link</a></div><div class="card"><h2>Two</h2></div><div class="card"><h2>Three</h2></div>
    <p id="plain">Plain text on the white page</p></main>`
};
const wrap = body => `<!doctype html><html><head><title>Test</title></head><body>${body}</body></html>`;

const server = http.createServer(async (request, response) => {
  const path = new URL(request.url, 'http://x').pathname;
  const headers = { 'content-type': 'text/html' };
  // Strict pages must not stop the extension's own styles.
  if (path === '/fixes') headers['content-security-policy'] = "default-src 'none'; style-src 'nonce-page'";
  response.writeHead(200, headers);
  if (path !== '/slow') return response.end(wrap(pages[path] || '<p>Empty</p>'));
  // The body arrives in two pieces, as on a real connection.
  response.write('<!doctype html><html><head><title>Slow</title></head><body style="background:#fff"><h1>Hello</h1>' + '<p>Text</p>'.repeat(300));
  setTimeout(() => response.end('</body></html>'), 50);
});
await new Promise(ready => server.listen(0, '127.0.0.1', ready));
const at = (host, path) => `http://${host}:${server.address().port}${path}`;

const context = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  headless: true,
  viewport: { width: 1200, height: 800 },
  args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`, '--host-resolver-rules=MAP *.test 127.0.0.1']
});
context.setDefaultTimeout(5000);
const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
const extension = 'chrome-extension://' + new URL(worker.url()).host;
const key = 'universalSystem24';

const saved = () => worker.evaluate(name => chrome.storage.local.get(name).then(all => all[name]), key);
// Starts a test from these settings, without the undo steps of the test before.
const store = value => worker.evaluate(async ([name, settings]) => {
  await chrome.storage.session.clear();
  await chrome.storage.local.set({ [name]: { schema: 2, ...settings } });
}, [key, value]);
async function visit(host, path) {
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', error => page.errors.push(error.message));
  await page.goto(at(host, path));
  return page;
}
const styleOf = (page, selector, name) => page.locator(selector).first().evaluate((el, property) => getComputedStyle(el)[property], name);
const marks = (page, selector) => page.locator(selector).first().getAttribute('data-w24-fix');
const waitForStyle = (page, selector, name, value) => page.waitForFunction(([sel, property, wanted]) => getComputedStyle(document.querySelector(sel))[property] === wanted, [selector, name, value]);
// The popup as a full page, for the site in `tab`.
async function popupFor(tab) {
  const id = await worker.evaluate(url => chrome.tabs.query({}).then(tabs => tabs.find(other => other.url === url).id), tab.url());
  const popup = await context.newPage();
  popup.errors = [];
  popup.on('pageerror', error => popup.errors.push(error.message));
  await popup.goto(`${extension}/popup.html?tab=${id}`);
  await popup.waitForFunction(() => document.querySelector('#siteHost').textContent !== 'Reading the tab...');
  return popup;
}
const status = (popup, text) => popup.waitForFunction(wanted => document.querySelector('#status').textContent.includes(wanted), text);

const tests = {
  async colors() {
    await store({ style: 'classic' });
    const page = await visit('colors.test', '/colors');
    await page.waitForSelector('#rgb[data-w24-fix~="surface"]');
    for (const id of ['oklch', 'oklab', 'lab', 'p3']) assert.match(await marks(page, '#' + id) || '', /\bsurface\b/, id + ' is not recolored');
    assert.equal(await styleOf(page, '#oklch', 'backgroundColor'), await styleOf(page, '#rgb', 'backgroundColor'));
    assert.match(await marks(page, '#text') || '', /\b(text|dim|bright)\b/);
    assert.match(await marks(page, '#blue') || '', /\bbtn\b/);
    assert.doesNotMatch(await marks(page, '#faint') || '', /surface|raised|solid/);
  },

  async busy() {
    const page = await visit('busy.test', '/busy');
    await page.waitForFunction(() => document.documentElement.hasAttribute('data-w24'));
    await page.waitForTimeout(300);
    // Deeper than the quick check of a changed element looks, and changed without any sign but its parent's.
    await page.evaluate(() => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync('#deep { background: #ffffff }');
      ticker.querySelector('section').prepend(...Array.from({ length: 30 }, () => document.createElement('i')));
      document.adoptedStyleSheets = [sheet];
    });
    await page.waitForSelector('#deep[data-w24-fix]', { timeout: 4000 });
  },

  async load() {
    await store({ accent: 'red', siteRules: { 'off.test': { enabled: false } } });
    await context.addInitScript(() => {
      window.seen = [];
      const note = () => {
        const html = document.documentElement;
        if (html) window.seen.push([html.hasAttribute('data-w24') ? html.getAttribute('data-w24-accent') : 'off', html.hasAttribute('data-w24-wait')]);
      };
      new MutationObserver(note).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-w24', 'data-w24-accent', 'data-w24-wait'] });
    });
    for (const [host, wanted] of [['off.test', 'off'], ['on.test', 'red']]) {
      const page = await visit(host, '/fixes');
      for (let i = 0; i < 8; i++) {
        await page.goto(at(host, '/slow'));
        await page.waitForFunction(() => !document.documentElement.hasAttribute('data-w24-wait'));
        // The first entries can be from before the extension starts.
        const all = await page.evaluate(() => window.seen);
        const seen = wanted === 'off' ? all : all.slice(all.findIndex(([, waiting]) => waiting));
        assert(seen.length, 'the probe saw nothing');
        for (const [look, waiting] of seen) assert(look === wanted || waiting, `${host} showed the look "${look}"`);
        assert.deepEqual(seen.at(-1), [wanted, false]);
        // A site that is off is never held back, apart from the first visit in a tab.
        if (wanted === 'off') assert(!seen.some(([, waiting]) => waiting));
      }
      await page.close();
    }
  },

  async print() {
    await store({});
    const page = await visit('print.test', '/fixes');
    await page.waitForSelector('#first[data-w24-fix]');
    const themed = await styleOf(page, 'body', 'color');
    await page.evaluate(() => { addEventListener('beforeprint', () => { window.atPrint = [document.documentElement.hasAttribute('data-w24'), getComputedStyle(document.body).color, getComputedStyle(first).backgroundColor]; }); });
    await page.pdf();
    assert.deepEqual(await page.evaluate(() => window.atPrint), [false, 'rgb(34, 34, 34)', 'rgb(250, 250, 250)']);
    await page.waitForSelector('#first[data-w24-fix]');
    assert.equal(await styleOf(page, 'body', 'color'), themed);
  },

  async fixes() {
    await store({});
    const page = await visit('docs.fixes.test', '/fixes');
    await page.waitForSelector('#first[data-w24-fix]');
    const popup = await popupFor(page);
    await popup.click('#tabSite');
    await page.bringToFront();

    // The panel is in a closed shadow root, so it is driven by mouse and keyboard, as a person would.
    const pick = async (selector, tabs, { up = 0, alike = false } = {}) => {
      await worker.evaluate(url => chrome.tabs.query({}).then(all => chrome.tabs.sendMessage(all.find(tab => tab.url === url).id, { type: 'w24-pick' })), page.url());
      const box = await page.locator(selector).boundingBox();
      await page.mouse.click(box.x + box.width - 5, box.y + box.height - 5);
      for (let i = 0; i < up; i++) await page.keyboard.press('ArrowUp');
      // From the first action back over Narrower (off) and Wider to the checkbox, and forward again.
      if (alike) for (const keyName of ['Shift+Tab', 'Shift+Tab', 'Space', 'Tab', 'Tab']) await page.keyboard.press(keyName);
      for (let i = 0; i < tabs; i++) await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(150);
      await page.keyboard.press('Escape');
    };
    const fixes = async () => (await saved()).siteRules?.['docs.fixes.test']?.fixes || [];

    await pick('#first', 3);
    assert.deepEqual(await fixes(), [{ selector: '#first', action: 'hide' }]);
    await page.waitForSelector('#first', { state: 'hidden' });
    assert.equal(await page.evaluate(() => document.querySelectorAll('html > div:not([data-w24-backdrop])').length), 0, 'the panel is gone');

    // Fixes are listed in the popup, can be changed there, and are undone one by one.
    await popup.bringToFront();
    await popup.click('[data-target="fixes"]');
    await popup.selectOption('#fixesList select', 'keep');
    await page.waitForSelector('#first[data-w24-keep]');
    assert.equal(await styleOf(page, '#first', 'backgroundColor'), 'rgb(250, 250, 250)');
    assert.equal(await styleOf(page, '#first h2', 'color'), 'rgb(34, 34, 34)');
    assert.equal(await styleOf(page, '#first a', 'color'), 'rgb(0, 102, 204)');
    assert.equal(await page.locator('#first [data-w24-fix], #first[data-w24-fix]').count(), 0);
    // An element without a background of its own takes the page's along, or dark text would sit on a dark page.
    await page.bringToFront();
    await pick('#plain', 0);
    await page.waitForSelector('#plain[data-w24-keep="paper"]');
    assert.equal(await styleOf(page, '#plain', 'backgroundColor'), 'rgb(255, 255, 255)');
    assert.equal(await styleOf(page, '#plain', 'color'), 'rgb(34, 34, 34)');
    await popup.bringToFront();
    await popup.click('#undo');
    await page.waitForSelector('#plain:not([data-w24-keep])');
    await popup.click('#fixesList button');
    await page.waitForSelector('#first[data-w24-fix]:not([data-w24-keep])');

    await page.bringToFront();
    await pick('.card:nth-of-type(2)', 2, { alike: true });
    assert.deepEqual(await fixes(), [{ selector: 'div.card', action: 'clear' }]);
    await page.waitForFunction(() => [...document.querySelectorAll('.card')].every(card => getComputedStyle(card).backgroundColor === 'rgba(0, 0, 0, 0)'));
    // Arrow up selects the element around the clicked one.
    await pick('.card:nth-of-type(2)', 1, { up: 1 });
    assert.deepEqual((await fixes())[1], { selector: 'main', action: 'dark' });
    assert.deepEqual(page.errors, []);

    // Custom CSS, without what would load from the internet.
    await popup.bringToFront();
    await popup.fill('#siteCss', '#plain { letter-spacing: 3px } #first { background: url("https://example.com/x.png") } @import "https://example.com/a.css";');
    await status(popup, 'Left out 2 rules');
    await waitForStyle(page, '#plain', 'letterSpacing', '3px');
    await popup.fill('#siteCss', '');
    await waitForStyle(page, '#plain', 'letterSpacing', 'normal');
    assert.deepEqual(popup.errors, []);
  },

  async css() {
    const popup = await context.newPage();
    await popup.goto(`${extension}/popup.html?tab=`);
    const dropped = text => popup.evaluate(css => W24.safeCss(css).dropped, text);
    for (const css of ['a{background:url(//evil.test/a)}', 'a{background:\\75rl("https://evil.test")}', 'a{--x:\\75 rl(https://evil.test)}', 'a{background:image-set("https://evil.test/a" 1x)}',
      '@font-face{font-family:x;src:url(https://evil.test/f)}', '@media all{a{background:url(http://evil.test)}}', 'a{--x:image-set("data:,a" 1x,"https://evil.test" 2x)}', 'a{background:url("\\\\\\\\evil.test/a")}', '@import url(https://evil.test);']) {
      assert(await dropped(css) >= 1, 'let through: ' + css);
    }
    for (const css of ['a{color:red}', '.md\\:flex{display:flex}', 'a{background:url("data:image/svg+xml,<svg xmlns=\'http://www.w3.org/2000/svg\'/>")}', 'a::after{content:"https://"}']) assert.equal(await dropped(css), 0, 'left out: ' + css);
  },

  async rules() {
    await store({ siteRules: { 'rules.test': { custom: true, accent: 'green', subdomains: true } } });
    const page = await visit('docs.rules.test', '/fixes');
    await page.waitForSelector('html[data-w24-accent="green"]');
    const popup = await popupFor(page);
    await popup.click('#tabSite');
    await popup.click('[data-target="fixes"]');
    assert.equal(await popup.inputValue('#siteScope'), '*.rules.test');
    await popup.selectOption('#siteScope', 'docs.rules.test');
    await popup.click('[data-target="look"]');
    await popup.click('#siteEditorMount [data-swatch="purple"]');
    await page.waitForSelector('html[data-w24-accent="purple"]');
    let rules = (await saved()).siteRules;
    assert.deepEqual(rules['docs.rules.test'], { accent: 'purple', custom: true });
    assert.equal(rules['rules.test'].accent, 'green');
    // Only the change is stored, so the rest follows Universal Websites.
    await popup.click('#tabUniversal');
    await popup.selectOption('#universal-style', 'classic');
    await page.waitForSelector('html[data-w24-style="classic"][data-w24-accent="purple"]');
    // A reset takes the setting out again.
    await popup.click('#tabSite');
    await popup.click('#siteEditorMount [data-field="accent"] .reset');
    await page.waitForSelector('html[data-w24-accent="cyan"]');
    assert.deepEqual((await saved()).siteRules['docs.rules.test'], { custom: true });
    await popup.click('#undo');
    await page.waitForSelector('html[data-w24-accent="purple"]');
    await popup.click('[data-target="fixes"]');
    await popup.selectOption('#siteScope', '*.rules.test');
    rules = (await saved()).siteRules;
    assert.deepEqual(rules, { 'rules.test': { accent: 'purple', custom: true, subdomains: true } });
    assert.deepEqual(popup.errors, []);
  },

  async popup() {
    await store({});
    const page = await visit('popup.test', '/fixes');
    let popup = await popupFor(page);
    const size = () => popup.inputValue('#universal-fontScale');
    await popup.click('#tabUniversal');
    await popup.click('[data-target="text"]');
    for (const value of ['110', '112', '115']) await popup.locator('#universal-fontScale').fill(value);
    await popup.click('[data-target="look"]');
    await popup.selectOption('#universal-style', 'classic');
    // Undo outlives the popup, and a drag is one step.
    await popup.reload();
    await popup.waitForSelector('#undo:enabled');
    await popup.keyboard.press('Control+z');
    await status(popup, 'Undid');
    assert.deepEqual([await popup.inputValue('#universal-style'), await size()], ['hud', '115']);
    await popup.click('#undo');
    assert.equal(await size(), '100');
    assert(await popup.isDisabled('#undo'));
    // A change made while the popup is closed can be undone as well.
    await popup.close();
    await worker.evaluate(name => W24.load().then(settings => chrome.storage.local.set({ [name]: W24.setSiteEnabled(settings, 'popup.test', false) })), key);
    await page.waitForSelector('html:not([data-w24])');
    popup = await popupFor(page);
    await popup.click('#undo');
    await page.waitForSelector('html[data-w24]');

    // One backup for the settings and the New Tab page.
    await worker.evaluate(() => chrome.storage.local.set({ notes: 'remember me', tasks: [{ id: '1', text: 'Task', done: false }] }));
    await popup.click('#tabUniversal');
    await popup.click('[data-target="look"]');
    await popup.click('#universalEditorMount [data-swatch="amber"]');
    await popup.click('[data-target="backup"]');
    const [download] = await Promise.all([popup.waitForEvent('download'), popup.click('#exportSettings')]);
    const file = await download.path();
    await worker.evaluate(() => chrome.storage.local.set({ notes: '', tasks: [] }));
    await popup.click('[data-target="look"]');
    await popup.click('#universalEditorMount [data-swatch="red"]');
    await popup.setInputFiles('#importFile', file);
    await status(popup, 'Loaded');
    await popup.waitForTimeout(200);
    const all = await worker.evaluate(() => chrome.storage.local.get(null));
    assert.deepEqual([all[key].accent, all.notes, all.tasks[0].text], ['amber', 'remember me', 'Task']);
    // The New Tab page restores its part of the same file.
    await worker.evaluate(() => chrome.storage.local.set({ notes: 'other' }));
    const newTab = await context.newPage();
    await newTab.goto(`${extension}/newtab/newtab.html#settings`);
    await newTab.locator('#set-import').setInputFiles(file, { timeout: 2000 }).catch(async () => {
      await newTab.getByRole('button', { name: 'backup' }).first().click();
      await newTab.locator('#set-import').setInputFiles(file);
    });
    await newTab.waitForTimeout(500);
    assert.equal(await worker.evaluate(() => chrome.storage.local.get('notes').then(({ notes }) => notes)), 'remember me');
    assert.deepEqual(popup.errors, []);
  },

  // The five dedicated themes: shown after the wait, off for printing, and open to fixes.
  async dedicated() {
    await context.route(/^https:\/\//, route => route.fulfill({ contentType: 'text/html', body: wrap('<main><div id="box">Text</div></main>') }));
    const hosts = { 'discord.com/channels/@me': 'data-d24', 'mail.google.com/mail/u/0/': 'data-g24', 'keep.google.com/': 'data-k24', 'open.spotify.com/': 'data-s24', 'music.youtube.com/': 'data-m24' };
    await store({ siteRules: Object.fromEntries(Object.keys(hosts).map(url => [url.split('/')[0], { fixes: [{ selector: '#box', action: 'hide' }] }])) });
    for (const [url, attribute] of Object.entries(hosts)) {
      const page = await context.newPage();
      await page.goto('https://' + url);
      await page.waitForSelector(`html[${attribute}]:not([data-w24-wait])`);
      await page.waitForSelector('#box', { state: 'hidden' });
      assert.equal(await styleOf(page, 'body', 'opacity'), '1', url);
      await page.evaluate(name => { addEventListener('beforeprint', () => { window.atPrint = document.documentElement.hasAttribute(name); }); }, attribute);
      await page.pdf();
      assert.equal(await page.evaluate(() => window.atPrint), false, url + ' prints with its theme');
      await page.waitForSelector(`html[${attribute}]`);
      await page.close();
    }
    await context.unroute(/^https:\/\//);
  },

  async shortcuts() {
    const commands = await worker.evaluate(() => chrome.commands.getAll());
    assert.deepEqual(commands.map(command => command.name).sort(), ['_execute_action', 'fix-element', 'toggle-site']);
    for (const { name, shortcut } of commands) assert(shortcut, `the browser refuses the keys for ${name}`);
    await store({});
    const page = await visit('keys.test', '/fixes');
    await page.waitForSelector('html[data-w24]');
    const press = command => worker.evaluate(async ([name, url]) => {
      const tab = (await chrome.tabs.query({})).find(other => other.url === url);
      chrome.commands.onCommand.dispatch(name, tab);
    }, [command, page.url()]);
    await press('toggle-site');
    await page.waitForSelector('html:not([data-w24])');
    assert.deepEqual((await saved()).siteRules, { 'keys.test': { enabled: false } });
    await press('toggle-site');
    await page.waitForSelector('html[data-w24]');
    assert.deepEqual((await saved()).siteRules, {});
    await press('fix-element');
    await page.waitForFunction(() => document.querySelector('html > div:popover-open'));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('html > div:popover-open'));
  }
};

const names = process.argv.slice(2);
for (const name of names) assert(tests[name], `no test called ${name}. There are: ${Object.keys(tests).join(', ')}`);
let failed = 0;
try {
  for (const [name, test] of Object.entries(tests)) {
    if (names.length && !names.includes(name)) continue;
    const start = Date.now();
    try {
      await test();
      console.log(`${name}: passed in ${((Date.now() - start) / 1000).toFixed(1)} s`);
    } catch (error) {
      failed++;
      console.error(`${name}: FAILED\n${error.stack}`);
    }
    for (const page of context.pages().slice(1)) await page.close();
  }
} finally {
  await context.close();
  server.close();
}
process.exitCode = failed ? 1 : 0;
