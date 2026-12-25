// Popup controller for General // system24.
// Separates controls into two distinct main sections:
//   1. General Websites (default theme for all uncustomized domains)
//   2. This Site (full per-site theme activated by checking "Custom theme for this site",
//      plus dedicated app controls when visiting Discord, Gmail, Keep, Spotify, or YT Music)
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const statusEl = $('status');
  $('version').textContent = 'v' + chrome.runtime.getManifest().version;

  const rangeKeys = Object.keys(W24.ranges);
  const boolKeys = W24.themeBoolKeys;

  let settings = W24.defaults;
  let activeTab = null;
  let activeHost = '';
  let activeSupported = false;
  let activeIsNewTab = false;
  let activeHasSibling = false;
  let activePanel = 'general'; // 'general' | 'site'

  function setStatus(message) {
    statusEl.textContent = message;
  }

  function currentSiteState() {
    if (!activeSupported || !activeHost) return null;
    return W24.resolve(settings, activeHost, { hasSibling: activeHasSibling });
  }

  // Mounts the shared <template id="themeEditorTpl"> into a scoped container with unique IDs.
  function mountEditor(mountEl, scope) {
    const tpl = $('themeEditorTpl');
    const frag = tpl.content.cloneNode(true);
    const rootEl = frag.querySelector('.editor-root');
    rootEl.dataset.scope = scope;

    const fields = {};
    const nums = {};
    const colors = {};
    const swatches = [...frag.querySelectorAll('.swatch')];
    const hudOnly = [...frag.querySelectorAll('[data-hud-only="true"]')];
    const universalOnly = [...frag.querySelectorAll('[data-universal-only="true"]')];
    const customFontWrap = frag.querySelector('[data-custom-font-wrap="true"]');
    const mediaGlowWrap = frag.querySelector('[data-media-glow-wrap="true"]');

    for (const el of frag.querySelectorAll('[data-field]')) {
      const name = el.dataset.field;
      el.id = `${scope}-${name}`;
      fields[name] = el;
    }
    for (const el of frag.querySelectorAll('[data-field-label]')) {
      el.htmlFor = `${scope}-${el.dataset.fieldLabel}`;
    }
    for (const el of frag.querySelectorAll('[data-field-num]')) {
      const name = el.dataset.fieldNum;
      el.id = `${scope}-${name}Num`;
      nums[name] = el;
    }
    for (const el of frag.querySelectorAll('[data-field-color]')) {
      const name = el.dataset.fieldColor;
      el.id = `${scope}-${name}Color`;
      colors[name] = el;
    }

    mountEl.append(frag);
    return { scope, rootEl, fields, nums, colors, swatches, hudOnly, universalOnly, customFontWrap, mediaGlowWrap };
  }

  const generalEditor = mountEditor($('generalEditorMount'), 'general');
  const siteEditor = mountEditor($('siteEditorMount'), 'site');

  function switchPanel(nextPanel) {
    activePanel = nextPanel === 'site' ? 'site' : 'general';
    const isSite = activePanel === 'site';
    $('tabGeneral').setAttribute('aria-selected', String(!isSite));
    $('tabSite').setAttribute('aria-selected', String(isSite));
    $('panelGeneral').hidden = isSite;
    $('panelSite').hidden = !isSite;
    applyPopupAccent(currentSiteState());
  }

  function applyPopupAccent(siteState) {
    const shown = activePanel === 'site' && siteState
      ? siteState.effective.accent
      : settings.accent;
    const custom = W24.isHex(shown);
    document.documentElement.setAttribute('data-w24-accent', custom ? 'custom' : shown);
    if (custom) document.documentElement.style.setProperty('--w24-custom', shown);
    else document.documentElement.style.removeProperty('--w24-custom');
  }

  function renderEditor(ed, themeValues, editable, hideUniversalOnly) {
    ed.rootEl.classList.toggle('locked', !editable);

    const calm = Boolean(themeValues.saveResources);
    const motionActive = editable && Boolean(themeValues.motion) && !calm;
    const cursorActive = editable && Boolean(themeValues.cursor) && !calm;
    const isHud = themeValues.style === 'hud';

    for (const node of ed.hudOnly) {
      node.hidden = !isHud;
    }
    for (const node of ed.universalOnly) {
      node.hidden = Boolean(hideUniversalOnly);
    }

    // Accent select + color picker + swatches
    const accVal = themeValues.accent;
    const accCustom = W24.isHex(accVal);
    ed.fields.accent.value = accCustom ? 'custom' : accVal;
    ed.fields.accent.disabled = !editable;
    ed.colors.accent.value = W24.hex(accVal);
    ed.colors.accent.disabled = !editable;
    for (const btn of ed.swatches) {
      btn.disabled = !editable;
      btn.dataset.active = String(accVal === btn.dataset.swatch);
    }

    // Style & mode selects
    ed.fields.style.value = themeValues.style;
    ed.fields.style.disabled = !editable;
    ed.fields.mode.value = themeValues.mode;
    ed.fields.mode.disabled = !editable;

    // Font family preset + custom font name input
    const fontOn = editable && Boolean(themeValues.monospace);
    ed.fields.fontPreset.value = themeValues.fontPreset || 'system24';
    ed.fields.fontPreset.disabled = !fontOn;
    const isCustomFont = themeValues.fontPreset === 'custom';
    if (ed.customFontWrap) ed.customFontWrap.hidden = !isCustomFont;
    if (document.activeElement !== ed.fields.customFont) {
      ed.fields.customFont.value = themeValues.customFont || '';
    }
    ed.fields.customFont.disabled = !fontOn;

    // Light color select + color picker
    const lightVal = themeValues.lightColor || '';
    const lightCustom = W24.isHex(lightVal);
    ed.fields.lightColor.value = lightCustom ? 'custom' : lightVal;
    ed.fields.lightColor.disabled = !motionActive;
    ed.colors.lightColor.value = lightVal ? W24.hex(lightVal) : W24.hex(accVal);
    ed.colors.lightColor.disabled = !motionActive;

    // Booleans
    for (const flag of boolKeys) {
      const el = ed.fields[flag];
      el.checked = Boolean(themeValues[flag]);
      el.disabled = !editable;
    }
    ed.fields.motion.disabled = !editable || calm;
    ed.fields.unfocused.disabled = !motionActive;
    ed.fields.cursor.disabled = !editable || calm;
    ed.fields.clickRipple.disabled = !cursorActive;
    ed.fields.linkGlow.disabled = !editable || calm;
    ed.fields.mediaGlow.disabled = !editable || calm;
    ed.fields.textGlow.disabled = !editable || calm;

    if (ed.mediaGlowWrap) {
      ed.mediaGlowWrap.hidden = !themeValues.mediaGlow;
    }

    // Precision sliders + synced exact numeric inputs
    const disabledRanges = {
      lightBrightness: !motionActive,
      lightSpeed: !motionActive,
      beamCount: !motionActive,
      particleCount: !motionActive,
      panelGlow: !editable || calm,
      trailLength: !cursorActive,
      borderRadius: !editable || !themeValues.square,
      mediaGlowStrength: !editable || calm || !themeValues.mediaGlow
    };

    for (const key of rangeKeys) {
      const slider = ed.fields[key];
      const num = ed.nums[key];
      const val = String(themeValues[key]);
      const isDisabled = !editable || Boolean(disabledRanges[key]);
      slider.value = val;
      slider.disabled = isDisabled;
      if (num) {
        if (document.activeElement !== num) num.value = val;
        num.disabled = isDisabled;
      }
    }
  }

  function renderSiteHeader(state) {
    const hostEl = $('siteHost');
    const badgeEl = $('siteBadge');
    const noteEl = $('siteNote');
    const quickEl = $('siteQuickControls');
    const tabSub = $('tabSiteSub');
    const tabDot = $('tabSiteDot');

    if (!activeSupported || !activeHost || !state) {
      if (activeIsNewTab) {
        hostEl.textContent = 'system24 New Tab';
        badgeEl.textContent = '[NEW TAB]';
        badgeEl.dataset.state = 'active';
        noteEl.textContent = 'Built-in system24 New Tab page is active. Press Ctrl+, on the page or open its settings below.';
        quickEl.hidden = true;
        tabSub.textContent = 'New Tab';
        tabDot.hidden = false;
        tabDot.style.backgroundColor = W24.hex(settings.accent);
        return;
      }
      hostEl.textContent = activeHost || 'Browser page';
      badgeEl.textContent = '[RESTRICTED]';
      badgeEl.dataset.state = 'off';
      noteEl.textContent = 'Browser internal pages, extension pages, and web stores cannot be themed.';
      quickEl.hidden = true;
      tabSub.textContent = 'Restricted';
      tabDot.hidden = true;
      return;
    }

    quickEl.hidden = false;
    hostEl.textContent = activeHost;
    tabSub.textContent = activeHost;

    const eff = state.effective;
    const isCustom = state.customActive;
    const hasSaved = state.hasSavedCustom;

    let badgeText = '[USING GENERAL]';
    let badgeState = 'active';
    let note = '';

    if (state.reason === 'global-off') {
      badgeText = '[GLOBAL OFF]';
      badgeState = 'off';
      note = 'Turn on Active in the top right to resume.';
    } else if (state.reason === 'sibling') {
      badgeText = '[SIBLING]';
      badgeState = 'off';
      note = 'A standalone sibling system24 extension is active on this tab.';
    } else if (state.reason === 'site-off') {
      badgeText = '[SITE OFF]';
      badgeState = 'off';
      note = 'Paused for this site only.';
    } else if (state.reason === 'dedicated') {
      badgeText = '[NATIVE HUD]';
      badgeState = 'off';
      note = 'Skipped because this site already uses system24 natively. Toggle above to force theming.';
    } else if (state.useBundled) {
      const label = W24.bundledAppLabels[state.bundledApp] || state.bundledApp;
      badgeText = isCustom ? `[${state.bundledApp.toUpperCase()} · CUSTOM]` : `[BUILT-IN · ${state.bundledApp.toUpperCase()}]`;
      badgeState = isCustom ? 'custom' : 'active';
      note = `${label} built-in dedicated theme is active.`;
    } else if (isCustom) {
      badgeText = '[CUSTOM THEME]';
      badgeState = 'custom';
      note = eff.profile ? `Custom site theme + ${eff.profile} polish.` : '';
    } else {
      badgeText = '[USING GENERAL]';
      badgeState = 'active';
      note = eff.accentSource === 'auto'
        ? `Using General theme (auto accent: ${eff.accent}).`
        : (eff.profile ? `Using General theme + ${eff.profile} polish.` : '');
    }

    badgeEl.textContent = badgeText;
    badgeEl.dataset.state = badgeState;
    noteEl.textContent = note;

    $('siteEnabled').checked = state.active;
    $('siteEnabled').disabled = !settings.enabled || state.reason === 'sibling';

    const canCustomize = settings.enabled && state.active;
    $('siteCustom').checked = isCustom;
    $('siteCustom').disabled = !canCustomize;
    $('siteCustomRow').dataset.checked = String(isCustom);
    $('siteCustomHint').textContent = isCustom
      ? 'Checked = using specific saved theme for this site'
      : (hasSaved
        ? 'Unchecked = using General (saved site theme preserved)'
        : 'Unchecked = uses General Websites theme');

    if ((isCustom || state.useBundled) && state.active) {
      tabDot.hidden = false;
      tabDot.style.backgroundColor = W24.hex(eff.accent);
    } else {
      tabDot.hidden = true;
    }
  }

  function renderBundledAppCard(state) {
    const card = $('bundledAppCard');
    if (!state || !state.bundledApp) {
      card.hidden = true;
      return;
    }
    card.hidden = false;
    const app = state.bundledApp;
    const label = W24.bundledAppLabels[app] || app;
    $('bundledAppTitle').textContent = label;
    $('siteEngine').value = state.useBundled ? 'bundled' : 'universal';
    $('siteEngine').disabled = !settings.enabled || !state.active || !settings.useBundledThemes;

    const appOpts = (settings.appOptions && settings.appOptions[app]) || W24.appDefaults[app] || {};
    const body = $('bundledAppBody');
    body.hidden = !state.useBundled;

    for (const block of body.querySelectorAll('[data-app-opts]')) {
      block.hidden = block.dataset.appOpts !== app;
    }

    const enabled = settings.enabled && state.active && state.useBundled;
    if (app === 'discord') {
      $('app-discord-horizontal').checked = Boolean(appOpts.horizontal);
      $('app-discord-labels').checked = Boolean(appOpts.labels);
      $('app-discord-glow').checked = Boolean(appOpts.glow);
      for (const id of ['app-discord-horizontal', 'app-discord-labels', 'app-discord-glow']) $(id).disabled = !enabled;
    } else if (app === 'gmail') {
      $('app-gmail-darkMail').checked = Boolean(appOpts.darkMail);
      $('app-gmail-darkMail').disabled = !enabled;
    } else if (app === 'keep') {
      $('app-keep-titles').checked = Boolean(appOpts.titles);
      $('app-keep-titles').disabled = !enabled;
    } else if (app === 'spotify') {
      $('app-spotify-transparentCards').checked = appOpts.transparentCards !== false;
      $('app-spotify-transparentHeaders').checked = appOpts.transparentHeaders !== false;
      $('app-spotify-bannerPhotos').checked = appOpts.bannerPhotos !== false;
      $('app-spotify-cardBorders').checked = Boolean(appOpts.cardBorders);
      $('app-spotify-sectionBorders').checked = appOpts.sectionBorders !== false;
      $('app-spotify-panelBorders').checked = appOpts.panelBorders !== false;
      $('app-spotify-panelLabels').checked = appOpts.panelLabels !== false;
      $('app-spotify-borderHover').checked = appOpts.borderHover !== false;
      $('app-spotify-glow').checked = Boolean(appOpts.glow);
      for (const id of [
        'app-spotify-transparentCards', 'app-spotify-transparentHeaders', 'app-spotify-bannerPhotos', 'app-spotify-cardBorders',
        'app-spotify-sectionBorders', 'app-spotify-panelBorders', 'app-spotify-panelLabels',
        'app-spotify-borderHover', 'app-spotify-glow'
      ]) $(id).disabled = !enabled;
    } else if (app === 'ytmusic') {
      $('app-ytmusic-shelfLegends').checked = Boolean(appOpts.shelfLegends);
      $('app-ytmusic-glow').checked = Boolean(appOpts.glow);
      $('app-ytmusic-mediaFill').checked = Boolean(appOpts.mediaFill);
      if (document.activeElement !== $('app-ytmusic-mediaHideDelay')) {
        $('app-ytmusic-mediaHideDelay').value = String(appOpts.mediaHideDelay || 2);
      }
      for (const id of ['app-ytmusic-shelfLegends', 'app-ytmusic-glow', 'app-ytmusic-mediaFill', 'app-ytmusic-mediaHideDelay', 'app-ytmusic-toggleMedia']) $(id).disabled = !enabled;
    }
  }

  function renderSitePanel(state) {
    const restrictedBanner = $('siteRestrictedBanner');
    const inheritedBanner = $('siteInheritedBanner');
    const activeBanner = $('siteActiveBanner');

    if (!activeSupported || !activeHost || !state) {
      restrictedBanner.hidden = false;
      $('siteRestrictedTitle').textContent = activeIsNewTab ? 'system24 New Tab' : 'Browser page';
      $('siteRestrictedText').textContent = activeIsNewTab
        ? 'Your built-in system24 New Tab has its own full layout, panels, flavors, clock, bookmarks, tasks, and HUD dock.'
        : 'Browser internal pages, extension pages, and web stores cannot be themed. Switch to General Websites to edit your default theme.';
      $('siteNewTabActions').hidden = !activeIsNewTab;
      $('bundledAppCard').hidden = true;
      inheritedBanner.hidden = true;
      activeBanner.hidden = true;
      $('siteEditorMount').hidden = true;
      return;
    }

    $('siteEditorMount').hidden = false;
    restrictedBanner.hidden = true;
    renderBundledAppCard(state);

    const isCustom = state.customActive;
    // Dedicated sites are editable right away: the first change starts a theme for that site.
    // A remembered theme that is switched off stays locked, so an edit cannot overwrite it.
    const canEdit = settings.enabled && state.active && (isCustom || (state.useBundled && !state.hasSavedCustom));
    inheritedBanner.hidden = isCustom;
    activeBanner.hidden = !isCustom;

    if (isCustom) {
      $('siteActiveTitle').textContent = `Custom theme: ${activeHost}`;
      $('siteCopyGeneral').disabled = !canEdit;
      $('siteForget').disabled = !settings.enabled;
    } else {
      $('siteInheritedText').textContent = state.hasSavedCustom
        ? `${activeHost} currently follows your General Websites theme. Check "Custom theme for this site" to restore its remembered custom theme.`
        : state.useBundled
        ? `${activeHost} currently follows your General Websites theme. Change any setting below to give it its own; General stays as it is.`
        : `${activeHost} currently follows your General Websites theme. Check "Custom theme for this site" above to give it its own colors, font, and settings.`;
      $('siteEnableCustomBtn').disabled = !settings.enabled || !state.active;
    }

    renderEditor(siteEditor, W24.extractTheme(state.effective), canEdit, state.useBundled);
  }

  function renderRulesList() {
    const entries = Object.entries(settings.siteRules || {});
    $('rulesCount').textContent = String(entries.length);
    $('clearAllRules').hidden = entries.length < 2;
    const list = $('rulesList');
    list.textContent = '';

    if (!entries.length) {
      const li = document.createElement('li');
      const span = document.createElement('span');
      span.className = 'rule-meta';
      span.textContent = 'No customized or paused sites yet.';
      li.append(span);
      list.append(li);
      return;
    }

    for (const [host, rule] of entries.sort((a, b) => a[0].localeCompare(b[0]))) {
      const li = document.createElement('li');
      const info = document.createElement('span');
      info.className = 'rule-info';

      if (rule.accent) {
        const dot = document.createElement('span');
        dot.className = 'rule-dot';
        dot.style.backgroundColor = W24.hex(rule.accent);
        dot.title = `Remembered accent: ${rule.accent}`;
        info.append(dot);
      }

      const hostSpan = document.createElement('span');
      hostSpan.className = 'rule-host';
      hostSpan.textContent = host;
      info.append(hostSpan);

      const summary = [];
      if (rule.enabled === false) summary.push('paused');
      else if (rule.enabled === true) summary.push('forced on');
      if (rule.engine === 'universal') summary.push('universal');
      if (rule.custom === true) summary.push('custom');
      else if (W24.hasThemeFields(rule)) summary.push('saved/off');
      if (rule.accent) summary.push(rule.accent);
      if (rule.style) summary.push(rule.style);
      const meta = document.createElement('span');
      meta.className = 'rule-meta';
      meta.textContent = `[${summary.join(' · ') || 'rule'}]`;
      info.append(meta);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn-mini btn-ghost';
      del.textContent = 'Remove';
      del.addEventListener('click', () => {
        const nextRules = { ...settings.siteRules };
        delete nextRules[host];
        save({ ...settings, siteRules: nextRules }, `Removed saved theme for ${host}.`);
      });

      li.append(info, del);
      list.append(li);
    }
  }

  function render() {
    const siteState = currentSiteState();
    applyPopupAccent(siteState);

    const on = settings.enabled;
    $('enabled').checked = on;
    $('autoVaryAccent').checked = Boolean(settings.autoVaryAccent);
    $('autoVaryAccent').disabled = !on;
    $('useBundledThemes').checked = Boolean(settings.useBundledThemes);
    $('useBundledThemes').disabled = !on;
    $('siteProfiles').checked = Boolean(settings.siteProfiles);
    $('siteProfiles').disabled = !on;
    $('autoYield').checked = Boolean(settings.autoYield);
    $('autoYield').disabled = !on;

    renderSiteHeader(siteState);
    renderEditor(generalEditor, W24.extractTheme(settings), on, false);
    renderSitePanel(siteState);
    renderRulesList();
  }

  async function save(next, message) {
    settings = W24.normalize(next);
    render();
    try {
      await chrome.storage.local.set({ [W24.key]: settings });
      setStatus(message || 'Saved. Applied to open tabs.');
    } catch {
      setStatus('Could not save preferences. Try again.');
    }
  }

  function updateSiteRule(patch, message) {
    if (!activeHost) return;
    const prev = settings.siteRules[activeHost] || {};
    const merged = { ...prev, ...patch };
    for (const [k, v] of Object.entries(merged)) {
      if (v === null || v === undefined) delete merged[k];
    }
    const nextRules = { ...settings.siteRules };
    const clean = W24.normalizeSiteRule(merged);
    if (clean) nextRules[activeHost] = clean;
    else delete nextRules[activeHost];
    save({ ...settings, siteRules: nextRules }, message);
  }

  function updateAppOption(app, key, value, message) {
    const nextApps = {
      ...settings.appOptions,
      [app]: { ...(settings.appOptions[app] || W24.appDefaults[app]), [key]: value }
    };
    save({ ...settings, appOptions: nextApps }, message || `Updated ${W24.bundledAppLabels[app] || app}.`);
  }

  function toggleSiteCustom(wantCustom) {
    if (!activeHost || !activeSupported) return;
    const siteState = currentSiteState();
    const prev = settings.siteRules[activeHost] || {};

    if (wantCustom) {
      const seeded = W24.hasThemeFields(prev)
        ? { ...prev, custom: true }
        : { ...prev, ...W24.extractTheme(siteState ? siteState.effective : settings), custom: true };
      const msg = W24.hasThemeFields(prev)
        ? `Restored remembered custom theme for ${activeHost}.`
        : `Custom theme enabled for ${activeHost}.`;
      activePanel = 'site';
      updateSiteRule(seeded, msg);
      switchPanel('site');
    } else {
      activePanel = 'general';
      updateSiteRule({ custom: false }, `${activeHost} now uses General Websites theme.`);
      switchPanel('general');
    }
  }

  function applyThemePatch(scope, patch, message) {
    if (scope === 'general') {
      save({ ...settings, ...patch }, message || 'Saved General Websites theme.');
      return;
    }
    if (!activeHost) return;
    const prev = settings.siteRules[activeHost] || {};
    const base = W24.hasThemeFields(prev)
      ? prev
      : { ...prev, ...W24.extractTheme(currentSiteState()?.effective || settings) };
    updateSiteRule({ ...base, ...patch, custom: true }, message || `Saved custom theme for ${activeHost}.`);
  }

  function wireEditor(ed) {
    const scope = ed.scope;

    for (const btn of ed.swatches) {
      btn.addEventListener('click', () => {
        const chosen = btn.dataset.swatch;
        applyThemePatch(scope, { accent: chosen }, scope === 'site'
          ? `Remembered ${chosen} accent for ${activeHost}.`
          : `General accent set to ${chosen}.`);
      });
    }

    ed.fields.accent.addEventListener('change', () => {
      const val = ed.fields.accent.value;
      const chosen = val === 'custom' ? ed.colors.accent.value : val;
      applyThemePatch(scope, { accent: chosen }, scope === 'site'
        ? `Remembered ${chosen} accent for ${activeHost}.`
        : `General accent set to ${chosen}.`);
    });
    ed.colors.accent.addEventListener('input', () => {
      const chosen = ed.colors.accent.value;
      applyThemePatch(scope, { accent: chosen }, scope === 'site'
        ? `Remembered ${chosen} accent for ${activeHost}.`
        : `General accent set to ${chosen}.`);
    });

    ed.fields.style.addEventListener('change', () => {
      applyThemePatch(scope, { style: ed.fields.style.value });
    });
    ed.fields.mode.addEventListener('change', () => {
      applyThemePatch(scope, { mode: ed.fields.mode.value });
    });

    ed.fields.fontPreset.addEventListener('change', () => {
      const preset = ed.fields.fontPreset.value;
      applyThemePatch(scope, { fontPreset: preset }, preset === 'custom'
        ? 'Type your custom font name below.'
        : `Font set to ${preset}.`);
    });
    ed.fields.customFont.addEventListener('input', () => {
      applyThemePatch(scope, { fontPreset: 'custom', customFont: ed.fields.customFont.value }, 'Custom font updated.');
    });

    ed.fields.lightColor.addEventListener('change', () => {
      const val = ed.fields.lightColor.value;
      applyThemePatch(scope, { lightColor: val === 'custom' ? ed.colors.lightColor.value : val });
    });
    ed.colors.lightColor.addEventListener('input', () => {
      applyThemePatch(scope, { lightColor: ed.colors.lightColor.value });
    });

    for (const flag of boolKeys) {
      ed.fields[flag].addEventListener('change', () => {
        applyThemePatch(scope, { [flag]: ed.fields[flag].checked });
      });
    }

    // 1-unit precision sliders + synced exact numeric inputs
    for (const key of rangeKeys) {
      const slider = ed.fields[key];
      const num = ed.nums[key];
      slider.addEventListener('input', () => {
        const v = Number(slider.value);
        if (num) num.value = String(v);
        applyThemePatch(scope, { [key]: v });
      });
      if (num) {
        num.addEventListener('input', () => {
          if (num.value === '' || num.value === '-') return;
          const raw = Number(num.value);
          if (!Number.isFinite(raw)) return;
          const spec = W24.ranges[key];
          if (raw >= spec.min && raw <= spec.max) {
            const rounded = Math.round(raw);
            slider.value = String(rounded);
            applyThemePatch(scope, { [key]: rounded });
          }
        });
        num.addEventListener('change', () => {
          const spec = W24.ranges[key];
          const fallback = Number(slider.value);
          const clamped = Number.isFinite(Number(num.value))
            ? Math.max(spec.min, Math.min(spec.max, Math.round(Number(num.value))))
            : fallback;
          num.value = String(clamped);
          slider.value = String(clamped);
          applyThemePatch(scope, { [key]: clamped });
        });
      }
    }
  }

  function wireBundledAppEvents() {
    $('siteEngine').addEventListener('change', () => {
      const engine = $('siteEngine').value;
      updateSiteRule({ engine: engine === 'bundled' ? null : 'universal' }, engine === 'bundled'
        ? `Switched ${activeHost} to built-in dedicated theme.`
        : `Switched ${activeHost} to universal engine.`);
    });

    $('app-discord-horizontal').addEventListener('change', () => updateAppOption('discord', 'horizontal', $('app-discord-horizontal').checked));
    $('app-discord-labels').addEventListener('change', () => updateAppOption('discord', 'labels', $('app-discord-labels').checked));
    $('app-discord-glow').addEventListener('change', () => updateAppOption('discord', 'glow', $('app-discord-glow').checked));
    $('app-gmail-darkMail').addEventListener('change', () => updateAppOption('gmail', 'darkMail', $('app-gmail-darkMail').checked));
    $('app-keep-titles').addEventListener('change', () => updateAppOption('keep', 'titles', $('app-keep-titles').checked));
    $('app-spotify-transparentCards').addEventListener('change', () => updateAppOption('spotify', 'transparentCards', $('app-spotify-transparentCards').checked));
    $('app-spotify-transparentHeaders').addEventListener('change', () => updateAppOption('spotify', 'transparentHeaders', $('app-spotify-transparentHeaders').checked));
    $('app-spotify-bannerPhotos').addEventListener('change', () => updateAppOption('spotify', 'bannerPhotos', $('app-spotify-bannerPhotos').checked));
    $('app-spotify-cardBorders').addEventListener('change', () => updateAppOption('spotify', 'cardBorders', $('app-spotify-cardBorders').checked));
    $('app-spotify-sectionBorders').addEventListener('change', () => updateAppOption('spotify', 'sectionBorders', $('app-spotify-sectionBorders').checked));
    $('app-spotify-panelBorders').addEventListener('change', () => updateAppOption('spotify', 'panelBorders', $('app-spotify-panelBorders').checked));
    $('app-spotify-panelLabels').addEventListener('change', () => updateAppOption('spotify', 'panelLabels', $('app-spotify-panelLabels').checked));
    $('app-spotify-borderHover').addEventListener('change', () => updateAppOption('spotify', 'borderHover', $('app-spotify-borderHover').checked));
    $('app-spotify-glow').addEventListener('change', () => updateAppOption('spotify', 'glow', $('app-spotify-glow').checked));
    $('app-ytmusic-shelfLegends').addEventListener('change', () => updateAppOption('ytmusic', 'shelfLegends', $('app-ytmusic-shelfLegends').checked));
    $('app-ytmusic-glow').addEventListener('change', () => updateAppOption('ytmusic', 'glow', $('app-ytmusic-glow').checked));
    $('app-ytmusic-mediaFill').addEventListener('change', () => updateAppOption('ytmusic', 'mediaFill', $('app-ytmusic-mediaFill').checked));
    $('app-ytmusic-mediaHideDelay').addEventListener('change', () => {
      const v = Math.max(1, Math.min(6, Math.round(Number($('app-ytmusic-mediaHideDelay').value) || 2)));
      $('app-ytmusic-mediaHideDelay').value = String(v);
      updateAppOption('ytmusic', 'mediaHideDelay', v);
    });
    $('app-ytmusic-toggleMedia').addEventListener('click', async () => {
      if (!activeTab) return;
      try {
        const res = await chrome.tabs.sendMessage(activeTab.id, { action: 'm24-toggle-media' });
        setStatus((res && res.message) || 'Toggled YT Music media view.');
      } catch {
        setStatus('Refresh the YouTube Music tab once to use Media-Only view.');
      }
    });
  }

  function wireEvents() {
    $('tabGeneral').addEventListener('click', () => switchPanel('general'));
    $('tabSite').addEventListener('click', () => switchPanel('site'));

    $('enabled').addEventListener('change', () => {
      save({ ...settings, enabled: $('enabled').checked }, $('enabled').checked ? 'Extension enabled.' : 'Extension paused everywhere.');
    });

    $('autoVaryAccent').addEventListener('change', () => {
      const on = $('autoVaryAccent').checked;
      save({ ...settings, autoVaryAccent: on }, on
        ? 'Uncustomized websites now auto-vary accents per domain.'
        : 'Uncustomized websites now share the General accent.');
    });

    $('useBundledThemes').addEventListener('change', () => {
      const on = $('useBundledThemes').checked;
      save({ ...settings, useBundledThemes: on }, on
        ? 'Built-in Discord, Gmail, Keep, Spotify & YT Music themes enabled.'
        : 'Built-in dedicated themes disabled (using universal engine).');
    });

    $('siteProfiles').addEventListener('change', () => {
      save({ ...settings, siteProfiles: $('siteProfiles').checked });
    });
    $('autoYield').addEventListener('change', () => {
      save({ ...settings, autoYield: $('autoYield').checked });
    });

    $('siteEnabled').addEventListener('change', () => {
      const want = $('siteEnabled').checked;
      const isDed = W24.isDedicatedHost(activeHost);
      if (want && !isDed) {
        updateSiteRule({ enabled: null }, `Enabled on ${activeHost}.`);
      } else {
        updateSiteRule({ enabled: want }, `${want ? 'Enabled' : 'Paused'} on ${activeHost}.`);
      }
    });

    $('siteCustom').addEventListener('change', () => {
      toggleSiteCustom($('siteCustom').checked);
    });
    $('siteEnableCustomBtn').addEventListener('click', () => {
      toggleSiteCustom(true);
    });
    $('siteGoGeneralBtn').addEventListener('click', () => {
      switchPanel('general');
    });

    $('siteCopyGeneral').addEventListener('click', () => {
      if (!activeHost) return;
      const prev = settings.siteRules[activeHost] || {};
      const copied = {
        ...(typeof prev.enabled === 'boolean' ? { enabled: prev.enabled } : {}),
        ...(prev.engine ? { engine: prev.engine } : {}),
        ...W24.extractTheme(settings),
        custom: true
      };
      updateSiteRule(copied, `Copied General Websites theme into ${activeHost}.`);
    });

    $('siteForget').addEventListener('click', () => {
      if (!activeHost) return;
      const prev = settings.siteRules[activeHost];
      const nextRules = { ...settings.siteRules };
      const kept = {};
      if (prev && typeof prev.enabled === 'boolean') kept.enabled = prev.enabled;
      if (prev && prev.engine) kept.engine = prev.engine;
      if (Object.keys(kept).length) nextRules[activeHost] = kept;
      else delete nextRules[activeHost];
      activePanel = 'general';
      save({ ...settings, siteRules: nextRules }, `Forgot custom theme for ${activeHost}.`);
      switchPanel('general');
    });

    const openNewTab = () => {
      if (chrome.tabs && typeof chrome.tabs.create === 'function') {
        const url = chrome.runtime.getURL('newtab/newtab.html#settings');
        chrome.tabs.create({ url }).catch(() => {});
      }
    };
    const syncNewTab = async () => {
      try {
        const stored = await chrome.storage.local.get('settings');
        const nt = stored && stored.settings && typeof stored.settings === 'object' ? { ...stored.settings } : {};
        const acc = settings.accent;
        const accHex = W24.hex(acc);
        const colors = nt.colors && typeof nt.colors === 'object' ? { ...nt.colors } : {};
        colors.accent1 = accHex;
        colors.accent2 = accHex;
        nt.colors = colors;
        nt.flavor = W24.accents.includes(acc) ? 'shadow-' + acc : 'custom';
        nt.version ??= 3;
        await chrome.storage.local.set({ settings: nt });
        setStatus(`Synced New Tab accent to ${acc}.`);
      } catch {
        setStatus('Could not sync New Tab accent.');
      }
    };

    $('openNewTabSettings').addEventListener('click', openNewTab);
    $('syncNewTabAccent').addEventListener('click', syncNewTab);
    $('siteOpenNewTabBtn').addEventListener('click', openNewTab);
    $('siteSyncNewTabBtn').addEventListener('click', syncNewTab);

    $('clearAllRules').addEventListener('click', () => {
      save({ ...settings, siteRules: {} }, 'Cleared all remembered site themes.');
    });

    $('resetAll').addEventListener('click', () => {
      save(W24.defaults, 'Restored all General & site defaults.');
    });

    $('diagnose').addEventListener('click', async () => {
      const out = $('diagOut');
      if (!activeTab || !activeSupported) {
        out.hidden = false;
        out.textContent = 'Current tab is not an HTTP(S) page.';
        return;
      }
      try {
        const info = await chrome.tabs.sendMessage(activeTab.id, { type: 'w24-diagnose' });
        if (!info) throw new Error('no response');
        const siteState = currentSiteState();
        const lines = [
          `host: ${info.host} (${siteState && siteState.customActive ? 'custom site theme' : 'general theme'})`,
          `engine: ${info.bundledApp ? 'built-in ' + info.bundledApp : 'universal'}`,
          `active: ${info.active} (${info.style || '-'} / ${info.mode || '-'})`,
          `accent: ${info.accent || '-'}`,
          `font: ${info.font || '-'}`,
          `marked: ${info.markedElements} | frames: ${info.framedPanels}`,
          `icon-fonts protected: ${info.iconFontsProtected}`,
          `shadow roots: ${info.shadowRoots}`,
          `external siblings: ${info.siblingsDetected.length ? info.siblingsDetected.join(', ') : 'none'}`
        ];
        out.hidden = false;
        out.textContent = lines.join('\n');
        setStatus('Diagnostics collected (no page content read).');
      } catch {
        out.hidden = false;
        out.textContent = 'Content script not reachable. Refresh the tab once after installing or reloading.';
      }
    });

    wireEditor(generalEditor);
    wireEditor(siteEditor);
    wireBundledAppEvents();
  }

  async function init() {
    try {
      const [tabs, stored] = await Promise.all([
        chrome.tabs.query({ active: true, currentWindow: true }).catch(() => []),
        chrome.storage.local.get(W24.key)
      ]);
      settings = W24.normalize(stored[W24.key]);
      activeTab = tabs[0] || null;
      if (activeTab && typeof activeTab.url === 'string') {
        try {
          const parsed = new URL(activeTab.url);
          activeIsNewTab = (parsed.protocol === 'chrome-extension:' && parsed.pathname.endsWith('/newtab/newtab.html')) ||
            activeTab.url === 'chrome://newtab/' || activeTab.url === 'edge://newtab/';
          activeSupported = (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
            !['chromewebstore.google.com', 'microsoftedge.microsoft.com'].includes(parsed.hostname);
          activeHost = W24.normalizeHost(parsed.hostname) || parsed.protocol.replace(':', '');
        } catch {
          activeSupported = false;
        }
      }
      if (activeTab && activeSupported) {
        try {
          const info = await chrome.tabs.sendMessage(activeTab.id, { type: 'w24-diagnose' });
          if (info && Array.isArray(info.siblingsDetected) && info.siblingsDetected.length > 0) {
            activeHasSibling = true;
          }
        } catch {
          // Tab may need refresh; harmless.
        }
      }
      const initialSite = currentSiteState();
      if (activeTab && initialSite && initialSite.bundledApp === 'ytmusic' && chrome.tabs && typeof chrome.tabs.connect === 'function') {
        try {
          const port = chrome.tabs.connect(activeTab.id, { name: 'm24-popup' });
          port.onDisconnect.addListener(() => void chrome.runtime.lastError);
        } catch {
          // Harmless when tab needs refresh.
        }
      }
      activePanel = initialSite && (initialSite.customActive || initialSite.useBundled) ? 'site' : 'general';
      render();
      switchPanel(activePanel);
      wireEvents();
    } catch {
      setStatus('Could not read preferences. Reopen the popup and try again.');
    }
  }

  init();
})();
