// Settings of Universal // system24, as the toolbar popup and as a full page (popup.html?tab=<id>).
// Universal Websites is the theme of every site without its own; This Site is the current tab's.
// The controls are built from controls.js (names and order) and settings.js (ranges and defaults).
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const { labels, sections, hudOnly, needs, feedLayouts, offWhenSaving, presetKeeps, presets, apps } = W24Controls;
  const isPage = new URLSearchParams(location.search).has('tab');
  const swatchColors = { ...W24.swatches, blue: '#6aa8ff', pink: '#ff6ac1', lime: '#b6e354', orange: '#ff7a3d', white: '#e4e4e4' };
  $('version').textContent = 'v' + chrome.runtime.getManifest().version;
  document.documentElement.classList.toggle('page', isPage);

  let settings = W24.defaults;
  let activeTab = null;
  let activeHost = '';
  let activeSupported = false;
  let activeIsNewTab = false;
  let activeHasSibling = false;
  let activeSocialSite = '';
  let activeLayout = '';
  let activePanel = 'universal'; // 'universal' | 'site'
  const activeSection = { universal: 'look', site: 'look' };

  const setStatus = message => { $('status').textContent = message; $('status').title = message; };
  const siteState = () => (activeSupported && activeHost ? W24.resolve(settings, activeHost, { hasSibling: activeHasSibling }) : null);
  // The address whose rule the current site uses: its own, or one above it that covers its subdomains.
  const ruleHost = () => W24.ruleHostFor(settings, activeHost);
  const siteRule = () => settings.siteRules[ruleHost()] || {};
  const siteName = () => (siteRule().subdomains ? `${ruleHost()} and its subdomains` : activeHost);
  const nativeFeed = () => W24.detectSocialSite(activeHost) || (activeSocialSite === 'generic' ? '' : activeSocialSite);

  function make(tag, props, ...children) {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(props || {})) {
      if (name === 'class') node.className = value;
      else if (name === 'data') Object.assign(node.dataset, value);
      else if (name in node) node[name] = value;
      else node.setAttribute(name, value);
    }
    node.append(...children);
    return node;
  }

  // === One control per setting ===

  function kindOf(name, spec) {
    if (name === 'customFont') return 'text';
    if (Object.hasOwn(W24.colors, name)) return 'color';
    if (typeof spec === 'boolean' || typeof spec.value === 'boolean') return 'bool';
    return spec.options ? 'choice' : 'range';
  }

  // Returns { node, show(value, base, enabled) }; `change` gets each new value.
  function buildControl(id, name, spec, [title, hint], change) {
    const kind = kindOf(name, spec);
    const reset = make('button', { type: 'button', class: 'reset', title: `Undo the change to ${title}`, 'aria-label': `Undo the change to ${title}`, hidden: true }, '↺');
    const text = make('label', { class: 'label', htmlFor: id }, title, ...(hint ? [make('small', {}, hint)] : []));
    const node = make('div', { class: 'row', data: { search: '', kind, field: name } }, text);
    let base;
    reset.addEventListener('click', () => change(base, true));
    const finish = (inputs, set) => ({
      node,
      name,
      show(value, baseValue, enabled, changed = value !== baseValue) {
        base = baseValue;
        set(value, enabled);
        for (const input of inputs) input.disabled = !enabled;
        reset.hidden = !enabled || !changed;
        node.classList.toggle('off', !enabled);
      }
    });

    if (kind === 'bool') {
      const box = make('input', { id, type: 'checkbox' });
      box.addEventListener('change', () => change(box.checked));
      node.append(reset, box);
      return finish([box], value => { box.checked = value; });
    }
    if (kind === 'choice') {
      if (name === 'socialLayout') node.classList.add('wide');
      // JavaScript lists number-like keys first, so the default goes to the top by hand.
      const keys = Object.keys(spec.options);
      if (keys.some(key => /^\d/.test(key))) keys.sort((a, b) => (b === spec.value) - (a === spec.value) || a - b);
      const select = make('select', { id }, ...keys.map(key => make('option', { value: key }, spec.options[key])));
      select.addEventListener('change', () => change(select.value));
      node.append(reset, select);
      return finish([select], value => { select.value = value; });
    }
    if (kind === 'text') {
      const input = make('input', { id, type: 'text', class: 'text-input', maxLength: 80, placeholder: 'e.g. Hack, Iosevka, Inter', spellcheck: false });
      input.addEventListener('input', () => change(input.value));
      node.append(reset, input);
      return finish([input], value => { if (document.activeElement !== input) input.value = value; });
    }
    if (kind === 'color') {
      const select = make('select', { id },
        ...(spec.value === '' ? [make('option', { value: '' }, name === 'lightColor' ? 'Accent' : 'Default')] : []),
        ...W24.accents.map(accent => make('option', { value: accent }, accent[0].toUpperCase() + accent.slice(1))),
        make('option', { value: 'custom' }, 'Custom'));
      const picker = make('input', { type: 'color', 'aria-label': `Pick a custom color: ${title}`, title: 'Pick a custom color' });
      select.addEventListener('change', () => change(select.value === 'custom' ? picker.value : select.value));
      picker.addEventListener('input', () => change(picker.value));
      node.append(reset, make('span', { class: 'color-group' }, select, picker));
      const dots = [];
      if (name === 'accent') {
        node.classList.add('wide');
        for (const [dotName, color] of Object.entries(swatchColors)) {
          const dot = make('button', { type: 'button', class: 'swatch', title: dotName, 'aria-label': dotName, data: { swatch: dotName } });
          dot.style.setProperty('--swatch-color', color);
          dot.addEventListener('click', () => change(W24.accents.includes(dotName) ? dotName : color));
          dots.push(dot);
        }
        text.after(make('span', { class: 'swatch-bar' }, ...dots));
      }
      return finish([select, picker, ...dots], value => {
        select.value = W24.isHex(value) ? 'custom' : value;
        if (value) picker.value = W24.hex(value);
        picker.dataset.empty = String(!value);
        for (const dot of dots) dot.dataset.active = String(value === dot.dataset.swatch || value === swatchColors[dot.dataset.swatch]);
      });
    }

    const slider = make('input', { id, type: 'range', min: spec.min, max: spec.max, step: 1 });
    const number = make('input', { type: 'number', class: 'num-input', min: spec.min, max: spec.max, step: 1, 'aria-label': `${title}, exact value` });
    const clamp = raw => Math.max(spec.min, Math.min(spec.max, Math.round(raw)));
    slider.addEventListener('input', () => { number.value = slider.value; change(Number(slider.value)); });
    // While typing only a number inside the range counts; leaving the field corrects the rest.
    number.addEventListener('input', () => {
      const raw = Number(number.value);
      if (number.value !== '' && raw >= spec.min && raw <= spec.max) change(clamp(raw));
    });
    number.addEventListener('change', () => {
      const value = number.value !== '' && Number.isFinite(Number(number.value)) ? clamp(Number(number.value)) : Number(slider.value);
      number.value = String(value);
      change(value);
    });
    node.classList.add('slider-row');
    node.append(reset, make('span', { class: 'num-wrap' }, number, ...(spec.unit ? [make('span', { class: 'unit' }, spec.unit)] : [])), slider);
    return finish([slider, number], value => {
      slider.value = String(value);
      if (document.activeElement !== number) number.value = String(value);
    });
  }

  function buildSection(id, title, controls, extra) {
    const undo = make('button', { type: 'button', class: 'btn-ghost btn-mini' }, 'Reset section');
    const node = make('section', { class: 'group', data: { section: id, title } },
      make('div', { class: 'group-head' }, make('h2', {}, title), undo),
      ...(extra ? [extra] : []),
      make('div', { class: 'grid' }, ...controls.map(control => control.node)));
    return { id, title, node, controls, undo };
  }

  // === The theme editor, once for Universal Websites and once for This Site ===

  function mountEditor(mount, scope) {
    const built = sections.map(section => {
      const controls = section.items.map(name => buildControl(`${scope}-${name}`, name, W24.themeFields[name] || { value: '' }, labels[name], (value, isReset) => {
        // On a single site a reset takes the setting out, so the site follows Universal Websites there again.
        const patch = isReset ? { [name]: scope === 'site' ? null : value } : name === 'customFont' ? { fontPreset: 'custom', customFont: value } : { [name]: value };
        applyThemePatch(scope, patch, `${labels[name][0]} saved${scope === 'site' ? ' for ' + siteName() : ''}.`);
      }));
      let looks;
      if (section.id === 'look') {
        looks = make('div', { class: 'presets', data: { search: '' } }, make('span', { class: 'label' }, 'Presets', make('small', {}, 'Start from a look, then change what you like. Your accent and font stay.')),
          make('div', { class: 'buttons' }, ...Object.entries(presets).map(([name, patch]) => {
            const button = make('button', { type: 'button', class: 'btn-ghost', data: { preset: name } }, name === 'oled' ? 'OLED' : name === 'system24' ? 'system24' : name[0].toUpperCase() + name.slice(1));
            button.addEventListener('click', () => {
              const start = Object.fromEntries(W24.themeKeys.filter(key => !presetKeeps.includes(key)).map(key => [key, W24.defaults[key]]));
              applyThemePatch(scope, { ...start, ...patch }, `${button.textContent} preset applied.`);
            });
            return button;
          })));
      }
      const out = buildSection(section.id, section.title, controls, looks);
      if (scope === 'site' && section.id === 'social') out.node.querySelector('.grid').prepend($('siteSocialRow'));
      out.hud = Boolean(section.hud);
      out.presets = looks ? [...looks.querySelectorAll('button')] : [];
      out.undo.addEventListener('click', () => {
        const base = baseFor(scope);
        applyThemePatch(scope, Object.fromEntries(section.items.map(name => [name, scope === 'site' ? null : base[name]])), `${section.title} reset.`);
      });
      mount.append(out.node);
      return out;
    });
    return { scope, sections: built };
  }

  // What a reset goes back to: the defaults, or for one site the Universal theme.
  const baseFor = scope => (scope === 'site' ? W24.extractTheme(settings) : W24.defaults);

  function renderEditor(editor, theme, editable, app, state) {
    const isHud = theme.style === 'hud';
    const base = baseFor(editor.scope);
    const hasNeed = key => (Object.hasOwn(W24.choices, key) ? theme[key] !== W24.choices[key].value : Boolean(theme[key]));
    const works = name => (!needs[name] || (hasNeed(needs[name]) && works(needs[name]))) && !(theme.saveResources && offWhenSaving.includes(name));
    for (const section of editor.sections) {
      const siteFeed = editor.scope === 'site' && section.id === 'social';
      const hideSiteSocial = siteFeed && (!$('siteSocialEnabled').checked || Boolean(app));
      const canEdit = siteFeed ? !hideSiteSocial && state.active && (editable || !state.hasSavedCustom) : editable;
      let any = siteFeed;
      for (const control of section.controls) {
        const name = control.name;
        const xOnly = siteFeed && name === 'socialTopNav' && nativeFeed() !== 'x';
        const usable = !hideSiteSocial && !xOnly && (!feedLayouts[name] || feedLayouts[name].includes(theme.socialLayout)) && W24.supports(name, app) && (isHud || (!section.hud && !hudOnly.includes(name))) && (name !== 'customFont' || theme.fontPreset === 'custom');
        control.node.dataset.unused = usable ? '' : 'true';
        any ||= usable;
        control.show(theme[name], base[name], canEdit && works(name), editor.scope === 'site' ? Boolean(state.rule && Object.hasOwn(state.rule, name)) : undefined);
      }
      section.undo.disabled = !canEdit;
      for (const button of section.presets) button.disabled = !editable;
      section.node.dataset.unused = any ? '' : 'true';
    }
  }

  // === The dedicated themes' own settings ===

  const mediaActions = { spotify: 's24-toggle-media', ytmusic: 'm24-toggle-media' };

  function mountApps(mount, scope) {
    return Object.entries(W24.appFields).map(([app, fields]) => {
      const title = W24.bundledAppLabels[app].replace(' // system24', '');
      const set = (name, value) => save({ ...settings, appOptions: { ...settings.appOptions, [app]: { ...settings.appOptions[app], [name]: value } } }, `${title}: ${apps[app][name][0]} saved.`);
      const controls = Object.keys(apps[app]).map(name => buildControl(`${scope}-app-${app}-${name}`, name, fields[name], apps[app][name], value => set(name, value)));
      let extra;
      if (mediaActions[app] && scope === 'site') {
        const toggle = make('button', { type: 'button', class: 'btn-accent', id: `app-${app}-toggleMedia` }, 'Switch the media-only view');
        toggle.addEventListener('click', () => toggleMediaView(app, title));
        extra = make('div', { class: 'buttons section-extra' }, toggle);
      }
      const out = buildSection('app-' + app, title, controls, extra);
      out.app = app;
      out.undo.addEventListener('click', () => save({ ...settings, appOptions: { ...settings.appOptions, [app]: W24.appDefaults[app] } }, `${title} settings reset.`));
      mount.append(out.node);
      return out;
    });
  }

  async function toggleMediaView(app, title) {
    if (!activeTab) return;
    try {
      const res = await chrome.tabs.sendMessage(activeTab.id, { action: mediaActions[app] });
      setStatus((res && res.message) || 'Switched the media-only view.');
    } catch {
      setStatus(`Refresh the ${title} tab once to use the media-only view.`);
    }
  }

  function renderApps(list, enabled) {
    for (const section of list) {
      for (const control of section.controls) control.show(settings.appOptions[section.app][control.name], W24.appDefaults[section.app][control.name], enabled);
      section.undo.disabled = !enabled;
    }
  }

  const editors = { universal: mountEditor($('universalEditorMount'), 'universal'), site: mountEditor($('siteEditorMount'), 'site') };
  const appSections = { universal: mountApps($('universalApps'), 'universal'), site: mountApps($('siteApps'), 'site') };

  // === Section list and search ===

  const panelOf = scope => $(scope === 'site' ? 'panelSite' : 'panelUniversal');

  function showSections() {
    const panel = panelOf(activePanel);
    const query = $('search').value.trim().toLowerCase();
    const groups = [...panel.querySelectorAll('.group')];
    const usable = groups.filter(group => group.dataset.unused !== 'true');
    if (!usable.some(group => group.dataset.section === activeSection[activePanel])) activeSection[activePanel] = usable[0] ? usable[0].dataset.section : '';

    let found = false;
    for (const group of groups) {
      const inTitle = group.dataset.title.toLowerCase().includes(query);
      let any = false;
      for (const item of group.querySelectorAll('[data-search]')) {
        const match = !query || inTitle || item.textContent.toLowerCase().includes(query);
        item.hidden = item.dataset.unused === 'true' || !match;
        any ||= !item.hidden;
      }
      group.hidden = !usable.includes(group) || (query ? !any && !inTitle : group.dataset.section !== activeSection[activePanel]);
      found ||= !group.hidden;
    }
    $('noResults').hidden = !query || found;
    document.body.classList.toggle('searching', Boolean(query));

    const nav = $('sectionNav');
    const wanted = usable.map(group => group.dataset.section).join();
    if (nav.dataset.shown !== activePanel + wanted) {
      nav.dataset.shown = activePanel + wanted;
      nav.replaceChildren(...usable.map(group => {
        const button = make('button', { type: 'button', class: 'nav-item', data: { target: group.dataset.section } }, group.dataset.title);
        button.addEventListener('click', () => openSection(button.dataset.target));
        return button;
      }));
      const firstApp = nav.querySelector('[data-target^="app-"]');
      if (firstApp) firstApp.before(make('span', { class: 'nav-title' }, activePanel === 'site' ? 'Dedicated theme' : 'Dedicated themes'));
      const after = [...nav.querySelectorAll('[data-target^="app-"]')].at(-1);
      if (after && after.nextSibling) after.after(make('span', { class: 'nav-title' }, activePanel === 'site' ? 'Theme' : 'Extension'));
    }
    for (const item of nav.querySelectorAll('.nav-item')) {
      if (!query && item.dataset.target === activeSection[activePanel]) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
    }
  }

  function openSection(id) {
    activeSection[activePanel] = id;
    $('search').value = '';
    showSections();
    $('content').scrollTop = 0;
    if (isPage) scrollTo(0, 0);
  }

  function switchPanel(next) {
    activePanel = next === 'site' ? 'site' : 'universal';
    const isSite = activePanel === 'site';
    $('tabUniversal').setAttribute('aria-selected', String(!isSite));
    $('tabSite').setAttribute('aria-selected', String(isSite));
    $('panelUniversal').hidden = isSite;
    $('panelSite').hidden = !isSite;
    applyPopupAccent(siteState());
    showSections();
    $('content').scrollTop = 0;
  }

  function applyPopupAccent(state) {
    const shown = activePanel === 'site' && state ? state.effective.accent : settings.accent;
    const custom = W24.isHex(shown);
    document.documentElement.setAttribute('data-w24-accent', custom ? 'custom' : shown);
    if (custom) document.documentElement.style.setProperty('--w24-custom', shown);
    else document.documentElement.style.removeProperty('--w24-custom');
  }

  // === The strip about the current tab, and the site's banners ===

  const offReasons = {
    'global-off': ['[OFF]', 'Turn on Active in the top right corner to use the theme again.'],
    schedule: ['[SCHEDULED OFF]', 'The schedule under Sites & schedule has the theme off right now.'],
    sibling: ['[OTHER EXTENSION]', 'Another system24 extension is themeing this tab.'],
    'site-off': ['[SITE OFF]', 'Off for this site only.'],
    'not-chosen': ['[NOT CHOSEN]', 'Only sites you choose are themed. Check "Theme this site" to add it.'],
    dedicated: ['[OWN HUD]', 'This site already looks like this. Check "Theme this site" to theme it anyway.']
  };

  function renderSiteStrip(state) {
    const show = (host, badge, badgeState, note, dot) => {
      $('siteHost').textContent = host;
      $('siteBadge').textContent = badge;
      $('siteBadge').dataset.state = badgeState;
      $('siteNote').textContent = note;
      $('tabSiteDot').hidden = !dot;
      $('tabSiteDot').style.backgroundColor = dot;
    };
    $('siteQuickControls').hidden = !state;
    if (!state) {
      if (activeIsNewTab) show('system24 New Tab', '[NEW TAB]', 'active', 'This page has its own settings: press Ctrl+, on it, or open them under This Site.', W24.hex(settings.accent));
      else show(activeHost || 'Browser page', '[NOT THEMED]', 'off', 'Extensions cannot change browser pages, web stores, or other extensions.', '');
      return;
    }

    const { effective, customActive: isCustom } = state;
    const accentDot = (isCustom || state.useBundled) && state.active ? W24.hex(effective.accent) : '';
    if (!state.active) {
      const [badge, note] = offReasons[state.reason] || ['[OFF]', ''];
      show(activeHost, badge, 'off', note, '');
    } else if (state.useBundled) {
      show(activeHost, isCustom ? '[DEDICATED · CUSTOM]' : '[DEDICATED]', isCustom ? 'custom' : 'active', `Uses the dedicated ${W24.bundledAppLabels[state.bundledApp].replace(' // system24', '')} theme.`, accentDot);
    } else if (isCustom) {
      show(activeHost, '[CUSTOM]', 'custom', 'Has its own theme.', accentDot);
    } else {
      show(activeHost, '[UNIVERSAL]', 'active', effective.accentSource === 'auto' ? `Follows Universal Websites, with a ${effective.accent} accent picked for it.` : 'Follows Universal Websites.', '');
    }

    $('siteEnabled').checked = state.active;
    $('siteEnabled').disabled = ['global-off', 'sibling', 'schedule'].includes(state.reason);
    $('siteCustom').checked = isCustom;
    $('siteCustom').disabled = !state.active;
    $('siteCustomRow').dataset.checked = String(isCustom);
  }

  function renderSitePanel(state) {
    $('siteRestrictedBanner').hidden = Boolean(state);
    renderFixes(state);
    $('siteEditorMount').hidden = !state;
    $('bundledAppCard').hidden = !state || !state.bundledApp;
    $('siteInheritedBanner').hidden = !state || state.customActive;
    $('siteActiveBanner').hidden = !state || !state.customActive;
    for (const section of appSections.site) section.node.dataset.unused = state && state.useBundled && state.bundledApp === section.app ? '' : 'true';
    if (!state) {
      for (const section of editors.site.sections) section.node.dataset.unused = 'true';
      $('siteRestrictedTitle').textContent = activeIsNewTab ? 'system24 New Tab' : 'Browser page';
      $('siteRestrictedText').textContent = activeIsNewTab
        ? 'The New Tab page has its own settings for its layout, panels, colors, clock, and shortcuts.'
        : 'Extensions cannot change browser pages, web stores, or other extensions. Universal Websites holds your theme for everything else.';
      $('siteNewTabActions').hidden = !activeIsNewTab;
      return;
    }

    // Dedicated sites are editable right away: the first change starts a theme for that site.
    // A remembered theme that is switched off stays locked, so an edit cannot overwrite it.
    const editable = state.active && (state.customActive || (state.useBundled && !state.hasSavedCustom));
    if (state.bundledApp) {
      $('bundledAppTitle').textContent = `${W24.bundledAppLabels[state.bundledApp].replace(' // system24', '')} has a dedicated theme`;
      $('siteEngine').value = state.useBundled ? 'bundled' : 'universal';
      $('siteEngine').disabled = !state.active || !settings.useBundledThemes;
    }
    $('siteActiveTitle').textContent = `Own theme for ${siteName()}. Whatever you leave alone here follows Universal Websites.`;
    $('siteStartOver').disabled = !editable || !state.hasSavedCustom;
    $('siteForget').disabled = !settings.enabled;
    $('siteInheritedText').textContent = state.hasSavedCustom
      ? `${activeHost} follows Universal Websites. Its own theme is still remembered.`
      : state.useBundled
      ? `${activeHost} follows the colors of Universal Websites. Change a setting under Theme to give it its own.`
      : `${activeHost} follows Universal Websites. Give it a custom theme to change these settings for this site only.`;
    $('siteEnableCustomBtn').textContent = state.hasSavedCustom ? 'Use its own theme again' : 'Use a custom theme';
    $('siteEnableCustomBtn').disabled = !state.active;

    const feeds = $('siteSocialEnabled');
    feeds.checked = state.rule?.socialEnabled ?? Boolean(nativeFeed());
    feeds.disabled = !state.active || state.useBundled;
    $('siteSocialHint').textContent = state.useBundled ? 'Select Universal engine above to use feed layouts.'
      : !feeds.checked ? 'Look for repeated posts and cards on this website.'
      : state.hasSavedCustom && !state.customActive ? 'Enable your saved custom theme to edit its layout.'
      : state.effective.socialLayout === 'rail' && activeLayout === 'grid' ? 'This site only shows posts while you scroll down, so it uses the grid.'
      : !state.customActive ? 'Changing a layout setting starts a custom theme for this site.'
      : nativeFeed() ? 'Apply the selected layout to supported feeds.'
      : 'Pages without a recognizable feed keep their layout.';
    renderEditor(editors.site, W24.extractTheme(state.effective), editable, state.useBundled ? state.bundledApp : '', state);
    renderApps(appSections.site, state.active && state.useBundled);
  }

  function renderRulesList() {
    const entries = Object.entries(settings.siteRules).sort((a, b) => a[0].localeCompare(b[0]));
    $('rulesCount').textContent = String(entries.length);
    $('clearAllRules').hidden = entries.length < 2;
    $('rulesList').replaceChildren(...entries.map(([host, rule]) => {
      const facts = [];
      if (rule.enabled === false) facts.push('off');
      else if (rule.enabled === true) facts.push('always on');
      if (rule.subdomains) facts.push('with subdomains');
      if (rule.engine === 'universal') facts.push('universal engine');
      if (rule.fixes) facts.push(`${rule.fixes.length} fix${rule.fixes.length > 1 ? 'es' : ''}`);
      if (rule.customCss) facts.push('custom CSS');
      if (rule.socialEnabled !== undefined) facts.push(rule.socialEnabled ? 'social feeds on' : 'social feeds off');
      if (rule.custom === true) facts.push('custom theme');
      else if (W24.hasThemeFields(rule)) facts.push('custom theme, not in use');
      const dot = make('span', { class: 'rule-dot' });
      if (rule.accent) dot.style.backgroundColor = W24.hex(rule.accent);
      const forget = make('button', { type: 'button', class: 'btn-mini btn-ghost', 'aria-label': `Forget ${host}` }, 'Forget');
      forget.addEventListener('click', () => {
        const siteRules = { ...settings.siteRules };
        delete siteRules[host];
        save({ ...settings, siteRules }, `Forgot ${host}.`);
      });
      return make('li', {}, make('span', { class: 'rule-info' }, dot, make('span', { class: 'rule-host' }, host), make('span', { class: 'rule-meta' }, facts.join(', '))), forget);
    }));
    if (!entries.length) $('rulesList').append(make('li', { class: 'rule-meta' }, 'None yet. Sites you customize or turn off show up here.'));
  }

  // === Fixes, CSS, and reach of the current site's rule ===

  async function pickElement() {
    try {
      const answer = await chrome.tabs.sendMessage(activeTab.id, { type: 'w24-pick' }, { frameId: 0 });
      if (!answer?.started) return setStatus('The theme is off on this page.');
      if (isPage) await chrome.tabs.update(activeTab.id, { active: true });
      else close();
    } catch {
      setStatus('Refresh the page once, then try again.');
    }
  }

  function renderFixes(state) {
    $('fixesSection').dataset.unused = state ? '' : 'true';
    for (const id of ['pickQuick', 'pickElement']) $(id).disabled = !state || !state.active;
    if (!state) return;
    const { fixes = [], customCss = '' } = state.rule || {};
    $('fixesCount').textContent = String(fixes.length);
    $('fixesList').replaceChildren(...fixes.map(({ selector, action }) => {
      const choice = make('select', { 'aria-label': `What happens to ${selector}` }, ...Object.entries(W24.fixActions).map(([value, text]) => make('option', { value }, text)));
      choice.value = action;
      // In place, so the list keeps its order.
      choice.addEventListener('change', () => updateSiteRule({ fixes: fixes.map(fix => (fix.selector === selector ? { selector, action: choice.value } : fix)) }, 'Fix changed.'));
      const remove = make('button', { type: 'button', class: 'btn-mini btn-ghost', 'aria-label': `Remove the fix for ${selector}` }, 'Remove');
      remove.addEventListener('click', () => updateSiteRule({ fixes: fixes.filter(fix => fix.selector !== selector) }, 'Fix removed.'));
      return make('li', {}, make('code', { class: 'rule-host', title: selector }, selector), choice, remove);
    }));
    if (!fixes.length) $('fixesList').append(make('li', { class: 'rule-meta' }, 'None yet.'));
    if (document.activeElement !== $('siteCss')) $('siteCss').value = customCss;

    const wide = [activeHost, ...W24.parentsOf(activeHost)];
    $('siteScopeRow').hidden = !activeHost.includes('.') || /^[\d.]+$/.test(activeHost);
    $('siteScope').replaceChildren(make('option', { value: activeHost }, `Only ${activeHost}`), ...wide.map(host => make('option', { value: '*.' + host }, `${host} and its subdomains`)));
    $('siteScope').value = state.rule?.subdomains ? '*.' + state.ruleHost : activeHost;
  }

  // Moves everything saved for this site to a wider or narrower address.
  function setScope(value) {
    const wide = value.startsWith('*.');
    const target = wide ? value.slice(2) : value;
    const from = ruleHost();
    const siteRules = { ...settings.siteRules };
    siteRules[target] = { ...(from === target ? {} : siteRules[target]), ...siteRules[from], subdomains: wide };
    // A rule closer to the site would win over the wider one. One further up still counts for other sites.
    if (from.endsWith('.' + target)) delete siteRules[from];
    save({ ...settings, siteRules }, wide ? `Now for ${target} and its subdomains.` : `Now only for ${target}.`);
  }

  async function renderShortcuts() {
    const commands = await chrome.commands?.getAll().catch(() => []) || [];
    $('shortcutsList').replaceChildren(...commands.map(({ name, description, shortcut }) =>
      make('li', {}, make('span', {}, name === '_execute_action' ? 'Open this popup' : description), make('span', { class: 'rule-meta' }, shortcut || 'not set'))));
  }

  const globalSwitches = ['autoVaryAccent', 'useBundledThemes', 'siteProfiles', 'autoYield', 'onlyChosen', 'themeFrames'];

  function render() {
    const state = siteState();
    const on = settings.enabled;
    applyPopupAccent(state);
    $('enabled').checked = on;
    for (const id of globalSwitches) {
      $(id).checked = settings[id];
      $(id).disabled = !on;
    }
    $('schedule').value = settings.schedule;
    $('schedule').disabled = !on;
    $('nightHours').dataset.unused = settings.schedule === 'night' ? '' : 'true';
    for (const id of ['nightFrom', 'nightTo']) if (document.activeElement !== $(id)) $(id).value = String(settings[id]);

    renderSiteStrip(state);
    renderEditor(editors.universal, W24.extractTheme(settings), on, '');
    renderApps(appSections.universal, on && settings.useBundledThemes);
    renderSitePanel(state);
    renderRulesList();
    showSections();
  }

  // === Saving ===

  // Undo. Kept until the browser closes, because the popup closes all the time. `last` shows at the next
  // start whether a shortcut or "Fix an element" changed something in between.
  const undoKey = 'undo';
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let steps = [];
  let lastStep = { message: '', time: 0 };

  function keepSteps() {
    $('undo').disabled = !steps.length;
    chrome.storage.session?.set({ [undoKey]: { steps, last: settings } }).catch(() => {});
  }

  // Dragging a slider or typing counts as one step.
  function addStep(before, message) {
    const now = Date.now();
    if (!message || message !== lastStep.message || now - lastStep.time > 1000) steps = [...steps, before].slice(-20);
    lastStep = { message, time: now };
  }

  async function loadSteps() {
    const stored = (await chrome.storage.session?.get(undoKey).catch(() => null))?.[undoKey];
    if (!stored) return keepSteps();
    steps = stored.steps.map(W24.normalize);
    const last = W24.normalize(stored.last);
    if (!same(last, settings)) addStep(last, '');
    keepSteps();
  }

  function undo() {
    const before = steps.at(-1);
    if (!before) return;
    steps = steps.slice(0, -1);
    lastStep = { message: '', time: 0 };
    save(before, 'Undid the last change.', true);
  }

  async function save(next, message, isUndo) {
    const before = settings;
    settings = W24.normalize(next);
    if (!isUndo && !same(before, settings)) addStep(before, message || '');
    keepSteps();
    render();
    try {
      await chrome.storage.local.set({ [W24.key]: settings });
      setStatus(message || 'Saved.');
    } catch {
      setStatus('Could not save. Try again.');
    }
  }

  function updateSiteRule(patch, message) {
    if (activeHost) save(W24.patchRule(settings, ruleHost(), patch), message);
  }

  function applyThemePatch(scope, patch, message) {
    if (scope === 'universal') return save({ ...settings, ...patch }, message);
    if (!activeHost) return;
    // Only what differs from Universal Websites is kept, so the site follows later changes there.
    const own = Object.fromEntries(Object.entries(patch).map(([name, value]) => [name, W24.followsUniversal(settings, name, value) ? null : value]));
    updateSiteRule({ ...own, custom: true }, message);
  }

  function toggleSiteCustom(want) {
    const state = siteState();
    if (!state) return;
    if (want) {
      updateSiteRule({ custom: true }, W24.hasThemeFields(siteRule()) ? `${siteName()} uses its own theme again.` : `${siteName()} can now have its own theme.`);
    } else {
      updateSiteRule({ custom: false }, `${siteName()} follows Universal Websites. Its own theme is remembered.`);
    }
    switchPanel(want ? 'site' : 'universal');
  }

  // === Backup ===

  const newTabKeys = ['settings', 'tasks', 'shortcuts', 'notes', 'background'];

  async function exportSettings() {
    const newTab = await chrome.storage.local.get(newTabKeys);
    const text = JSON.stringify({ app: 'Universal // system24', version: chrome.runtime.getManifest().version, settings, newTab }, null, 2);
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    make('a', { href: url, download: 'universal-system24-settings.json' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    setStatus('Saved your settings and your New Tab page to a file.');
  }

  async function importSettings(file) {
    try {
      const data = JSON.parse(await file.text());
      const isNewTab = data?.app === 'system24-newtab';
      const found = isNewTab ? null : data?.settings;
      if (!isNewTab && (!found || typeof found !== 'object' || !W24.themeKeys.some(name => Object.hasOwn(found, name)))) throw new Error('not a backup');
      // The New Tab page checks these values itself when it reads them.
      const page = isNewTab ? data : data.newTab;
      const parts = page && typeof page === 'object' ? Object.fromEntries(newTabKeys.filter(name => Object.hasOwn(page, name)).map(name => [name, page[name]])) : {};
      if (found) await save(found, `Loaded the settings from ${file.name}.`);
      if (Object.keys(parts).length) {
        await chrome.storage.local.set(parts);
        setStatus(`Loaded the ${found ? 'settings and the ' : ''}New Tab page from ${file.name}.`);
      }
    } catch {
      setStatus(`${file.name} is not a backup of these settings, so nothing was changed.`);
    }
  }

  const openPage = hash => chrome.tabs.create({ url: chrome.runtime.getURL(`popup.html?tab=${activeTab ? activeTab.id : ''}${hash || ''}`) });

  // === New Tab page and diagnostics ===

  const openNewTab = () => chrome.tabs.create({ url: chrome.runtime.getURL('newtab/newtab.html#settings') });

  async function syncNewTab() {
    try {
      const stored = await chrome.storage.local.get('settings');
      const page = stored.settings && typeof stored.settings === 'object' ? { ...stored.settings } : {};
      const color = W24.hex(settings.accent);
      page.colors = { ...(page.colors && typeof page.colors === 'object' ? page.colors : {}), accent1: color, accent2: color };
      page.flavor = W24.accents.includes(settings.accent) ? 'shadow-' + settings.accent : 'custom';
      page.version ??= 3;
      await chrome.storage.local.set({ settings: page });
      setStatus('The New Tab page now has your Universal accent.');
    } catch {
      setStatus('Could not change the New Tab page.');
    }
  }

  async function diagnose() {
    const out = $('diagOut');
    if (!out.hidden) { out.hidden = true; return; }
    out.hidden = false;
    $('content').scrollTop = 0;
    const state = siteState();
    if (!state) { out.textContent = 'The current tab is not a website.'; return; }
    try {
      const info = await chrome.tabs.sendMessage(activeTab.id, { type: 'w24-diagnose' });
      if (!info) throw new Error('no answer');
      out.textContent = [
        `host: ${info.host} (${state.customActive ? 'custom theme' : 'universal theme'})`,
        `engine: ${info.bundledApp ? 'dedicated ' + info.bundledApp : 'universal'}`,
        `active: ${info.active} (${info.style || '-'} / ${info.mode || '-'}), reason: ${state.reason}`,
        `accent: ${info.accent || '-'}`,
        `font: ${info.font || '-'}`,
        ...(info.socialSite ? [`social: ${info.socialSite} (${info.socialLayout || 'site'} / ${info.socialView || '-'})`] : []),
        `marked: ${info.markedElements} | frames: ${info.framedPanels}`,
        `icon fonts protected: ${info.iconFontsProtected}`,
        `shadow roots: ${info.shadowRoots}`,
        `other system24 extensions: ${info.siblingsDetected.length ? info.siblingsDetected.join(', ') : 'none'}`
      ].join('\n');
      setStatus('Read from the tab. No page text is included.');
    } catch {
      out.textContent = 'The tab did not answer. Refresh it once after installing or updating the extension.';
    }
  }

  function wireEvents() {
    $('tabUniversal').addEventListener('click', () => switchPanel('universal'));
    $('tabSite').addEventListener('click', () => switchPanel('site'));
    $('search').addEventListener('input', () => { showSections(); $('content').scrollTop = 0; });
    $('openFull').addEventListener('click', () => { openPage(); close(); });
    $('enabled').addEventListener('change', () => save({ ...settings, enabled: $('enabled').checked }, $('enabled').checked ? 'On.' : 'Off everywhere.'));
    for (const id of globalSwitches) $(id).addEventListener('change', () => save({ ...settings, [id]: $(id).checked }));
    $('schedule').append(...Object.entries(W24.schedules).map(([value, title]) => make('option', { value }, title)));
    $('schedule').addEventListener('change', () => save({ ...settings, schedule: $('schedule').value }));
    for (const id of ['nightFrom', 'nightTo']) $(id).addEventListener('change', () => save({ ...settings, [id]: $(id).value }));

    $('siteEnabled').addEventListener('change', () => {
      const want = $('siteEnabled').checked;
      save(W24.setSiteEnabled(settings, activeHost, want), `${want ? 'On' : 'Off'} for ${siteName()}.`);
    });
    $('siteCustom').addEventListener('change', () => toggleSiteCustom($('siteCustom').checked));
    $('siteSocialEnabled').addEventListener('change', () => {
      const want = $('siteSocialEnabled').checked;
      const socialEnabled = want === Boolean(nativeFeed()) ? null : want;
      updateSiteRule({ socialEnabled }, `Social feeds ${want ? 'enabled' : 'disabled'} for ${siteName()}.`);
    });
    $('siteEnableCustomBtn').addEventListener('click', () => toggleSiteCustom(true));
    $('siteEngine').addEventListener('change', () => updateSiteRule({ engine: $('siteEngine').value === 'bundled' ? null : 'universal' }, `Changed the theme for ${siteName()}.`));
    const noTheme = Object.fromEntries(W24.themeKeys.map(name => [name, null]));
    $('siteStartOver').addEventListener('click', () => updateSiteRule({ ...noTheme, custom: true }, `${siteName()} looks like Universal Websites again.`));
    $('siteForget').addEventListener('click', () => {
      updateSiteRule({ ...noTheme, custom: null }, `Forgot the theme of ${siteName()}.`);
      switchPanel('universal');
    });

    for (const id of ['pickQuick', 'pickElement']) $(id).addEventListener('click', pickElement);
    $('siteScope').addEventListener('change', () => setScope($('siteScope').value));
    $('siteCss').addEventListener('input', () => {
      const text = $('siteCss').value;
      const { dropped } = W24.safeCss(text);
      updateSiteRule({ customCss: text }, dropped ? `Saved. Left out ${dropped} rule${dropped > 1 ? 's' : ''} that would load something from the internet.` : `CSS saved for ${siteName()}.`);
    });
    $('undo').addEventListener('click', undo);
    addEventListener('keydown', event => {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.key.toLowerCase() !== 'z' || event.target.matches('textarea, input:not([type="checkbox"], [type="range"], [type="color"])')) return;
      event.preventDefault();
      undo();
    });
    $('openShortcuts').addEventListener('click', () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }));

    $('openNewTabSettings').addEventListener('click', openNewTab);
    $('siteOpenNewTabBtn').addEventListener('click', openNewTab);
    $('syncNewTabAccent').addEventListener('click', syncNewTab);
    $('siteSyncNewTabBtn').addEventListener('click', syncNewTab);
    $('exportSettings').addEventListener('click', exportSettings);
    // A file dialog can close the popup, so loading happens on the full page.
    $('importSettings').addEventListener('click', () => { if (isPage) $('importFile').click(); else openPage('#backup'); });
    $('importFile').addEventListener('change', () => {
      const [file] = $('importFile').files;
      $('importFile').value = '';
      if (file) importSettings(file);
    });

    // Both remove a lot at once, so they ask for a second click.
    for (const [id, action] of [['clearAllRules', () => save({ ...settings, siteRules: {} }, 'Forgot every site.')], ['resetAll', () => save(W24.defaults, 'Everything is back to the defaults.')]]) {
      const button = $(id), text = button.textContent;
      let timer = 0;
      const calm = () => { clearTimeout(timer); timer = 0; button.textContent = text; };
      button.addEventListener('click', () => {
        if (timer) { calm(); return action(); }
        button.textContent = 'Click again to confirm';
        timer = setTimeout(calm, 4000);
      });
    }
    $('diagnose').addEventListener('click', diagnose);

    // Changes made in another window, or by the full page next to the popup.
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !changes[W24.key]) return;
      const next = W24.normalize(changes[W24.key].newValue);
      if (same(next, settings)) return;
      addStep(settings, '');
      settings = next;
      keepSteps();
      render();
    });
  }

  // The first start after the extension was renamed moves the settings to their new key.
  async function loadSettings() {
    const stored = await chrome.storage.local.get([W24.key, W24.oldKey]);
    settings = await W24.load();
    if (stored[W24.oldKey] === undefined) return;
    if (stored[W24.key] === undefined) await chrome.storage.local.set({ [W24.key]: settings });
    await chrome.storage.local.remove(W24.oldKey);
  }

  async function findTab() {
    if (isPage) {
      const id = Number(new URLSearchParams(location.search).get('tab'));
      return id ? chrome.tabs.get(id).catch(() => null) : null;
    }
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true }).catch(() => []);
    return tabs[0] || null;
  }

  async function init() {
    try {
      [activeTab] = await Promise.all([findTab(), loadSettings()]);
      if (activeTab && typeof activeTab.url === 'string') {
        try {
          const url = new URL(activeTab.url);
          activeIsNewTab = (url.protocol === 'chrome-extension:' && url.pathname.endsWith('/newtab/newtab.html')) || ['chrome://newtab/', 'edge://newtab/'].includes(activeTab.url);
          activeSupported = ['http:', 'https:'].includes(url.protocol) && !['chromewebstore.google.com', 'microsoftedge.microsoft.com'].includes(url.hostname);
          activeHost = activeSupported ? W24.normalizeHost(url.hostname) : '';
        } catch {
          activeSupported = false;
        }
      }
      if (activeSupported) {
        try {
          const info = await chrome.tabs.sendMessage(activeTab.id, { type: 'w24-diagnose' });
          activeHasSibling = Boolean(info && Array.isArray(info.siblingsDetected) && info.siblingsDetected.length);
          activeSocialSite = (info && info.socialSite) || '';
          activeLayout = (info && info.socialLayout) || '';
        } catch {
          // The tab was open before the extension was; it answers after a refresh.
        }
      }
      await loadSteps();
      renderShortcuts();
      const state = siteState();
      if (state && state.bundledApp === 'ytmusic' && !isPage) {
        try {
          const port = chrome.tabs.connect(activeTab.id, { name: 'm24-popup' });
          port.onDisconnect.addListener(() => void chrome.runtime.lastError);
        } catch {
          // Same here: it needs a refresh.
        }
      }
      if (state && state.useBundled) activeSection.site = 'app-' + state.bundledApp;
      wireEvents();
      render();
      switchPanel(state && (state.customActive || state.useBundled) ? 'site' : 'universal');
      if (location.hash === '#backup') { switchPanel('universal'); openSection('backup'); }
      $('openFull').hidden = isPage;
    } catch (error) {
      console.error(error);
      setStatus('Could not read your settings. Open this again.');
    }
  }

  init();
})();
