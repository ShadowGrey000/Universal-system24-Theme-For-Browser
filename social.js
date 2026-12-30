// Feed layouts only mark existing nodes. Hosts keep ownership of posts, controls and loaders.
(() => {
  'use strict';
  const root = document.documentElement;
  if (window.top !== window || root?.localName !== 'html') return;

  const prefix = 'data-w24-social-';
  const modal = '[role="dialog"], dialog, [aria-modal="true"], [data-testid="DMDrawer"]';
  // Things this file hides still count as there. Otherwise each scan would undo the last one.
  const ours = '[data-w24-social-card="ad"], [data-w24-social-menu], [data-w24-social-side]';
  const visible = el => el && !el.closest(modal + ', [hidden], [aria-hidden="true"]') && (el.getClientRects().length || el.closest(ours));
  // Pages that aren't feeds: single posts, messages, settings, sign-in.
  const detail = {
    x: /\/status\/\d+|^\/(?:messages|chat|settings|i\/(?:grok|chat|keyboard_shortcuts|flow)|compose|login|signup|notifications)(?:\/|$)/,
    reddit: /\/comments\/|^\/(?:submit|settings|chat|message|notifications|login|register)(?:\/|$)/,
    bluesky: /\/post\/|^\/(?:messages|settings|notifications)(?:\/|$)/,
    threads: /\/post\/|^\/(?:settings|activity|login|messages)(?:\/|$)/,
    mastodon: /^\/(?:@[^/]+\/\d+|statuses\/\d+|(?:settings|auth|preferences|notifications|conversations)(?:\/|$))/,
    facebook: /\/posts\/|\/permalink|^\/(?:messages|watch|reel|marketplace|photo|stories|gaming|settings|notifications|login)(?:[/.]|$)|^\/story\.php/,
    instagram: /^\/(?:p|reels?|direct|explore|accounts|stories)(?:\/|$)/,
    linkedin: /^\/(?:messaging|jobs|mynetwork|notifications|settings|login|checkpoint|learning|feed\/update|posts)(?:\/|$)/,
    tumblr: /^\/(?:settings|inbox|messaging|activity|new|login)(?:\/|$)|^\/(?!tagged\/)[^/]+\/\d+/,
    lemmy: /^\/(?:post|comment|create_\w+|settings|inbox|login|signup|modlog|instances|legal)(?:\/|$)/,
    mbin: /\/[tp]\/\d+|^\/(?:settings|login|register)(?:\/|$)/,
    misskey: /^\/(?:notes|settings|my|chat|play|admin)(?:\/|$)/,
    pleroma: /^\/(?:notice|users\/[^/]+\/chats|chats|settings|login|registration)(?:\/|$)/,
    truth: /^\/@[^/]+\/(?:posts\/)?\d+|^\/(?:messages|settings|notifications|login)(?:\/|$)/,
    gab: /\/posts\/\d+|^\/(?:messages|settings|notifications|auth|compose)(?:\/|$)/,
    primal: /^\/(?:e|a|dms|messages|settings|notifications)(?:\/|$)/,
    substack: /\/note\/|\/p\/|^\/(?:chat|settings|inbox|sign-in|activity)(?:\/|$)/,
    medium: /^\/(?:me|new-story|p|m)\/|-[0-9a-f]{10,12}$/,
    forem: /^\/(?:settings|notifications|new|enter|dashboard|connect)(?:\/|$)|^\/(?!t\/)[^/]+\/[^/]+-[0-9a-z]{3,5}$/,
    quora: /^\/(?:notifications|answer|messages|settings)(?:\/|$)/,
    digg: /\/post\/|^\/(?:settings|login)(?:\/|$)/,
    ninegag: /^\/(?:gag|settings|notifications)(?:\/|$)/,
    telegram: /^\/(?!s\/)/,
    vk: /^\/(?:im|wall-?\d+_\d+|settings|login)/,
    ok: /\/(?:topic|statuses)\/\d+|^\/(?:messages|settings)(?:\/|$)/
  };

  // What one post looks like on each site. Everything else, like the free space, the panels next
  // to the feed and the menu, is measured. `boxes` keeps the site's groups of posts as boxes, for
  // sites that draw a group only while its box is on screen. False means there are no groups.
  const sites = {
    facebook: { post: '[aria-posinset], [data-pagelet^="FeedUnit"], [role="feed"] > div' },
    instagram: { post: 'main article' },
    linkedin: { post: '.updates__list > li, [data-id^="urn:li:activity"], .feed-shared-update-v2, [data-view-name="feed-full-update"], [data-testid="mainFeed"] [role="listitem"]' },
    tumblr: { post: 'article', boxes: false },
    lemmy: { post: '.post-listing' },
    mbin: { post: '#content article, #content .post' },
    misskey: { post: 'article' },
    pleroma: { post: '.timeline > .Conversation, .timeline > .Status, .timeline > *' },
    truth: { post: '[data-testid="virtuoso-item-list"] > div' },
    gab: { post: '[data-timeline-status-id], [data-id^="status:"]' },
    primal: { post: '[class*="_noteThread_"]' },
    substack: { post: '[role="article"]' },
    medium: { post: 'article' },
    forem: { post: '.crayons-story' },
    quora: { post: '[class*="dom_annotate_multifeed_bundle"]' },
    digg: { post: '[data-testid="primary-layout-main"] [role="listitem"]' },
    ninegag: { post: 'article', boxes: true },
    telegram: { post: '.tgme_widget_message_wrap' },
    vk: { post: '[data-testid="post"], .feed_row, ._post.post' },
    ok: { post: '.feed-w' }
  };
  // Server software people host themselves, on any address.
  const servers = {
    mastodon: '#mastodon.app-holder, .columns-area__panels, meta[name="application-name" i][content*="mastodon" i]',
    misskey: '#misskey_app, meta[name="application-name"][content="Misskey"]',
    lemmy: '.lemmy-site, .post-listings .post-listing',
    mbin: '.mbin-container, .kbin-container',
    pleroma: '#app .Timeline .timeline',
    forem: 'meta[property="forem:name"]'
  };

  let previous = new Map();
  let marks;
  let timer = 0;
  let rail = null;
  let observing = false;
  // Sizes from before a layout touched the page. Dropped when the window changes size.
  let natural = new WeakMap();
  let inset = { track: null, start: 0, end: 0 };

  function mark(el, key, value = '') {
    if (!el) return;
    if (!marks.has(el)) marks.set(el, new Map());
    marks.get(el).set(prefix + key, String(value));
  }
  const setVar = (el, name, value) => {
    if (!marks.has(el)) marks.set(el, new Map());
    marks.get(el).set('--w24-social-' + name, value);
  };
  const recall = (el, read) => {
    if (!natural.has(el)) natural.set(el, read());
    return natural.get(el);
  };
  function drop(el, name) {
    if (name.startsWith('--')) el.style.removeProperty(name);
    else el.removeAttribute(name);
  }

  // Diff the marks so switching tabs or recycling a cell can't leave two active feeds.
  // Sites take posts out while they are off screen and put the same ones back later. Those keep
  // their marks, so they come back at the right size.
  function commit() {
    for (const [el, attrs] of previous) {
      if (!el.isConnected && marks.size) continue;
      for (const name of attrs.keys()) if (!marks.get(el)?.has(name)) drop(el, name);
    }
    for (const [el, attrs] of marks) {
      for (const [name, value] of attrs) {
        if (name.startsWith('--')) {
          if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
        } else if (el.getAttribute(name) !== value) el.setAttribute(name, value);
      }
    }
    previous = marks;
  }

  // Follow the actual feed through nested width caps. Never widen siblings, dialogs or post contents.
  function widen(track, boundary) {
    if (!boundary?.contains(track)) return;
    for (let el = track.parentElement; el && el !== boundary; el = el.parentElement) mark(el, 'wide');
  }

  // Gives the feed the free space around it on any site. Walks up from the feed. A box that is
  // alone in its row gets the full width. Next to other panels, those keep the width they had
  // and the box takes the rest. Stops at anything it can't rearrange safely.
  function room(track) {
    let inner = true;
    let el = track;
    for (let parent = el.parentElement; parent && el !== document.body; parent = parent.parentElement) {
      if (getComputedStyle(parent).display === 'contents') continue;
      const box = el.getBoundingClientRect();
      const left = [], right = [], under = [];
      let stacked = false;
      for (const peer of parent.children) {
        if (peer.contains(el)) continue;
        const known = peer.getAttribute(prefix + 'side') || (peer.hasAttribute(prefix + 'menu') && 'left');
        if (peer.hasAttribute(prefix + 'under')) { under.push(peer); continue; }
        if (known) { (known === 'left' ? left : right).push(peer); continue; }
        if (!visible(peer) || /fixed|absolute/.test(getComputedStyle(peer).position)) continue;
        const r = peer.getBoundingClientRect();
        if (r.width < 40 || r.height < 40) continue;
        if (r.bottom <= box.top + 1 || r.top >= box.bottom - 1) stacked = true;
        else if (r.right <= box.left + 1) left.push(peer);
        else if (r.left >= box.right - 1) right.push(peer);
        else under.push(peer);
      }
      if (!left.length && !right.length) {
        if (el !== track) {
          // More room on the left than on the right means a pinned menu is there.
          const before = recall(el, () => {
            const outer = parent.getBoundingClientRect();
            const style = getComputedStyle(parent);
            const start = box.left - outer.left - parseFloat(style.paddingLeft) - parseFloat(style.borderLeftWidth);
            const end = outer.right - box.right - parseFloat(style.paddingRight) - parseFloat(style.borderRightWidth);
            return start > end + 24 ? Math.round(start) : 0;
          });
          mark(el, 'wide', before ? 'offset' : 'full');
          if (before) setVar(el, 'offset', before + 'px');
        }
      } else {
        const display = getComputedStyle(parent).display;
        if (stacked || !/flex|grid/.test(display)) return;
        mark(parent, 'panes');
        mark(el, 'grow', inner ? 'inner' : 'outer');
        inner = false;
        for (const panel of under) mark(panel, 'under');
        for (const [panels, side] of [[left, 'left'], [right, 'right']]) {
          for (const panel of panels) {
            const size = recall(panel, () => Math.round(panel.getBoundingClientRect().width));
            mark(panel, 'side', side);
            if (side === 'left') mark(panel, 'menu');
            setVar(panel, 'side-w', size + 'px');
          }
        }
      }
      el = parent;
    }
  }

  // Pinned menus don't take part in the layout, so a wide feed would run below them.
  function clearPinned(track) {
    const box = track.getBoundingClientRect();
    const y = Math.max(8, Math.min(innerHeight - 8, Math.max(box.top + 8, innerHeight / 2)));
    const start = box.left - inset.start, end = box.right + inset.end;
    const pinned = x => {
      for (const hit of document.elementsFromPoint(x, y)) {
        if (hit.closest(modal)) return null;
        for (let el = hit; el && el !== document.body && !el.contains(track); el = el.parentElement) {
          if (track.contains(el) || getComputedStyle(el).position !== 'fixed') continue;
          const r = el.getBoundingClientRect();
          if (r.height > innerHeight / 2 && r.width > 40 && r.width < innerWidth * .4) return { el, r };
        }
      }
      return undefined;
    };
    const a = pinned(Math.max(1, start + 6)), b = pinned(Math.min(innerWidth - 2, end - 6));
    // A dialog covers the page. Keep what was measured before it opened.
    if (a === null || b === null) return;
    if (a) mark(a.el, 'menu');
    if (b) mark(b.el, 'side', 'right');
    inset = { track, start: a ? Math.max(0, Math.round(a.r.right - start)) : 0, end: b ? Math.max(0, Math.round(end - b.r.left)) : 0 };
  }

  // Leave a site alone when it already lays its posts out in columns.
  let accepted = new WeakSet();
  function ownColumns(track, selector) {
    if (accepted.has(track)) return false;
    const holds = el => el.matches(selector) || el.querySelector(selector);
    const boxes = [...track.children].filter(el => visible(el) && holds(el)).slice(0, 6).map(el => el.getBoundingClientRect());
    if (boxes.some((box, i) => i && beside(boxes[i - 1], box))) return true;
    const own = track.getBoundingClientRect();
    for (const peer of track.parentElement.children) {
      if (peer === track || !visible(peer) || peer.querySelectorAll(selector).length < 2) continue;
      const box = peer.getBoundingClientRect();
      if (beside(own, box) && Math.abs(own.width - box.width) < 8) return true;
    }
    accepted.add(track);
    return false;
  }

  const adText = /^(?:ad|ads|promoted|sponsored|advertisement|anzeige|gesponsert|sponsorisé|publicidad|promocionado|patrocinado|promovido|sponsorizzato|gesponsord|sponsorlu|реклама|ممول|مُموَّل|إعلان|広告|プロモーション|광고|赞助|推广)$/i;
  const adCards = new WeakMap();
  function isAd(card) {
    if (card.matches('shreddit-ad-post, .promoted, [data-promoted="true"]') ||
        card.querySelector('shreddit-ad-post, [data-testid="placementTracking"] article, [data-type="ad"], [data-testid="gpt-slot"], .promotedlink, .billboard, a[href*="/ads/about"]')) return true;
    // Cards get reused while scrolling, so remember the answer only for the same text.
    const text = card.textContent;
    const known = adCards.get(card);
    if (known?.size === text.length) return known.ad;
    let ad = false;
    const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
    for (let i = 0; i < 60 && walker.nextNode(); i++) {
      if (!adText.test(walker.currentNode.data.trim())) continue;
      const label = walker.currentNode.parentElement;
      if (label.closest('style, script, h1, h2, h3, [data-testid="tweetText"]')) continue;
      ad = true;
      break;
    }
    adCards.set(card, { size: text.length, ad });
    return ad;
  }

  // Marks each post's pictures with everything that belongs to them, like the play button, and
  // the boxes on the way there. Avatars and icons are too small to count.
  function pictures(card) {
    const large = [], boxes = [];
    for (const el of card.querySelectorAll('img, video, iframe, shreddit-player, shreddit-player-2, gallery-carousel')) {
      const done = el.closest('[data-w24-social-media]');
      if (done && card.contains(done)) { mark(done, 'media'); trace(card, done); continue; }
      const r = el.getBoundingClientRect();
      if (r.width >= 150 && r.height >= 90) large.push([el, r]);
    }
    for (const [el, r] of large) {
      if (boxes.some(box => box.contains(el))) continue;
      let top = r.top, bottom = r.bottom;
      let box = el;
      for (let parent = el.parentElement; parent !== card; parent = parent.parentElement) {
        for (const [other, o] of large) if (parent.contains(other)) { top = Math.min(top, o.top); bottom = Math.max(bottom, o.bottom); }
        if (parent.getBoundingClientRect().height > (bottom - top) * 1.1 + 16 || parent.textContent.trim().length > 40) break;
        box = parent;
      }
      boxes.push(box);
      mark(box, 'media');
      trace(card, box);
    }
  }
  function trace(card, box) {
    mark(card, 'pictures');
    for (let el = box.parentElement; el && el !== card; el = el.parentElement) mark(el, 'path');
  }

  function common(a, b) {
    if (!a || !b) return null;
    for (let el = a.parentElement; el && el !== document.body; el = el.parentElement) {
      if (el.contains(b)) return el;
    }
    return null;
  }

  // Threads can group several replies into a single card. Bluesky can wrap each item
  // several times. Count distinct branches, not descendants or wrapper depth.
  function repeated(scope, selector, accept) {
    const groups = new Map();
    for (const post of scope.querySelectorAll(selector)) {
      if ((accept && !accept(post)) || post.parentElement.closest(selector) || !visible(post)) continue;
      for (let card = post; card !== scope && card.parentElement !== document.body; card = card.parentElement) {
        const parent = card.parentElement;
        if (!groups.has(parent)) groups.set(parent, new Set());
        groups.get(parent).add(card);
      }
    }
    let track, cards;
    for (const [parent, group] of groups) {
      if (group.size > (cards?.size || 1)) { track = parent; cards = group; }
    }
    if (!track) return null;
    for (const child of track.children) {
      if (cards.has(child)) mark(child, 'card', 'post');
      else if (child.matches('hr, [role="separator"]')) mark(child, 'card', 'divider');
      else mark(child, 'card', child.childElementCount || child.textContent.trim() ? 'utility' : 'spacer');
    }
    return track;
  }

  function xHeader(main) {
    const header = document.querySelector('header[role="banner"]');
    const nav = header?.querySelector('nav');
    const shell = common(header, main);
    if (!shell || !nav) return;
    mark(shell, 'shell', 'x');
    mark(header, 'bar');
    mark(header, 'menu');
    // The logo, Post button and account switcher sit on different branches.
    // Flatten only their layout wrappers, leaving interactive descendants alone.
    for (const item of [nav, header.querySelector('[data-testid="SideNav_NewTweet_Button"], a[href="/compose/post"]'),
      header.querySelector('[data-testid="SideNav_AccountSwitcher_Button"]')]) {
      if (!item) continue;
      for (let el = item.parentElement; el !== header; el = el.parentElement) {
        mark(el, 'row', el.contains(nav) ? 'nav' : 'action');
      }
    }
    mark(nav, 'links');
  }

  function xFeed() {
    const primary = [...document.querySelectorAll('main [data-testid="primaryColumn"]')].find(visible);
    const main = primary?.closest('main') || document.querySelector('main');
    if (!main) return null;
    // Signed-in timelines use translated cells. Public profiles also ship a plain list.
    const lists = new Map();
    const selector = primary ? '[data-testid="cellInnerDiv"]' : 'ul > li';
    for (const cell of (primary || main).querySelectorAll(selector)) {
      if (!cell.querySelector(primary ? 'article[data-testid="tweet"]' : '[role="article"] a[href*="/status/"]') || !visible(cell)) continue;
      const list = cell.parentElement;
      lists.set(list, (lists.get(list) || 0) + 1);
    }
    const track = [...lists.keys()].sort((a, b) => lists.get(b) - lists.get(a))[0];
    if (!track) return null;
    for (const cell of track.children) {
      const post = cell.querySelector('article[data-testid="tweet"], [role="article"]');
      if (cell.matches('hr, [role="separator"]')) mark(cell, 'card', 'divider');
      else mark(cell, 'card', post ? 'post' : cell.childElementCount || cell.textContent.trim() ? 'utility' : 'spacer');
    }
    mark(main, 'main', 'x');
    if (!primary) {
      widen(track, main);
      const columns = main.parentElement;
      const shell = columns?.parentElement;
      if (columns && shell && getComputedStyle(columns).display === 'grid' && getComputedStyle(shell).display === 'grid') {
        mark(shell, 'public');
        mark(shell.parentElement, 'wide');
        mark(columns, 'columns', 'public');
        mark(main.nextElementSibling?.matches('aside') ? main.nextElementSibling : null, 'side', 'right');
      }
      return track;
    }

    xHeader(main);
    const side = main.querySelector('[data-testid="sidebarColumn"]');
    const columns = common(primary, side);
    widen(track, main);
    mark(primary, 'primary');
    mark(columns, 'columns', 'x');
    mark(side, 'side', 'right');
    // Keep the composer and timeline tabs at reading width even as the feed expands.
    for (const control of primary.querySelectorAll('[data-testid="tweetTextarea_0"], [role="tablist"]')) {
      if (track.contains(control) || control.closest(modal)) continue;
      let box = control;
      while (box.parentElement && !box.parentElement.contains(track)) box = box.parentElement;
      if (!box.contains(track)) mark(box, 'intro');
    }
    return track;
  }

  // Finds the box around a feed whose posts can sit in several groups, one per load. Goes down
  // from the page for as long as a single child has nearly all of the posts. When the posts are
  // in columns next to each other, it follows the fullest column.
  function gather(selector, accept) {
    let posts = [...document.querySelectorAll(selector)].filter(el => accept(el) && !el.parentElement.closest(selector) && visible(el));
    let el = document.body;
    while (posts.length > 1 && !accepted.has(el)) {
      const held = new Map();
      for (const post of posts) {
        let child = post;
        while (child.parentElement !== el) child = child.parentElement;
        held.set(child, [...held.get(child) || [], post]);
      }
      const groups = [...held].sort((a, b) => b[1].length - a[1].length);
      const [[child, most], next] = groups;
      const columns = next && most.length > 1 && next[1].length > 1 && beside(child.getBoundingClientRect(), next[0].getBoundingClientRect());
      if (most.length < 2 || (most.length < posts.length * .8 && !columns)) return el === document.body ? null : el;
      el = child;
      posts = most;
    }
    return posts.length > 1 ? el : null;
  }
  const beside = (a, b) => Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) && (b.left >= a.right - 1 || a.left >= b.right - 1);

  // Lines the posts of all groups up as one list, or with `boxes` in the same columns. Three or more posts in one child are a group.
  function spread(parent, post, boxes) {
    for (const child of parent.children) {
      const posts = child.matches(post) ? 1 : [...child.querySelectorAll(post)].filter(el => !el.parentElement.closest(post)).length;
      const empty = !child.textContent.trim() && !child.querySelector('img, video, iframe, svg, button, input, [role="progressbar"]');
      if (posts > 2) {
        mark(child, 'batch', boxes ? 'box' : '');
        if (boxes) {
          mark(parent, 'boxes');
          // 9GAG empties groups that are off screen. In the horizontal stream they'd get narrower.
          counts.set(child, Math.max(posts, counts.get(child) || 0));
          setVar(child, 'count', String(counts.get(child)));
        }
        if (boxes && child.offsetHeight) groupHeights.add(Math.round(child.offsetHeight));
        spread(child, post, boxes);
      } else if (posts) mark(child, 'card', 'post');
      else if (child.matches('faceplate-loader') && child.nextElementSibling) mark(child, 'card', 'pin');
      else if (child.matches('hr, .clearleft, [role="separator"]')) mark(child, 'card', 'divider');
      // An empty box the size of a post, or of a group, holds its place while it isn't drawn. Tumblr
      // leaves the plain text in it.
      else if ((empty || !child.childElementCount) && child.offsetHeight > 100) {
        const height = Math.round(child.offsetHeight);
        const group = boxes !== false && height > innerHeight * 3 || [-1, 0, 1].some(off => groupHeights.has(height + off));
        mark(child, 'card', group ? 'utility' : 'hold');
      }
      else mark(child, 'card', empty || child.matches('script, style, template') ? 'spacer' : 'utility');
    }
  }

  function redditFeed() {
    const track = [...document.querySelectorAll('shreddit-feed, #siteTable')].find(visible);
    if (!track) return null;
    const modern = track.matches('shreddit-feed');
    if (!track.querySelector(modern ? 'shreddit-post, article' : '.thing.link')) return null;
    spread(track, 'article, shreddit-post, shreddit-ad-post, .thing', true);
    mark(document.querySelector(modern ? '#right-sidebar-container, .right-sidebar' : '.side'), 'side', 'right');
    if (modern) {
      const columns = track.closest('.main-container');
      mark(columns, 'columns', 'reddit');
      widen(track, columns);
      mark(track.closest('.subgrid-container'), 'wide');
    } else mark(track.closest('.content'), 'old');
    return track;
  }

  function blueskyFeed() {
    const main = document.querySelector('main, [role="main"]');
    if (!main) return null;
    const track = repeated(main, '[data-testid^="feedItem"]');
    if (!track) return null;
    const list = track.closest('[data-testid$="flatlist"]');
    widen(track, list || main);
    mark(main, 'main', 'bluesky');
    mark(main.parentElement, 'shell', 'bluesky');
    const nav = main.parentElement.querySelector(':scope > nav');
    const side = nav?.nextElementSibling;
    if (nav && (nav.hasAttribute(prefix + 'left') || (getComputedStyle(nav).position === 'fixed' && nav.offsetWidth > 0))) {
      mark(nav, 'left');
      mark(nav, 'menu');
    }
    if (side && side !== main && !side.matches(modal) && (side.hasAttribute(prefix + 'side') ||
        (getComputedStyle(side).position === 'fixed' && side.offsetWidth > 0 && side.offsetWidth <= 420))) mark(side, 'side', 'right');
    return track;
  }

  function threadsFeed() {
    const scope = document.querySelector('#barcelona-page-layout, main, [role="main"]');
    if (!scope) return null;
    const selector = '[data-pressable-container="true"]';
    const track = gather(selector, el => scope.contains(el));
    if (!track || track.contains(scope)) return null;
    accepted.add(track);
    spread(track, selector);
    widen(track, scope);
    mark(scope, 'main', 'threads');
    return track;
  }

  function mastodonFeed() {
    const track = [...document.querySelectorAll('main .item-list, .columns-area__panels__main .item-list, .item-list[role="feed"]')]
      .find(list => visible(list) && list.querySelector('article, .status, .status__wrapper'));
    if (!track) return null;
    const main = track.closest('main, .columns-area__panels__main');
    if (main) {
      widen(track, main);
      mark(main, 'main', 'mastodon');
      const area = main.parentElement;
      if (area.matches('._comp_columns_area__root, .columns-area__panels')) {
        mark(area, 'columns', 'mastodon');
        const right = main.nextElementSibling;
        if (right && !right.matches(modal) && !right.querySelector('nav, textarea, form')) mark(right, 'side', 'right');
      }
    }
    for (const child of track.children) {
      mark(child, 'card', child.matches('article, .status, .status__wrapper') || child.querySelector('.status, article') ? 'post' : 'utility');
    }
    return track;
  }

  function siteFeed(site) {
    const outside = 'nav, aside, form, [role="navigation"], [role="complementary"]';
    const track = gather(site.post, el => !el.closest(outside));
    if (!track || ownColumns(track, site.post)) return null;
    spread(track, site.post, site.boxes);
    room(track);
    return track;
  }

  // Only for explicitly added sites. Prefer a feed landmark and require at least
  // two distinct post branches. Never turn the whole page or a menu into a grid.
  function genericFeed() {
    const exclude = 'nav, header, footer, aside, form, [role="navigation"], [role="menu"], [role="complementary"], [contenteditable="true"]';
    const accept = el => !el.closest(exclude);
    const landmark = [...document.querySelectorAll('[role="feed"], .feed, .posts, .post-list')].find(el => accept(el) && visible(el));
    const main = landmark ? landmark.closest('main, [role="main"]') : [...document.querySelectorAll('main, [role="main"]')].find(visible);
    const scope = landmark || main || document.body;
    let track = repeated(scope, 'article, [role="article"], [itemprop="blogPost"], [itemtype$="/BlogPosting"], [itemtype$="/NewsArticle"]', accept);
    if (!track) {
      track = repeated(scope, '.post, .entry, .feed-item, .post-card, .story, .card, [data-post-id], [data-testid="post"]', accept);
    }
    if (!track && landmark) track = repeated(landmark, ':scope > :is(div, li, section, [role="listitem"])', accept);
    if (!track && main) {
      track = repeated(scope, 'li, [role="listitem"]', el => accept(el) && el.querySelector('a[href]') &&
        el.querySelector('time, h2, h3, figure, video, picture, p'));
    }
    if (!track) return null;
    room(track);
    return track;
  }

  const feeds = { x: xFeed, reddit: redditFeed, bluesky: blueskyFeed, threads: threadsFeed, mastodon: mastodonFeed, generic: genericFeed };
  for (const [kind, site] of Object.entries(sites)) feeds[kind] = () => siteFeed(site);

  // Let CSS place each one-column card into the next opening, in DOM order.
  // Only measure its height. Images, expanded text and width changes update it.
  let compactItems = new Set();
  let space = 8;
  const sizes = new ResizeObserver(entries => {
    for (const { target, borderBoxSize } of entries) {
      if (!compactItems.has(target)) continue;
      // 2px grid rows, with breathing room below each card.
      const span = String(Math.ceil((borderBoxSize[0].blockSize + space) / 2));
      if (target.style.getPropertyValue('--w24-social-span') !== span) target.style.setProperty('--w24-social-span', span);
    }
  });

  function compact(track) {
    if (!track && !compactItems.size) return;
    const items = new Set();
    const chosen = parseFloat(root.style.getPropertyValue('--w24-social-gap'));
    const wanted = Number.isFinite(chosen) ? chosen : 8;
    if (wanted !== space) {
      space = wanted;
      sizes.disconnect();
      compactItems = new Set();
    }
    if (track) {
      for (const [el, attrs] of marks) {
        const role = attrs.get(prefix + 'card');
        if (role === 'post' || role === 'utility' || role === 'hold') items.add(el);
      }
    }
    for (const item of compactItems) {
      if (items.has(item)) continue;
      sizes.unobserve(item);
      item.style.removeProperty('--w24-social-span');
    }
    for (const item of items) if (!compactItems.has(item)) sizes.observe(item, { box: 'border-box' });
    compactItems = items;
  }

  function onWheel(e) {
    if (e.defaultPrevented || !e.cancelable || e.ctrlKey || e.metaKey || e.shiftKey || e.target.isContentEditable ||
        root.hasAttribute('data-w24-no-social-wheel') || Math.abs(e.deltaY) <= Math.abs(e.deltaX) ||
        e.target.closest(modal + ', input, textarea, select, [contenteditable="true"]')) return;
    for (let el = e.target; el && el !== rail; el = el.parentElement) {
      if (el.scrollHeight <= el.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
      if (e.deltaY > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 1) return;
    }
    const before = rail.scrollLeft;
    const unit = e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? rail.clientWidth : 1;
    const speed = parseFloat(root.style.getPropertyValue('--w24-social-wheel')) || 1;
    rail.scrollLeft += e.deltaY * unit * speed * (getComputedStyle(rail).direction === 'rtl' ? -1 : 1);
    if (rail.scrollLeft !== before) e.preventDefault();
  }

  function onKey(e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
        !['ArrowLeft', 'ArrowRight'].includes(e.key) || e.target.isContentEditable ||
        e.target.closest(modal + ', input, textarea, select, button, video, [role="slider"], [role="tablist"]') ||
        (e.target !== document.body && !rail.contains(e.target)) ||
        (e.target === document.body && [...document.querySelectorAll('dialog[open], [role="dialog"], [aria-modal="true"]')].some(el => el.getClientRects().length))) return;
    const card = rail.querySelector('[data-w24-social-card="post"]');
    if (!card || rail.scrollWidth <= rail.clientWidth) return;
    const step = card.getBoundingClientRect().width + parseFloat(getComputedStyle(rail).columnGap);
    rail.scrollBy({ left: e.key === 'ArrowRight' ? step : -step, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    e.preventDefault();
  }

  // Sites load more posts near the bottom of the page. Near the right end of the stream, tell them
  // the page scrolled, so the ones that wait for that look again.
  let nudged = 0;
  const nearEnd = () => rail.scrollWidth - rail.clientWidth * 2 - Math.abs(rail.scrollLeft) < 0;
  function onRailScroll() {
    const near = nearEnd();
    if (near === rail.hasAttribute('data-w24-social-gate')) schedule();
    if (!near || performance.now() - nudged < 400) return;
    nudged = performance.now();
    document.dispatchEvent(new Event('scroll', { bubbles: true }));
  }

  // The page is short with a stream, so some sites think its end is always near and keep loading.
  // Once posts pile up without any scrolling, the page gets longer until the end really is near.
  let filled = { count: 0, left: 0, times: 0 };
  function gate(track) {
    const count = [...marks.values()].filter(attrs => attrs.get(prefix + 'card') === 'post').length;
    const { left } = filled;
    const near = track === rail && nearEnd();
    if (track !== rail) filled = { count, left: 0, times: 0 };
    else {
      const more = count > filled.count && Math.abs(rail.scrollLeft - left) < 50 && !near;
      filled = { count, left: rail.scrollLeft, times: filled.times + (more ? 1 : 0) };
    }
    if (filled.times > 1 && !near) mark(track, 'gate');
  }

  function bindRail(next) {
    if (rail === next) return;
    rail?.removeEventListener('wheel', onWheel);
    rail?.removeEventListener('scroll', onRailScroll);
    window.removeEventListener('keydown', onKey);
    rail = next;
    if (rail) {
      rail.addEventListener('wheel', onWheel, { passive: false });
      rail.addEventListener('scroll', onRailScroll, { passive: true });
      window.addEventListener('keydown', onKey);
    }
  }

  // Arrange new posts before they are first painted, but don't measure a busy page all the time.
  let last = 0, cost = 0;
  function schedule() {
    if (!observing || timer) return;
    timer = -1;
    const wait = Math.min(75, cost * 5) - (performance.now() - last);
    if (wait > 0 || document.hidden) timer = setTimeout(scan, Math.max(0, wait));
    else requestAnimationFrame(() => { if (timer === -1) scan(); });
  }

  const observer = new MutationObserver(schedule);
  function scan() {
    timer = 0;
    last = performance.now();
    marks = new Map();
    const enabled = root.hasAttribute('data-w24') && !root.hasAttribute('data-w24-no-social');
    const layout = enabled && root.getAttribute(prefix + 'layout');
    let kind = root.getAttribute('data-w24-social');
    if (enabled && (!kind || kind === 'generic')) {
      const server = Object.keys(servers).find(name => document.querySelector(servers[name]));
      if (server) {
        kind = server;
        root.setAttribute('data-w24-social', kind);
      }
    }
    const active = Boolean(layout && Object.hasOwn(feeds, kind));
    if (active !== observing) {
      observing = active;
      if (active) observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'aria-hidden'] });
      else observer.disconnect();
    }
    const isDetail = active && detail[kind]?.test(location.pathname);
    const track = active && !isDetail && feeds[kind]();
    // Nothing is rearranged without a feed, so the next one is measured from scratch.
    if (!track) forget();
    if (active) mark(root, 'view', isDetail ? 'detail' : track ? 'feed' : 'waiting');
    const packed = Boolean(track) && (layout === 'gallery' || (layout === 'grid' && root.hasAttribute('data-w24-social-compact')));
    if (track) {
      // These sites draw only the posts next to the vertical scroll position. Sideways they'd be gone.
      if (layout === 'rail' && (kind === 'truth' || kind === 'tumblr' || (kind === 'threads' && [...marks.values()].some(attrs => attrs.get(prefix + 'card') === 'hold')))) {
        root.setAttribute(prefix + 'layout', 'grid');
        return;
      }
      mark(track, 'track', kind);
      if (packed) mark(track, 'packed');
      // Lists that draw only what's on screen keep their place with a padding. Leave that to them.
      if (parseFloat(track.style.paddingTop) || parseFloat(track.style.paddingBottom)) mark(track, 'virtual');
      const wantAds = root.hasAttribute('data-w24-no-social-ads');
      const wantPictures = layout === 'gallery' || root.hasAttribute('data-w24-social-pics');
      if (wantAds || wantPictures) {
        for (const [el, attrs] of [...marks]) {
          const role = attrs.get(prefix + 'card');
          if (wantAds && (role === 'post' || role === 'utility') && isAd(el)) mark(el, 'card', 'ad');
          else if (wantPictures && role === 'post') pictures(el);
        }
      }
      for (const el of menus) if (el.isConnected) mark(el, 'menu');
      if (inset.track !== track) inset = { track, start: 0, end: 0 };
      placeInset(track);
      // Keep the last height until the new one is measured, or scrolled cards would jump.
      const top = layout === 'rail' && track.style.getPropertyValue('--w24-social-top');
      if (top) setVar(track, 'top', top);
    }
    // The feed's box can change when a second group of posts arrives. Stay at the same post.
    const at = layout === 'rail' && track && rail && track !== rail && (track.contains(rail) || rail.contains(track)) ? rail.scrollLeft : 0;
    if (layout === 'rail' && track) gate(track);
    commit();
    if (at) track.scrollLeft = at;
    if (track) {
      if (Object.hasOwn(sites, kind) || kind === 'generic' || kind === 'threads') clearPinned(track);
      placeInset(track);
      if (layout === 'rail') setVar(track, 'top', spaceAbove(track) + 'px');
      commit();
      menus = [...marks].filter(([, attrs]) => attrs.has(prefix + 'menu')).map(([el]) => el);
    }
    compact(packed ? track : null);
    bindRail(layout === 'rail' && track ? track : null);
    cost = performance.now() - last;
  }

  // The horizontal stream fills the window below whatever the site keeps above it. When that is
  // half a screen of banners, it gets a full screen of its own further down.
  function spaceAbove(track) {
    let top = track.getBoundingClientRect().top;
    for (let el = track.parentElement; el; el = el.parentElement) top += el.scrollTop;
    return top > innerHeight * .45 ? 100 : Math.round(Math.max(60, top + 60) / 4) * 4;
  }

  let menus = [];
  let groupHeights = new Set();
  const counts = new WeakMap();
  function placeInset(track) {
    if (!inset.start && !inset.end) return;
    // Threads has a profile and tabs above the feed, so the whole page moves over there.
    const page = track.closest('[data-w24-social-main="threads"]');
    setVar(page || track, page ? 'page-start' : 'inset-start', inset.start + 'px');
    setVar(page || track, page ? 'page-end' : 'inset-end', inset.end + 'px');
  }

  // The site may use other panels at another width, so measure again without a layout.
  function forget() {
    for (const name of ['card', 'batch', 'pictures', 'path', 'media']) {
      for (const el of document.querySelectorAll(`[${prefix}${name}]`)) el.removeAttribute(prefix + name);
    }
    natural = new WeakMap();
    accepted = new WeakSet();
    groupHeights = new Set();
    inset = { track: null, start: 0, end: 0 };
    menus = [];
  }
  function remeasure() {
    marks = new Map();
    commit();
    forget();
    clearTimeout(timer);
    scan();
  }

  function start() {
    new MutationObserver(() => {
      clearTimeout(timer);
      scan();
    }).observe(root, { attributes: true, attributeFilter: ['data-w24', 'data-w24-social', 'data-w24-no-social', 'data-w24-no-social-ads', 'data-w24-social-layout', 'data-w24-social-compact', 'data-w24-social-gap', 'data-w24-social-pics'] });
    window.navigation?.addEventListener('currententrychange', schedule);
    window.addEventListener('popstate', schedule);
    let resized = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resized);
      if (observing) resized = setTimeout(remeasure, 75);
    });
    // Pictures get their size when they arrive.
    for (const type of ['load', 'loadeddata']) document.addEventListener(type, e => { if (e.target.matches?.('img, video')) schedule(); }, true);
    // Self-hosted servers often build their page after this runs.
    for (const wait of [1500, 5000]) setTimeout(() => { if (!observing) scan(); }, wait);
    scan();
  }

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
