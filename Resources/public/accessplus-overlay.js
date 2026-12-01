/*
 * AccessPlus
 *
 * Package: vtinnovations/accessplus
 * Copyright: V&T Innovations Team
 * Licence: LGPL-3.0-or-later
 * Website: https://www.v-t.one
 */

/*
 * vtinnovations/accessplus — comfort overlay widget (full feature set).
 *
 * Self-contained, no external resources, no inline handlers (CSP-safe), no
 * tokens, no tracking. Preferences live in localStorage only. Enabled features +
 * accent colour + position come from the mount point's data-* attributes.
 * Keyboard/ARIA-correct. Controls update in place (no rebuild → no scroll jump).
 *
 * COMFORT/display layer — never a substitute for an accessible site.
 */
(function () {
  'use strict';

  var HTML = document.documentElement;
  var KEY = 'accessplus_prefs';
  var prefs = {};
  var enabled = [];
  var root, panel, dyn, dynSheet, mag, guide, hovered, ttsUtterance;

  var LABELS = {
    profile_epilepsy: 'Epilepsie-sicherer Modus', profile_lowvision: 'Sehbehinderten-Modus', profile_adhd: 'ADHS-freundlicher Modus',
    contentscale: 'Inhaltliche Skalierung', fontsize: 'Schriftgröße', lineheight: 'Zeilenhöhe', letterspacing: 'Buchstabenabstand',
    readablefont: 'Lesbare Schriftart', dyslexiafont: 'Legasthenie-Schrift', highlighttitles: 'Titel hervorheben',
    highlightlinks: 'Links hervorheben', bionic: 'Kognitives Lesen', linknav: 'Link-Navigator',
    darkcontrast: 'Dunkler Kontrast', lightcontrast: 'Heller Kontrast', highcontrast: 'Hoher Kontrast', monochrome: 'Einfarbig',
    stopanim: 'Animationen stoppen', mutesound: 'Töne stummschalten', bigcursor: 'Großer Cursor', hideimages: 'Bilder ausblenden',
    readingguide: 'Lesehilfe', tts: 'Vorlesen', focushighlight: 'Fokus hervorheben', hoverhighlight: 'Hover hervorheben',
    textalign: 'Textausrichtung', color_text: 'Textfarbe', color_title: 'Titelfarbe', color_link: 'Linkfarbe', color_bg: 'Hintergrundfarbe'
  };
  // [default title, feature ids, group key]. The group key maps onto the localized
  // titles delivered via data-i18n; the default title is the fallback.
  var GROUPS = [
    ['Modi', ['profile_epilepsy', 'profile_lowvision', 'profile_adhd'], 'profiles'],
    ['Lesen', ['contentscale', 'fontsize', 'lineheight', 'letterspacing', 'readablefont', 'dyslexiafont', 'highlighttitles', 'highlightlinks', 'bionic', 'linknav'], 'reading'],
    ['Orientierung', ['darkcontrast', 'lightcontrast', 'highcontrast', 'monochrome', 'stopanim', 'mutesound', 'bigcursor', 'hideimages', 'readingguide', 'tts', 'focushighlight', 'hoverhighlight', 'textalign'], 'orientation'],
    ['Farben', ['color_text', 'color_title', 'color_link', 'color_bg'], 'colors']
  ];
  // Widget UI strings. German defaults; overridden per page language by the
  // data-i18n payload (see applyI18n / OverlayInjectionListener).
  var UI = {
    title: 'Anzeige-Einstellungen',
    note: 'Komfort-Optionen für die Darstellung. Kein Ersatz für barrierefreie Inhalte.',
    close: 'Schließen', reset: 'Alles zurücksetzen', standard: 'Standard',
    step_dec: '%s verringern', step_inc: '%s erhöhen', linknav_placeholder: 'Link wählen …',
    align_left: 'Links', align_center: 'Mitte', align_right: 'Rechts',
    tts_hint: 'Markieren Sie Text oder klicken Sie ein Element an, um es vorlesen zu lassen.',
    mute_hint: 'Medien werden stummgeschaltet.'
  };
  var CLASSMAP = {
    readablefont: 'accessplus-readfont', dyslexiafont: 'accessplus-dysfont', highlighttitles: 'accessplus-hltitles',
    highlightlinks: 'accessplus-hllinks', highcontrast: 'accessplus-highcontrast', darkcontrast: 'accessplus-dark',
    lightcontrast: 'accessplus-light', monochrome: 'accessplus-mono', stopanim: 'accessplus-stopanim',
    hideimages: 'accessplus-hideimg', bigcursor: 'accessplus-bigcursor', focushighlight: 'accessplus-focus', hoverhighlight: 'accessplus-hoverhighlight'
  };
  var STEPPERS = { contentscale: [-3, 8], fontsize: [-3, 8], lineheight: [0, 6], letterspacing: [0, 6] };
  var PALETTE = ['#7b0000', '#e60000', '#26c6da', '#ff9800', '#ffeb3b', '#808000', '#1b8a1b', '#7b1fa2', '#ff1aff', '#00e676', '#00838f', '#1565c0', '#0d1b6b', '#000000', '#ffffff'];
  var PROFILES = {
    profile_epilepsy: { monochrome: true, stopanim: true },
    profile_lowvision: { fontsize: 2, highcontrast: true, readablefont: true, bigcursor: true },
    profile_adhd: { readingguide: true, stopanim: true }
  };
  /* Which modes the visitor switched on. Tracked explicitly, because it cannot be
     inferred from the settings a mode applies: two modes may set the SAME setting
     (epilepsy and ADHD both set `stopanim`), so removing it when one is switched
     off would drop the other too, and restoring it would revive the other. Kept
     inside `prefs` so save/load and "reset all" cover it with no extra plumbing. */
  var MODE_KEY = '_modes';
  var POS = ['bottomright', 'bottomleft', 'topright', 'topleft', 'middleright', 'middleleft'];
  // Mutually exclusive contrast modes — turning one on switches the others off.
  var CONTRAST_MODES = ['darkcontrast', 'lightcontrast', 'highcontrast'];
  // Same for the two typefaces: only one font can win, so only one may be switched on.
  var FONT_MODES = ['readablefont', 'dyslexiafont'];
  var EXCLUSIVE = [CONTRAST_MODES, FONT_MODES];

  // init() is started at the very end of this file — see there.

  function init() {
    if (document.getElementById('accessplus-overlay-btn')) { return; }
    root = document.getElementById('accessplus-overlay-root');
    if (!root) { root = document.createElement('div'); root.id = 'accessplus-overlay-root'; }
    // Re-parent to <html> (outside <body>). If a theme ancestor has transform/
    // filter/perspective, position:fixed would otherwise anchor to that element
    // instead of the viewport — making the widget float mid-page.
    if (root.parentNode !== document.documentElement) { document.documentElement.appendChild(root); }
    enabled = (root.getAttribute('data-features') || '').split(',').filter(Boolean);
    if (!enabled.length) { enabled = Object.keys(LABELS); }
    var color = root.getAttribute('data-color');
    if (/^#[0-9a-f]{3,6}$/i.test(color || '')) { root.style.setProperty('--accessplus-accent', color); }
    var pos = root.getAttribute('data-position') || 'bottomright';
    root.classList.add('pos-' + (POS.indexOf(pos) !== -1 ? pos : 'bottomright'));
    applyI18n(root.getAttribute('data-i18n'));
    /* A <style> element filled from script counts as an INLINE style block: on a site
       whose Content-Security-Policy omits 'unsafe-inline' the browser drops it without
       an error, and every option built in buildDyn() (background, text/title/link
       colour, line height, letter spacing) silently stops working. A constructable
       stylesheet is CSSOM rather than an inline block, so CSP allows it. Browsers
       without support keep the original <style> element. */
    if (typeof CSSStyleSheet === 'function'
      && typeof CSSStyleSheet.prototype.replaceSync === 'function'
      && 'adoptedStyleSheets' in Document.prototype) {
      try {
        dynSheet = new CSSStyleSheet();
        document.adoptedStyleSheets = document.adoptedStyleSheets.concat([dynSheet]);
      } catch (e) { dynSheet = null; }
    }
    if (!dynSheet) {
      dyn = document.createElement('style'); dyn.id = 'accessplus-dyn'; document.head.appendChild(dyn);
    }
    prefs = load();
    migrateModes();
    applyAll();
    buildWidget();
    wireRuntime();
  }

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) { /* ignore */ } }
  function on(id) { return enabled.indexOf(id) !== -1; }
  function ishex(v) { return /^#[0-9a-f]{3,6}$/i.test(v); }

  function applyAll() {
    motionBegin();
    try { applyAllInner(); } finally { motionEnd(); }
  }

  function applyAllInner() {
    // Safety net: never more than one of a mutually exclusive group active at once.
    EXCLUSIVE.forEach(function (group) {
      var on = group.filter(function (m) { return prefs[m]; });
      if (on.length > 1) { on.slice(0, -1).forEach(function (m) { delete prefs[m]; }); }
    });
    if (!prefs.hoverhighlight && hovered) { hovered.classList.remove('accessplus-hovered'); hovered = null; }

    Object.keys(CLASSMAP).forEach(function (id) { HTML.classList.toggle(CLASSMAP[id], !!prefs[id]); });
    markBackgroundImages(!!prefs.highcontrast || !!prefs.lightcontrast);
    HTML.classList.remove('accessplus-align-left', 'accessplus-align-center', 'accessplus-align-right');
    if (prefs.textalign) { HTML.classList.add('accessplus-align-' + prefs.textalign); }
    HTML.style.fontSize = prefs.fontsize ? (100 + prefs.fontsize * 10) + '%' : '';
    try { document.body.style.zoom = prefs.contentscale ? String(1 + prefs.contentscale * 0.1) : ''; } catch (e) { /* ignore */ }
    buildDyn();
    applyMedia();
    applyMotion(!!prefs.stopanim);
    applyBionic(!!prefs.bionic);
    stopTtsIfOff();
    if (mag && !prefs.magnifier) { mag.style.display = 'none'; }
    if (guide) {
      if (prefs.readingguide) { guide.style.display = 'block'; if (!guide.style.top) { guide.style.top = '45vh'; } }
      else { guide.style.display = 'none'; }
    }
  }

  /* The high and light contrast modes force a background colour onto every element,
     which would wipe out background images. The stylesheet exempts inline ones on its
     own; this marks the elements whose image comes from a stylesheet rule, which a
     selector cannot match. Only walks the DOM while one of those modes is on, and the
     widget lives outside <body> so it is never touched. */
  function markBackgroundImages(active) {
    var marked = document.querySelectorAll('.accessplus-has-bg');
    for (var m = 0; m < marked.length; m++) { marked[m].classList.remove('accessplus-has-bg'); }
    if (!active || !document.body) { return; }
    var all = document.body.getElementsByTagName('*');
    for (var i = 0; i < all.length; i++) {
      var bg;
      try { bg = getComputedStyle(all[i]).backgroundImage; } catch (e) { continue; }
      if (bg && bg !== 'none' && bg.indexOf('url(') !== -1) {
        all[i].classList.add('accessplus-has-bg');
        /* Its ancestors too. They are usually transparent wrappers (slider slots and
           the like); giving them an opaque colour would paint straight over the image
           sitting inside them. Stops at <body>, which still gets the mode's colour. */
        for (var p = all[i].parentElement; p && p !== document.body; p = p.parentElement) {
          p.classList.add('accessplus-has-bg');
        }
      }
    }
  }

  /* A chosen background colour has to reach the surface the visitor actually sees.
     Many themes wrap the whole page in an opaque element (bender: #contentwrapper and
     #container), so recolouring html/body alone is applied but never visible. Every
     element painting its own solid colour is recoloured as well; anything showing a
     background image is skipped, so pictures survive. */
  function markBackgroundSurfaces(active) {
    var marked = document.querySelectorAll('.accessplus-bg-surface');
    for (var m = 0; m < marked.length; m++) { marked[m].classList.remove('accessplus-bg-surface'); }
    if (!active || !document.body) { return; }
    var all = document.body.getElementsByTagName('*');
    for (var i = 0; i < all.length; i++) {
      var cs;
      try { cs = getComputedStyle(all[i]); } catch (e) { continue; }
      if (cs.backgroundImage && cs.backgroundImage !== 'none') { continue; }
      var bg = cs.backgroundColor;
      var compact = String(bg).split(' ').join('');
      if (!bg || bg === 'transparent' || compact.slice(-3) === ',0)') { continue; }
      all[i].classList.add('accessplus-bg-surface');
    }
  }

  function buildDyn() {
    // Must happen here, not in applyAll(): the colour swatches call buildDyn()
    // directly, so this is the one place every route passes through.
    motionBegin();
    try { markBackgroundSurfaces(ishex(prefs.color_bg)); } finally { motionEnd(); }
    var c = '';
    if (prefs.lineheight) { c += 'body,p,li,td,dd,blockquote{line-height:' + (1.4 + prefs.lineheight * 0.35).toFixed(2) + ' !important;}'; }
    if (prefs.letterspacing) { c += 'body,p,li,td,a,span{letter-spacing:' + (prefs.letterspacing * 0.06).toFixed(2) + 'em !important;}'; }
    if (ishex(prefs.color_text)) { c += 'body,p,li,span,td{color:' + prefs.color_text + ' !important;}'; }
    /* Themes often colour headings and button links through a class with !important
       (e.g. `.cta-title{color:… !important}`), which beats a bare `h3`/`a` rule. The
       second selector adds an ID-level weight via :not(#…) so the chosen colour wins
       over class-based theme rules; it is scoped to body, so the widget is untouched. */
    if (ishex(prefs.color_title)) {
      c += 'h1,h2,h3,h4,h5,h6{color:' + prefs.color_title + ' !important;}';
      c += 'body h1:not(#accessplus-overlay-root),body h2:not(#accessplus-overlay-root),body h3:not(#accessplus-overlay-root),'
        + 'body h4:not(#accessplus-overlay-root),body h5:not(#accessplus-overlay-root),body h6:not(#accessplus-overlay-root)'
        + '{color:' + prefs.color_title + ' !important;}';
    }
    if (ishex(prefs.color_link)) {
      c += 'a{color:' + prefs.color_link + ' !important;}';
      c += 'body a:not(#accessplus-overlay-root){color:' + prefs.color_link + ' !important;}';
    }
    if (ishex(prefs.color_bg)) {
      c += 'html,body{background-color:' + prefs.color_bg + ' !important;}';
      c += '.accessplus-bg-surface{background-color:' + prefs.color_bg + ' !important;}';
    }
    if (dynSheet) { try { dynSheet.replaceSync(c); } catch (e) { /* ignore */ } }
    else if (dyn) { dyn.textContent = c; }
  }

  function applyMedia() {
    var media = document.querySelectorAll('audio,video');
    for (var i = 0; i < media.length; i++) {
      setNativeMute(media[i], !!prefs.mutesound);
      if (prefs.stopanim) { try { media[i].pause(); media[i].autoplay = false; } catch (e3) { /* ignore */ } }
    }
    var frames = document.querySelectorAll('iframe');
    for (var f = 0; f < frames.length; f++) { setFrameMute(frames[f], !!prefs.mutesound); }
  }

  /* ── Mute sounds ─────────────────────────────────────────────────
     Covers native <audio>/<video> (also inside same-origin iframes) and the
     common cross-origin video players (YouTube, Vimeo) through their official
     postMessage APIs. Media and players added later (lazy embeds, click-to-play
     players that create the iframe on demand) are caught by a MutationObserver
     and a capturing 'play' listener. Only what this widget muted is unmuted
     again, so a site's own muted autoplay/background video keeps its state. */
  var mutedByUs = (typeof WeakSet === 'function') ? new WeakSet() : null;
  function markMuted(m, v) {
    if (mutedByUs) { if (v) { mutedByUs.add(m); } else { mutedByUs['delete'](m); } }
    else { m._accessplusMuted = v; }
  }
  function wasMutedByUs(m) { return mutedByUs ? mutedByUs.has(m) : !!m._accessplusMuted; }

  function setNativeMute(m, want) {
    try {
      if (want) { if (!m.muted) { m.muted = true; markMuted(m, true); } }
      else if (wasMutedByUs(m)) { m.muted = false; markMuted(m, false); }
    } catch (e) { /* ignore */ }
  }

  function playerKind(src) {
    var u;
    try { u = new URL(src, location.href); } catch (e) { return null; }
    var h = u.hostname.replace(/^www\./, '').replace(/^m\./, '');
    if ((h === 'youtube.com' || h === 'youtube-nocookie.com') && u.pathname.indexOf('/embed/') === 0) { return { type: 'youtube', url: u }; }
    if (h === 'player.vimeo.com' && u.pathname.indexOf('/video/') === 0) { return { type: 'vimeo', url: u }; }
    return null;
  }

  function postToFrame(fr, msg, origin) {
    try { if (fr.contentWindow) { fr.contentWindow.postMessage(msg, origin); } } catch (e) { /* ignore */ }
  }

  /* Players accept commands only once they are ready, so each command is sent
     right away, again on 'load', and a few times after that. A later toggle
     cancels the pending retries of an earlier one. */
  function sendPlayerCommand(fr, kind, mute) {
    var origin = kind.url.origin;
    var send = function () {
      if (kind.type === 'youtube') {
        postToFrame(fr, JSON.stringify({ event: 'command', func: mute ? 'mute' : 'unMute', args: [] }), origin);
      } else {
        // setMuted keeps the visitor's volume, so unmuting restores it exactly.
        postToFrame(fr, JSON.stringify({ method: 'setMuted', value: mute }), origin);
      }
    };
    (fr._accessplusTimers || []).forEach(clearTimeout);
    fr._accessplusTimers = [250, 1000, 2500, 5000].map(function (ms) { return setTimeout(send, ms); });
    send();
    if (!fr._accessplusLoadHook) {
      fr._accessplusLoadHook = true;
      fr.addEventListener('load', function () {
        var k = playerKind(fr.getAttribute('src') || '');
        if (k && (prefs.mutesound || fr._accessplusMutedPlayer)) { sendPlayerCommand(fr, k, !!prefs.mutesound); }
      });
    }
  }

  function setFrameMute(fr, want) {
    if (!fr || fr.closest('#accessplus-overlay-root')) { return; }
    // Same-origin frame: treat its native media like our own.
    var doc = null;
    try { doc = fr.contentDocument; } catch (e) { doc = null; }
    if (doc && doc.querySelectorAll) {
      var inner = doc.querySelectorAll('audio,video');
      for (var i = 0; i < inner.length; i++) { setNativeMute(inner[i], want); }
    }
    var src = fr.getAttribute('src') || '';
    var kind = src ? playerKind(src) : null;
    if (!kind) { return; }
    if (want) {
      // YouTube ignores postMessage commands unless the embed was created with
      // enablejsapi=1. Add it (and mute=1, so the reload starts silent) — this
      // reloads the player once; embeds that already have the API stay untouched.
      if (kind.type === 'youtube' && kind.url.searchParams.get('enablejsapi') !== '1') {
        kind.url.searchParams.set('enablejsapi', '1');
        kind.url.searchParams.set('mute', '1');
        fr.setAttribute('src', kind.url.toString());
      }
      fr._accessplusMutedPlayer = true;
      sendPlayerCommand(fr, kind, true);
    } else if (fr._accessplusMutedPlayer) {
      fr._accessplusMutedPlayer = false;
      sendPlayerCommand(fr, kind, false);
    }
  }

  function watchMedia() {
    // Media events do not bubble, but they do pass the capture phase.
    document.addEventListener('play', function (e) {
      var t = e.target;
      if (prefs.mutesound && t && (t.tagName === 'VIDEO' || t.tagName === 'AUDIO')) { setNativeMute(t, true); }
    }, true);
    if (typeof MutationObserver !== 'function') { return; }
    new MutationObserver(function (records) {
      if (!prefs.mutesound) { return; }
      for (var r = 0; r < records.length; r++) {
        var rec = records[r];
        if (rec.type === 'attributes') {
          if (rec.target.tagName === 'IFRAME') { setFrameMute(rec.target, true); }
          else { setNativeMute(rec.target, true); }
          continue;
        }
        for (var n = 0; n < rec.addedNodes.length; n++) {
          var node = rec.addedNodes[n];
          if (node.nodeType !== 1) { continue; }
          var list = (/^(IFRAME|VIDEO|AUDIO)$/.test(node.tagName)) ? [node] : [];
          if (node.querySelectorAll) { list = list.concat([].slice.call(node.querySelectorAll('iframe,video,audio'))); }
          list.forEach(function (m) {
            if (m.tagName === 'IFRAME') {
              setFrameMute(m, true);
              // Same-origin frames fill their document after insertion.
              m.addEventListener('load', function () { if (prefs.mutesound) { setFrameMute(m, true); } });
            } else { setNativeMute(m, true); }
          });
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  }

  /* Merge the localized strings from the data-i18n payload over the German
     defaults. Only values that are present win, so a missing key stays German and
     the widget keeps working if the payload is absent or malformed. */
  function applyI18n(raw) {
    if (!raw) { return; }
    var d;
    try { d = JSON.parse(raw); } catch (e) { return; }
    if (d && d.labels) { Object.keys(d.labels).forEach(function (k) { if (d.labels[k]) { LABELS[k] = d.labels[k]; } }); }
    if (d && d.groups) { GROUPS.forEach(function (g) { if (d.groups[g[2]]) { g[0] = d.groups[g[2]]; } }); }
    if (d && d.ui) { Object.keys(UI).forEach(function (k) { if (d.ui[k]) { UI[k] = d.ui[k]; } }); }
  }
  // Fill a "%s" placeholder in a stepper aria-label template with the control label.
  function fmtStep(tpl, id) { return String(tpl || '').replace('%s', LABELS[id]); }

  /* ── DOM helpers ─────────────────────────────────────────────── */
  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    if (attrs) { Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); }); }
    if (text != null) { n.textContent = text; }
    return n;
  }
  function toast(msg) {
    var t = document.getElementById('accessplus-toast') || el('div', { id: 'accessplus-toast', role: 'status' });
    t.textContent = msg; document.documentElement.appendChild(t);
    clearTimeout(t._to); t._to = setTimeout(function () { if (t.parentNode) { t.parentNode.removeChild(t); } }, 5000);
  }

  function buildWidget() {
    var btn = el('button', { id: 'accessplus-overlay-btn', 'class': 'accessplus-btn', type: 'button',
      'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-controls': 'accessplus-panel',
      'aria-label': UI.title, title: UI.title }, '⚙');

    panel = el('div', { 'class': 'accessplus-panel', id: 'accessplus-panel', role: 'dialog', 'aria-label': UI.title, hidden: 'hidden' });
    var head = el('div', { 'class': 'accessplus-panel-head' });
    head.appendChild(el('h2', null, UI.title));
    var close = el('button', { type: 'button', 'class': 'accessplus-panel-close', 'aria-label': UI.close }, '✕');
    close.addEventListener('click', function () { toggleOpen(btn); btn.focus(); });
    head.appendChild(close);
    panel.appendChild(head);
    panel.appendChild(el('p', { 'class': 'accessplus-note' }, UI.note));

    GROUPS.forEach(function (g) {
      var ids = g[1].filter(on);
      if (!ids.length) { return; }
      panel.appendChild(el('div', { 'class': 'accessplus-group' }, g[0]));
      ids.forEach(function (id) { panel.appendChild(control(id)); });
    });

    var reset = el('button', { 'class': 'accessplus-reset', type: 'button' }, UI.reset);
    reset.addEventListener('click', function () { prefs = {}; save(); applyAll(); refreshControls(); });
    panel.appendChild(reset);

    btn.addEventListener('click', function () { toggleOpen(btn); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { toggleOpen(btn); btn.focus(); }
    });

    root.appendChild(btn);
    root.appendChild(panel);
  }

  function toggleOpen(btn) {
    var open = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', open ? 'false' : 'true');
    if (open) { panel.setAttribute('hidden', 'hidden'); }
    else {
      // Re-append as the LAST child of <html>: if some other page widget also
      // claims the max z-index (2147483647), equal z-index ties break by DOM
      // order, so being last keeps us painted on top no matter what loaded
      // after us.
      document.documentElement.appendChild(root);
      resetPanelPosition();
      panel.removeAttribute('hidden');
      clampPanel();
      var f = panel.querySelector('button,select'); if (f) { f.focus(); }
    }
  }

  function resetPanelPosition() {
    panel.style.position = ''; panel.style.left = ''; panel.style.top = '';
    panel.style.right = ''; panel.style.bottom = ''; panel.style.transform = '';
    panel.style.maxWidth = ''; panel.style.maxHeight = '';
  }

  /* Safety net: after CSS lays the panel out near the toggle button (which
     depends on the configured position + the button's on-screen spot), pull it
     fully back on-screen if any edge would overflow the viewport. Runs on every
     open and on resize/rotation, so the panel never breaks — regardless of
     screen size, host page zoom, or which of the 6 position presets is set.
     Note: #accessplus-overlay-root is `position:fixed`, so it is ALWAYS the
     containing block for the panel — for the middle-left/middle-right presets
     it also carries a `transform` (for vertical centering), which per spec
     makes it the containing block even for a `position:fixed` descendant. So
     the clamped coordinates must stay in root-relative space (position:
     absolute), never viewport-relative position:fixed, or they'd be applied
     relative to the wrong origin on those two presets. */
  function clampPanel() {
    if (panel.hasAttribute('hidden')) { return; }
    var margin = 8;
    var vw = document.documentElement.clientWidth;
    var vh = document.documentElement.clientHeight;
    var r = panel.getBoundingClientRect();
    if (r.width > vw - margin * 2) { panel.style.maxWidth = (vw - margin * 2) + 'px'; r = panel.getBoundingClientRect(); }
    if (r.height > vh - margin * 2) { panel.style.maxHeight = (vh - margin * 2) + 'px'; r = panel.getBoundingClientRect(); }
    var left = r.left, top = r.top;
    if (left < margin) { left = margin; }
    else if (left + r.width > vw - margin) { left = Math.max(margin, vw - margin - r.width); }
    if (top < margin) { top = margin; }
    else if (top + r.height > vh - margin) { top = Math.max(margin, vh - margin - r.height); }
    if (left !== r.left || top !== r.top) {
      var rootRect = root.getBoundingClientRect();
      panel.style.position = 'absolute';
      panel.style.left = (left - rootRect.left) + 'px';
      panel.style.top = (top - rootRect.top) + 'px';
      panel.style.right = 'auto'; panel.style.bottom = 'auto'; panel.style.transform = 'none';
    }
  }

  /* Refresh all control states in place (no DOM rebuild → no scroll jump). */
  function refreshControls() {
    panel.querySelectorAll('.accessplus-switch[data-pref]').forEach(function (b) {
      b.setAttribute('aria-pressed', prefs[b.getAttribute('data-pref')] ? 'true' : 'false');
    });
    panel.querySelectorAll('.accessplus-switch[data-profile]').forEach(function (b) {
      b.setAttribute('aria-pressed', profileActive(b.getAttribute('data-profile')) ? 'true' : 'false');
    });
    panel.querySelectorAll('output[data-step]').forEach(function (o) { o.textContent = fmt(o.getAttribute('data-step')); });
    panel.querySelectorAll('button[data-align]').forEach(function (b) {
      b.setAttribute('aria-pressed', prefs.textalign === b.getAttribute('data-align') ? 'true' : 'false');
    });
  }

  /* ── Controls ────────────────────────────────────────────────── */
  function control(id) {
    if (id.indexOf('profile_') === 0) { return profileRow(id); }
    if (STEPPERS[id]) { return stepperRow(id); }
    if (id.indexOf('color_') === 0) { return colorRow(id); }
    if (id === 'textalign') { return alignRow(); }
    if (id === 'linknav') { return linkNavRow(); }
    return toggleRow(id);
  }
  function row(labelText) { var r = el('div', { 'class': 'accessplus-row' }); r.appendChild(el('span', null, labelText)); return r; }

  function toggleRow(id) {
    var r = row(LABELS[id]);
    var b = el('button', { type: 'button', 'class': 'accessplus-switch', 'data-pref': id, 'aria-pressed': prefs[id] ? 'true' : 'false', 'aria-label': LABELS[id] });
    b.addEventListener('click', function () {
      prefs[id] = !prefs[id];
      // Contrast modes and typefaces are mutually exclusive — clear the rest of the
      // group when one is switched on.
      if (prefs[id]) {
        EXCLUSIVE.forEach(function (group) {
          if (group.indexOf(id) === -1) { return; }
          group.forEach(function (m) { if (m !== id) { delete prefs[m]; } });
        });
      }
      save(); applyAll(); refreshControls();
      if (id === 'tts' && prefs[id]) { toast(UI.tts_hint); }
      if (id === 'mutesound' && prefs[id]) { toast(UI.mute_hint); }
    });
    r.appendChild(b);
    return r;
  }

  function profileRow(id) {
    var r = row(LABELS[id]);
    var b = el('button', { type: 'button', 'class': 'accessplus-switch', 'data-profile': id, 'aria-pressed': profileActive(id) ? 'true' : 'false', 'aria-label': LABELS[id] });
    b.addEventListener('click', function () {
      var nowOn = !profileActive(id);
      var active = activeModes();
      if (nowOn) {
        // Switching a mode on still applies its settings, exactly as before.
        Object.keys(PROFILES[id]).forEach(function (k) { prefs[k] = PROFILES[id][k]; });
        active[id] = true;
      } else {
        delete active[id];
        Object.keys(PROFILES[id]).forEach(function (k) {
          // Leave a setting another switched-on mode still needs, and leave one the
          // visitor has changed by hand — undo only what this mode itself applied.
          if (neededByActiveMode(k)) { return; }
          if (prefs[k] !== PROFILES[id][k]) { return; }
          delete prefs[k];
        });
      }
      prefs[MODE_KEY] = active;
      save(); applyAll(); refreshControls();
    });
    r.appendChild(b);
    return r;
  }
  function activeModes() { var a = prefs[MODE_KEY]; return (a && typeof a === 'object') ? a : {}; }
  function profileActive(id) { return activeModes()[id] === true; }

  /* Preferences saved by an earlier version carry no explicit state — derive it
     once, the old way, so a visitor's active modes survive the update. */
  function migrateModes() {
    if (prefs[MODE_KEY] && typeof prefs[MODE_KEY] === 'object') { return; }
    var a = {};
    Object.keys(PROFILES).forEach(function (id) {
      if (Object.keys(PROFILES[id]).every(function (k) { return prefs[k] === PROFILES[id][k]; })) { a[id] = true; }
    });
    prefs[MODE_KEY] = a;
  }

  /* Is `key` applied by a mode that is still switched on? Called after the mode
     being switched off was unmarked, so it never matches itself. */
  function neededByActiveMode(key) {
    var a = activeModes();
    return Object.keys(a).some(function (id) {
      return a[id] === true && Object.prototype.hasOwnProperty.call(PROFILES[id] || {}, key);
    });
  }

  function stepperRow(id) {
    var range = STEPPERS[id];
    var r = row(LABELS[id]);
    var grp = el('div', { 'class': 'accessplus-step' });
    var minus = el('button', { type: 'button', 'aria-label': fmtStep(UI.step_dec, id) }, '−');
    var out = el('output', { 'data-step': id }, fmt(id));
    var plus = el('button', { type: 'button', 'aria-label': fmtStep(UI.step_inc, id) }, '+');
    minus.addEventListener('click', function () { step(id, -1, range, out); });
    plus.addEventListener('click', function () { step(id, 1, range, out); });
    grp.appendChild(minus); grp.appendChild(out); grp.appendChild(plus);
    r.appendChild(grp);
    return r;
  }
  function step(id, d, range, out) {
    var v = (prefs[id] || 0) + d;
    v = Math.max(range[0], Math.min(range[1], v));
    if (v === 0) { delete prefs[id]; } else { prefs[id] = v; }
    save(); applyAll(); out.textContent = fmt(id);
  }
  function fmt(id) { var v = prefs[id] || 0; return v === 0 ? UI.standard : (v > 0 ? '+' + v : String(v)); }

  function alignRow() {
    var r = row(LABELS.textalign);
    var grp = el('div', { 'class': 'accessplus-align' });
    [['left', UI.align_left], ['center', UI.align_center], ['right', UI.align_right]].forEach(function (a) {
      var b = el('button', { type: 'button', 'data-align': a[0], 'aria-pressed': prefs.textalign === a[0] ? 'true' : 'false' }, a[1]);
      b.addEventListener('click', function () {
        prefs.textalign = prefs.textalign === a[0] ? '' : a[0];
        if (!prefs.textalign) { delete prefs.textalign; }
        save(); applyAll(); refreshControls();
      });
      grp.appendChild(b);
    });
    r.appendChild(grp);
    return r;
  }

  function colorRow(id) {
    var wrap = el('div');
    /* Styling goes through the CSSOM, never through a style="…" attribute: a style
       attribute is inline CSS, so a site whose Content-Security-Policy omits
       'unsafe-inline' drops it and every swatch renders in the same default grey —
       leaving no way to see or pick a colour. Setting the property from script is
       not covered by CSP and works everywhere. */
    var head = el('div', { 'class': 'accessplus-group' }, LABELS[id]);
    head.style.border = '0';
    head.style.color = '#333';
    head.style.fontWeight = '600';
    wrap.appendChild(head);
    var sw = el('div', { 'class': 'accessplus-swatches' });
    PALETTE.forEach(function (col) {
      var b = el('button', { type: 'button', 'class': 'accessplus-swatch', 'aria-label': LABELS[id] + ' ' + col, title: col });
      b.style.background = col;
      b.addEventListener('click', function () { prefs[id] = col; save(); buildDyn(); });
      sw.appendChild(b);
    });
    var clear = el('button', { type: 'button', 'class': 'accessplus-swatch accessplus-clear' }, UI.standard);
    clear.addEventListener('click', function () { delete prefs[id]; save(); buildDyn(); });
    sw.appendChild(clear);
    wrap.appendChild(sw);
    return wrap;
  }

  function linkNavRow() {
    var r = row(LABELS.linknav);
    var sel = el('select', { 'aria-label': LABELS.linknav });
    sel.appendChild(el('option', { value: '' }, UI.linknav_placeholder));
    var links = document.querySelectorAll('a[href]');
    var n = 0;
    for (var i = 0; i < links.length && n < 300; i++) {
      var a = links[i];
      var t = (a.textContent || '').trim();
      if (!t || a.closest('#accessplus-overlay-root') || !visible(a)) { continue; }
      a.setAttribute('data-accessplus-link', String(n));
      sel.appendChild(el('option', { value: String(n) }, t.substring(0, 60)));
      n++;
    }
    sel.addEventListener('change', function () {
      var target = document.querySelector('a[data-accessplus-link="' + sel.value + '"]');
      if (!target) { return; }
      target.scrollIntoView({ block: 'center' });
      target.focus();
      // Put the list back to its placeholder BEFORE following the link, so picking the
      // same entry again still fires a change event once we are back on the page.
      sel.selectedIndex = 0;
      // Follow it by clicking the element itself rather than assigning location: that
      // keeps whatever the site does with the link — target="_blank", download, an
      // in-page anchor, or its own click handler.
      target.click();
    });
    r.appendChild(sel);
    return r;
  }
  function visible(node) {
    if (!node.getClientRects().length) { return false; }
    var s = window.getComputedStyle(node);
    return s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0';
  }

  /* ── Runtime behaviours ──────────────────────────────────────── */
  function wireRuntime() {
    watchMedia();
    watchMotion();
    window.addEventListener('resize', clampPanel, { passive: true });
    window.addEventListener('orientationchange', function () { setTimeout(clampPanel, 100); });

    mag = el('div', { id: 'accessplus-magnifier' });
    guide = el('div', { id: 'accessplus-guide' });
    document.documentElement.appendChild(mag);
    document.documentElement.appendChild(guide);
    if (prefs.readingguide) { guide.style.display = 'block'; guide.style.top = '40vh'; }

    document.addEventListener('mousemove', function (e) {
      if (prefs.readingguide) { guide.style.display = 'block'; guide.style.top = (e.clientY - 20) + 'px'; }
      if (prefs.magnifier || prefs.hoverhighlight) {
        var t = document.elementFromPoint(e.clientX, e.clientY);
        if (prefs.hoverhighlight) {
          motionBegin();
          if (hovered && hovered !== t) { hovered.classList.remove('accessplus-hovered'); }
          if (t && !t.closest('#accessplus-overlay-root')) { t.classList.add('accessplus-hovered'); hovered = t; }
          motionEnd();
        }
        if (prefs.magnifier && t && !t.closest('#accessplus-overlay-root')) {
          var txt = (t.innerText || t.textContent || '').trim();
          if (txt) {
            mag.textContent = txt.substring(0, 200); mag.style.display = '';
            mag.style.left = Math.min(e.clientX + 16, window.innerWidth - 320) + 'px';
            mag.style.top = Math.min(e.clientY + 16, window.innerHeight - 80) + 'px';
          } else { mag.style.display = 'none'; }
        }
      } else if (mag.style.display !== 'none') { mag.style.display = 'none'; }
    }, { passive: true });

    document.addEventListener('click', function (e) {
      if (!prefs.tts || !window.speechSynthesis) { return; }
      var t = e.target;
      if (!t || t.closest('#accessplus-overlay-root')) { return; }
      var sel = (window.getSelection && window.getSelection().toString()) || '';
      var txt = (sel || t.innerText || t.textContent || '').trim();
      if (!txt) { return; }
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(txt.substring(0, 1200));
      u.lang = document.documentElement.lang || 'de';
      // Remember our own utterance; cancel() fires end/error on the previous one
      // asynchronously, so only clear the reference if it is still this one.
      ttsUtterance = u;
      u.onend = u.onerror = function () { if (ttsUtterance === u) { ttsUtterance = null; } };
      window.speechSynthesis.speak(u);
    }, true);
  }

  /* Stop read-aloud once the visitor switches it off — by its own switch or by
     "reset all" (both pass through applyAll). Only speech this widget started is
     cancelled, so a site's own use of speechSynthesis is never cut off when some
     other option is toggled. */
  function stopTtsIfOff() {
    if (prefs.tts || !ttsUtterance) { return; }
    ttsUtterance = null;
    try { if (window.speechSynthesis) { window.speechSynthesis.cancel(); } } catch (e) { /* ignore */ }
  }

  /* ── Stop animations (script-driven motion) ──────────────────────
     The stylesheet only reaches CSS animations/transitions. Motion driven from
     script is handled here, in three layers, all reversible:
       1. Web Animations (element.animate()): infinite ones are paused, finite
          ones jump to their end state — the same outcome the CSS rule gives.
       2. Common libraries, through their own APIs: GSAP (infinite tweens only),
          Swiper/Slick/Owl/Bootstrap/Flickity autoplay, Lottie,
          SVG SMIL and <marquee>. Only what was running is stopped, and only that
          is restarted when the option is switched off.
       3. Anything else (hand-written setInterval rotators, typewriters, tickers,
          auto sliders): a MutationObserver learns which elements change on their
          own, repeatedly, without the visitor doing anything. While the option is
          on, such a change is undone before it is painted (observer callbacks run
          before the next frame). Only text content and the style/class attributes
          are touched, never the node structure, so framework-managed DOM stays
          intact. Changes that follow the visitor's own input, one-off updates
          (AJAX, lazy loading, scroll reveals) and number-only changes (clocks,
          counters, countdowns) are never blocked. */
  var MOTION_WINDOW = 15000;   // auto-changes are remembered for this long (ms)
  var MOTION_REPEATS = 2;      // this many recent auto-changes mark an element as animating
  var INPUT_GRACE = 3000;      // changes this soon after visitor input count as user-driven
  var CONTROL_GRACE = 1000;    // …but for an animating element only this long (its own slide transition)
  var motionObs = null, motionDepth = 0, motionHist = null;
  var lastInput = 0, inputEl = null, hoverEl = null, hoverAt = 0;
  var motionOn = false, motionTimer = null, motionUndo = [], motionTouched = null;

  function now() { return Date.now(); }

  /* Wrap the overlay's own DOM writes: site changes queued before are handled
     first, the overlay's own records are then dropped, so they are never
     mistaken for site animation. Nested calls are counted. */
  function motionBegin() {
    if (motionObs && motionDepth === 0) { onMotionRecords(motionObs.takeRecords()); }
    motionDepth++;
  }
  function motionEnd() {
    motionDepth = Math.max(0, motionDepth - 1);
    if (motionObs && motionDepth === 0) { motionObs.takeRecords(); }
  }

  function inWidget(n) { return !!(n && n.closest && n.closest('#accessplus-overlay-root')); }

  function watchMotion() {
    if (!on('stopanim') || typeof MutationObserver !== 'function' || typeof WeakMap !== 'function' || !document.body) { return; }
    motionHist = new WeakMap();
    var markInput = function (e) { if (!inWidget(e.target)) { lastInput = now(); inputEl = e.target; } };
    ['pointerdown', 'mousedown', 'touchstart', 'keydown', 'wheel', 'input', 'change', 'scroll'].forEach(function (ev) {
      document.addEventListener(ev, markInput, { capture: true, passive: true });
    });
    var markHover = function (e) { if (!inWidget(e.target)) { hoverEl = e.target; hoverAt = now(); } };
    document.addEventListener('mouseover', markHover, { capture: true, passive: true });
    document.addEventListener('mouseout', markHover, { capture: true, passive: true });
    motionObs = new MutationObserver(onMotionRecords);
    motionObs.observe(document.body, {
      subtree: true, childList: true, characterData: true, characterDataOldValue: true,
      attributes: true, attributeOldValue: true, attributeFilter: ['style', 'class']
    });
  }

  /* Is `el` part of the widget the visitor just used (`x`)? True when one contains
     the other, or `x` sits inside one of el's nearest ancestors — e.g. a slider's
     arrow next to its track, a menu link next to its submenu. */
  function related(el, x, levels) {
    if (!x || x.nodeType !== 1) { return false; }
    if (el.contains(x) || x.contains(el)) { return true; }
    for (var p = el.parentElement, i = 0; p && i < levels && p !== document.body; p = p.parentElement, i++) {
      if (p.contains(x)) { return true; }
    }
    return false;
  }

  /* A change the visitor caused is never held back: one-off changes right after
     any input (AJAX results, form messages, opened panels) and hover menus. An
     element already known to animate on its own is let through only when the
     input was on or next to it (its slider arrows/dots), so a click elsewhere on
     the page does not briefly restart a frozen rotator. */
  function userDriven(el, t, animating) {
    if (!animating && t - lastInput < INPUT_GRACE) { return true; }
    if (animating && t - lastInput < CONTROL_GRACE && related(el, inputEl, 3)) { return true; }
    return !animating && t - hoverAt < 1000 && related(el, hoverEl, 2);
  }

  function ownClassesOnly(oldV, newV) {
    var strip = function (s) {
      return String(s || '').split(/\s+/).filter(function (c) { return c && c.indexOf('accessplus-') !== 0; }).sort().join(' ');
    };
    return strip(oldV) === strip(newV);
  }
  function digitsOnly(a, b) { return a !== b && String(a).replace(/\d/g, '') === String(b).replace(/\d/g, ''); }
  function textList(nodes) {
    for (var i = 0; i < nodes.length; i++) { if (nodes[i].nodeType !== 3) { return null; } }
    return [].map.call(nodes, function (n) { return n.data; }).join('');
  }

  function onMotionRecords(records) {
    if (!records || !records.length || !motionHist) { return; }
    var t = now(), undo = [], counted = [];
    for (var r = 0; r < records.length; r++) {
      var rec = records[r], el = rec.type === 'characterData' ? rec.target.parentElement : rec.target;
      if (!el || el.nodeType !== 1 || inWidget(el)) { continue; }
      var oldText = null, newText = null;
      if (rec.type === 'attributes') {
        if (rec.attributeName === 'class' && ownClassesOnly(rec.oldValue, el.getAttribute('class'))) { continue; }
      } else if (rec.type === 'characterData') {
        oldText = rec.oldValue; newText = rec.target.data;
      } else {
        // Structure is never undone: only a plain text swap (el.textContent = …).
        oldText = textList(rec.removedNodes); newText = textList(rec.addedNodes);
        if (oldText === null || newText === null || !rec.addedNodes.length) { continue; }
      }
      if (oldText !== null && (oldText === newText || digitsOnly(oldText, newText))) { continue; }
      var h = (motionHist.get(el) || []).filter(function (x) { return t - x < MOTION_WINDOW; });
      var animating = h.length >= MOTION_REPEATS;
      if (userDriven(el, t, animating)) { continue; }
      // One tick may touch several properties of one element: count it once.
      if (counted.indexOf(el) === -1) { if (!h.length || t - h[h.length - 1] > 50) { h.push(t); } counted.push(el); }
      motionHist.set(el, h);
      if (motionOn && animating) { undo.push(rec); }
    }
    // Undo newest first so several changes in one batch unwind correctly.
    for (var u = undo.length - 1; u >= 0; u--) { undoRecord(undo[u]); }
    if (undo.length && motionObs) { motionObs.takeRecords(); }
  }

  function undoRecord(rec) {
    try {
      if (rec.type === 'characterData') { rec.target.data = rec.oldValue; return; }
      if (rec.type === 'attributes') {
        var el = rec.target, name = rec.attributeName, oldV = rec.oldValue;
        if (name === 'class') {
          // Keep the overlay's own classes (hover outline, background markers).
          var own = String(el.getAttribute('class') || '').split(/\s+/).filter(function (c) { return c.indexOf('accessplus-') === 0; });
          var base = String(oldV || '').split(/\s+/).filter(function (c) { return c && c.indexOf('accessplus-') !== 0; });
          oldV = base.concat(own).join(' ');
        }
        if (oldV === null || oldV === '') { el.removeAttribute(name); } else { el.setAttribute(name, oldV); }
        return;
      }
      var old = textList(rec.removedNodes) || '';
      for (var i = 0; i < rec.addedNodes.length; i++) { rec.addedNodes[i].data = i === 0 ? old : ''; }
    } catch (e) { /* ignore */ }
  }

  function applyMotion(want) {
    if (want === motionOn) { return; }
    motionOn = want;
    if (want) {
      motionTouched = (typeof WeakSet === 'function') ? new WeakSet() : null;
      sweepMotion();
      motionTimer = setInterval(sweepMotion, 1500);
      return;
    }
    clearInterval(motionTimer); motionTimer = null;
    var list = motionUndo; motionUndo = [];
    for (var i = list.length - 1; i >= 0; i--) { try { list[i](); } catch (e) { /* ignore */ } }
  }

  // Stop each target once per activation; remember how to restart it.
  function touchOnce(obj, stop, resume) {
    if (!obj) { return; }
    if (motionTouched) { if (motionTouched.has(obj)) { return; } motionTouched.add(obj); }
    else { if (obj._accessplusStopped) { return; } obj._accessplusStopped = true; resume = chain(resume, function () { obj._accessplusStopped = false; }); }
    try { stop(); motionUndo.push(resume); } catch (e) { /* ignore */ }
  }
  function chain(a, b) { return function () { a(); b(); }; }

  function sweepMotion() {
    if (!motionOn) { return; }
    motionBegin();
    try { sweepMotionInner(); } finally { motionEnd(); }
  }

  function sweepMotionInner() {
    var $ = window.jQuery;

    // 1. Web Animations (also covers animation libraries built on it).
    if (typeof document.getAnimations === 'function') {
      document.getAnimations().forEach(function (a) {
        try {
          if (a.playState !== 'running') { return; }
          if (a.effect && a.effect.target && inWidget(a.effect.target)) { return; }
          // Scroll-driven animations follow the visitor's own scrolling: leave them.
          if (a.timeline && a.timeline !== document.timeline) { return; }
          var tm = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null;
          if (tm && tm.iterations === Infinity) {
            touchOnce(a, function () { a.pause(); }, function () { if (a.playState === 'paused') { a.play(); } });
          } else if (typeof CSSTransition !== 'function' || !(a instanceof CSSTransition)) {
            a.finish();
          }
        } catch (e) { /* ignore */ }
      });
    }

    // 2a. GSAP: pause endlessly repeating tweens/timelines; one-shot ones finish on their own.
    var g = window.gsap;
    if (g && g.globalTimeline && typeof g.globalTimeline.getChildren === 'function') {
      try {
        g.globalTimeline.getChildren(true, true, true).forEach(function (tw) {
          if (typeof tw.repeat === 'function' && tw.repeat() === -1 && !tw.paused()) {
            touchOnce(tw, function () { tw.pause(); }, function () { tw.resume(); });
          }
        });
      } catch (e) { /* ignore */ }
    }

    /* 2b. jQuery effects are deliberately NOT switched off via jQuery.fx.off: a
       self-repeating .animate() chain then completes synchronously and loops
       forever, freezing the page. They animate through the style attribute, so
       layer 3 holds them still instead. */

    // 2c. Slider autoplay — only sliders that are actually auto-playing.
    each('.swiper, .swiper-container', function (el) {
      var s = el.swiper;
      if (s && s.autoplay && s.autoplay.running) { touchOnce(el, function () { s.autoplay.stop(); }, function () { s.autoplay.start(); }); }
    });
    if ($ && $.fn) {
      each('.slick-initialized', function (el) {
        var sl = el.slick;
        if (sl && sl.options && sl.options.autoplay && !sl.paused) {
          touchOnce(el, function () { $(el).slick('slickPause'); }, function () { $(el).slick('slickPlay'); });
        }
      });
      each('.owl-carousel.owl-loaded', function (el) {
        var o = $(el).data('owl.carousel');
        if (o && o.settings && o.settings.autoplay) {
          touchOnce(el, function () { $(el).trigger('stop.owl.autoplay'); }, function () { $(el).trigger('play.owl.autoplay'); });
        }
      });
    }
    each('.carousel', function (el) {
      var bs = window.bootstrap && window.bootstrap.Carousel && window.bootstrap.Carousel.getInstance
        ? window.bootstrap.Carousel.getInstance(el) : null;
      if (bs && bs._interval) { touchOnce(el, function () { bs.pause(); }, function () { bs.cycle(); }); return; }
      var bs4 = $ && $.fn && $.fn.carousel ? $(el).data('bs.carousel') : null;
      if (bs4 && bs4._interval) { touchOnce(el, function () { $(el).carousel('pause'); }, function () { $(el).carousel('cycle'); }); }
    });
    if (window.Flickity && typeof window.Flickity.data === 'function') {
      each('.flickity-enabled', function (el) {
        var f = window.Flickity.data(el);
        if (f && f.player && f.player.state === 'playing') { touchOnce(el, function () { f.stopPlayer(); }, function () { f.playPlayer(); }); }
      });
    }

    // 2d. Lottie / bodymovin players.
    var lot = window.lottie || window.bodymovin;
    if (lot && typeof lot.freeze === 'function') { touchOnce(lot, function () { lot.freeze(); }, function () { lot.unfreeze(); }); }

    // 2e. SVG SMIL animations and <marquee>.
    each('svg', function (svg) {
      if (typeof svg.pauseAnimations === 'function' && !svg.animationsPaused()
        && svg.querySelector('animate,animateTransform,animateMotion,set') && !inWidget(svg)) {
        touchOnce(svg, function () { svg.pauseAnimations(); }, function () { svg.unpauseAnimations(); });
      }
    });
    each('marquee', function (m) {
      if (typeof m.stop === 'function') { touchOnce(m, function () { m.stop(); }, function () { m.start(); }); }
    });
  }

  function each(sel, fn) {
    var list;
    try { list = document.querySelectorAll(sel); } catch (e) { return; }
    for (var i = 0; i < list.length; i++) { try { fn(list[i]); } catch (e2) { /* ignore */ } }
  }

  /* Bionic reading: bold the leading part of each word. Reversible. */
  function applyBionic(want) {
    var isOn = document.querySelector('.accessplus-bionic-wrap') !== null;
    if (want === isOn) { return; }
    if (!want) {
      document.querySelectorAll('.accessplus-bionic-wrap').forEach(function (w) { w.parentNode.replaceChild(document.createTextNode(w.textContent), w); });
      return;
    }
    document.querySelectorAll('p,li,h1,h2,h3,h4,h5,h6,td,dd,blockquote').forEach(function (node) {
      if (node.closest('#accessplus-overlay-root')) { return; }
      for (var i = 0; i < node.childNodes.length; i++) {
        var ch = node.childNodes[i];
        if (ch.nodeType === 3 && ch.nodeValue.trim()) {
          var span = el('span', { 'class': 'accessplus-bionic-wrap' });
          ch.nodeValue.split(/(\s+)/).forEach(function (w) {
            if (/^\s+$/.test(w) || !w) { span.appendChild(document.createTextNode(w)); return; }
            var k = Math.max(1, Math.ceil(w.length * 0.4));
            span.appendChild(el('b', { 'class': 'accessplus-bionic-b' }, w.substring(0, k)));
            span.appendChild(document.createTextNode(w.substring(k)));
          });
          node.replaceChild(span, ch);
          i++;
        }
      }
    });
  }
  /* Started last on purpose: a deferred or late-injected script runs when the
     document is no longer 'loading', so init() would run synchronously — before
     the `var x = …` initialisers further down this file (mute/motion state) had
     executed, leaving them undefined. */
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); }
  else { init(); }
})();
