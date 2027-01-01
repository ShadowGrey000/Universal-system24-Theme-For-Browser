// Optional offline browser regression tests. Run with Node, playwright-core and Chrome.
// `node verify-social.mjs 1/3` runs one of three parts, so they can run side by side.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const browser = await chromium.launch({ channel: 'chrome' });
const card = '[data-w24-social-card="post"]';
const track = '[data-w24-social-track]';
const repeated = (html, count = 10) => html.repeat(count);
const fixtures = [
  ['x.com/home', `
    <div style="display:flex">
      <header role="banner" style="width:240px">
        <div style="width:240px"><div style="position:fixed;height:100vh;width:240px"><div>
          <div><h1>X</h1><div><nav role="navigation">${repeated('<a href="#"><div>Notifications</div></a>', 16)}</nav></div>
          <div style="width:100%"><a href="/compose/post" data-testid="SideNav_NewTweet_Button">Post</a></div></div>
          <div><button data-testid="SideNav_AccountSwitcher_Button">Account</button></div>
        </div></div></div>
      </header>
      <main role="main" style="width:990px"><div><div style="display:flex;width:990px">
        <div data-testid="primaryColumn" style="width:600px;max-width:600px">
          <div><div role="tablist">For you</div></div><div><div data-testid="tweetTextarea_0" contenteditable>Compose</div></div>
          <section><div style="width:600px;max-width:600px;margin:auto"><div style="min-height:5000px">
            ${repeated('<div style="position:absolute;transform:translateY(400px);width:100%" data-testid="cellInnerDiv"><article data-testid="tweet"><div data-testid="tweetText">Post text</div></article></div>')}
          </div></div></section>
        </div>
        <aside data-testid="sidebarColumn" style="width:350px">Sidebar</aside>
      </div></div></main>
    </div>`],
  ['x.com/example', `<main style="max-width:600px"><div style="max-width:600px"><ul>
    ${repeated('<li><div role="article"><article><a href="/example/status/1">Post</a></article></div></li>')}
    </ul></div></main>`],
  ['www.reddit.com/r/space/', `<div class="subgrid-container" style="max-width:1120px"><div class="main-container" style="display:grid;grid-template-columns:732px 316px">
    <main><shreddit-feed style="display:flex;flex-direction:column"><faceplate-batch>${repeated('<article><shreddit-post>Post</shreddit-post></article><hr>')}</faceplate-batch>
    <faceplate-partial>Next</faceplate-partial></shreddit-feed></main><aside id="right-sidebar-container">Sidebar</aside></div></div>`],
  ['old.reddit.com/r/space/', `<div class="content"><div id="siteTable">${repeated('<div class="thing link">Post</div><div class="clearleft"></div>')}</div></div>`],
  ['news.example/', `<nav>${repeated('<article>Navigation</article>', 12)}</nav>
    <main style="max-width:640px"><section style="max-width:480px">
    ${repeated('<article>News</article><hr>')}</section></main><aside>Related</aside>`],
  ['bsky.app/', `<div style="display:flex;flex-direction:column"><main role="main"><div data-testid="customFeedPage-feed-flatlist">
    <div style="max-width:600px;margin:auto"><div><div style="height:0"></div>
    ${repeated('<div><div><div data-testid="feedItem-by-example">Post</div></div></div>')}</div></div></div></main>
    <nav style="position:fixed;width:210px">Nav</nav><div style="position:fixed;width:330px">Side</div></div>`],
  ['www.threads.com/@example', `<div id="barcelona-page-layout"><div style="width:640px;margin:auto"><div style="max-width:640px">
    <div role="region"><div>${repeated('<div><div><div data-pressable-container="true">Post</div></div></div>')}</div></div></div></div></div>`],
  ['mastodon.social/explore', `<div class="_comp_columns_area__root" style="display:grid;grid-template-columns:1fr 600px 1fr;--sidebar-width:288px">
    <nav>Nav</nav><main><div class="item-list" role="feed">${repeated('<article><article>Post</article></article>')}<button>Load more</button></div></main></div>`]
];

async function apply(page, socialLayout, options = {}) {
  await page.evaluate(opts => {
    const state = W24.resolve(W24.normalize(opts), location.hostname);
    W24.apply(document.documentElement, state, true);
  }, { socialLayout, siteRules: { 'news.example': { socialEnabled: true } }, ...options });
}

async function checkCompact(page) {
  const posts = page.locator(card);
  await posts.evaluateAll(items => items.forEach((el, i) => { el.style.minHeight = [320, 100, 220][i % 3] + 'px'; }));
  await apply(page, 'grid', { socialCompact: true });
  const below = async index => page.waitForFunction(([selector, i]) => {
    const items = document.querySelectorAll(selector);
    const short = items[i].getBoundingClientRect();
    const next = items[3].getBoundingClientRect();
    return short.x === next.x && next.top - short.bottom >= 8 && next.top - short.bottom < 10;
  }, [card, index], { timeout: 2000 });
  await below(1);
  assert.equal(await posts.first().evaluate(el => getComputedStyle(el).borderBottomWidth), '0px');
  await posts.nth(1).evaluate(el => { el.style.minHeight = '410px'; });
  await below(2);
  await apply(page, 'grid', { socialCompact: true, socialColumns: 2 });
  await page.waitForFunction(sel => {
    const items = [...document.querySelectorAll(sel)].map(el => el.getBoundingClientRect());
    return items[2].x === items[0].x && items[2].top === items[0].bottom + 8;
  }, card, { timeout: 2000 });
  await apply(page, 'grid');
  assert.equal(await posts.first().evaluate(el => el.style.getPropertyValue('--w24-social-span')), '');
  assert.equal((await posts.nth(3).boundingBox()).y, (await posts.nth(1).boundingBox()).y + 410 + 16);
  await posts.evaluateAll(items => items.forEach(el => el.style.removeProperty('min-height')));
}

async function checkPopup() {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  await page.addInitScript(() => {
    const stored = JSON.parse(sessionStorage.getItem('saved') || '{}');
    window.chrome.runtime = { getManifest: () => ({ version: 'test' }) };
    window.chrome.tabs = {
      query: async () => [{ id: 1, url: 'https://news.example/' }],
      sendMessage: async () => ({})
    };
    window.chrome.storage = {
      local: { get: async () => stored, set: async value => sessionStorage.setItem('saved', JSON.stringify(value)) },
      onChanged: { addListener() {} }
    };
  });
  await page.goto(new URL('popup.html', import.meta.url).href);
  page.setDefaultTimeout(2500);
  const open = async () => {
    await page.click('#tabSite');
    await page.click('[data-target="social"]');
  };
  await open();
  assert.equal(await page.isChecked('#siteSocialEnabled'), false);
  assert.equal(await page.isVisible('#site-socialLayout'), false);
  await page.check('#siteSocialEnabled');
  await page.selectOption('#site-socialLayout', 'rail');
  assert(await page.isVisible('#site-socialRows'));
  assert.equal(await page.isVisible('#site-socialColumns'), false);
  await page.selectOption('#site-socialLayout', 'grid');
  assert(await page.isVisible('#site-socialColumns'));
  assert.equal(await page.isVisible('#site-socialRows'), false);
  await page.check('#site-socialCompact');
  await page.reload();
  await open();
  assert(await page.isChecked('#siteSocialEnabled'));
  assert(await page.isChecked('#site-socialCompact'));
  assert.equal(await page.isChecked('#universal-socialCompact'), false);
  await page.uncheck('#siteSocialEnabled');
  assert.equal(await page.isVisible('#site-socialLayout'), false);
  await page.check('#siteSocialEnabled');
  assert(await page.isChecked('#site-socialCompact'));
  await page.close();
  console.log('Site opt-in and compact grid persisted through popup reload');
}

async function checkRedditIcons(page) {
  // Use an opaque two-color PNG. The monochrome button filter used to turn both
  // halves into the same flat gray, even inside Reddit's web components.
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ff4500';
    ctx.fillRect(0, 0, 16, 32);
    ctx.fillStyle = '#0080ff';
    ctx.fillRect(16, 0, 16, 32);
    return canvas.toDataURL().split(',')[1];
  });
  await page.route('**/*.png*', route => route.fulfill({ contentType: 'image/png', body: Buffer.from(png, 'base64') }));
  const artwork = 'https://styles.redditmedia.com/t5_example/styles/communityIcon_sample.png?width=32';
  await page.evaluate(async src => {
    const menu = document.body.appendChild(document.createElement('nav'));
    const recent = document.querySelector('#right-sidebar-container').attachShadow({ mode: 'open' });
    const add = (parent, id, size, url) => {
      const img = document.createElement('img');
      img.id = id;
      img.width = img.height = size;
      img.src = url;
      parent.append(img);
      return img.decode();
    };
    await Promise.all([
      add(menu, 'community', 32, src),
      add(document.querySelector('shreddit-post'), 'post-icon', 24, src),
      add(recent, 'recent-icon', 24, src),
      add(recent, 'menu-icon', 20, '/icons/menu.png')
    ]);
  }, artwork);
  for (const file of ['shadow.js', 'surfaces.js']) {
    await page.addScriptTag({ path: fileURLToPath(new URL(file, import.meta.url)) });
  }
  const menu = page.locator('#menu-icon');
  await page.locator('#menu-icon[data-w24-fix~="icon-img"]').waitFor({ timeout: 2000 });
  assert.match(await menu.evaluate(el => getComputedStyle(el).filter), /brightness\(0\)/);
  for (const id of ['community', 'post-icon', 'recent-icon']) {
    assert.equal(await page.locator('#' + id).evaluate(el => getComputedStyle(el).filter), 'none', id);
  }
  await menu.evaluate(async (el, src) => { el.src = src; await el.decode(); }, artwork);
  await page.locator('#menu-icon[data-w24-fix~="icon-img"]').waitFor({ state: 'detached', timeout: 2000 });
  assert.equal(await menu.evaluate(el => getComputedStyle(el).filter), 'none');
  console.log('Reddit sidebar, post, shadow DOM and reused image icons passed');
}

async function open(url, body) {
  const page = await browser.newPage({ viewport: { width: 1944, height: 1000 } });
  page.setDefaultTimeout(4000);
  await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><style>body{margin:0}*{box-sizing:border-box}</style>' + body }));
  await page.goto('https://' + url);
  for (const file of ['theme.css', 'sites.css', 'social.css', 'tweaks.css']) await page.addStyleTag({ path: fileURLToPath(new URL(file, import.meta.url)) });
  for (const file of ['settings.js', 'social.js']) await page.addScriptTag({ path: fileURLToPath(new URL(file, import.meta.url)) });
  return page;
}
const box = (page, sel, i = 0) => page.locator(sel).nth(i).boundingBox();
const picture = '<div class="pic"><img style="display:block;width:300px;height:200px" src="data:image/svg+xml,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'300\' height=\'200\'/>"></div>';

// A site without its own code in social.js: groups of posts between a menu and a panel.
async function checkMeasuredSite() {
  const post = (text, more = '') => `<div class="crayons-story" style="height:auto"><p>${text}</p>${more}</div>`;
  const page = await open('dev.to/', `<div style="display:grid;grid-template-columns:200px 600px 300px;justify-content:center">
    <aside id="menu" style="height:900px">Menu</aside><main><div id="posts">
      <div>${repeated(post('Text'), 5)}</div><div>${post('Has a picture', picture)}${post('<span>Sponsored</span>')}${repeated(post('More text'), 3)}</div>
    </div></main><aside id="panel" style="height:900px">Panel</aside></div>`);
  await apply(page, 'grid');
  await page.waitForSelector(track);
  assert.equal(await page.locator(card).count(), 10);
  const rows = await page.locator(card).evaluateAll(all => all.map(el => Math.round(el.getBoundingClientRect().top)));
  assert(rows[0] === rows[2] && rows[3] > rows[0] && rows[3] === rows[5], 'groups share one grid ' + rows);
  assert.equal((await box(page, '#menu')).width, 200);
  assert.equal((await box(page, '#panel')).width, 300);
  assert((await box(page, track)).width > 1300);
  const width = (await box(page, card)).width;
  await apply(page, 'grid', { socialHideMenu: true, socialHideSidebars: true, socialHideAds: true });
  assert.equal(await page.isVisible('#menu') || await page.isVisible('#panel'), false);
  await page.waitForFunction(sel => document.querySelectorAll(sel).length === 9, card);
  assert((await box(page, card)).width > width);
  await apply(page, 'grid', { socialColumns: 6, socialMinWidth: 200, socialGap: 4 });
  assert.equal((await box(page, card, 5)).y, (await box(page, card)).y);
  assert.equal(Math.round((await box(page, card, 1)).x - (await box(page, card)).x - (await box(page, card)).width), 4);
  await apply(page, 'grid', { socialCardHeight: 160 });
  assert.equal((await box(page, card, 5)).height, 160);
  await apply(page, 'grid', { socialMedia: 'hide' });
  await page.waitForSelector('.pic', { state: 'hidden' });
  await apply(page, 'gallery');
  await page.waitForFunction(sel => [...document.querySelectorAll(sel)].filter(el => getComputedStyle(el).visibility === 'visible').length === 1, card);
  assert(await page.isVisible('.pic'));
  assert.equal(await page.getByText('Has a picture').isVisible(), false);
  await apply(page, 'rail', { socialRows: 2, socialCardWidth: 300 });
  await page.waitForFunction(sel => document.querySelector(sel).scrollWidth > 1000, track);
  assert.equal((await box(page, card)).x, (await box(page, card, 1)).x);
  assert((await box(page, card, 1)).y > (await box(page, card)).y);
  assert.equal((await box(page, card, 2)).width, 300);
  await apply(page, 'site');
  await page.waitForSelector(track, { state: 'detached' });
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('body *')].filter(el => [...el.attributes].some(a => a.name.startsWith('data-w24-social'))).length), 0);
  assert.equal((await box(page, '#posts')).width, 600);
  await page.close();
  console.log('Measured site: panels, groups, ads, pictures, picture wall, rows and reset passed');
}

// 9GAG empties groups off screen and holds their place with a min-height.
async function checkGroups() {
  const group = `<div class="stream">${repeated('<article style="min-height:300px">Post</article>', 6)}</div>`;
  const page = await open('9gag.com/', `<main><section>${repeated(group, 3)}</section></main>`);
  for (const options of [{}, { socialCompact: true }]) {
    await apply(page, 'grid', options);
    await page.waitForSelector(track);
    await page.waitForFunction(sel => { const r = [...document.querySelectorAll(sel)].map(el => el.getBoundingClientRect()); return r[2].y === r[0].y && r[3].y > r[0].y + 290 && r[6].y > r[3].y + 290 && r[6].x === r[0].x; }, card);
    await page.waitForTimeout(150);
    const height = await page.evaluate(() => {
      const first = document.querySelector('.stream');
      first.style.minHeight = first.offsetHeight + 'px';
      const before = document.documentElement.scrollHeight;
      first.kept = [...first.children];
      first.replaceChildren();
      return before;
    });
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(() => document.documentElement.scrollHeight), height, 'emptied group keeps its place');
    await page.evaluate(() => { const first = document.querySelector('.stream'); first.replaceChildren(...first.kept); first.style.minHeight = ''; });
  }
  await page.close();
  console.log('Groups that are emptied off screen keep their place');
}

// Truth Social draws only the posts next to the vertical scroll position.
async function checkWindowed() {
  const page = await open('truthsocial.com/@example', `<main><div data-testid="virtuoso-item-list" style="padding-top:1200px;padding-bottom:3000px">
    ${repeated('<div>Post</div>', 8)}</div></main>`);
  await apply(page, 'rail');
  await page.waitForSelector(track);
  assert.equal(await page.getAttribute('html', 'data-w24-social-layout'), 'grid');
  assert.equal(await page.locator(track).evaluate(el => getComputedStyle(el).paddingTop), '1200px');
  await page.close();
  // Tumblr leaves the text of posts it hasn't drawn in a box of their height.
  const blog = await open('www.tumblr.com/example', `<main><div>${repeated('<div><article>Post</article></div>', 3)}<div style="height:5000px">Text</div><div style="height:900px">Text</div></div></main>`);
  await apply(blog, 'grid');
  await blog.waitForSelector('[data-w24-social-card="hold"]');
  assert.equal(await blog.locator('[data-w24-social-card="hold"]').count(), 2);
  assert.equal((await box(blog, '[data-w24-social-card="hold"]')).width, (await box(blog, card)).width);
  await blog.close();
  console.log('Lists drawn by scroll position keep their place and use the grid');
}

const [part, parts] = (process.argv[2] || '1/1').split('/').map(Number);
assert(part >= 1 && part <= parts, 'usage: node verify-social.mjs [part/parts]');

try {
  if (part === 1) await Promise.all([checkPopup(), checkMeasuredSite(), checkGroups(), checkWindowed()]);
  for (const [url, body] of fixtures.filter((_, i) => i % parts === part - 1)) {
    const page = await browser.newPage({ viewport: { width: 1944, height: 1000 } });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    // No requests reach the network. The host name exercises the real settings resolver.
    await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body:
      '<!doctype html><style>body{margin:0}header div,nav{display:flex;flex-direction:column}*{box-sizing:border-box}</style>' +
      body + '<div role="dialog"><div data-pressable-container="true">Dialog</div></div>' }));
    await page.goto('https://' + url);
    for (const file of ['theme.css', 'sites.css', 'social.css', 'tweaks.css']) {
      await page.addStyleTag({ path: fileURLToPath(new URL(file, import.meta.url)) });
    }
    for (const file of ['settings.js', 'social.js']) {
      await page.addScriptTag({ path: fileURLToPath(new URL(file, import.meta.url)) });
    }
    if (url === 'news.example/') {
      await apply(page, 'grid', { siteRules: {} });
      assert.equal(await page.locator(track).count(), 0);
    }
    await apply(page, 'grid');
    await page.waitForSelector(track, { timeout: 2500 });
    assert.equal(await page.locator(card).count(), 10, url);
    assert.equal(await page.locator('[role="dialog"] ' + card).count(), 0, url);
    const first = page.locator(card).first();
    const grid = await first.boundingBox();
    assert(grid.width >= 400, url + ' narrow desktop card ' + grid.width);
    assert.equal((await page.locator(card).nth(2).boundingBox()).y, grid.y, url);
    assert((await page.locator(card).nth(3).boundingBox()).y > grid.y, url);
    await checkCompact(page);
    if (url === 'news.example/') {
      assert.equal(await page.locator('nav ' + card).count(), 0);
      assert.equal(await page.locator('main hr').first().isVisible(), false);
      await apply(page, 'grid', { siteRules: {} });
      assert.equal(await page.locator(track).count(), 0);
      assert.equal(await page.locator('[data-w24-social-wide]').count(), 0);
      assert(await page.locator('main hr').first().isVisible());
      await page.locator('main section').evaluate(el => { el.hidden = true; });
      await apply(page, 'grid');
      assert.equal(await page.locator(track).count(), 0);
      await page.locator('main section').evaluate(el => { el.hidden = false; });
      await page.waitForSelector(track, { timeout: 2000 });
    }
    if (url === 'x.com/home') {
      await apply(page, 'grid', { siteRules: { 'x.com': { socialEnabled: false } } });
      assert.equal(await page.locator(track).count(), 0);
      await apply(page, 'grid');
      assert((await page.locator('header').boundingBox()).height < 80);
      assert((await page.locator('nav').boundingBox()).width > 1000);
      assert((await page.locator('header a[href="/compose/post"]').boundingBox()).width < 160);
      assert((await page.locator('[role=tablist]').boundingBox()).width <= 800);
      assert.equal(await first.evaluate(el => getComputedStyle(el).transform), 'none');
      await apply(page, 'grid', { socialHideSidebars: true });
      assert((await first.boundingBox()).width > 600);
      await apply(page, 'grid', { socialTopNav: false });
      assert.equal((await page.locator('header').boundingBox()).width, 240);
      await apply(page, 'grid');
      await page.evaluate(() => history.pushState({}, '', '/example/status/1'));
      await page.waitForSelector(track, { state: 'detached' });
      assert.equal(await page.locator('[data-w24-social-wide], [data-w24-social-bar]').count(), 0);
      await page.evaluate(() => history.back());
      await page.waitForSelector(track);
      await page.locator(track).evaluate(list => {
        const replacement = list.cloneNode(true);
        for (const el of [replacement, ...replacement.querySelectorAll('*')]) {
          for (const attr of el.getAttributeNames()) if (attr.startsWith('data-w24-')) el.removeAttribute(attr);
        }
        list.hidden = true;
        list.after(replacement);
      });
      await page.waitForFunction(sel => document.querySelectorAll(sel).length === 1 && !document.querySelector(sel).hidden, track);
      assert.equal(await page.locator(card).count(), 10);
    }
    await apply(page, 'grid', { socialColumns: 5, socialHideSidebars: true });
    for (const width of [1280, 900, 600, 390]) {
      await page.setViewportSize({ width, height: 800 });
      const column = await first.boundingBox();
      const bounds = await page.locator(track).boundingBox();
      assert(column.width >= Math.min(351, bounds.width - 42), url + ' at ' + width);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), url + ' overflow ' + width);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await apply(page, 'rail', { socialCardWidth: 460 });
    await page.waitForFunction(sel => document.querySelector(sel)?.scrollWidth > document.querySelector(sel)?.clientWidth, track);
    assert.equal((await first.boundingBox()).width, 460, url);
    await first.hover();
    await page.mouse.wheel(0, 180);
    await page.waitForFunction(sel => document.querySelector(sel).scrollLeft > 0, track, { timeout: 1500 });
    if (url === 'x.com/home') {
      const scrolled = await page.locator(track).evaluate(el => el.scrollLeft);
      await page.locator('[contenteditable]').hover();
      await page.mouse.wheel(0, 100);
      assert.equal(await page.locator(track).evaluate(el => el.scrollLeft), scrolled);
      await first.evaluate(el => { el.firstElementChild.style.height = '1800px'; });
      const bounds = await first.boundingBox();
      await page.mouse.move(bounds.x + bounds.width - 80, bounds.y + 80);
      await page.waitForTimeout(700); // Chrome keeps the last scroll target for a moment.
      await page.mouse.wheel(0, 100);
      await page.waitForFunction(sel => document.querySelector(sel).scrollTop > 0, card, { timeout: 1500 });
      assert.equal(await page.locator(track).evaluate(el => el.scrollLeft), scrolled);
    }
    await apply(page, 'deck');
    assert((await page.locator(track).boundingBox()).width <= 860 || url.includes('threads.com'), url);
    await apply(page, 'site');
    await page.waitForSelector(track, { state: 'detached' });
    assert.equal(await page.locator(card).count(), 0);
    if (url.startsWith('www.reddit.com/')) await checkRedditIcons(page);
    assert.deepEqual(errors, [], url);
    console.log(url, Math.round(grid.width) + 'px per desktop card, responsive grid, rail, deck and reset passed');
    await page.close();
  }
} finally {
  await browser.close();
}
