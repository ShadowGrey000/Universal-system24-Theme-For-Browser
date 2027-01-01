// "Fix an element": point at a part of the page that looks wrong, click it, and choose what to do with it.
// Started by the popup or its keyboard shortcut. The choice is saved in the site's rule, and fixes.js applies it.
(() => {
  'use strict';
  const root = document.documentElement;
  if (!root || root.localName !== 'html' || window.top !== window || typeof W24 === 'undefined') return;

  const host = location.hostname;
  let stop = null;

  // === Finding a selector that still works on the next visit ===

  // Generated names change with every release of a site: css-1x2y3z, Button_a8Kd9, r-1awozwy.
  const isGenerated = name => name.length > 40 || /\d{3,}|^(?:css|sc|jss|emotion|svelte|r)-|(?:^|[-_])(?=[a-z\d]*\d[a-z\d]*[a-z])[a-z\d]{5,}$/i.test(name) || /__?[A-Za-z]*[A-Z][a-z]*[A-Z\d][A-Za-z\d]*$/.test(name);
  const isState = name => /^(?:is|has|js)-|active|hover|focus|open|select|current|visible|expanded|loading|disabled/i.test(name);
  const count = selector => { try { return document.querySelectorAll(selector).length; } catch { return 0; } };

  function nameOf(el) {
    const tag = CSS.escape(el.localName);
    if (el.id && !isGenerated(el.id)) return '#' + CSS.escape(el.id);
    for (const attr of ['data-testid', 'data-test', 'data-component']) {
      const value = el.getAttribute(attr);
      if (value && !isGenerated(value)) return `${tag}[${attr}="${CSS.escape(value)}"]`;
    }
    const classes = [...el.classList].filter(name => !isGenerated(name) && !isState(name)).slice(0, 3);
    const role = el.getAttribute('role');
    return tag + classes.map(name => '.' + CSS.escape(name)).join('') + (!classes.length && role ? `[role="${CSS.escape(role)}"]` : '');
  }

  // The shortest path, from the element upward, that finds only this element.
  function selectorFor(el) {
    let path = '';
    for (let node = el; node && node !== root; node = node.parentElement) {
      const name = nameOf(node);
      const tail = path ? ' > ' + path : '';
      if (count(name + tail) === 1) return name + tail;
      const twins = node.parentElement ? [...node.parentElement.children].filter(other => other.localName === node.localName) : [];
      path = name + (twins.length > 1 ? `:nth-of-type(${twins.indexOf(node) + 1})` : '') + tail;
      if (count(path) === 1) return path;
    }
    return path;
  }

  // Every element like this one: the same name anywhere, or else among its siblings.
  function selectorForAlike(el) {
    const name = nameOf(el);
    if (/[.[]/.test(name) && count(name) > 1) return name;
    if (!el.parentElement || el.parentElement === document.body) return '';
    const among = `${selectorFor(el.parentElement)} > ${name}`;
    return count(among) > 1 ? among : '';
  }

  // === The panel ===

  const css = `
    :host { all: initial; position: fixed; inset: 0; width: 100vw; height: 100vh; margin: 0; padding: 0; border: 0; overflow: visible; background: transparent; z-index: 2147483647; color-scheme: dark; }
    * { box-sizing: border-box; font: 12.5px/1.45 "Cascadia Mono", "DM Mono", Consolas, monospace; }
    [hidden] { display: none !important; }
    .shield { position: absolute; inset: 0; cursor: crosshair; }
    .box { position: absolute; border: 2px solid var(--accent); background: color-mix(in srgb, var(--accent) 16%, transparent); pointer-events: none; }
    .panel { position: absolute; left: 50%; bottom: 16px; width: min(560px, calc(100vw - 24px)); transform: translateX(-50%); padding: 11px 13px; border: 1px solid var(--accent); background: #0c0c0c; color: #cecece; box-shadow: 0 12px 40px rgb(0 0 0 / .7); }
    .panel.top { top: 16px; bottom: auto; }
    h1 { margin: 0 0 3px; color: var(--accent); font-weight: 600; }
    p { margin: 0 0 8px; }
    code { display: block; max-height: 4.4em; margin: 0 0 8px; overflow: auto; color: #969696; overflow-wrap: anywhere; }
    .buttons { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
    button { padding: 5px 9px; border: 1px solid #323232; border-radius: 0; background: #141414; color: #ededed; cursor: pointer; }
    button:is(:hover, :focus-visible):not(:disabled) { border-color: var(--accent); color: var(--accent); outline: none; }
    button:disabled { opacity: .42; cursor: not-allowed; }
    label { display: flex; align-items: center; gap: 8px; cursor: pointer; }
    input { width: 15px; height: 15px; margin: 0; accent-color: var(--accent); }`;

  function start() {
    if (stop) stop();
    const el = (tag, props, ...children) => {
      const node = Object.assign(document.createElement(tag), props);
      node.append(...children);
      return node;
    };
    const bundled = root.hasAttribute('data-w24-bundled');
    const holder = el('div');
    const shadow = holder.attachShadow({ mode: 'closed' });
    const styles = new CSSStyleSheet();
    styles.replaceSync(css);
    shadow.adoptedStyleSheets = [styles];
    const look = getComputedStyle(root);
    holder.style.setProperty('--accent', look.getPropertyValue('--w24-accent').trim() || look.getPropertyValue('--w24-bundled-accent').trim() || '#79c7d6');

    const shield = el('div', { className: 'shield' });
    const box = el('div', { className: 'box', hidden: true });
    const title = el('h1');
    const text = el('p');
    const code = el('code');
    const alike = el('input', { type: 'checkbox' });
    const alikeText = el('span');
    const alikeRow = el('label', {}, alike, alikeText);
    const button = (label, onclick, tip = '') => el('button', { type: 'button', onclick, title: tip }, label);
    const wider = button('Wider', () => step(1), 'Select the element around it (Arrow up)');
    const narrower = button('Narrower', () => step(-1), 'Go back toward the element you clicked (Arrow down)');
    const sizes = el('div', { className: 'buttons' }, wider, narrower);
    const actions = el('div', { className: 'buttons' },
      ...(bundled ? [] : [button('Keep its own colors', () => save('keep'))]),
      button('Make it dark', () => save('dark')),
      button('Make it see-through', () => save('clear')),
      button('Hide it', () => save('hide')));
    const undo = button('Undo', takeBack);
    const again = button('Pick another', hunt);
    const done = button('Close', close);
    const panel = el('div', { className: 'panel' }, title, text, code, alikeRow, sizes, actions, el('div', { className: 'buttons' }, undo, again, done));
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Fix an element');
    text.setAttribute('aria-live', 'polite');
    shadow.append(shield, box, panel);

    let trail = []; // The clicked element and the ones around it.
    let at = 0;
    let picking = true;
    let frame = 0;
    let saved = null;

    const target = () => trail[at];
    const chosen = () => (alike.checked && !alikeRow.hidden ? selectorForAlike(target()) : selectorFor(target()));

    function outline() {
      frame = 0;
      const node = target();
      box.hidden = !node || !node.isConnected || Boolean(saved);
      if (box.hidden) return;
      const r = node.getBoundingClientRect();
      Object.assign(box.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
      if (!picking) panel.classList.toggle('top', r.top > innerHeight / 2);
    }
    const redraw = () => { frame ||= requestAnimationFrame(outline); };

    function show(heading, message, parts) {
      title.textContent = heading;
      text.textContent = message;
      for (const [part, on] of [[code, parts.code], [alikeRow, parts.code], [sizes, parts.code], [actions, parts.code], [undo, parts.undo], [again, !picking]]) part.hidden = !on;
      redraw();
    }

    function hunt() {
      picking = true;
      saved = null;
      trail = [];
      at = 0;
      shield.hidden = false;
      show('Fix an element', 'Click the part of the page that looks wrong. Escape closes this.', {});
    }

    function describe() {
      const similar = selectorForAlike(target());
      const number = similar ? count(similar) : 0;
      show('Fix this element', `What should happen to it on ${host.replace(/^www\./, '')}?`, { code: true });
      alikeRow.hidden = number < 2;
      alikeText.textContent = `All ${number} elements like it`;
      code.textContent = chosen();
      wider.disabled = at >= trail.length - 1;
      narrower.disabled = at === 0;
    }

    function step(by) {
      at = Math.max(0, Math.min(trail.length - 1, at + by));
      describe();
    }

    // The theme's own layers and this panel sit outside <body>.
    const under = event => {
      const node = document.elementsFromPoint(event.clientX, event.clientY).find(other => document.body.contains(other) && other !== holder && other !== document.body);
      return node?.closest('svg') || node;
    };

    shield.addEventListener('pointermove', event => {
      if (!picking) return;
      const node = under(event);
      trail = node ? [node] : [];
      redraw();
    });
    shield.addEventListener('click', event => {
      if (!picking) return;
      const node = under(event);
      if (!node) return;
      trail = [];
      for (let up = node; up && up !== document.body; up = up.parentElement) trail.push(up);
      at = 0;
      picking = false;
      alike.checked = false;
      describe();
      actions.firstElementChild.focus();
    });
    alike.addEventListener('change', () => { code.textContent = chosen(); });

    async function change(update) {
      try {
        const settings = await W24.load();
        const ruleHost = W24.ruleHostFor(settings, host);
        const fixes = update(settings.siteRules[ruleHost]?.fixes || []);
        await chrome.storage.local.set({ [W24.key]: W24.patchRule(settings, ruleHost, { fixes }) });
        return true;
      } catch {
        show('Not saved', 'Refresh the page and try again.', {});
        return false;
      }
    }

    async function save(action) {
      const selector = chosen();
      if (!W24.normalizeFixes([{ selector, action }]).length) return show('Fix this element', 'This element has no usable address. Try Wider.', { code: true });
      let before;
      if (!await change(fixes => { before = fixes.find(fix => fix.selector === selector); return [...fixes, { selector, action }]; })) return;
      saved = { selector, before };
      shield.hidden = true;
      show(W24.fixActions[action], 'Saved for this site. The list is in the popup, under This Site.', { undo: true });
      again.focus();
    }

    async function takeBack() {
      const { selector, before } = saved;
      if (await change(fixes => [...fixes.filter(fix => fix.selector !== selector), ...(before ? [before] : [])])) hunt();
    }

    function onKey(event) {
      if (event.key === 'Escape') close();
      else if (!picking && !saved && event.key === 'ArrowUp') step(1);
      else if (!picking && !saved && event.key === 'ArrowDown') step(-1);
      else return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    function close() {
      removeEventListener('keydown', onKey, true);
      removeEventListener('scroll', redraw, true);
      removeEventListener('resize', redraw);
      cancelAnimationFrame(frame);
      holder.remove();
      stop = null;
    }
    stop = close;

    addEventListener('keydown', onKey, true);
    addEventListener('scroll', redraw, true);
    addEventListener('resize', redraw);
    // An open modal dialog covers and blocks everything outside it, so the panel goes inside.
    (document.querySelector('dialog:modal') || root).append(holder);
    holder.popover = 'manual';
    holder.showPopover();
    hunt();
  }

  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (!message || message.type !== 'w24-pick' || sender.id !== chrome.runtime.id) return;
    const on = root.hasAttribute('data-w24') || root.hasAttribute('data-w24-bundled');
    if (on) start();
    reply({ started: on });
  });
})();
