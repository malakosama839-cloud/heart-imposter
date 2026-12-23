/* HEART IMPOSTER - core UI: helpers, router, modal stack, audio, pages and menu. */
(function (root) {
  'use strict';
  var HI = root.HI = root.HI || {};
  var doc = root.document;
  var UI = HI.UI = {};
  var state = UI.state = {
    screen: null, modals: [], bgHandle: null, worldInited: false, tickTimer: null, lastTick: 0,
    openingTimers: [], audioUnlocked: false, musicStarted: false, inGameAudio: false,
    joystickBound: false, gameEventsBound: false, hudBound: false, authTab: 'signin',
    howtoSlide: 0, result: null, onlineStatus: null, lastNoTarget: 0, blockedToastAt: 0, lastLowTick: -1,
    joyPointer: null, tutorialTimer: null, pendingToasts: []
  };
  UI.screens = {};

  var SCREEN_IDS = {
    opening: 'scr-opening', auth: 'scr-auth', menu: 'scr-menu', modes: 'scr-modes', custom: 'scr-custom',
    survival: 'scr-survival', practice: 'scr-practice', online: 'scr-online', profile: 'scr-profile',
    collection: 'scr-collection', achievements: 'scr-achievements', settings: 'scr-settings', howto: 'scr-howto',
    briefing: 'scr-briefing', results: 'scr-results', game: 'scr-game'
  };

  // ------------------------------------------------------------------ helpers
  function $(id) { return doc.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function profile() { return HI.Store ? HI.Store.current() : null; }
  function fmtTime(sec) {
    sec = Math.max(0, Math.ceil(+sec || 0));
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function fmtInt(n) { return Math.round(+n || 0).toLocaleString('en-US'); }
  function safeFill(text) { return esc(HI.Game && HI.Game.fill ? HI.Game.fill(String(text == null ? '' : text)) : String(text == null ? '' : text)); }
  function fillHtml(text) { return HI.Game && HI.Game.fill ? HI.Game.fill(String(text == null ? '' : text)) : String(text == null ? '' : text); }
  function castMeta(id, c) {
    c = c || (HI.Game && HI.Game.getCase ? HI.Game.getCase() : null);
    return (c && c.castMeta && c.castMeta[id]) || HI.CHAR_BY_ID[id] || { id: id, name: id, short: id, profession: 'Staff', appearance: 'doctor', palette: 'teal', seed: 7 };
  }
  function avatarChar(id) { return HI.Avatars ? HI.Avatars.character(id) : ''; }
  function roomMeta(id) { return HI.ROOMS[id] || { id: id, name: id, short: id, accent: '#3dd6ff', desc: '' }; }
  function catInfo(id) {
    var list = HI.CLUE_CATEGORIES || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return { id: id, name: id || 'Evidence', icon: '' };
  }
  function rootCtx() { return doc.getElementById('modal-root'); }
  function toastIcon(type) { return ({ success: 'OK', clue: 'i', warn: '!', danger: '!', achieve: '*' })[type] || 'i'; }

  function showToastNow(msg, type, ms) {
    type = type || 'clue';
    var host = $('toast-root'); if (!host) return;
    while (host.children.length >= 4) host.removeChild(host.firstChild);
    var el = doc.createElement('div');
    el.className = 'toast ' + type;
    var ico = doc.createElement('span'); ico.className = 't-ico'; ico.textContent = toastIcon(type);
    var tx = doc.createElement('span'); tx.className = 't-msg'; tx.textContent = String(msg == null ? '' : msg);
    el.appendChild(ico); el.appendChild(tx); host.appendChild(el);
    var life = ms || (type === 'danger' ? 4400 : type === 'achieve' ? 4200 : 2800);
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 320); }, life);
  }
  function flushPendingToasts() {
    if (!state.pendingToasts.length) return;
    if (state.screen !== 'game' || state.modals.length) return;
    var list = state.pendingToasts.slice(0, 4);
    state.pendingToasts = [];
    list.forEach(function (t) { showToastNow(t.msg, t.type, t.ms); });
  }
  function toast(msg, type, ms) {
    type = type || 'clue';
    var p = profile();
    if (type !== 'danger' && type !== 'achieve' && p && p.settings && p.settings.notifications === false) return;
    // While a task/modal is open, non-urgent toasts are queued so they never cover the
    // active dialog; they appear together as soon as the last dialog closes.
    if (state.modals.length && type !== 'danger' && type !== 'warn') {
      if (state.pendingToasts.length < 6) state.pendingToasts.push({ msg: msg, type: type, ms: ms });
      return;
    }
    showToastNow(msg, type, ms);
  }
  UI.toast = toast;

  // ------------------------------------------------------------------ modal stack
  function openModal(opts) {
    opts = opts || {};
    var layer = doc.createElement('div');
    layer.className = 'modal-layer';
    if (opts.layerClass) layer.className += ' ' + opts.layerClass;
    var modal = doc.createElement('div');
    modal.className = 'modal ' + (opts.size || 'md') + (opts.className ? ' ' + opts.className : '');
    if (opts.id) modal.setAttribute('data-modal', opts.id);
    var head = '';
    if (opts.title || opts.kicker) {
      head = '<div class="modal-head"><div class="mh-titles">' +
        (opts.kicker ? '<div class="modal-kicker ' + (opts.kickerClass || '') + '">' + opts.kicker + '</div>' : '') +
        (opts.title ? '<div class="modal-title">' + opts.title + '</div>' : '') +
        '</div>' + (opts.closable !== false ? '<button class="modal-close" type="button" aria-label="Close">&#10005;</button>' : '') + '</div>';
    }
    var body = '<div class="modal-body' + (opts.selectable ? ' selectable' : '') + '">' + (opts.body || '') + '</div>';
    var foot = opts.foot === false ? '' : '<div class="modal-foot">' + (opts.foot || '') + '</div>';
    modal.innerHTML = head + body + foot;
    layer.appendChild(modal);
    var host = rootCtx(); if (!host) return null;
    var staleToasts = $('toast-root'); if (staleToasts) staleToasts.innerHTML = '';
    host.appendChild(layer);
    var entry = {
      opts: opts, layer: layer, modal: modal, bodyEl: modal.querySelector('.modal-body'), footEl: modal.querySelector('.modal-foot'),
      closed: false, isPause: !!opts.pauseGame, id: opts.id || null, _data: {}
    };
    if (opts.closable !== false) {
      var cb = modal.querySelector('.modal-close');
      if (cb) cb.addEventListener('click', function () { UI.closeModal(entry); });
    }
    entry.setBody = function (html) { if (entry.bodyEl) { entry.bodyEl.innerHTML = html; entry.bodyEl.scrollTop = 0; } };
    entry.setFoot = function (html) { if (entry.footEl) entry.footEl.innerHTML = html; };
    entry.setTitle = function (html) { var t = entry.modal.querySelector('.modal-title'); if (t) t.innerHTML = html; };
    UI.state.modals.push(entry);
    if (UI.state.screen === 'game') {
      HI.World.setActive(false);
      if (entry.isPause) HI.Game.setPaused(true);
    }
    if (typeof opts.onMount === 'function') { try { opts.onMount(entry); } catch (e) { console.warn('modal onMount', e); } }
    return entry;
  }
  UI.openModal = openModal;

  UI.closeModal = function (entry) {
    if (!entry || entry.closed) return;
    entry.closed = true;
    var idx = state.modals.indexOf(entry); if (idx >= 0) state.modals.splice(idx, 1);
    if (entry.layer && entry.layer.parentNode) entry.layer.parentNode.removeChild(entry.layer);
    if (typeof entry.opts.onClose === 'function') { try { entry.opts.onClose(entry); } catch (e) { console.warn('modal onClose', e); } }
    if (state.modals.length === 0) flushPendingToasts();
    if (state.screen === 'game' && HI.Game && HI.Game.getRun && HI.Game.getRun()) {
      var stillPaused = state.modals.some(function (m) { return m.isPause && !m.closed; });
      if (entry.isPause && !stillPaused) HI.Game.setPaused(false);
      var run = HI.Game.getRun();
      if (!run.finished) HI.World.setActive(state.modals.length === 0 && !!run);
    }
  };
  UI.topModal = function () { return state.modals.length ? state.modals[state.modals.length - 1] : null; };
  UI.modalById = function (id) {
    for (var i = state.modals.length - 1; i >= 0; i--) if (state.modals[i].id === id) return state.modals[i];
    return null;
  };
  UI.closeAllModals = function (force) {
    var list = state.modals.slice();
    for (var i = list.length - 1; i >= 0; i--) {
      if (force || list[i].opts.closable !== false) UI.closeModal(list[i]);
    }
    if (state.modals.length === 0 && state.screen === 'game' && HI.Game && HI.Game.getRun && HI.Game.getRun()) {
      if (HI.Game.getRun() && !HI.Game.getRun().finished) { HI.Game.setPaused(false); HI.World.setActive(true); }
    }
  };

  UI.confirm = function (opts) {
    opts = opts || {};
    var entry = openModal({
      size: opts.size || 'sm', kicker: opts.kicker || 'Please confirm', kickerClass: opts.danger ? 'red' : '',
      title: esc(opts.title || 'Are you sure?'), body: '<div class="task-context">' + (opts.html || esc(opts.body || '')) + '</div>',
      foot: '<button type="button" class="btn ghost js-cancel">' + esc(opts.cancelText || 'Cancel') + '</button>' +
        '<button type="button" class="btn ' + (opts.danger ? 'danger' : 'primary') + ' js-ok">' + esc(opts.confirmText || 'Confirm') + '</button>'
    });
    if (!entry) return null;
    var c = entry.modal.querySelector('.js-cancel'), o = entry.modal.querySelector('.js-ok');
    if (c) c.addEventListener('click', function () { UI.closeModal(entry); });
    if (o) o.addEventListener('click', function () {
      UI.closeModal(entry);
      if (typeof opts.onConfirm === 'function') opts.onConfirm();
    });
    return entry;
  };

  UI.openExitConfirm = function () {
    UI.confirm({
      kicker: 'HeartLab Medical Center', title: 'Leave HEART IMPOSTER?', body: 'Your accounts and saved investigations stay on this device. You can continue later.', confirmText: 'Exit app', cancelText: 'Stay',
      onConfirm: function () {
        if (root.HeartAndroid && root.HeartAndroid.exitApp) { root.HeartAndroid.exitApp(); return; }
        if (HI.Store.current()) HI.Store.signOut();
        applySettings(); show('auth');
      }
    });
  };

  // ------------------------------------------------------------------ settings / audio
  function applySettings() {
    var p = profile();
    var s = (p && p.settings) || HI.Store.defaultSettings();
    var html = doc.documentElement;
    html.classList.toggle('hc', !!s.highContrast);
    html.classList.toggle('big-text', !!s.largeText);
    html.classList.toggle('low-gfx', s.graphics === 'low');
    if (HI.Sfx) {
      HI.Sfx.setVolumes(s.volumes || {});
      HI.Sfx.setEnabled(s.enabled || {});
    }
  }
  UI.applySettings = applySettings;

  function unlockAudio() {
    try { HI.Sfx.unlock(); } catch (e) {}
    applySettings();
    if (!state.musicStarted) {
      state.musicStarted = true;
      try { HI.Sfx.startMusic(); } catch (e) {}
    }
    state.audioUnlocked = true;
  }
  function play(name, opt) { try { if (HI.Sfx && HI.Sfx.isReady()) HI.Sfx.play(name, opt); } catch (e) {} }
  UI.play = play;

  // ------------------------------------------------------------------ background scene + router
  function startBg(kind) {
    if (state.bgHandle) { try { state.bgHandle.stop(); } catch (e) {} state.bgHandle = null; }
    var cv = $('bgCanvas'); if (!cv || !HI.Heart) return;
    try {
      if (kind === 'opening') state.bgHandle = HI.Heart.startOpening(cv);
      else if (kind === 'menu') state.bgHandle = HI.Heart.startMenuBackground(cv);
    } catch (e) { console.warn('background', e); }
  }
  function clearOpeningTimers() {
    state.openingTimers.forEach(function (t) { clearInterval(t); clearTimeout(t); });
    state.openingTimers = [];
  }
  function startGameTicker() {
    stopGameTicker();
    state.lastTick = performance.now();
    state.lastLowTick = -1;
    state.tickTimer = setInterval(tickGame, 100);
  }
  function stopGameTicker() { if (state.tickTimer) { clearInterval(state.tickTimer); state.tickTimer = null; } }
  function cleanupGame() {
    stopGameTicker();
    if (state.tutorialTimer) { clearTimeout(state.tutorialTimer); state.tutorialTimer = null; }
    try { HI.World.unload(); HI.World.setActive(false); HI.World.stop(); } catch (e) {}
    try { HI.Sfx.stopAmbience(); } catch (e) {}
    state.inGameAudio = false;
  }
  UI.cleanupGame = cleanupGame;

  function show(name, params) {
    if (!SCREEN_IDS[name] || !UI.screens[name]) { console.warn('Unknown screen', name); name = 'menu'; params = null; }
    if (state.screen === 'game' && name !== 'game') cleanupGame();
    if (state.screen === 'opening' && name !== 'opening') clearOpeningTimers();
    if (name !== 'game' && state.modals.length) UI.closeAllModals(true);
    var toastHost = $('toast-root');
    if (toastHost) toastHost.innerHTML = '';
    state.pendingToasts = [];
    state.screen = name;
    Object.keys(SCREEN_IDS).forEach(function (k) {
      var el = $(SCREEN_IDS[k]);
      if (el) el.classList.toggle('active', k === name);
    });
    startBg(name === 'opening' ? 'opening' : (name === 'menu' ? 'menu' : 'none'));
    var sec = $(SCREEN_IDS[name]);
    try {
      UI.screens[name](sec, params || {});
    } catch (e) {
      console.error('Screen render failed:', name, e);
      if (sec) sec.innerHTML = '<div class="page"><div class="page-body"><div class="panel" style="padding:1rem">Something went wrong while opening this screen. Please return to the menu.<br><br><button class="btn primary" onclick="location.reload()">Reload game</button></div></div></div>';
    }
    if (state.screen === 'game') updateHud(true);
  }
  UI.show = show;
  UI.currentScreen = function () { return state.screen; };

  // ------------------------------------------------------------------ opening
  function finishOpening() {
    if (state.screen !== 'opening') return;
    clearOpeningTimers();
    applySettings();
    if (profile()) show('menu'); else show('auth');
  }
  function clearOpeningHandlers() { var sec = $('scr-opening'); if (sec) sec.onclick = null; }

  UI.screens.opening = function (sec) {
    clearOpeningHandlers();
    sec.innerHTML =
      '<div class="opening-overlay">' +
        '<div class="opening-kicker">HeartLab Medical Center &middot; Cardiology Unit</div>' +
        '<div class="opening-logo">HEART <span>IMPOSTER</span></div>' +
        '<div class="opening-sub">A patient&rsquo;s heart hides a scar. A hospital hides a saboteur.<br>Investigate the rooms, test the data, and trust the evidence &mdash; not the uniform.</div>' +
        '<div class="opening-heartbeat">SIMULATION BUILD 1.0 &middot; FICTIONAL MEDICAL CASE</div>' +
        '<div class="opening-bar"><i id="openingBar"></i></div>' +
        '<div id="openingStatus" class="opening-status">Linking cardiac monitors...</div>' +
      '</div>' +
      '<div class="opening-skip">Tap anywhere to skip</div>';
    var bar = $('openingBar'), statusEl = $('openingStatus'), pct = 0;
    var tick = setInterval(function () {
      pct = Math.min(100, pct + 5 + Math.random() * 5);
      if (bar) bar.style.width = pct + '%';
      if (statusEl) statusEl.textContent = pct < 35 ? 'Linking cardiac monitors...' : (pct < 70 ? 'Loading case files...' : 'Entering HeartLab Medical Center...');
    }, 100);
    var done = setTimeout(finishOpening, 2900);
    state.openingTimers.push(tick, done);
    sec.onclick = function () { finishOpening(); };
  };

  // ------------------------------------------------------------------ auth
  function showAuthError(id, msg) {
    var el = $(id); if (!el) return;
    el.textContent = msg || '';
    el.classList.toggle('show', !!msg);
  }
  function bindPwEyes(sec) {
    sec.querySelectorAll('.pw-eye').forEach(function (b) {
      b.addEventListener('click', function () {
        var inp = $(b.getAttribute('data-for')); if (!inp) return;
        inp.type = inp.type === 'password' ? 'text' : 'password';
        b.textContent = inp.type === 'password' ? 'Show' : 'Hide';
      });
    });
  }
  function afterAuth() {
    applySettings();
    play('success');
    show('menu');
  }
  UI.screens.auth = function (sec) {
    if (profile()) { show('menu'); return; }
    var tab = state.authTab;
    var form = '';
    if (tab === 'signin') {
      form =
        '<form id="authForm" class="auth-form" autocomplete="off" novalidate>' +
          '<div><label class="lbl" for="au_id">Username or email</label><input id="au_id" class="input" type="text" autocomplete="username" placeholder="e.g. DrVasquez" maxlength="60"></div>' +
          '<div><label class="lbl" for="au_pw">Password</label><div class="pw-wrap"><input id="au_pw" class="input" type="password" autocomplete="current-password" placeholder="Your password" maxlength="80"><button type="button" class="pw-eye" data-for="au_pw">Show</button></div></div>' +
          '<div id="authErr" class="form-err"></div>' +
          '<button type="submit" class="btn primary lg block">Sign In</button>' +
          '<div class="auth-divider">or</div>' +
          '<button type="button" id="authGuest" class="btn cyan block">Continue as Guest</button>' +
          '<div class="auth-note">Local device accounts only. Passwords are salted and stretched with 3,500 rounds of SHA-256 before being stored on this device.</div>' +
        '</form>';
    } else if (tab === 'register') {
      form =
        '<form id="authForm" class="auth-form" autocomplete="off" novalidate>' +
          '<div><label class="lbl" for="au_user">Username</label><input id="au_user" class="input" type="text" autocomplete="username" placeholder="3-20 letters, numbers, spaces, _" maxlength="24"></div>' +
          '<div><label class="lbl" for="au_email">Email</label><input id="au_email" class="input" type="email" autocomplete="email" placeholder="you@example.com" maxlength="80"></div>' +
          '<div class="row-f"><div><label class="lbl" for="au_pw">Password</label><input id="au_pw" class="input" type="password" autocomplete="new-password" placeholder="8+ chars, letter + number" maxlength="80"></div>' +
          '<div><label class="lbl" for="au_pw2">Confirm</label><input id="au_pw2" class="input" type="password" autocomplete="new-password" placeholder="Repeat password" maxlength="80"></div></div>' +
          '<div id="authErr" class="form-err"></div>' +
          '<button type="submit" class="btn primary lg block">Create Account</button>' +
          '<div class="auth-note">Accounts and progress are stored locally on this device. Registration is instant and needs no network connection.</div>' +
        '</form>';
    } else {
      form =
        '<form id="authForm" class="auth-form" autocomplete="off" novalidate>' +
          '<div class="task-context" style="margin:0">Forgot your password? Because accounts live only on this device, you can set a new password for a local account here. Email delivery is not available in this offline build.</div>' +
          '<div><label class="lbl" for="au_id">Username or email</label><input id="au_id" class="input" type="text" autocomplete="username" placeholder="Registered username or email" maxlength="60"></div>' +
          '<div><label class="lbl" for="au_pw">New password</label><input id="au_pw" class="input" type="password" autocomplete="new-password" placeholder="8+ chars, letter + number" maxlength="80"></div>' +
          '<div><label class="lbl" for="au_pw2">Confirm new password</label><input id="au_pw2" class="input" type="password" autocomplete="new-password" placeholder="Repeat new password" maxlength="80"></div>' +
          '<div id="authErr" class="form-err"></div>' +
          '<button type="submit" class="btn primary lg block">Reset Local Password</button>' +
        '</form>';
    }
    sec.innerHTML =
      '<div class="auth-wrap">' +
        '<div class="auth-hero">' +
          '<div class="opening-kicker">HeartLab Medical Center &middot; Internal Investigation Unit</div>' +
          '<div class="opening-logo" style="text-align:left">HEART <span>IMPOSTER</span></div>' +
          '<p>You have until the shift clock runs out to reconstruct a hidden cardiac scar and expose the saboteurs inside the hospital. Clues are consistent, alibis can be checked, and nobody is guilty just because of their job title.</p>' +
          '<div class="auth-feats"><span class="chip cyan">5-story campaign</span><span class="chip red">1-3 imposters</span><span class="chip amber">Sabotage &amp; votes</span><span class="chip green">Calculus challenges</span><span class="chip violet">Offline play</span></div>' +
          '<div class="auth-note" style="text-align:left;margin-top:.4rem">All patients, staff and simulated measurements are fictional. Not medical advice.</div>' +
        '</div>' +
        '<div class="auth-card panel">' +
          '<div class="auth-tabs">' +
            '<button type="button" class="auth-tab' + (tab === 'signin' ? ' active' : '') + '" data-tab="signin">Sign In</button>' +
            '<button type="button" class="auth-tab' + (tab === 'register' ? ' active' : '') + '" data-tab="register">Register</button>' +
            '<button type="button" class="auth-tab' + (tab === 'forgot' ? ' active' : '') + '" data-tab="forgot">Forgot</button>' +
          '</div>' + form +
        '</div>' +
      '</div>';
    sec.querySelectorAll('.auth-tab').forEach(function (b) {
      b.addEventListener('click', function () { state.authTab = b.getAttribute('data-tab'); play('click'); show('auth'); });
    });
    bindPwEyes(sec);
    var guest = $('authGuest');
    if (guest) guest.addEventListener('click', function () {
      HI.Store.signInGuest(); state.authTab = 'signin'; afterAuth();
    });
    var formEl = $('authForm');
    if (formEl) formEl.addEventListener('submit', function (ev) {
      ev.preventDefault();
      showAuthError('authErr', '');
      try {
        if (tab === 'signin') {
          var id = ($('au_id').value || '').trim(), pw = $('au_pw').value || '';
          if (!id) throw new Error('Enter your username or email.');
          if (!pw) throw new Error('Enter your password.');
          HI.Store.signIn(id, pw); state.authTab = 'signin'; afterAuth();
        } else if (tab === 'register') {
          var u = ($('au_user').value || '').trim(), e = ($('au_email').value || '').trim(), p1 = $('au_pw').value || '', p2 = $('au_pw2').value || '';
          if (!u) throw new Error('Choose a username.');
          if (!e) throw new Error('Enter your email address.');
          if (!p1) throw new Error('Choose a password.');
          HI.Store.register({ username: u, email: e, password: p1, confirm: p2 });
          state.authTab = 'signin'; afterAuth();
        } else {
          var rid = ($('au_id').value || '').trim(), np = $('au_pw').value || '', np2 = $('au_pw2').value || '';
          if (!rid) throw new Error('Enter your username or email.');
          if (np !== np2) throw new Error('Passwords do not match.');
          HI.Store.localResetPassword(rid, np);
          state.authTab = 'signin'; show('auth');
          setTimeout(function () { toast('Local password updated. Sign in with your new password.', 'success', 3600); }, 60);
        }
      } catch (err) {
        play('fail');
        showAuthError('authErr', err && err.message ? err.message : 'Something went wrong.');
      }
    });
  };

  // ------------------------------------------------------------------ menu
  function continueActiveFlow() {
    var save = HI.Game.peekActiveSave();
    if (!save) { toast('No active investigation to continue.', 'warn'); return; }
    play('click');
    if (save.inProgress) {
      if (HI.Game.resumeActive()) { show('game'); return; }
    } else {
      HI.Game.resumeActive();
      if (HI.Game.getRun()) { showBriefing(); return; }
    }
    if (HI.Game.getRun()) show('briefing'); else { toast('Could not resume the saved investigation.', 'danger'); show('menu'); }
  }
  UI.continueActiveFlow = continueActiveFlow;
  UI.showBriefing = function () { show('briefing'); };

  UI.screens.menu = function (sec) {
    var p = profile(); if (!p) { show('auth'); return; }
    applySettings();
    var active = HI.Game.peekActiveSave();
    var xp = HI.Store.xpProgress(p.xp || 0);
    var pct = Math.round((xp.into / xp.need) * 100);
    var lvl = HI.Store.levelForXp(p.xp || 0);
    var contLabel = active ? (active.mode === 'campaign' ? 'Continue Campaign' : active.mode === 'survival' ? 'Resume Code Blue' : 'Resume Custom Case') : 'New Investigation';
    var contSub = active ? active.modeName + ' \u00b7 ' + active.levelTitle + (active.inProgress ? ' \u00b7 ' + active.tasksDone + '/' + active.tasksTotal + ' tasks' : ' \u00b7 briefing') : 'Build your team, open the case, file the verdict';
    var primaryClass = active ? 'menu-btn primary' : 'menu-btn primary';
    var html = '' +
      '<div class="menu-wrap">' +
        '<div class="top-line">' +
          '<div class="profile-strip">' +
            '<div class="avatar-frame">' + HI.Avatars.player(p) + '</div>' +
            '<div><div class="ps-name">' + esc(p.name) + '</div><div class="ps-meta">Level ' + lvl + ' ' + esc(p.profileTitle || 'Investigator') + ' &middot; ' + fmtInt(p.xp || 0) + ' XP' + (p.isGuest ? ' &middot; Guest' : '') + '</div><div class="xp-bar"><div class="xp-fill" style="width:' + pct + '%"></div></div></div>' +
          '</div>' +
          '<div class="chip red">HeartLab Medical Center &middot; Night Shift</div>' +
        '</div>' +
        '<div class="menu-body">' +
          '<div class="menu-left">' +
            '<div class="menu-kicker">Medical Social-Deduction Mystery</div>' +
            '<div class="menu-title">HEART<br><span>IMPOSTER</span></div>' +
            '<div class="menu-tag">A hidden scar. A hospital full of alibis. Explore the rooms, interrogate the night team, test the data with calculus, and decide what is really going on before the shift clock runs out.</div>' +
            '<div class="chip ghost" style="align-self:flex-start">Explore &middot; Investigate &middot; Reconstruct &middot; Vote</div>' +
          '</div>' +
          '<div class="menu-right">' +
            '<button id="menuContinue" class="' + primaryClass + '"><span class="mi">' + (active ? '&#9654;' : '+') + '</span><span class="mt"><b>' + contLabel + '</b><small>' + esc(contSub) + '</small></span></button>' +
            '<button id="menuSurvival" class="menu-btn"><span class="mi">!</span><span class="mt"><b>Survival Investigation</b><small>Code Blue countdown &middot; reconstruct the scar before time runs out</small></span></button>' +
            '<button id="menuCustom" class="menu-btn"><span class="mi">&#9881;</span><span class="mt"><b>Custom Room</b><small>Choose players, imposters, time, saboteurs and mathematics</small></span></button>' +
            '<button id="menuOnline" class="menu-btn"><span class="mi">@</span><span class="mt"><b>Multiplayer Online</b><small>Server status and online roadmap</small></span></button>' +
            '<button id="menuPractice" class="menu-btn"><span class="mi">&int;</span><span class="mt"><b>Practice Lab</b><small>Differentiation &amp; integration drills with hints and worked solutions</small></span></button>' +
            '<div class="menu-quick">' +
              '<button id="menuProfile" class="menu-btn mq-btn"><span class="mi">ID</span><span class="mt"><b>Profile</b></span></button>' +
              '<button id="menuCollection" class="menu-btn mq-btn"><span class="mi">#</span><span class="mt"><b>Collection</b></span></button>' +
              '<button id="menuAchievements" class="menu-btn mq-btn"><span class="mi">*</span><span class="mt"><b>Achievements</b></span></button>' +
              '<button id="menuHowto" class="menu-btn mq-btn"><span class="mi">?</span><span class="mt"><b>How to Play</b></span></button>' +
              '<button id="menuSettings" class="menu-btn mq-btn"><span class="mi">&#9881;</span><span class="mt"><b>Settings</b></span></button>' +
              '<button id="menuSignout" class="menu-btn mq-btn"><span class="mi">&#8592;</span><span class="mt"><b>Sign Out</b></span></button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="menu-foot"><span>HeartLab Medical Center &middot; Simulation Build 1.0</span><span class="dot-sep">&middot;</span><span>Fictional case &middot; not medical advice</span></div>' +
      '</div>';
    sec.innerHTML = html;
    $('menuContinue').addEventListener('click', function () {
      if (active) continueActiveFlow(); else { play('click'); show('modes'); }
    });
    function bind(id, fn) { var el = $(id); if (el) el.addEventListener('click', fn); }
    bind('menuSurvival', function () { play('click'); show('survival'); });
    bind('menuCustom', function () { play('click'); show('custom'); });
    bind('menuOnline', function () { play('click'); show('online'); });
    bind('menuPractice', function () { play('click'); show('practice'); });
    bind('menuProfile', function () { play('click'); show('profile'); });
    bind('menuCollection', function () { play('click'); show('collection'); });
    bind('menuAchievements', function () { play('click'); show('achievements'); });
    bind('menuHowto', function () { state.howtoSlide = 0; play('click'); show('howto'); });
    bind('menuSettings', function () { play('click'); show('settings'); });
    bind('menuSignout', function () {
      var save = HI.Game.peekActiveSave();
      UI.confirm({
        kicker: 'Account', title: 'Sign out?', body: save ? 'Your active investigation is saved to this account. Sign in again to continue where you left off.' : 'You will return to the sign-in screen. Local account progress stays on this device.', confirmText: 'Sign Out', cancelText: 'Stay',
        onConfirm: function () { HI.Store.signOut(); applySettings(); play('back'); show('auth'); }
      });
    });
  };

  // ------------------------------------------------------------------ mode select
  UI.screens.modes = function (sec) {
    var p = profile(); if (!p) { show('auth'); return; }
    var save = HI.Game.peekActiveSave();
    var doneLevels = (p.stats && p.stats.levelsCompleted) || [];
    var pips = [1, 2, 3, 4, 5].map(function (n) { return '<i class="' + (doneLevels.indexOf('level' + n) >= 0 || doneLevels.indexOf(n) >= 0 ? 'on' : '') + '"></i>'; }).join('');
    var detDesc = save && save.mode === 'campaign' ? 'Active campaign: ' + esc(save.modeName) + ' \u2014 ' + esc(save.levelTitle) + '. Pick up where you left off.' : 'Five connected levels: The Suspicious Patient, The Missing Laboratory Report, The Distorted Signal, The Hidden Layer and The Final Verdict. Your notebook carries forward.';
    sec.innerHTML =
      '<div class="page">' +
        '<div class="page-head"><button class="back-btn" id="modesBack">&#8592; Menu</button><div class="ph-titles"><div class="page-title">Choose an Investigation Mode</div><div class="page-sub">Every mode hides a consistent case: electrical, tissue, depth, anatomical, character, timeline and mathematical evidence.</div></div></div>' +
        '<div class="page-body"><div class="mode-grid">' +
          '<button class="mode-card red" data-go="campaign"><div class="mode-ico">5</div><div class="mode-name">Single-Player Detective</div><div class="mode-desc">' + detDesc + '</div><div class="mode-foot"><div class="mode-prog">' + pips + '</div><span class="chip red">Campaign</span></div></button>' +
          '<button class="mode-card violet" data-go="online"><div class="mode-ico">@</div><div class="mode-name">Multiplayer Online</div><div class="mode-desc">Bring the same social-deduction case to a shared server with other investigators. This build explains the server setup and checks connectivity, but online play is not enabled yet.</div><div class="mode-foot"><span class="chip violet">Roadmap</span><span class="chip dim">Server needed</span></div></button>' +
          '<button class="mode-card amber" data-go="custom"><div class="mode-ico">8</div><div class="mode-name">Custom Room</div><div class="mode-desc">A full-length case tuned your way: 5-8 characters, 1-3 imposters, shift length, meetings, sabotage frequency, hint guidance and maths difficulty.</div><div class="mode-foot"><span class="chip amber">Full case</span><span class="chip dim">Your rules</span></div></button>' +
          '<button class="mode-card green" data-go="practice"><div class="mode-ico">&int;</div><div class="mode-name">Practice Lab</div><div class="mode-desc">Sharpen differentiation and integration with unlimited questions, custom keypad, hints, worked solutions and equivalence checking. No timer, no imposters.</div><div class="mode-foot"><span class="chip green">No pressure</span><span class="chip dim">Calculus</span></div></button>' +
          '<button class="mode-card red" data-go="survival"><div class="mode-ico">!</div><div class="mode-name">Survival Investigation</div><div class="mode-desc">Code Blue Countdown: a short, intense case. Sabotage strikes often and the clock is short. Reconstruct the hidden scar accurately before time expires \u2014 no meetings, no verdict form.</div><div class="mode-foot"><span class="chip red">Against the clock</span><span class="chip dim">Reconstruction only</span></div></button>' +
          '<div class="mode-card" style="cursor:default;background:rgba(6,18,34,.55)"><div class="mode-ico">i</div><div class="mode-name">How cases stay fair</div><div class="mode-desc">The scar and the imposters are generated together. Clues never contradict the hidden truth. Sabotage is temporary and recoverable. A uniform never decides guilt: doctors, nurses, patients and engineers can all be innocent or guilty.</div><div class="mode-foot"><span class="chip cyan">Consistent logic</span><span class="chip dim">Recoverable sabotage</span></div></div>' +
        '</div></div>' +
      '</div>';
    $('modesBack').addEventListener('click', function () { play('back'); show('menu'); });
    sec.querySelectorAll('[data-go]').forEach(function (card) {
      card.addEventListener('click', function () {
        var go = card.getAttribute('data-go');
        play('click');
        if (go === 'campaign') {
          if (save && save.mode === 'campaign') { continueActiveFlow(); return; }
          withAbandonConfirm(function () { var run = HI.Game.startMode('campaign', {}); if (run) show('briefing'); else toast('Could not start the campaign.', 'danger'); });
        } else show(go);
      });
    });
  };

  function withAbandonConfirm(fn) {
    var save = HI.Game.peekActiveSave();
    if (!save) { fn(); return; }
    UI.confirm({
      kicker: 'Active investigation', title: 'Start a new investigation?', danger: true, confirmText: 'Abandon & Start',
      body: 'Your current ' + save.modeName + ' save (' + save.levelTitle + (save.inProgress ? ', ' + save.tasksDone + '/' + save.tasksTotal + ' tasks' : '') + ') will be replaced. Its progress cannot be recovered.',
      onConfirm: function () { HI.Game.abandonActive(); fn(); }
    });
  }
  UI.withAbandonConfirm = withAbandonConfirm;

  // ------------------------------------------------------------------ custom room config
  var customCfg = UI.customCfg = { players: 8, imposters: 2, difficulty: 'normal', minutes: 15, meetings: 3, mathDifficulty: 'mixed', clueGuidance: 'guided', sabotage: 'normal' };

  function segRow(label, sub, key, options, disabledFn) {
    var cur = customCfg[key];
    var btns = options.map(function (o) {
      var dis = disabledFn ? disabledFn(o.v) : false;
      return '<button type="button" data-cfg="' + key + '" data-val="' + esc(o.v) + '" class="' + (String(cur) === String(o.v) ? 'active' : '') + '"' + (dis ? ' disabled' : '') + '>' + esc(o.l) + '</button>';
    }).join('');
    return '<div class="cfg-row"><div class="cfg-label">' + esc(label) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div><div class="seg small">' + btns + '</div></div>';
  }
  function customMaxImp() { return Math.max(1, Math.min(3, Math.floor((customCfg.players - 1) / 2))); }
  function customMathPoolLabel() {
    var hard = customCfg.mathDifficulty === 'mixed';
    return hard ? 'Medium + hard calculus (mixed)' : 'Medium calculus only';
  }

  UI.screens.custom = function (sec) {
    var p = profile(); if (!p) { show('auth'); return; }
    if (customCfg.imposters > customMaxImp()) customCfg.imposters = customMaxImp();
    var maxImp = customMaxImp();
    var impOpts = [{ v: 1, l: '1' }, { v: 2, l: '2' }, { v: 3, l: '3' }];
    sec.innerHTML =
      '<div class="page">' +
        '<div class="page-head"><button class="back-btn" id="customBack">&#8592; Modes</button><div class="ph-titles"><div class="page-title">Custom Room</div><div class="page-sub">A complete investigation with your own balance. The case, imposters and scar are generated consistently from these settings.</div></div></div>' +
        '<div class="page-body"><div class="cfg-layout">' +
          '<div class="cfg-panel panel scroll-y">' +
            segRow('Characters', 'Cast size in play', 'players', [{ v: 5, l: '5' }, { v: 6, l: '6' }, { v: 7, l: '7' }, { v: 8, l: '8' }]) +
            segRow('Imposters', 'Max ' + maxImp + ' at this cast size', 'imposters', impOpts, function (v) { return v > maxImp; }) +
            segRow('Difficulty', 'Adjusts available shift time', 'difficulty', [{ v: 'easy', l: 'Easy' }, { v: 'normal', l: 'Normal' }, { v: 'hard', l: 'Hard' }]) +
            segRow('Shift length', 'Round timer in minutes', 'minutes', [{ v: 8, l: '8' }, { v: 12, l: '12' }, { v: 15, l: '15' }, { v: 20, l: '20' }, { v: 30, l: '30' }]) +
            segRow('Meetings', 'Emergency meetings available', 'meetings', [1, 2, 3, 4, 5, 6].map(function (n) { return { v: n, l: String(n) }; })) +
            segRow('Mathematics', 'Question pool for the two maths tasks', 'mathDifficulty', [{ v: 'medium', l: 'Medium' }, { v: 'mixed', l: 'Mixed' }]) +
            segRow('Clue guidance', 'Guided adds clearer interpretation hints', 'clueGuidance', [{ v: 'guided', l: 'Guided' }, { v: 'minimal', l: 'Minimal' }]) +
            segRow('Sabotage', 'Frequency and maximum count', 'sabotage', [{ v: 'off', l: 'Off' }, { v: 'rare', l: 'Rare' }, { v: 'normal', l: 'Normal' }, { v: 'frequent', l: 'Frequent' }]) +
          '</div>' +
          '<div class="cfg-panel panel scroll-y">' +
            '<div class="section-title">Case Preview</div>' +
            '<div class="fact-list">' +
              '<div class="fact-line"><span class="fi">' + customCfg.players + '</span><span><b>' + customCfg.players + ' characters</b> on the night shift, including you.</span></div>' +
              '<div class="fact-line"><span class="fi">' + customCfg.imposters + '</span><span><b>' + customCfg.imposters + ' imposter' + (customCfg.imposters > 1 ? 's' : '') + '</b> hidden among the team. Profession never determines guilt.</span></div>' +
              '<div class="fact-line"><span class="fi">' + customCfg.minutes + '</span><span><b>' + customCfg.minutes + ' minute shift</b> at ' + esc(customCfg.difficulty) + ' difficulty' + (customCfg.difficulty === 'hard' ? ' (12% less time)' : customCfg.difficulty === 'easy' ? ' (15% extra time)' : '') + '.</span></div>' +
              '<div class="fact-line"><span class="fi">' + customCfg.meetings + '</span><span><b>' + customCfg.meetings + ' emergency meeting' + (customCfg.meetings > 1 ? 's' : '') + '</b> with voting and role reveals.</span></div>' +
              '<div class="fact-line"><span class="fi">&int;</span><span><b>' + esc(customMathPoolLabel()) + '</b> with hints and full worked solutions.</span></div>' +
              '<div class="fact-line"><span class="fi">!</span><span><b>Sabotage: ' + esc(customCfg.sabotage) + '</b>. Every incident is temporary and recoverable from the corridor access panels.</span></div>' +
            '</div>' +
            '<div class="cfg-note" style="margin-top:.3rem">Rooms: <b>Corridor, ICU, Laboratory, Monitoring Room, BME Lab, Archive, Operating Room and Control Center</b>. Complete the medical tasks, reconstruct the hidden scar in the OR, then name every imposter at the final report console. Both objectives are needed for Full Victory.</div>' +
            '<div class="cfg-note">' + (customCfg.clueGuidance === 'guided' ? 'Guided interpretation hints are shown in task debriefs. ' : 'Minimal guidance: interpretation hints are shorter, so read the evidence carefully. ') + 'Case seed is fresh each run.</div>' +
            '<div style="margin-top:auto;display:flex;gap:.5rem;flex-wrap:wrap"><button id="customStart" class="btn primary lg">Start Custom Case</button><button id="customReset" class="btn ghost">Reset Defaults</button></div>' +
          '</div>' +
        '</div></div>' +
      '</div>';
    $('customBack').addEventListener('click', function () { play('back'); show('modes'); });
    sec.querySelectorAll('[data-cfg]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-cfg'), v = b.getAttribute('data-val');
        customCfg[k] = ['players', 'imposters', 'minutes', 'meetings'].indexOf(k) >= 0 ? +v : v;
        if (customCfg.imposters > customMaxImp()) customCfg.imposters = customMaxImp();
        play('click'); show('custom');
      });
    });
    $('customReset').addEventListener('click', function () {
      Object.assign(customCfg, { players: 8, imposters: 2, difficulty: 'normal', minutes: 15, meetings: 3, mathDifficulty: 'mixed', clueGuidance: 'guided', sabotage: 'normal' });
      play('click'); show('custom');
    });
    $('customStart').addEventListener('click', function () {
      var cfg = Object.assign({}, customCfg);
      withAbandonConfirm(function () {
        var run = HI.Game.startMode('custom', cfg);
        if (run) { play('success'); show('briefing'); } else toast('Could not create the custom case.', 'danger');
      });
    });
  };

  // ------------------------------------------------------------------ survival config
  var survivalCfg = UI.survivalCfg = { minutes: 3.5 };
  UI.screens.survival = function (sec) {
    var p = profile(); if (!p) { show('auth'); return; }
    var opts = [{ v: 2, l: '2:00' }, { v: 2.5, l: '2:30' }, { v: 3, l: '3:00' }, { v: 3.5, l: '3:30' }, { v: 4, l: '4:00' }, { v: 5, l: '5:00' }, { v: 6, l: '6:00' }];
    var segs = opts.map(function (o) { return '<button type="button" data-min="' + o.v + '" class="' + (+survivalCfg.minutes === o.v ? 'active' : '') + '">' + o.l + '</button>'; }).join('');
    sec.innerHTML =
      '<div class="page">' +
        '<div class="page-head"><button class="back-btn" id="survBack">&#8592; Modes</button><div class="ph-titles"><div class="page-title">Code Blue Countdown</div><div class="page-sub">Survival Investigation &middot; fast case, heavy sabotage, no meetings</div></div></div>' +
        '<div class="page-body"><div class="cfg-layout">' +
          '<div class="cfg-panel panel scroll-y">' +
            '<div class="section-title">How Survival Works</div>' +
            '<div class="fact-list">' +
              '<div class="fact-line"><span class="fi">1</span><span><b>Stabilise the rhythm.</b> Read the crashing ECG and compare two surface recordings in the ICU.</span></div>' +
              '<div class="fact-line"><span class="fi">2</span><span><b>Model the signal.</b> Solve one medium derivative, then recover the checksum-verified original recording and the emergency tissue feed in the Monitoring Room.</span></div>' +
              '<div class="fact-line"><span class="fi">3</span><span><b>Choose depth and reconstruct.</b> Confirm the myocardial layer on the holographic heart, then lock ventricle, region, depth and size in the Operating Room.</span></div>' +
              '<div class="fact-line"><span class="fi">!</span><span><b>Sabotage every ~18 seconds.</b> Recovering from sabotage at the corridor panel is optional but often restores access quickly and logs more evidence.</span></div>' +
              '<div class="fact-line"><span class="fi">&#8635;</span><span><b>Revise until time expires.</b> An insufficient reconstruction is rejected, not finalised. The clock keeps running while you revise.</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="cfg-panel panel scroll-y">' +
            '<div class="section-title">Shift Clock</div>' +
            '<div class="cfg-row"><div class="cfg-label">Code Blue clock<small>Total time before flatline</small></div><div class="seg small" id="survSeg">' + segs + '</div></div>' +
            '<div class="cfg-note">A <b>' + fmtTime(survivalCfg.minutes * 60) + '</b> window. Your reconstruction needs the ventricle, region and depth all correct; size only improves accuracy. Failing to lock a sufficient reconstruction before time expires ends the run.</div>' +
            '<div class="cfg-note">There are no emergency meetings in Survival and the imposter objective is not required. Imposter identities are revealed on the results screen for learning.</div>' +
            '<div style="margin-top:auto;display:flex;gap:.5rem;flex-wrap:wrap"><button id="survStart" class="btn primary lg">Start Code Blue</button><button id="survBack2" class="btn ghost">Back to Modes</button></div>' +
          '</div>' +
        '</div></div>' +
      '</div>';
    $('survBack').addEventListener('click', function () { play('back'); show('modes'); });
    $('survBack2').addEventListener('click', function () { play('back'); show('modes'); });
    sec.querySelectorAll('[data-min]').forEach(function (b) {
      b.addEventListener('click', function () { survivalCfg.minutes = +b.getAttribute('data-min'); play('click'); show('survival'); });
    });
    $('survStart').addEventListener('click', function () {
      var mins = +survivalCfg.minutes || 3.5;
      withAbandonConfirm(function () {
        var run = HI.Game.startMode('survival', { minutes: mins });
        if (run) { play('success'); show('briefing'); } else toast('Could not start Survival.', 'danger');
      });
    });
  };

  // ------------------------------------------------------------------ online placeholder
  UI.screens.online = function (sec) {
    var p = profile(); if (!p) { show('auth'); return; }
    var savedUrl = (p.settings && p.settings.serverUrl) || '';
    var st = state.onlineStatus || { kind: '', msg: 'Not checked yet. Online multiplayer is not enabled in this offline build.' };
    sec.innerHTML =
      '<div class="page">' +
        '<div class="page-head"><button class="back-btn" id="onlineBack">&#8592; Menu</button><div class="ph-titles"><div class="page-title">Multiplayer Online</div><div class="page-sub">Shared-server social deduction &middot; connectivity check and roadmap</div></div></div>' +
        '<div class="page-body"><div class="online-hero">' +
          '<div class="online-card panel">' +
            '<div class="chip amber" style="align-self:flex-start">Online play is not available in this build</div>' +
            '<div class="task-context">HEART IMPOSTER 1.0 is an offline, single-player game. The case engine, clue generator and scoring rules are server-ready JavaScript modules, but this APK does not bundle a matchmaking or relay server. Nothing here pretends to connect you to other players.</div>' +
            '<div id="onlineStatus" class="online-status ' + (st.kind === 'ok' ? 'ok' : st.kind === 'bad' ? 'bad' : '') + '">' + esc(st.msg) + '</div>' +
            '<div><label class="lbl" for="serverUrl">Game server URL (for a future online build)</label><div class="server-row"><input id="serverUrl" class="input" type="url" inputmode="url" placeholder="https://your-server.example" value="' + esc(savedUrl) + '" maxlength="200"><button id="serverSave" type="button" class="btn sm cyan">Save</button><button id="serverCheck" type="button" class="btn sm ghost">Check /health</button></div></div>' +
            '<div class="cfg-note">The URL is stored only in your local profile settings. Checking it sends a single GET request to <b>/health</b> (4 second timeout) so you can verify a server that implements that endpoint. No account data is sent and no online match is created.</div>' +
            '<div class="online-feature-list">' +
              '<div class="online-feature"><span class="of-ico">1</span><span><b>What is already prepared</b>The deterministic case generator, clue system, task rules, voting logic and scoring live in separate modules that run in Node.js as well as the browser.</span></div>' +
              '<div class="online-feature"><span class="of-ico">2</span><span><b>What a server must add</b>Lobby and room codes, authoritative hidden case state, WebSocket state sync, reconnection, chat, timed meetings, identity and anti-cheat rules.</span></div>' +
              '<div class="online-feature"><span class="of-ico">3</span><span><b>What to play now</b>Use Single-Player Detective, Custom Room or Survival Investigation for complete offline cases against AI-controlled characters.</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="online-card panel">' +
            '<div class="section-title">Planned Online Session</div>' +
            '<div class="online-feature-list">' +
              '<div class="online-feature"><span class="of-ico">&#9679;</span><span><b>Lobby</b>4-8 investigators join a room code. The server assigns a private role and a consistent hidden case.</span></div>' +
              '<div class="online-feature"><span class="of-ico">&#9679;</span><span><b>Exploration</b>Everyone explores the same hospital layout, collects room evidence and completes mathematics tasks that unlock shared data.</span></div>' +
              '<div class="online-feature"><span class="of-ico">&#9679;</span><span><b>Sabotage</b>Imposter players trigger the same cooldown-limited, recoverable incidents used in the single-player rules.</span></div>' +
              '<div class="online-feature"><span class="of-ico">&#9679;</span><span><b>Meetings</b>Players call meetings, present notebook clues, debate and vote. Ties eject nobody; roles are revealed on ejection.</span></div>' +
              '<div class="online-feature"><span class="of-ico">&#9679;</span><span><b>Verdict</b>Surviving investigators file the reconstruction and imposter report together. Both objectives decide the final outcome.</span></div>' +
            '</div>' +
            '<div class="cfg-note" style="margin-top:auto">Server URL is optional. Leaving it blank keeps this build fully offline.</div>' +
          '</div>' +
        '</div></div>' +
      '</div>';
    $('onlineBack').addEventListener('click', function () { play('back'); show('menu'); });
    $('serverSave').addEventListener('click', function () {
      var v = ($('serverUrl').value || '').trim().replace(/\/+$/, '');
      if (v && !/^https?:\/\/[^\s]+$/i.test(v)) { toast('Enter a valid http:// or https:// URL, or leave it blank.', 'warn'); return; }
      HI.Store.updateProfile(function (pp) { pp.settings.serverUrl = v; });
      state.onlineStatus = { kind: '', msg: v ? 'Server URL saved locally. Use Check /health to test reachability.' : 'Server URL cleared. Fully offline.' };
      play('success'); show('online');
    });
    $('serverCheck').addEventListener('click', function () {
      var v = ($('serverUrl').value || '').trim().replace(/\/+$/, '');
      if (!/^https?:\/\/[^\s]+$/i.test(v)) { toast('Enter a valid http:// or https:// server URL first.', 'warn'); return; }
      state.onlineStatus = { kind: '', msg: 'Checking ' + v + '/health ...' };
      show('online');
      var done = false;
      var timer = setTimeout(function () { if (done) return; done = true; state.onlineStatus = { kind: 'bad', msg: 'No response from ' + v + '/health within 4 seconds. Online play remains unavailable in this build.' }; if (state.screen === 'online') show('online'); }, 4000);
      if (typeof root.fetch !== 'function') { clearTimeout(timer); state.onlineStatus = { kind: 'bad', msg: 'This environment has no fetch API.' }; show('online'); return; }
      root.fetch(v + '/health', { method: 'GET', cache: 'no-store' }).then(function (res) {
        if (done) return; done = true; clearTimeout(timer);
        if (res && res.ok) {
          state.onlineStatus = { kind: 'ok', msg: 'Server reachable: /health answered ' + res.status + '. This only confirms connectivity — online matches are not enabled in this offline build.' };
        } else {
          state.onlineStatus = { kind: 'bad', msg: 'Server responded with HTTP ' + (res ? res.status : '?') + '. Online play is not enabled in this build.' };
        }
        if (state.screen === 'online') show('online');
      }).catch(function () {
        if (done) return; done = true; clearTimeout(timer);
        state.onlineStatus = { kind: 'bad', msg: 'Could not reach ' + v + '/health (offline, CORS or no server). Online play remains unavailable in this build.' };
        if (state.screen === 'online') show('online');
      });
    });
  };

  // ------------------------------------------------------------------ profile
  UI.screens.profile = function (sec) {
    var p = profile(); if (!p) { show('auth'); return; }
    applySettings();
    var xp = HI.Store.xpProgress(p.xp || 0);
    var pct = Math.round((xp.into / xp.need) * 100);
    var av = p.avatar || { appearance: 'doctor', palette: 'blue' };
    var st = p.stats || {};
    var acct = HI.Store.currentAccount ? HI.Store.currentAccount() : null;
    var appearances = (HI.APPEARANCES || []).map(function (a) {
      return '<button type="button" class="ava-opt' + (av.appearance === a.id ? ' active' : '') + '" data-app="' + esc(a.id) + '" title="' + esc(a.desc) + '">' + esc(a.name) + '</button>';
    }).join('');
    var pals = Object.keys(HI.PALETTES || {}).map(function (k) {
      var pl = HI.PALETTES[k], unlocked = HI.Store.paletteUnlocked(k);
      return '<button type="button" class="pal-swatch' + (av.palette === k ? ' active' : '') + (unlocked ? '' : ' locked') + '" data-pal="' + esc(k) + '"' + (unlocked ? '' : ' disabled') + ' title="' + esc(pl.name + (unlocked ? '' : ' — locked')) + '" style="background:linear-gradient(135deg,' + esc(pl.color) + ',' + esc(pl.dark) + ')"></button>';
    }).join('');
    var achievementsCount = Object.keys(p.achievements || {}).length;
    var statCards = [
      ['completedInvestigations', 'Cases completed'], ['imposterDetections', 'Imposters caught'], ['mathSolved', 'Maths solved'],
      ['cluesCollected', 'Clues logged'], ['fullVictories', 'Full victories'], ['partialVictories', 'Partial wins'],
      ['survivalWins', 'Code Blue wins'], ['perfectReconstructions', 'Perfect reconstructions']
    ].map(function (x) { return '<div class="stat"><b>' + fmtInt(st[x[0]] || 0) + '</b><span>' + x[1] + '</span></div>'; }).join('');
    sec.innerHTML =
      '<div class="page">' +
        '<div class="page-head"><button class="back-btn" id="profBack">&#8592; Menu</button><div class="ph-titles"><div class="page-title">Investigator Profile</div><div class="page-sub">Identity, avatar, level progression and lifetime statistics</div></div></div>' +
        '<div class="page-body"><div class="prof-layout">' +
          '<div class="prof-col panel scroll-y">' +
            '<div class="prof-preview">' +
              '<div class="prof-ava">' + HI.Avatars.player(p) + '</div>' +
              '<div class="prof-name">' + esc(p.name) + '</div>' +
              '<div class="chip cyan">Level ' + xp.level + ' &middot; ' + esc(p.profileTitle || 'Clinical Investigator') + '</div>' +
              '<div class="xp-bar" style="width:min(100%,13rem)"><div class="xp-fill" style="width:' + pct + '%"></div></div>' +
              '<div class="guide-note">' + fmtInt(xp.into) + ' / ' + fmtInt(xp.need) + ' XP to next level &middot; ' + fmtInt(p.xp || 0) + ' total XP</div>' +
            '</div>' +
            '<div class="stats-grid">' + statCards + '</div>' +
            '<div class="cfg-note" style="margin-top:.2rem">' + (p.isGuest ? '<b>Guest profile:</b> progress is stored only on this device. Register an account from Settings if you want a local username and password.' : '<b>Local account:</b> ' + esc(acct && acct.username || p.name) + (acct && acct.email ? ' &middot; ' + esc(acct.email) : '') + '. Account data never leaves this device.') + '</div>' +
          '</div>' +
          '<div class="prof-col panel scroll-y">' +
            '<div class="section-title">Display Name</div>' +
            '<div class="server-row"><input id="profName" class="input" type="text" maxlength="24" value="' + esc(p.name) + '" placeholder="Investigator name"><button id="profNameSave" type="button" class="btn sm cyan">Save</button></div>' +
            '<div class="guide-note">Shown on the menu and while exploring. Changing this does not change your sign-in username.</div>' +
            '<div class="section-title" style="margin-top:.3rem">Avatar Appearance</div>' +
            '<div class="ava-grid">' + appearances + '</div>' +
            '<div class="section-title" style="margin-top:.3rem">Scrub Palette</div>' +
            '<div class="pal-row">' + pals + '</div>' +
            '<div class="guide-note">Earn achievements to unlock the remaining palettes. ' + achievementsCount + ' / ' + (HI.ACHIEVEMENTS || []).length + ' achievements unlocked. Your avatar changes are saved immediately.</div>' +
            '<div style="margin-top:auto;display:flex;gap:.5rem;flex-wrap:wrap"><button id="profAchievements" class="btn ghost sm">View Achievements</button><button id="profCollection" class="btn ghost sm">Collection</button></div>' +
          '</div>' +
        '</div></div>' +
      '</div>';
    $('profBack').addEventListener('click', function () { play('back'); show('menu'); });
    $('profAchievements').addEventListener('click', function () { play('click'); show('achievements'); });
    $('profCollection').addEventListener('click', function () { play('click'); show('collection'); });
    $('profNameSave').addEventListener('click', function () {
      var name = ($('profName').value || '').trim().replace(/[<>]/g, '');
      if (name.length < 2) { toast('Enter a display name of at least 2 characters.', 'warn'); return; }
      HI.Store.updateProfile(function (pp) { pp.name = name; pp.settings.playerName = name; });
      HI.Store.save(); play('success'); toast('Display name updated.', 'success'); show('profile');
    });
    sec.querySelectorAll('[data-app]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-app');
        HI.Store.updateProfile(function (pp) { pp.avatar = pp.avatar || {}; pp.avatar.appearance = id; });
        play('click'); show('profile');
      });
    });
    sec.querySelectorAll('[data-pal]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-pal');
        if (!HI.Store.paletteUnlocked(id)) { toast('This palette is still locked. Check Achievements for the unlock condition.', 'warn'); return; }
        HI.Store.updateProfile(function (pp) { pp.avatar = pp.avatar || {}; pp.avatar.palette = id; });
        play('click'); show('profile');
      });
    });
  };

  // ------------------------------------------------------------------ collection
  var ROOM_CODE = { corridor: 'C', icu: 'ICU', or: 'OR', monitor: 'ECG', lab: 'LAB', bme: 'BME', archive: 'ARC', staff: 'STF', control: 'CTL' };
  UI.roomCode = function (id) { return ROOM_CODE[id] || String(id || '?').slice(0, 3).toUpperCase(); };
  var CAT_CODE = { electrical: 'E', tissue: 'T', depth: 'D', anatomy: 'A', character: 'P', access: 'L', math: 'M' };
  UI.catCode = function (id) { return CAT_CODE[id] || '?'; };

  UI.screens.collection = function (sec) {
    var p = profile(); if (!p) { show('auth'); return; }
    var chars = (HI.CHARACTERS || []).map(function (c) {
      return '<div class="char-card"><div class="cc-ava">' + HI.Avatars.character(c.id) + '</div><div><div class="cc-name">' + esc(c.name) + '</div><div class="cc-job">' + esc(c.job) + ' &middot; ' + esc(c.profession) + '</div><div class="cc-bio">' + esc(c.bio) + '</div></div></div>';
    }).join('');
    var rooms = Object.keys(HI.ROOMS || {}).map(function (id) {
      var r = HI.ROOMS[id];
      return '<div class="char-card"><div class="cc-ava" style="display:flex;align-items:center;justify-content:center;font-family:var(--ff-title);font-weight:700;font-size:' + (String(ROOM_CODE[id] || '').length > 2 ? '.78rem' : '1rem') + ';color:' + esc(r.accent || '#3dd6ff') + ';background:rgba(10,34,60,.85)">' + esc(ROOM_CODE[id] || '?') + '</div><div><div class="cc-name">' + esc(r.name) + '</div><div class="cc-job" style="color:' + esc(r.accent || '#3dd6ff') + '">' + esc(r.short) + '</div><div class="cc-bio">' + esc(r.desc) + '</div></div></div>';
    }).join('');
    sec.innerHTML =
      '<div class="page">' +
        '<div class="page-head"><button class="back-btn" id="colBack">&#8592; Menu</button><div class="ph-titles"><div class="page-title">Collection</div><div class="page-sub">The eight HeartLab characters and nine rooms of the cardiac unit</div></div></div>' +
        '<div class="page-body scroll-y" style="display:flex;flex-direction:column;gap:.6rem;padding-right:.2rem">' +
          '<div><div class="section-title">Night Shift Cast &middot; 8 Characters</div><div class="gal-grid">' + chars + '</div></div>' +
          '<div><div class="section-title">HeartLab Medical Center &middot; 9 Rooms</div><div class="gal-grid">' + rooms + '</div></div>' +
          '<div class="cfg-note" style="padding-bottom:.4rem">Everyone in the cast can be innocent or an imposter. Profession, appearance and seniority never decide the hidden role &mdash; evidence does.</div>' +
        '</div>' +
      '</div>';
    $('colBack').addEventListener('click', function () { play('back'); show('menu'); });
  };

  // ------------------------------------------------------------------ achievements
  UI.screens.achievements = function (sec) {
    var p = profile(); if (!p) { show('auth'); return; }
    var achs = HI.ACHIEVEMENTS || [];
    var unlocked = p.achievements || {};
    var count = achs.filter(function (a) { return !!unlocked[a.id]; }).length;
    var cards = achs.map(function (a, i) {
      var has = !!unlocked[a.id];
      return '<div class="ach-card' + (has ? ' unlocked' : '') + '"><div class="ac-ico">' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</div><div><div class="ac-name">' + esc(a.name) + '</div><div class="ac-desc">' + esc(a.desc) + '</div><div class="ac-reward">Reward: ' + esc(a.reward) + '</div><div class="ac-state" style="' + (has ? '' : 'color:var(--dim2)') + '">' + (has ? 'Unlocked' : 'Locked') + '</div></div></div>';
    }).join('');
    sec.innerHTML =
      '<div class="page">' +
        '<div class="page-head"><button class="back-btn" id="achBack">&#8592; Menu</button><div class="ph-titles"><div class="page-title">Achievements</div><div class="page-sub">' + count + ' of ' + achs.length + ' unlocked &middot; badges and palettes reward careful investigation</div></div></div>' +
        '<div class="page-body scroll-y" style="padding-right:.2rem"><div class="ach-grid" style="padding-bottom:.4rem">' + cards + '</div></div>' +
      '</div>';
    $('achBack').addEventListener('click', function () { play('back'); show('menu'); });
  };

  // ------------------------------------------------------------------ settings
  function getPath(obj, path) { return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj); }
  function setPath(obj, path, val) { var ks = path.split('.'); var cur = obj; for (var i = 0; i < ks.length - 1; i++) { if (cur[ks[i]] == null) cur[ks[i]] = {}; cur = cur[ks[i]]; } cur[ks[ks.length - 1]] = val; return obj; }

  UI.screens.settings = function (sec) {
    var p = profile(); if (!p) { show('auth'); return; }
    applySettings();
    var s = p.settings;
    var acct = HI.Store.currentAccount ? HI.Store.currentAccount() : null;
    function swRow(label, sub, path, on) {
      return '<div class="set-row"><div class="sr-label"><b>' + label + '</b><small>' + sub + '</small></div><button type="button" class="switch' + (on ? ' on' : '') + '" data-toggle="' + path + '" aria-label="' + label + '"><i></i></button></div>';
    }
    function volRow(label, sub, key, val) {
      return '<div class="set-row"><div class="sr-label"><b>' + label + '</b><small>' + sub + '</small></div><input type="range" min="0" max="1" step="0.05" data-vol="' + key + '" value="' + (+val) + '" aria-label="' + label + ' volume"></div>';
    }
    var low = s.graphics === 'low';
    sec.innerHTML =
      '<div class="page">' +
        '<div class="page-head"><button class="back-btn" id="setBack">&#8592; Menu</button><div class="ph-titles"><div class="page-title">Settings</div><div class="page-sub">Audio, graphics, accessibility, account and local data</div></div></div>' +
        '<div class="page-body"><div class="set-layout">' +
          '<div class="set-panel panel scroll-y">' +
            '<div class="section-title">Audio</div>' +
            swRow('Music', 'Ambient synthesiser and menu score', 'enabled.music', !!(s.enabled && s.enabled.music)) +
            volRow('Music volume', 'Background score level', 'music', (s.volumes && s.volumes.music != null) ? s.volumes.music : .45) +
            swRow('Sound effects', 'Clicks, alerts, clues and monitors', 'enabled.sfx', !!(s.enabled && s.enabled.sfx)) +
            volRow('Sound effects volume', 'UI and gameplay feedback', 'sfx', (s.volumes && s.volumes.sfx != null) ? s.volumes.sfx : .7) +
            swRow('Hospital ambience', 'Corridor hum and monitor beds while exploring', 'enabled.ambience', !!(s.enabled && s.enabled.ambience)) +
            volRow('Ambience volume', 'Background hospital atmosphere', 'ambience', (s.volumes && s.volumes.ambience != null) ? s.volumes.ambience : .4) +
            '<div class="section-title" style="margin-top:.35rem">Graphics &amp; Accessibility</div>' +
            swRow('Low graphics mode', 'Reduces animated background effects for slower devices', 'gfx.low', low) +
            swRow('High contrast', 'Stronger text and border contrast', 'hc', !!s.highContrast) +
            swRow('Large text', 'Increases interface text size', 'big', !!s.largeText) +
            swRow('Tutorial tips', 'Show the Level 1 tutorial and helpful hints', 'tut', s.tutorial !== false) +
            swRow('Notifications', 'Toast messages for routine clues and actions', 'notif', s.notifications !== false) +
          '</div>' +
          '<div class="set-panel panel scroll-y">' +
            '<div class="section-title">Account &amp; Progress</div>' +
            '<div class="set-row"><div class="sr-label"><b>' + esc(p.name) + '</b><small>' + (p.isGuest ? 'Guest profile &middot; saved on this device only' : 'Local account &middot; ' + esc(acct && acct.username || p.name) + (acct && acct.email ? ' &middot; ' + esc(acct.email) : '')) + '</small></div><span class="chip ' + (p.isGuest ? 'amber' : 'green') + '">' + (p.isGuest ? 'Guest' : 'Local account') + '</span></div>' +
            '<div class="set-row"><div class="sr-label"><b>Username</b><small>' + (p.isGuest ? 'Register for a local account to add a password (account registration is on the sign-out screen).' : 'Local display username used to sign in on this device.') + '</small></div><span class="chip dim">' + esc(p.isGuest ? 'guest' : (acct && acct.username) || p.name) + '</span></div>' +
            '<div class="about-text" style="margin-top:.15rem"><b>HEART IMPOSTER 1.0</b> &middot; offline medical social-deduction simulation. All patients, staff, scans and measurements are fictional. Nothing here is medical advice or a validated diagnostic method.</div>' +
            '<div class="set-actions">' +
              '<button type="button" id="setExport" class="btn ghost sm">Export Profile Data</button>' +
              '<button type="button" id="setReset" class="btn danger sm">Reset Progress</button>' +
              '<button type="button" id="setSignout" class="btn ghost sm">Sign Out</button>' +
            '</div>' +
            '<div class="set-row" style="margin-top:.2rem"><div class="sr-label"><b>Online multiplayer</b><small>This build runs offline. A future server URL can be configured on the multiplayer page.</small></div><span class="chip dim">Offline</span></div>' +
            '<div class="cfg-note" style="margin-top:auto">Settings save automatically. Audio changes apply immediately; some animations respect the reduced-graphics setting.</div>' +
          '</div>' +
        '</div></div>' +
      '</div>';
    $('setBack').addEventListener('click', function () { play('back'); show('menu'); });

    sec.querySelectorAll('.switch[data-toggle]').forEach(function (b) {
      b.addEventListener('click', function () {
        var path = b.getAttribute('data-toggle');
        HI.Store.updateProfile(function (pp) {
          pp.settings = pp.settings || HI.Store.defaultSettings();
          if (path === 'gfx.low') pp.settings.graphics = pp.settings.graphics === 'low' ? 'high' : 'low';
          else if (path === 'hc') pp.settings.highContrast = !pp.settings.highContrast;
          else if (path === 'big') pp.settings.largeText = !pp.settings.largeText;
          else if (path === 'tut') {
            var now = !(pp.settings.tutorial !== false);
            pp.settings.tutorial = now;
            if (now) pp.tutorialSeen = false;
          }
          else if (path === 'notif') pp.settings.notifications = pp.settings.notifications === false;
          else {
            pp.settings.enabled = pp.settings.enabled || {};
            pp.settings.enabled[path.split('.')[1]] = !pp.settings.enabled[path.split('.')[1]];
          }
        });
        play('click'); applySettings(); show('settings');
      });
    });
    sec.querySelectorAll('input[data-vol]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var k = inp.getAttribute('data-vol'), v = Math.max(0, Math.min(1, +inp.value || 0));
        HI.Store.updateProfile(function (pp) { pp.settings.volumes = pp.settings.volumes || {}; pp.settings.volumes[k] = v; });
        applySettings();
      });
      inp.addEventListener('change', function () { play('click'); });
    });
    $('setExport').addEventListener('click', function () {
      var data = HI.Store.exportProfile();
      var e = openModal({
        size: 'lg', kicker: 'Local data', title: 'Exported Profile Data',
        body: '<div class="task-context">This JSON snapshot contains your local profile, progress and salted password hash. Keep it private. It is displayed locally and is not uploaded anywhere.</div><textarea class="input profile-export" readonly>' + esc(data) + '</textarea>',
        foot: '<button type="button" class="btn cyan js-close">Close</button>', selectable: true
      });
      if (e) { var c = e.modal.querySelector('.js-close'); if (c) c.addEventListener('click', function () { UI.closeModal(e); }); var ta = e.modal.querySelector('textarea'); if (ta) { ta.focus(); ta.select(); } }
    });
    $('setReset').addEventListener('click', function () {
      UI.confirm({
        kicker: 'Local data', title: 'Reset all progress?', danger: true, confirmText: 'Reset Progress',
        body: 'This resets XP, level progress, achievements, statistics and the active investigation for ' + esc(p.name) + '. Your display name, avatar and settings are kept. This cannot be undone.',
        onConfirm: function () {
          HI.Store.resetCurrentProgress(); applySettings(); play('back'); toast('Progress reset.', 'success'); show('settings');
        }
      });
    });
    $('setSignout').addEventListener('click', function () {
      var save = HI.Game.peekActiveSave();
      UI.confirm({
        kicker: 'Account', title: 'Sign out?', body: save ? 'Your active investigation is saved to this account. Sign in again to continue.' : 'You will return to the sign-in screen. Local progress stays on this device.', confirmText: 'Sign Out', cancelText: 'Stay',
        onConfirm: function () { HI.Store.signOut(); applySettings(); play('back'); show('auth'); }
      });
    });
  };

  // ------------------------------------------------------------------ how to play
  UI.screens.howto = function (sec) {
    var slides = HI.HOW_TO || [];
    var i = Math.max(0, Math.min(slides.length - 1, state.howtoSlide || 0));
    state.howtoSlide = i;
    var sl = slides[i] || { title: '', text: '' };
    var dots = slides.map(function (_, k) { return '<i class="' + (k === i ? 'on' : '') + '"></i>'; }).join('');
    sec.innerHTML =
      '<div class="page">' +
        '<div class="page-head"><button class="back-btn" id="howBack">&#8592; Menu</button><div class="ph-titles"><div class="page-title">How to Play</div><div class="page-sub">Investigation guide &middot; ' + (i + 1) + ' of ' + slides.length + '</div></div></div>' +
        '<div class="page-body"><div class="howto-wrap">' +
          '<div class="howto-card panel">' +
            '<div class="howto-ico">' + (i + 1) + '</div>' +
            '<div><div class="modal-kicker" style="margin-bottom:.2rem">Step ' + (i + 1) + ' of ' + slides.length + '</div><h3>' + esc(sl.title) + '</h3><p>' + esc(sl.text) + '</p></div>' +
          '</div>' +
          '<div class="howto-nav">' +
            '<button type="button" class="btn ghost" id="howPrev"' + (i === 0 ? ' disabled' : '') + '>&#8592; Back</button>' +
            '<div class="howto-dots">' + dots + '</div>' +
            (i < slides.length - 1 ? '<button type="button" class="btn primary" id="howNext">Next &#8594;</button>' : '<button type="button" class="btn primary" id="howDone">Start Investigating</button>') +
          '</div>' +
        '</div></div>' +
      '</div>';
    function goHome() { play('back'); show('menu'); }
    $('howBack').addEventListener('click', goHome);
    var prev = $('howPrev'); if (prev) prev.addEventListener('click', function () { if (state.howtoSlide > 0) { state.howtoSlide--; play('click'); show('howto'); } });
    var next = $('howNext'); if (next) next.addEventListener('click', function () { state.howtoSlide = Math.min(slides.length - 1, state.howtoSlide + 1); play('click'); show('howto'); });
    var done = $('howDone'); if (done) done.addEventListener('click', goHome);
  };

  // ------------------------------------------------------------------ briefing
  UI.screens.briefing = function (sec) {
    var run = HI.Game.getRun();
    if (!run) {
      var resumed = HI.Game.resumeActive();
      run = HI.Game.getRun();
      if (!resumed || !run) { toast('No investigation is ready to brief.', 'warn'); show('menu'); return; }
    }
    var campaign = HI.Game.getCampaign();
    if (!campaign) { show('menu'); return; }
    var lvl = run.level || {};
    var c = campaign.caseObj || {};
    var isSurvival = !!lvl.survival;
    var hasFinal = !!lvl.hasFinal || run.mode === 'custom' || (run.mode === 'campaign' && lvl.n === 5);
    var kicker = run.mode === 'campaign' ? 'Case Briefing &middot; Level ' + (lvl.n || 1) + ' of 5' : (run.mode === 'survival' ? 'Code Blue Briefing' : 'Custom Case Briefing');
    var roomsChips = (lvl.rooms || []).map(function (id) { var rm = roomMeta(id); return '<span class="chip ghost">' + esc(rm.short) + '</span>'; }).join('');
    var sabLabel;
    if (isSurvival) sabLabel = 'Frequent (about every 18s)';
    else if (!run.sabotage || !run.sabotage.max) sabLabel = 'Off';
    else {
      var iv = lvl.sabotageInterval || 90;
      sabLabel = (iv <= 45 ? 'Frequent' : iv <= 80 ? 'Active' : 'Occasional') + ' &middot; up to ' + run.sabotage.max + ' incident' + (run.sabotage.max > 1 ? 's' : '') + ', each recoverable';
    }
    var objHtml = '';
    if (isSurvival) {
      objHtml += '<div class="fact-line"><span class="fi">1</span><span><b>Reconstruct the hidden scar</b> accurately before the Code Blue clock reaches zero. Ventricle, region and depth must all be correct; size improves accuracy.</span></div>' +
        '<div class="fact-line"><span class="fi">!</span><span><b>Revisable submission.</b> An insufficient reconstruction is rejected so you can revise &mdash; but the timer keeps running. A sufficient one ends the run immediately.</span></div>';
    } else if (hasFinal) {
      objHtml += '<div class="fact-line"><span class="fi">1</span><span><b>Identify every imposter.</b> Name them in the Final Report. You may also remove one by winning an emergency vote; removed imposters still count as caught.</span></div>' +
        '<div class="fact-line"><span class="fi">2</span><span><b>Reconstruct the hidden scar.</b> Submit ventricle, region, depth layer and size at the Reconstruction Console. Both objectives are needed for Full Victory; either one alone earns a Partial Victory.</span></div>';
    } else {
      objHtml += '<div class="fact-line"><span class="fi">1</span><span><b>Complete every task before the shift clock expires.</b> Your clues, notes and reconstruction evidence carry forward to the next level.</span></div>' +
        '<div class="fact-line"><span class="fi">2</span><span><b>The imposter verdict is filed in Level 5.</b> Use this level to gather access records, statements and contradictions while there is still time.</span></div>';
    }
    sec.innerHTML =
      '<div class="brief-wrap"><div class="brief-card panel">' +
        '<div class="brief-main">' +
          '<div class="brief-kicker">' + kicker + '</div>' +
          '<div class="brief-title">' + esc(lvl.title || 'Investigation') + '</div>' +
          '<div class="brief-sub">' + esc(lvl.subtitle || '') + '</div>' +
          '<div class="brief-theme">' + esc(lvl.theme || 'Gather evidence and find the truth.') + '</div>' +
          '<div class="section-title" style="margin-top:.25rem">Your Objectives</div>' +
          '<div class="fact-list">' + objHtml + '</div>' +
          '<div style="margin-top:.35rem"><div class="section-title">Rooms In Play</div><div class="brief-rooms">' + roomsChips + '</div></div>' +
          '<div class="brief-actions">' +
            '<button type="button" id="briefStart" class="btn primary lg">' + (isSurvival ? 'Start Code Blue' : 'Enter Investigation') + '</button>' +
            '<button type="button" id="briefBack" class="btn ghost">Save &amp; Return to Menu</button>' +
          '</div>' +
        '</div>' +
        '<div class="brief-side scroll-y">' +
          '<div class="section-title">Shift Summary</div>' +
          '<div class="fact-list">' +
            '<div class="fact-line"><span class="fi">T</span><span>Shift clock: <b>' + fmtTime(run.timeTotal) + '</b> (' + esc(run.mode === 'survival' ? 'Code Blue' : (run.mode === 'custom' ? 'custom length' : 'this level')) + ')</span></div>' +
            '<div class="fact-line"><span class="fi">M</span><span>Emergency meetings: <b>' + (isSurvival ? 'None' : (lvl.meetings || 0)) + '</b></span></div>' +
            '<div class="fact-line"><span class="fi">&int;</span><span>Mathematics: <b>' + esc(lvl.mathLabel || 'Calculus') + '</b></span></div>' +
            '<div class="fact-line"><span class="fi">!</span><span>Sabotage: <b>' + sabLabel + '</b></span></div>' +
            '<div class="fact-line"><span class="fi">#</span><span>Base tasks: <b>' + run.baseTaskCount + '</b> &middot; Case code: <b>' + esc(c.caseCode || 'CASE') + '</b></span></div>' +
            '<div class="fact-line"><span class="fi">C</span><span>Carried clues in notebook: <b>' + (run.clues ? run.clues.length : 0) + '</b></span></div>' +
          '</div>' +
          '<div class="cfg-note" style="margin-top:.4rem">Move with the joystick or WASD / arrow keys, then press <b>E</b>, <b>Space</b> or the round INTERACT button near a glowing object or person. Open the Notebook, Suspects and Map from the top bar.</div>' +
          '<div class="cfg-note">The shift clock <b>does not run on this briefing screen</b>. It starts when you enter and keeps running while you read task screens, the notebook or the map. Use Pause to stop it.</div>' +
          '<div class="guide-note" style="margin-top:auto;align-self:flex-start;color:var(--dim2);font-size:.68rem">HeartLab Medical Center &middot; fictional simulation</div>' +
        '</div>' +
      '</div></div>';
    $('briefStart').addEventListener('click', function () { play('door'); show('game'); });
    $('briefBack').addEventListener('click', function () { HI.Game.saveNow(); play('back'); show('menu'); });
  };

  // ------------------------------------------------------------------ results
  UI.screens.results = function (sec, params) {
    var r = params || state.result || HI.Game.getLastResult();
    if (!r) { show('menu'); return; }
    state.result = r;
    var isPrelim = r.mode === 'campaign' && (r.levelN || 0) < 5;
    var headCls = r.partial ? 'partial' : (r.victory ? 'win' : 'lose');
    var badge = r.partial ? '~' : (r.victory ? '&#10003;' : '&#10005;');
    function objStatusLabel(o) {
      return ({ success: 'Secured', secured: 'Secured', pending: 'Filed later', in_progress: 'In progress', not_submitted: 'Not submitted', failed: 'Not secured', not_required: 'Not required' })[o.status] || String(o.status || '');
    }
    function objClass(o) {
      if (o.status === 'success' || o.status === 'secured') return 'ok';
      if (o.status === 'pending' || o.status === 'in_progress') return 'skip';
      return 'bad';
    }
    var objsHtml = (r.objectives || []).map(function (o) {
      var meter = '';
      if (o.id === 'reconstruction' && typeof o.percent === 'number' && (r.reconstruction && r.reconstruction.exists)) {
        meter = '<div class="res-meter"><i style="width:' + Math.max(0, Math.min(100, o.percent)) + '%"></i></div><div class="res-meter-label">Accuracy ' + o.percent + '% &middot; ' + (o.perfect ? 'Perfect' : o.sufficient ? 'Sufficient' : 'Insufficient') + '</div>';
      }
      return '<div class="res-obj ' + objClass(o) + '"><div class="ro-head"><b>' + esc(o.name) + '</b><span>' + objStatusLabel(o) + '</span></div><div class="ro-detail">' + esc(o.detail || '') + '</div>' + meter + '</div>';
    }).join('');
    var statsHtml = '<div class="res-stats">' +
      '<span class="chip dim">Time used ' + fmtTime(r.timeUsed) + '</span>' +
      '<span class="chip dim">Clues ' + fmtInt(r.cluesCount) + '</span>' +
      '<span class="chip dim">Maths solved ' + fmtInt((r.stats && r.stats.mathSolved) || 0) + '</span>' +
      '<span class="chip dim">Recoveries ' + fmtInt((r.stats && r.stats.sabotageRecovered) || 0) + '</span>' +
      '</div>';
    var linesHtml = (r.lines || []).map(function (l) { return '<div class="res-line">' + esc(l) + '</div>'; }).join('');
    var achHtml = (r.achievements || []).length
      ? '<div class="res-ach">' + r.achievements.map(function (a) { return '<span class="chip amber">Achievement: ' + esc(a.name) + '</span>'; }).join('') + '</div>'
      : '<div class="guide-note">No new achievements this run.</div>';
    var col2, col3;
    if (isPrelim) {
      col2 = '<div class="res-col panel scroll-y"><div class="section-title">Level Debrief</div><div class="res-list">' + linesHtml + '</div>' + statsHtml + '</div>';
      col3 = '<div class="res-col panel scroll-y"><div class="section-title">Sealed Case File</div>' +
        '<div class="res-sealed"><div class="rs-tag">Preliminary Level</div><div class="rs-title">The imposter identities and the hidden scar remain sealed.</div>' +
        '<div class="rs-text">Level ' + (r.levelN || 1) + ' builds the evidence for the full case. Your notebook, marked clues, suspect notes and reconstruction findings travel with you to the next level. Everything is revealed and scored in <b>Level 5 &mdash; The Final Verdict</b>.</div>' +
        '<div class="rs-code">Case code ' + esc(r.caseCode || 'FILE') + '</div></div>' +
        '<div class="section-title" style="margin-top:.55rem">Achievements</div>' + achHtml + '</div>';
    } else {
      var imps = (r.imposters || []).map(function (im) {
        var status = im.caughtBy === 'vote' ? 'Caught by vote' : im.caughtBy === 'final' ? 'Named in final report' : 'Never caught';
        var meta = im.meta || {};
        return '<div class="imp-card ' + (im.atLarge ? 'large' : 'caught') + '"><div class="imp-ava">' + avatarChar(im.id) + '</div><div class="imp-info"><b>' + esc(meta.short || meta.name || im.id) + '</b><small>' + esc(meta.job || meta.profession || '') + '</small><span class="imp-status">' + status + '</span></div></div>';
      }).join('');
      var innocents = (r.innocentsEliminated || []).length
        ? '<div class="res-line" style="margin-top:.2rem">Innocents removed by vote: ' + esc(r.innocentsEliminated.map(function (x) { return (x.meta && (x.meta.short || x.meta.name)) || x.id; }).join(', ')) + '.</div>'
        : '';
      col2 = '<div class="res-col panel scroll-y"><div class="section-title">Case Truth</div>' +
        '<div class="res-target-line">' + esc(r.targetPretty && r.targetPretty.line || '') + '</div>' +
        '<div class="res-list" style="margin-top:.25rem">' + linesHtml + '</div>' + statsHtml + '</div>';
      col3 = '<div class="res-col panel scroll-y"><div class="section-title">Imposters &middot; ' + (r.caughtCount || 0) + ' / ' + (r.totalImposters || 0) + ' caught</div>' +
        '<div class="res-imps">' + imps + '</div>' + innocents +
        '<div class="section-title" style="margin-top:.35rem">Achievements</div>' + achHtml + '</div>';
    }
    var footBtns = '';
    if (r.mode === 'campaign') {
      if (r.next && r.next.canRetry) footBtns += '<button type="button" id="resRetry" class="btn primary">Retry Level</button>';
      else if (r.next && r.next.campaign && r.next.nextLevel && r.next.nextLevel <= 5) footBtns += '<button type="button" id="resNext" class="btn primary">Next: ' + esc(r.next.nextTitle || ('Level ' + r.next.nextLevel)) + ' &#8594;</button>';
      footBtns += '<button type="button" id="resMenu" class="btn ghost">Main Menu</button>';
    } else {
      footBtns += '<button type="button" id="resRetry" class="btn ' + (r.defeat ? 'primary' : 'cyan') + '">' + (r.defeat ? 'Try Again' : 'Play Again') + '</button>';
      footBtns += '<button type="button" id="resMenu" class="btn ghost">Main Menu</button>';
    }
    var footNote = 'Case ' + esc(r.caseCode || '') + ' &middot; ' + esc(r.modeName || '') + (r.mode === 'campaign' ? (r.levelN ? ' &middot; Level ' + r.levelN : '') : '') + (r.next && r.next.campaignComplete ? ' &middot; Campaign complete' : '');
    sec.innerHTML =
      '<div class="results-wrap">' +
        '<div class="res-head ' + headCls + '">' +
          '<div class="res-badge">' + badge + '</div>' +
          '<div class="res-titles"><div class="res-title">' + esc(r.title) + '</div><div class="res-sub">' + esc(r.subtitle) + '</div></div>' +
          '<div class="res-score">' +
            '<div class="rs-box"><b>' + fmtInt(r.score) + '</b><span>Score</span></div>' +
            '<div class="rs-box"><b>+' + fmtInt(r.xpGained) + '</b><span>XP</span></div>' +
            '<div class="rs-box"><b>' + fmtTime(r.timeUsed) + '</b><span>Time</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="res-body">' +
          '<div class="res-col panel scroll-y"><div class="section-title">Objectives</div>' + objsHtml +
            '<div class="section-title" style="margin-top:.35rem">Run Summary</div>' +
            '<div class="fact-list">' +
              (r.mode === 'campaign' && r.next && r.next.campaignComplete ? '<div class="fact-line"><span class="fi">*</span><span><b>Campaign complete.</b> All five levels have been tackled with this case.</span></div>' : '') +
              (r.mode === 'campaign' && r.next && r.next.campaign && r.next.nextLevel <= 5 && !r.next.canRetry ? '<div class="fact-line"><span class="fi">&#8594;</span><span>Next case file: <b>Level ' + r.next.nextLevel + ' &mdash; ' + esc(r.next.nextTitle || '') + '</b></span></div>' : '') +
              '<div class="fact-line"><span class="fi">C</span><span>Clues in notebook: <b>' + fmtInt(r.cluesCount) + '</b></span></div>' +
              '<div class="fact-line"><span class="fi">M</span><span>Meetings held: <b>' + fmtInt((r.stats && r.stats.meetings) || 0) + '</b> &middot; votes cast: <b>' + fmtInt((r.stats && r.stats.votes) || 0) + '</b></span></div>' +
            '</div>' +
          '</div>' +
          col2 + col3 +
        '</div>' +
        '<div class="res-actions"><div class="res-foot-note">' + footNote + '</div>' + footBtns + '</div>' +
      '</div>';
    var retry = $('resRetry');
    if (retry) retry.addEventListener('click', function () {
      play('click');
      var ok = false;
      if (r.mode === 'campaign') { HI.Game.retryLevel(); ok = !!HI.Game.getRun(); }
      else { HI.Game.startMode(r.mode, r.config || {}); ok = !!HI.Game.getRun(); }
      if (ok) show('briefing'); else { toast('Could not start the retry.', 'danger'); show('menu'); }
    });
    var next = $('resNext');
    if (next) next.addEventListener('click', function () {
      play('click');
      var run = HI.Game.startNextLevel();
      if (run) show('briefing'); else { toast('The next level is not available. Returning to the menu.', 'warn'); show('menu'); }
    });
    var menuBtn = $('resMenu');
    if (menuBtn) menuBtn.addEventListener('click', function () { play('back'); show('menu'); });
    if (r.victory) play('victory'); else play('defeat');
  };

  // ------------------------------------------------------------------ game screen + HUD
  function setText(id, text) { var el = $(id); if (el && el.textContent !== String(text)) el.textContent = String(text); }

  function updateHud(force) {
    if (state.screen !== 'game') return;
    var run = HI.Game.getRun(); if (!run) return;
    var roomId = HI.World.getRoom();
    var meta = roomMeta(roomId);
    setText('hudRoom', meta.name);
    setText('hudRoomSub', 'HeartLab Medical Center \u00b7 ' + ((run.level && run.level.title) || ''));
    var t = Math.max(0, Math.ceil(run.timeLeft || 0));
    setText('hudTime', fmtTime(t));
    var tw = $('hudTimeWrap');
    if (tw) { tw.classList.toggle('warn', t <= 60 && t > 20); tw.classList.toggle('danger', t <= 20); }
    var baseDone = 0, baseTotal = 0;
    (run.tasks || []).forEach(function (task) {
      if (task.dynamic) return;
      baseTotal++;
      if (run.taskState[task.id] === 'done') baseDone++;
    });
    setText('hudTasks', baseDone + '/' + baseTotal);
    setText('hudScore', fmtInt(run.score || 0));
    setText('hudClueBadge', String((run.clues || []).length));

    var meet = $('hudMeeting'), mb = $('hudMeetBadge');
    var noMeet = !!(run.level && run.level.survival) || !!run.playerEjected;
    var sabActive = !!(run.sabotage && run.sabotage.active);
    var canCall = !noMeet && run.meetingsLeft > 0 && run.meetingCooldown <= 0 && !sabActive;
    setText('hudMeetBadge', noMeet ? '-' : String(Math.max(0, run.meetingsLeft || 0)));
    if (meet) {
      meet.classList.toggle('dimmed', !canCall);
      meet.title = noMeet ? 'No meetings are available in this mode'
        : (run.playerEjected ? 'You were removed from the floor'
          : (run.meetingCooldown > 0 ? 'Meeting cooldown: ' + Math.ceil(run.meetingCooldown) + 's'
            : (run.meetingsLeft <= 0 ? 'No emergency meetings remain'
              : (sabActive ? 'Resolve the active sabotage before calling a meeting' : 'Call an emergency meeting (cooldown after each vote)'))));
    }

    var objImp = $('objImposter'), objImpText = $('objImposterText');
    if (objImp && objImpText) {
      objImp.className = 'obj-chip';
      if (run.level && run.level.survival) {
        objImp.classList.add('dim');
        objImpText.textContent = 'not required in Code Blue';
      } else if (run.mode === 'campaign' && (run.level.n || 0) < 5) {
        objImp.classList.add('dim');
        objImpText.textContent = 'verdict filed in Level 5';
      } else {
        var caught = 0;
        (run.eliminated || []).forEach(function (e) { if (e.role === 'imposter') caught++; });
        if (caught > 0) objImp.classList.add('warn');
        objImpText.textContent = caught > 0 ? ('caught ' + caught + ' by vote \u00b7 file the report') : 'file the final report';
      }
    }
    var objScar = $('objScar'), objScarText = $('objScarText');
    if (objScar && objScarText) {
      objScar.className = 'obj-chip';
      function has(id) { return (run.clues || []).some(function (cl) { return cl && cl.id === id; }); }
      var dims = [];
      if (has('signal_original') || has('final_map') || has('recon_region')) dims.push('ventricle');
      if (has('ecg_compare') || has('signal_original') || has('recon_region') || has('final_map')) dims.push('region');
      if (has('depth_confirm') || has('recon_region') || has('final_map')) dims.push('depth');
      if (has('lab_integral') || has('final_map')) dims.push('size');
      if (run.reconstruction) {
        objScar.classList.add(dims.length >= 4 ? 'good' : 'warn');
        objScarText.textContent = 'submitted' + (dims.length ? ' \u00b7 ' + dims.length + '/4 dimensions evidenced' : '');
      } else if (dims.length) {
        objScar.classList.add('warn');
        objScarText.textContent = dims.join(', ') + ' evidenced';
      } else {
        objScar.classList.add('dim');
        objScarText.textContent = 'no evidence yet';
      }
    }

    // sabotage banner
    var banner = $('sabBanner');
    var act = run.sabotage && run.sabotage.active;
    if (banner) {
      if (act) {
        var target = roomMeta(act.targetRoom);
        var key = act.id + '|' + target.short;
        if (banner.getAttribute('data-sab') !== key) {
          banner.setAttribute('data-sab', key);
          setText('sabIco', '!');
          setText('sabTitle', act.title || 'Sabotage');
          var sabSub = $('sabSub');
          if (sabSub) sabSub.innerHTML = esc(act.context || '') + ' <b>Recover at the Main Corridor access panel for the ' + esc(target.short) + '.</b>';
        }
        banner.classList.remove('hide');
        setText('sabTime', fmtTime(Math.ceil(act.remaining || 0)));
        var fill = $('sabBarFill');
        if (fill) fill.style.width = Math.max(0, Math.min(100, act.total ? (act.remaining / act.total) * 100 : 0)) + '%';
      } else {
        banner.classList.add('hide');
        banner.removeAttribute('data-sab');
      }
    }

    // nearest interaction prompt
    var nearest = HI.World.getNearest();
    var prompt = $('interactPrompt'), btn = $('btnInteract');
    if (!prompt || !btn) return;
    if (!nearest) {
      prompt.classList.add('hide');
      btn.classList.remove('ready', 'blocked');
      setText('btnInteractLabel', 'Interact');
      setText('btnInteractSub', 'nearby');
      return;
    }
    var ipKey = 'CHECK', ipLabel = nearest.label || 'Object', ipCls = '', btnSub = 'nearby', btnLabel = 'CHECK';
    if (nearest.type === 'npc') {
      var nm = nearest.meta || {};
      ipKey = 'TALK'; ipLabel = 'Talk to ' + (nm.short || nm.name || nearest.label || 'character'); ipCls = ''; btnLabel = 'TALK'; btnSub = 'interview';
    } else if (nearest.obj && nearest.obj.type === 'corridorDoor') {
      var trm = roomMeta(nearest.targetRoom);
      var ti = nearest.taskInfo;
      if (ti && ti.task && ti.task.dynamic && ti.status !== 'done') {
        ipKey = 'RECOVER'; ipLabel = ti.task.title; ipCls = ''; btnLabel = 'RECOVER'; btnSub = 'sabotage';
      } else if (HI.Game.roomLocked(nearest.targetRoom)) {
        ipKey = 'LOCKED'; ipLabel = 'Locked: ' + trm.short; ipCls = 'locked'; btnLabel = 'LOCKED'; btnSub = 'lockdown';
      } else {
        ipKey = 'TRAVEL'; ipLabel = 'Go to ' + trm.short; ipCls = ''; btnLabel = 'ENTER'; btnSub = 'travel';
      }
    } else if (nearest.obj && nearest.obj.type === 'door') {
      ipKey = 'EXIT'; ipLabel = 'Exit to ' + (roomMeta(nearest.targetRoom || nearest.obj.target).short || 'Corridor'); ipCls = ''; btnLabel = 'EXIT'; btnSub = 'leave';
    } else if (nearest.taskInfo && nearest.taskInfo.task) {
      var task = nearest.taskInfo.task, status = nearest.taskInfo.status;
      ipLabel = task.title || nearest.label || 'Object';
      if (status === 'available') {
        ipKey = task.dynamic ? 'RECOVER' : 'INVESTIGATE'; btnLabel = task.dynamic ? 'RECOVER' : 'INVESTIGATE'; btnSub = task.dynamic ? 'sabotage' : 'open';
        if (task.kind === 'choice' || task.kind === 'math') { btnLabel = 'ANALYSE'; btnSub = task.kind; }
        else if (task.kind === 'brief') { btnLabel = 'CHECK'; btnSub = 'inspect'; }
        else if (task.kind === 'audit') { btnLabel = 'AUDIT'; btnSub = 'access log'; }
        else if (task.kind === 'anatomy') { btnLabel = 'SCAN'; btnSub = 'heart model'; }
        else if (task.kind === 'depth') { btnLabel = 'SELECT'; btnSub = 'depth layer'; }
        else if (task.kind === 'recon') { btnLabel = 'RECONSTRUCT'; btnSub = 'scar'; }
        else if (task.kind === 'final') { btnLabel = 'FILE REPORT'; btnSub = 'verdict'; }
      } else if (status === 'locked') {
        ipKey = 'LOCKED'; ipCls = 'locked'; btnLabel = 'LOCKED'; btnSub = 'prerequisite';
        var miss = nearest.taskInfo.missing || [];
        if (miss.length) ipLabel = (task.title || 'Task') + ' \u2014 needs: ' + miss.map(function (m) { return m.title || m; }).join(', ');
      } else if (status === 'blocked') {
        ipKey = 'BLOCKED'; ipCls = 'blocked'; btnLabel = 'BLOCKED'; btnSub = 'sabotage';
      } else {
        ipKey = 'REVIEW'; ipCls = 'done'; btnLabel = 'VIEW'; btnSub = 'completed';
      }
    } else {
      ipKey = 'CHECK'; ipLabel = nearest.label || 'Object'; ipCls = ''; btnLabel = 'CHECK'; btnSub = 'inspect';
    }
    prompt.className = 'interact-prompt' + (ipCls ? ' ' + ipCls : '');
    setText('ipKey', ipKey);
    setText('ipLabel', ipLabel);
    btn.className = 'btn-interact ready' + (ipCls === 'blocked' || ipCls === 'locked' ? ' blocked' : '');
    setText('btnInteractLabel', btnLabel);
    setText('btnInteractSub', btnSub);
  }
  UI.updateHud = updateHud;

  function tickGame() {
    if (state.screen !== 'game') return;
    var now = performance.now();
    var dt = (now - state.lastTick) / 1000;
    state.lastTick = now;
    if (dt > 0.5) dt = 0.5;
    if (dt < 0) dt = 0;
    var run = HI.Game.getRun();
    if (!run) return;
    HI.Game.tick(dt);
    if (state.screen !== 'game') return;
    run = HI.Game.getRun();
    if (!run) return;
    updateHud();
    if (!run.paused && run.timeLeft > 0 && run.timeLeft <= 10) {
      var sec = Math.ceil(run.timeLeft);
      if (sec !== state.lastLowTick) { state.lastLowTick = sec; play('tick'); }
    }
  }

  UI.screens.game = function (sec) {
    var run = HI.Game.getRun();
    if (!run) { show('menu'); return; }
    if (!state.worldInited) {
      try { HI.World.init($('worldCanvas')); state.worldInited = true; }
      catch (e) { console.error('World init failed', e); toast('The hospital renderer could not start on this device.', 'danger', 5000); }
    }
    try { HI.World.load(); HI.World.resize(); } catch (e) { console.warn('World load', e); }
    state.lastTick = performance.now();
    state.lastLowTick = -1;
    startGameTicker();
    try { HI.World.setActive(true); HI.World.start(); } catch (e) {}
    HI.Game.setPaused(false);
    if (!state.inGameAudio) {
      state.inGameAudio = true;
      try { HI.Sfx.startAmbience('monitor'); } catch (e) {}
    }
    updateHud(true);
    if (run.mode === 'campaign' && run.level && run.level.n === 1) {
      var p = profile();
      if (p && p.settings && p.settings.tutorial !== false && !p.tutorialSeen) {
        HI.Store.updateProfile(function (pp) { pp.tutorialSeen = true; });
        state.tutorialTimer = setTimeout(function () {
          state.tutorialTimer = null;
          if (state.screen === 'game' && HI.Game.getRun() && !HI.Game.getRun().finished && HI.GameUI) HI.GameUI.openTutorial();
        }, 350);
      }
    }
  };

  UI.screens.practice = function (sec) {
    if (!profile()) { show('auth'); return; }
    if (HI.GameUI && HI.GameUI.renderPractice) HI.GameUI.renderPractice(sec);
    else sec.innerHTML = '<div class="page"><div class="page-body"><div class="panel" style="padding:1rem">Practice Lab is not available.</div></div></div>';
  };

  // ------------------------------------------------------------------ inspect flavor
  var INSPECT_FLAVOR = {
    'icu:bed': 'Amara Okafor rests under continuous monitoring. The live rhythm is on the cardiac monitor; the paper chart is clipped at the bedside.',
    'icu:workstation': 'The clinical workstation is idle. Everything it can tell you is already in your notebook.',
    'lab:bench': 'The tissue bench is tidy now. The missing report is safely logged as evidence.',
    'or:table': 'The operating table is empty. Today the only thing on the table is the hidden scar model.',
    'archive:boxes': 'Old case files, none from tonight. The access records are the useful part of this archive.',
    'staff:coffee': 'The coffee is lukewarm and the pot is nearly empty. A crime, but not the one you are investigating.',
    'staff:lockers': 'Staff lockers. Nothing to search without a reason, and nothing here contradicts the evidence.',
    'staff:table': 'A half-finished crossword lies on the break table. The night team has been here a while.',
    'control:feeds': 'Security feeds cycle between the corridor and the wards. The useful timeline entries are logged in your notebook.',
    'monitor:bigscreen': 'Live ECG traces scroll across the wall. The anomaly is already documented in your evidence.',
    'bme:model': 'The simulation tank is idle. Its current model is already summarised in the task log.',
    'bme:racks': 'Compute racks hum quietly. No new output without a task.',
    'corridor:info': 'The information kiosk shows the HeartLab floor plan. Use the MAP button to travel.',
    'corridor:badge': 'The badge terminal is between queries. Access records already pulled are in your notebook.'
  };

  function inspectFlavor(obj, roomId) {
    var key = roomId + ':' + (obj && obj.key);
    if (INSPECT_FLAVOR[key]) return INSPECT_FLAVOR[key];
    return (obj && obj.label ? obj.label : 'This object') + ' has nothing further to log right now. Check your notebook or map for unfinished tasks.';
  }

  function onInteract(target) {
    if (state.screen !== 'game' || state.modals.length) return;
    var run = HI.Game.getRun();
    if (!run || run.finished) return;
    var d = target || {};
    if (d.type === 'npc') {
      if (HI.GameUI && HI.GameUI.openDialogue) HI.GameUI.openDialogue(d.id);
      return;
    }
    if (d.type !== 'object') return;
    var obj = d.obj || {};
    var ti = d.taskInfo;
    if (ti && ti.task) {
      if (ti.status === 'done') {
        if (HI.GameUI) HI.GameUI.openTaskModal(ti.task.id, { review: true });
        return;
      }
      if (ti.status === 'locked') {
        var miss = (ti.missing || []).map(function (m) { return m.title || m; });
        toast('Locked' + (miss.length ? '. Complete first: ' + miss.join(', ') : '. Prerequisite tasks are not complete.'), 'warn', 3600);
        play('fail');
        return;
      }
      if (ti.status === 'blocked') {
        toast(HI.Game.blockedReason() || 'This task is temporarily blocked by sabotage. Recover it at the corridor access panel.', 'danger', 3600);
        play('fail');
        return;
      }
      if (HI.GameUI && HI.GameUI.openTaskModal) HI.GameUI.openTaskModal(ti.task.id, {});
      return;
    }
    if (obj.type === 'corridorDoor') { travelRoom(d.targetRoom, { doorKey: d.key }); return; }
    if (obj.type === 'door' && obj.target) { travelRoom(obj.target, {}); return; }
    play('click');
    toast(inspectFlavor(obj, d.room || (HI.World.getRoom ? HI.World.getRoom() : '')), 'clue', 3200);
  }
  UI.onInteract = onInteract;

  function travelRoom(roomId, opts) {
    opts = opts || {};
    if (state.screen !== 'game' || state.modals.length) return;
    var run = HI.Game.getRun();
    if (!run || run.finished || !roomId) return;
    var from = HI.World.getRoom();
    if (from === roomId) return;
    if (roomId !== 'corridor' && HI.Game.roomLocked(roomId)) {
      toast(roomMeta(roomId).short + ' is under lockdown. Recover the sabotage at the corridor access panel for that room first.', 'danger', 3800);
      play('fail');
      return;
    }
    if (HI.Sfx.isReady()) play('door');
    if (roomId === 'corridor') HI.World.setRoom('corridor', { fromRoom: from });
    else HI.World.setRoom(roomId, { entry: 'left' });
    updateHud(true);
  }
  UI.travelRoom = travelRoom;

  // ------------------------------------------------------------------ game controls
  function bindHudControls() {
    if (state.hudBound) return;
    state.hudBound = true;
    function on(id, fn) { var el = $(id); if (el) el.addEventListener('click', fn); }
    on('hudPause', function () { if (state.screen === 'game' && HI.GameUI && HI.GameUI.openPause) { play('click'); HI.GameUI.openPause(); } });
    on('hudNotebook', function () { if (state.screen === 'game' && HI.GameUI && HI.GameUI.openNotebook) { play('click'); HI.GameUI.openNotebook(); } });
    on('hudBoard', function () { if (state.screen === 'game' && HI.GameUI && HI.GameUI.openSuspectBoard) { play('click'); HI.GameUI.openSuspectBoard(); } });
    on('hudMap', function () { if (state.screen === 'game' && HI.GameUI && HI.GameUI.openMap) { play('click'); HI.GameUI.openMap(); } });
    on('hudMeeting', function () { if (state.screen === 'game' && HI.GameUI && HI.GameUI.openMeeting) { play('click'); HI.GameUI.openMeeting(); } });
    on('sabMap', function () { if (state.screen === 'game' && HI.GameUI && HI.GameUI.openMap) { play('click'); HI.GameUI.openMap(); } });
    var bi = $('btnInteract');
    if (bi) bi.addEventListener('click', function () {
      if (state.screen !== 'game' || state.modals.length) return;
      if (HI.World && HI.World.isActive && HI.World.isActive()) { play('click'); HI.World.interact(); }
    });
  }

  function bindJoystick() {
    if (state.joystickBound) return;
    state.joystickBound = true;
    var zone = $('joyZone'), base = $('joyBase'), knob = $('joyKnob');
    if (!zone || !base || !knob) return;
    var pid = null;
    function setFrom(e) {
      var r = base.getBoundingClientRect();
      if (!r.width) return;
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var dx = e.clientX - cx, dy = e.clientY - cy;
      var max = Math.max(12, r.width * 0.31);
      var len = Math.hypot(dx, dy);
      var nx, ny;
      if (len > max && len > 0) { nx = dx / len; ny = dy / len; } else { nx = dx / max; ny = dy / max; }
      knob.style.transform = 'translate(' + (nx * max).toFixed(1) + 'px,' + (ny * max).toFixed(1) + 'px)';
      HI.World.setJoystick(nx, ny);
    }
    function end(e) {
      if (pid === null) return;
      if (e && e.pointerId !== undefined && e.pointerId !== pid) return;
      try { if (pid !== null && zone.hasPointerCapture && zone.hasPointerCapture(pid)) zone.releasePointerCapture(pid); } catch (err) {}
      pid = null; state.joyPointer = null;
      knob.style.transform = '';
      HI.World.setJoystick(0, 0);
    }
    zone.addEventListener('pointerdown', function (e) {
      if (state.screen !== 'game' || !HI.World.isActive || !HI.World.isActive()) return;
      if (e.button !== undefined && e.button !== 0) return;
      pid = e.pointerId; state.joyPointer = pid;
      try { zone.setPointerCapture(pid); } catch (err) {}
      setFrom(e);
      if (e.cancelable) e.preventDefault();
    });
    zone.addEventListener('pointermove', function (e) {
      if (pid === null || e.pointerId !== pid) return;
      setFrom(e);
      if (e.cancelable) e.preventDefault();
    });
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    zone.addEventListener('lostpointercapture', function (e) { if (pid !== null && e.pointerId === pid) { pid = null; state.joyPointer = null; knob.style.transform = ''; HI.World.setJoystick(0, 0); } });
  }

  // ------------------------------------------------------------------ game events
  function bindGameEvents() {
    if (state.gameEventsBound) return;
    state.gameEventsBound = true;

    doc.addEventListener('hi:interact', function (e) { onInteract(e.detail); });

    doc.addEventListener('hi:no-target', function () {
      if (state.screen !== 'game') return;
      var now = Date.now();
      if (now - state.lastNoTarget < 2200) return;
      state.lastNoTarget = now;
      toast('Nothing in reach. Move closer to a glowing object or a person.', 'warn', 2200);
    });

    doc.addEventListener('hi:escape', function () {
      if (state.screen !== 'game' || state.modals.length) return;
      play('click');
      if (HI.GameUI && HI.GameUI.openPause) HI.GameUI.openPause();
    });

    doc.addEventListener('hi:task-complete', function (e) {
      if (state.screen !== 'game') return;
      var d = e.detail || {}, task = d.task || {};
      if (task.kind === 'final') return;
      if (d.recovered) {
        toast('Sabotage recovered: ' + (d.recovered.title || 'event') + '. ' + roomMeta(d.recovered.targetRoom).short + ' is back online.', 'success', 3800);
        play('success');
      } else if (d.clues && d.clues.length) {
        toast('Evidence logged: ' + (task.title || 'Task complete') + ' (+' + (d.points || 0) + ' pts)', 'clue', 3000);
        play('clue');
      } else {
        toast('Task complete: ' + (task.title || 'Done') + ' (+' + (d.points || 0) + ' pts)', 'success', 2600);
        play('success');
      }
    });

    doc.addEventListener('hi:finish', function (e) {
      var result = (e.detail && e.detail.result) || HI.Game.getLastResult();
      if (!result) return;
      state.result = result;
      if (state.tutorialTimer) { clearTimeout(state.tutorialTimer); state.tutorialTimer = null; }
      UI.closeAllModals(true);
      show('results', result);
    });

    doc.addEventListener('hi:sabotage', function (e) {
      if (state.screen !== 'game') return;
      var a = e.detail && e.detail.active; if (!a) return;
      updateHud(true);
      toast((a.title || 'Sabotage') + ': ' + roomMeta(a.targetRoom).short + ' affected. Recover it at the corridor door for that room.', 'danger', 4800);
      play('sabotage');
      setTimeout(function () { if (state.screen === 'game') play('alarm'); }, 380);
    });

    doc.addEventListener('hi:sabotage-ended', function (e) {
      if (state.screen !== 'game') return;
      var d = e.detail || {};
      updateHud(true);
      if (d.reason === 'expired') {
        toast('The ' + ((d.active && d.active.title) || 'sabotage') + ' timed out. Systems are restored, but the saboteur left no trace.', 'warn', 3400);
        play('staticBurst');
      }
    });

    doc.addEventListener('hi:completion-blocked', function () {
      if (state.screen !== 'game') return;
      var now = Date.now();
      if (now - state.blockedToastAt < 4200) return;
      state.blockedToastAt = now;
      toast('All base tasks are complete, but sabotage is still active. Recover it in the corridor to finish this level.', 'warn', 3800);
      play('fail');
    });

    doc.addEventListener('hi:achievement', function (e) {
      if (state.screen !== 'game') return;
      var d = e.detail || {};
      if (!d.def) return;
      toast('Achievement unlocked: ' + d.def.name + ' (+' + (d.bonus || 40) + ' XP)', 'achieve', 4400);
      play('levelUp');
    });

    doc.addEventListener('hi:npc-eliminated', function () {
      if (state.screen !== 'game') return;
      try { HI.World.syncNPCs(); } catch (err) {}
      updateHud(true);
    });

    doc.addEventListener('hi:player-ejected', function () {
      if (state.screen !== 'game') return;
      try { HI.World.syncNPCs(); } catch (err) {}
      updateHud(true);
      toast('The room voted you out. You continue as a remote analyst and cannot call meetings or vote again.', 'danger', 4600);
    });
  }

  // ------------------------------------------------------------------ back / escape
  function leaveBriefing() {
    try { if (HI.Game.getRun()) HI.Game.saveNow(); } catch (e) {}
    play('back');
    show('menu');
  }
  UI.leaveBriefing = leaveBriefing;

  UI.handleEscape = function () {
    var top = UI.topModal();
    if (top) {
      if (top.opts.closable !== false) { play('back'); UI.closeModal(top); }
      return true;
    }
    if (state.screen === 'game') {
      if (HI.World && HI.World.isActive && HI.World.isActive()) return false; // World emits hi:escape
      if (HI.Game.getRun() && HI.GameUI && HI.GameUI.openPause) { HI.GameUI.openPause(); return true; }
      return false;
    }
    return !!HI.androidBack();
  };

  HI.androidBack = function () {
    var top = UI.topModal();
    if (top) {
      if (top.opts.closable !== false) UI.closeModal(top);
      return true;
    }
    switch (state.screen) {
      case 'opening': finishOpening(); return true;
      case 'auth': UI.openExitConfirm(); return true;
      case 'menu': UI.openExitConfirm(); return true;
      case 'game':
        if (HI.Game.getRun() && !HI.Game.getRun().finished && HI.GameUI && HI.GameUI.openPause) HI.GameUI.openPause();
        return true;
      case 'briefing': leaveBriefing(); return true;
      case 'results': play('back'); show('menu'); return true;
      case 'custom': case 'survival': play('back'); show('modes'); return true;
      case 'howto': case 'practice': case 'online': case 'profile': case 'collection': case 'achievements': case 'settings': case 'modes':
        play('back'); show('menu'); return true;
      default: return false;
    }
  };

  // ------------------------------------------------------------------ boot
  function gestureAudio() {
    if (state.audioUnlocked && state.musicStarted) {
      try { HI.Sfx.unlock(); } catch (e) {}
      return;
    }
    unlockAudio();
  }

  function init() {
    if (state.booted) return;
    state.booted = true;
    applySettings();
    bindHudControls();
    bindJoystick();
    bindGameEvents();
    doc.addEventListener('pointerdown', gestureAudio, true);
    doc.addEventListener('keydown', gestureAudio, true);
    doc.addEventListener('keydown', function (e) {
      if (e.repeat) return;
      if (e.key === 'Escape') {
        if (UI.handleEscape()) { if (e.cancelable) e.preventDefault(); }
      }
    });
    root.addEventListener('resize', function () {
      if (state.screen === 'game' && state.worldInited) { try { HI.World.resize(); } catch (e) {} }
    });
    show('opening');
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else setTimeout(init, 0);

})(window);
