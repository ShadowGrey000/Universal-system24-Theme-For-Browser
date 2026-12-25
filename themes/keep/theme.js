(() => {
  'use strict';
  const initialized = new WeakSet();
  const sampled = new WeakSet();
  const surfaces = new WeakSet();
  const nativeBackgrounds = new Map();
  const isNoteAction = label => /^(Select (?:pinned |archived |deleted |trashed )?note|Restore|Unarchive|Delete forever)$/i.test(label || '');
  function graySurface(node) {
    if (node.closest('[data-k24-probe], [data-k24-card], [data-k24-editor], [data-k24-nav], [role="button"], [role="checkbox"], [role="tooltip"]')) return;
    const box = node.getBoundingClientRect();
    if (box.width < 40 || box.height < 28) return;
    const style = getComputedStyle(node);
    if (style.backgroundImage !== 'none') return;
    const channels = style.backgroundColor.match(/[\d.]+/g);
    if (!channels || channels.length < 3 || (channels.length > 3 && +channels[3] < .5)) return;
    const rgb = channels.slice(0, 3).map(Number);
    if (Math.max(...rgb) > 110 || Math.min(...rgb) < 12 || Math.max(...rgb) - Math.min(...rgb) > 16) return;
    return box.height > 200 && box.width < 360 ? 'rail' : box.height > 400 && box.width > 700 ? 'canvas' : 'panel';
  }
  function themeGraySurfaces(nodes) {
    const found = nodes.map(node => [node, graySurface(node)]);
    for (const [node, type] of found) {
      if (type && node.getAttribute('data-k24-surface') !== type) node.setAttribute('data-k24-surface', type);
    }
  }
  const options = { childList: true, subtree: true, attributes: true, attributeOldValue: true,
    attributeFilter: ['aria-label', 'aria-expanded', 'role', 'style', 'class'] };
  const setAttr = (node, name) => { if (!node.hasAttribute(name)) node.setAttribute(name, ''); };
  const setVar = (node, name, value) => {
    if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value);
  };
  function backgroundSignature(css) {
    // Keep moves notes by rewriting their inline style; skip parsing those.
    if (!css || !css.includes('background')) return '';
    const style = document.createElement('div').style;
    style.cssText = css;
    return [style.backgroundColor, style.backgroundImage, style.backgroundSize, style.backgroundPosition].join('|');
  }
  function nativeBackground(root, node) {
    const read = target => {
      const layers = [getComputedStyle(target), getComputedStyle(target, '::before'), getComputedStyle(target, '::after')];
      const painted = layers.filter(css => {
        const numbers = (css.backgroundColor || '').match(/[\d.]+/g);
        return numbers && (numbers.length < 4 || +numbers[3] > 0);
      });
      const tinted = painted.find(css => {
        const rgb = css.backgroundColor.match(/[\d.]+/g).slice(0, 3).map(Number);
        return Math.max(...rgb) - Math.min(...rgb) > 12;
      });
      return {
        backgroundColor: (tinted || painted[0] || layers[0]).backgroundColor,
        backgroundImage: layers.find(css => /url\(/i.test(css.backgroundImage || ''))?.backgroundImage || 'none'
      };
    };
    if (!document.body || (!root.hasAttribute('data-k24-card') && !root.hasAttribute('data-k24-editor'))) return read(node);
    const path = [];
    for (let part = node; part; part = part.parentElement) {
      path.unshift(part);
      if (part === root) break;
    }
    const signature = JSON.stringify([document.styleSheets.length, document.body.className, ...path.map(part =>
      [part.className, backgroundSignature(part.getAttribute('style'))])]);
    // Notes with the same native classes and styles share one sample.
    const cached = nativeBackgrounds.get(signature);
    if (cached) return cached;
    // Sample empty elements carrying only native classes/styles. The visible
    // note keeps its glass layer throughout; no note text is copied.
    let probe, target;
    for (const part of path) {
      const copy = document.createElement('div');
      copy.className = part.className;
      copy.style.cssText = part.getAttribute('style') || '';
      copy.style.removeProperty('--k24-note-art');
      copy.style.removeProperty('--k24-note-tint');
      if (target) target.appendChild(copy);
      else probe = copy;
      target = copy;
    }
    probe.setAttribute('data-k24-probe', '');
    probe.style.setProperty('position', 'fixed', 'important');
    probe.style.setProperty('left', '-100000px', 'important');
    probe.style.setProperty('visibility', 'hidden', 'important');
    probe.style.setProperty('pointer-events', 'none', 'important');
    document.body.appendChild(probe);
    try {
      const value = read(target);
      if (nativeBackgrounds.size > 500) nativeBackgrounds.clear();
      nativeBackgrounds.set(signature, value);
      return value;
    } finally { probe.remove(); }
  }
  const observer = new MutationObserver(handle);
  function handle(records) {
    if (!records.length) return;
    const scopes = new Set();
    const backgrounds = new Set();
    let added = false;
    for (const record of records) {
      const target = record.target;
      if (record.type === 'childList') {
        let elements = false;
        for (const node of record.addedNodes) {
          if (node.nodeType !== 1) continue;
          elements = true;
          if (node.isConnected) { scopes.add(node); added = true; }
        }
        if (!elements) {
          const card = target.closest?.('[data-k24-card]');
          if (card) syncTitle(card);
        }
      } else if (record.attributeName === 'class') {
        if (shellState(record.oldValue) !== shellState(target.getAttribute('class'))) scopes.add(target);
        const root = target.closest('[data-k24-card], [data-k24-editor]');
        if (root) {
          const box = target.getBoundingClientRect();
          if (target === root || (box.width >= root.getBoundingClientRect().width * .8 && box.height >= 60)) backgrounds.add(target);
        } else if (target === document.body || target === document.documentElement) {
          document.querySelectorAll('[data-k24-card], [data-k24-editor]').forEach(root => backgrounds.add(root));
        }
      } else if (record.attributeName === 'style') {
        if (backgroundSignature(record.oldValue) !== backgroundSignature(target.getAttribute('style'))) backgrounds.add(target);
      } else if (record.attributeName === 'aria-expanded') {
        target.closest('[data-k24-card]')?.toggleAttribute('data-k24-open', target.getAttribute('aria-expanded') === 'true');
      } else scopes.add(target);
    }
    if (scopes.size || backgrounds.size) update(scopes, backgrounds);
    if (added) queueSweep();
  }
  function shellState(value) {
    return (value || '').split(/\s+/)
      .filter(token => ['IZ65Hb-n0tgWb', 'IZ65Hb-QQhtn', 'VIpgJd-TUo6Hb'].includes(token)).sort().join(' ');
  }
  // Reads every size first, then samples, then writes. Interleaving them would
  // make the browser recalculate the page once per note.
  function sampleAll(notes) {
    const measured = notes.map(({ root, nodes }) => {
      const width = root.getBoundingClientRect().width;
      return { root, wide: nodes.filter(node => {
        const box = node.getBoundingClientRect();
        const noteSurface = node === root || node.matches('.IZ65Hb-TBnied');
        return box.width >= width * .8 && box.height > 0 && (noteSurface || box.height >= 60) &&
          !node.closest('[role="menu"], [role="tooltip"]');
      }).map(node => ({ node, area: node.offsetWidth * node.offsetHeight })) };
    });
    const results = measured.map(({ root, wide }) => {
      let tintArea = 0;
      let tint = 'var(--k24-default-tint)';
      let art = 'none';
      const wallpapers = new Map();
      for (const { node, area } of wide) {
        const style = nativeBackground(root, node);
        const image = style.backgroundImage;
        const hasImage = !!image && /url\(/i.test(image);
        if (hasImage) art = image;
        if (node !== root) wallpapers.set(node, hasImage);
        const channels = style.backgroundColor.match(/[\d.]+/g);
        if (!channels || channels.length < 3 || (channels.length > 3 && +channels[3] < .1)) continue;
        const rgb = channels.slice(0, 3).map(Number);
        if (Math.max(...rgb) - Math.min(...rgb) > 12 && area >= tintArea) {
          tint = `rgba(${rgb.join(',')},.18)`;
          tintArea = area;
        }
      }
      return { root, tint, art, wallpapers };
    });
    for (const { root, tint, art, wallpapers } of results) {
      for (const [node, on] of wallpapers) if (node.hasAttribute('data-k24-wallpaper') !== on) node.toggleAttribute('data-k24-wallpaper', on);
      setVar(root, '--k24-note-art', art);
      setVar(root, '--k24-note-tint', tint);
    }
  }
  function alignInnerFrames(roots) {
    const frames = [];
    for (const root of roots) {
      const outer = root.getBoundingClientRect();
      if (!outer.width || !outer.height) continue;
      for (const node of root.querySelectorAll('div')) {
        if (node.hasAttribute('data-k24-inner-frame') ||
            ['button', 'checkbox', 'menu', 'menuitem', 'toolbar'].includes(node.getAttribute('role'))) continue;
        const box = node.getBoundingClientRect();
        // Only remove the duplicate full-note frame, never control borders,
        // checklist boxes, text formatting, or embedded image outlines.
        if (Math.abs(box.left - outer.left) <= 6 && Math.abs(box.top - outer.top) <= 6 &&
            Math.abs(box.width - outer.width) <= 12 && Math.abs(box.height - outer.height) <= 12) frames.push(node);
      }
    }
    frames.forEach(node => setAttr(node, 'data-k24-inner-frame'));
  }
  // Runs right after the browser has laid notes out, so measuring them is free.
  const noteSizes = new ResizeObserver(entries => alignInnerFrames(entries.map(entry => entry.target).filter(root => root.isConnected)));
  function syncTitle(card) {
    // Shown by titles.css. The title has its own wrapper; untitled notes have none
    // or an empty one, and the note body is never used in its place.
    const node = card.querySelector('.IZ65Hb-r4nke-haAclf .IZ65Hb-YPqjbf');
    const title = (node?.textContent || '').trim();
    if (card.getAttribute('data-k24-title') !== title) card.setAttribute('data-k24-title', title);
  }
  function decorate(shells) {
    const changed = [];
    const realign = [];
    for (const root of shells.keys()) {
      const divs = [...root.querySelectorAll('div')];
      const known = initialized.has(root);
      if (known && divs.every(node => sampled.has(node))) continue;
      changed.push({ root, nodes: [root, ...divs] });
      if (known) realign.push(root);
    }
    // Sample before adding the glass shell. Never remove an existing shell to
    // sample it: doing so resets its backdrop compositor layer.
    if (changed.length) sampleAll(changed);
    for (const { root, nodes } of changed) {
      nodes.forEach(node => sampled.add(node));
      if (!initialized.has(root)) { initialized.add(root); noteSizes.observe(root); }
    }
    for (const [root, kind] of shells) {
      setAttr(root, kind);
      if (kind === 'data-k24-card') syncTitle(root);
    }
    if (realign.length) alignInnerFrames(realign);
  }
  const squaredShadowRoots = new WeakSet();
  function squareOpenShadowRoots(root) {
    for (const host of within(root, '*')) {
      const shadow = host.shadowRoot;
      if (!shadow || squaredShadowRoots.has(shadow)) continue;
      const style = document.createElement('style');
      style.textContent = `
        :host, :host *:not(#k24-square-reset-a):not(#k24-square-reset-b):not(#k24-square-reset-c),
        :host *::before, :host *::after { border-radius: 0 !important; }
      `;
      shadow.appendChild(style);
      squaredShadowRoots.add(shadow);
      squareOpenShadowRoots(shadow);
    }
  }
  function findNoteShell(button) {
    const native = button.closest?.('.IZ65Hb-n0tgWb');
    if (native) return native.matches('.IZ65Hb-QQhtn') || native.closest('.VIpgJd-TUo6Hb, .h1U9Be-xhiy4') ? null : native;
    let node = button.parentElement;
    for (let level = 0; node && level < 12; level++, node = node.parentElement) {
      if (node.matches('html, body, main, nav, header, aside, #yDmH0d, [role="main"], [role="navigation"], [role="banner"], [role="dialog"], [aria-modal="true"]')) return null;
      if (node.querySelector('#gb, [role="tab"], [role="search"], [role="combobox"]')) return null;
      const actions = [...node.querySelectorAll('[aria-label]')].filter(item => isNoteAction(item.getAttribute('aria-label')));
      const selections = actions.filter(item => /^Select /i.test(item.getAttribute('aria-label')));
      if (selections.length > 1 || actions.length > 5) return null;
      if (node.matches('[role="toolbar"], [role="button"]')) continue;
      const content = node.querySelector('[contenteditable="true"], [role="textbox"]');
      const toolbar = node.querySelector('[role="toolbar"]');
      if (actions.length && (node.matches('[role="group"]') || (content && toolbar))) return node;
    }
    return null;
  }
  function isCloseControl(button) {
    const label = button.getAttribute('aria-label');
    return /^Close$/i.test(label || '') || (!label && /^Close$/i.test((button.textContent || '').trim()));
  }
  // Confirmed in all ten user-supplied live DOM reports. Keep's opened note is
  // not a role=dialog and contains a combobox, including in Archive.
  const isEditor = root => root.matches('.IZ65Hb-QQhtn') || !!root.closest('.VIpgJd-TUo6Hb');
  // The scope itself plus its descendants; the document has no element of its own.
  const within = (scope, selector) => {
    const found = [...scope.querySelectorAll(selector)];
    if (scope.matches?.(selector)) found.unshift(scope);
    return found;
  };
  function findShells(scopes) {
    const shells = new Map();
    const natives = new Set();
    for (const scope of scopes) {
      const owner = scope.closest?.('.IZ65Hb-n0tgWb');
      if (owner) natives.add(owner);
      within(scope, '.IZ65Hb-n0tgWb').forEach(root => natives.add(root));
      within(scope, '[aria-label]').forEach(button => {
        if (!isNoteAction(button.getAttribute('aria-label'))) return;
        const node = findNoteShell(button);
        if (node) shells.set(node, 'data-k24-card');
      });
    }
    // Grid notes may omit a selection label (notably untitled/read-only cards),
    // so the native wrappers seen in the captured reports count on their own,
    // without relying on titles, hover controls, or dimensions.
    for (const root of natives) {
      if (isEditor(root)) shells.set(root, 'data-k24-editor');
      else if (!root.closest('.h1U9Be-xhiy4') && root.querySelector(':scope > .IZ65Hb-TBnied')) shells.set(root, 'data-k24-card');
    }
    return shells;
  }
  // Only the changed parts of the page are examined; Keep edits small pieces of
  // it constantly, and rescanning every note each time is what makes it lag.
  function update(scopes = [document], backgrounds = new Set()) {
    handle(observer.takeRecords());
    try {
      const shells = findShells(scopes);
      for (const scope of scopes) {
        // Keep valid shells mounted, but clean up a stale container if Keep
        // reuses it for a different layout after zoom or navigation.
        for (const kind of ['data-k24-card', 'data-k24-editor']) {
          within(scope, `[${kind}]`).forEach(root => { if (shells.get(root) !== kind) root.removeAttribute(kind); });
        }
        within(scope, '[data-k24-open]').forEach(root => {
          if (!root.querySelector('[aria-expanded="true"]')) root.removeAttribute('data-k24-open');
        });
      }
      decorate(shells);
      const candidates = [];
      for (const scope of scopes) {
        within(scope, '[role="tab"]').forEach(tab => {
          if (!tab.closest('#gb, header, [role="banner"]')) setAttr(tab, 'data-k24-nav');
        });
        within(scope, 'div').forEach(node => {
          // Never repeatedly alter existing surfaces during scroll/layout work.
          if (surfaces.has(node)) return;
          surfaces.add(node);
          candidates.push(node);
        });
        squareOpenShadowRoots(scope);
      }
      themeGraySurfaces([...candidates, ...backgrounds]);
      const repainted = new Set([...backgrounds].map(node => node.closest('[data-k24-card], [data-k24-editor]')).filter(Boolean));
      if (repainted.size) sampleAll([...repainted].map(root => ({ root, nodes: [root, ...root.querySelectorAll('div')] })));
    } finally { observer.takeRecords(); } // Discard the records of our own writes.
  }
  // A full pass while the browser is idle picks up what a partial one cannot see,
  // such as a note assembled in several steps. At most once a second.
  let sweep = 0;
  function queueSweep() {
    sweep ||= setTimeout(() => requestIdleCallback(() => { sweep = 0; update(); }, { timeout: 2000 }), 1000);
  }
  observer.observe(document, options);
  update();
  let resizeFrame = 0;
  window.addEventListener('resize', () => {
    resizeFrame ||= requestAnimationFrame(() => { resizeFrame = 0; update(); });
  });
  function refreshAfterEditorClose() {
    // Keep may recycle the expanded note node back into the grid after the
    // close event. Re-scan after its transition finishes so the card marker
    // and sampled surface styling are restored on the final grid node.
    [80, 320].forEach(delay => setTimeout(() => update(), delay));
  }
  document.addEventListener('click', event => {
    const button = event.target?.closest?.('button, [role="button"]');
    if (button && isCloseControl(button)) refreshAfterEditorClose();
  }, true);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && document.querySelector('[data-k24-editor], .IZ65Hb-QQhtn, .VIpgJd-TUo6Hb')) {
      refreshAfterEditorClose();
    }
  }, true);
  function keepEditingTheme(event) {
    const root = event.target?.closest?.('.IZ65Hb-n0tgWb');
    if (!root || !isEditor(root)) return;
    handle(observer.takeRecords());
    // Reconcile only the active note. Existing glass layers remain mounted;
    // newly replaced editor descendants get their theme before the next paint.
    try { decorate(new Map([[root, 'data-k24-editor']])); }
    finally { observer.takeRecords(); }
  }
  ['focusin', 'beforeinput', 'input', 'compositionend'].forEach(type =>
    document.addEventListener(type, keepEditingTheme, true));
})();

// On-demand layout report: no note text, links, IDs, or attachment URLs.
globalThis.chrome?.runtime?.onMessage?.addListener((message, sender, respond) => {
  if (message?.type !== 'k24-layout-report') return;
  const visible = node => {
    const box = node.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && getComputedStyle(node).visibility !== 'hidden';
  };
  const describe = node => {
    const css = getComputedStyle(node), box = node.getBoundingClientRect();
    return { tag: node.tagName, classes: typeof node.className === 'string' ? node.className : '',
      role: node.getAttribute('role'), editable: node.getAttribute('contenteditable'),
      card: node.hasAttribute('data-k24-card'), editor: node.hasAttribute('data-k24-editor'),
      background: css.backgroundColor, hasBackgroundImage: css.backgroundImage !== 'none',
      pseudoLayers: ['::before', '::after'].map(pseudo => {
        const layer = getComputedStyle(node, pseudo);
        return { pseudo, background: layer.backgroundColor, hasBackgroundImage: layer.backgroundImage !== 'none', opacity: layer.opacity };
      }),
      themeTint: node.style.getPropertyValue('--k24-note-tint'),
      themeArtworkSet: /url\(/i.test(node.style.getPropertyValue('--k24-note-art')),
      position: css.position, zIndex: css.zIndex,
      rect: [box.x, box.y, box.width, box.height].map(Math.round) };
  };
  const path = node => {
    const entries = [];
    for (let i = 0; node && i < 14; i++, node = node.parentElement) entries.push(describe(node));
    return entries;
  };
  const close = [...document.querySelectorAll('button, [role="button"], div, span')]
    .filter(node => !node.children.length && visible(node) &&
      (/^Close$/i.test(node.getAttribute('aria-label') || '') || /^Close$/i.test((node.textContent || '').trim())))
    .slice(0, 3);
  const editors = [...document.querySelectorAll('[contenteditable], [role="textbox"], textarea')]
    .filter(visible).filter(node => {
      const box = node.getBoundingClientRect();
      return box.width > 200;
    }).slice(0, 5);
  const noteLayers = [...document.querySelectorAll('[data-k24-editor]')].map(root => {
    const painted = [];
    for (const node of root.querySelectorAll('*')) {
      const box = node.getBoundingClientRect();
      if (box.width < 35 || box.height < 25) continue;
      const layers = [null, '::before', '::after'].map(pseudo => {
        const css = getComputedStyle(node, pseudo);
        const numbers = (css.backgroundColor || '').match(/[\d.]+/g);
        const hasColor = numbers && (numbers.length < 4 || +numbers[3] > 0);
        return { pseudo: pseudo || 'element', background: css.backgroundColor,
          hasBackgroundImage: css.backgroundImage !== 'none',
          hasMaskImage: css.maskImage && css.maskImage !== 'none',
          hasBorderImage: css.borderImageSource && css.borderImageSource !== 'none',
          hasImageContent: /url\(/i.test(css.content || ''), opacity: css.opacity,
          position: css.position, zIndex: css.zIndex, visible: css.visibility,
          painted: !!hasColor || css.backgroundImage !== 'none' || /url\(/i.test(css.content || '') || (css.maskImage && css.maskImage !== 'none') || (css.borderImageSource && css.borderImageSource !== 'none') };
      });
      const graphic = ['IMG', 'SVG', 'CANVAS', 'IMAGE', 'OBJECT', 'IFRAME'].includes(node.tagName.toUpperCase());
      if (!graphic && !layers.some(layer => layer.painted)) continue;
      const ancestry = [];
      for (let parent = node.parentElement, i = 0; parent && parent !== root && i < 5; parent = parent.parentElement, i++) {
        ancestry.push({ tag: parent.tagName, classes: typeof parent.className === 'string' ? parent.className : '' });
      }
      painted.push({ ...describe(node), graphic, insideEditable: !!node.closest('[contenteditable="true"], [role="textbox"]'), ancestry, layers });
    }
    return { root: describe(root), paintedDescendants: painted.slice(0, 120) };
  });
  respond({ version: chrome.runtime.getManifest().version,
    closeControlPaths: close.map(path), editablePaths: editors.map(path),
    noteLayers,
    taggedEditorCount: document.querySelectorAll('[data-k24-editor]').length });
});
