/* HEART IMPOSTER - local account, profile, progress & settings store.
 * Passwords are never stored in plain text: each is salted and stretched with
 * thousands of rounds of SHA-256 before being saved to localStorage.
 * (For a production online service, server-side Argon2/bcrypt would be used.)
 */
(function (root) {
  'use strict';
  var HI = root.HI = root.HI || {};
  var KEY = 'heartimposter.store.v1';
  var ITER = 3500;

  // ------------------------------ SHA-256 ---------------------------------
  var K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  function utf8Bytes(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) { out.push(0xc0 | (c >> 6), 0x80 | (c & 63)); }
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        var c2 = str.charCodeAt(++i);
        var cp = 0x10000 + ((c & 0x3ff) << 10) + (c2 & 0x3ff);
        out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
      } else { out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); }
    }
    return out;
  }
  function sha256(str) {
    var bytes = utf8Bytes(str);
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    // 64-bit big-endian length (high 32 bits are zero for our short inputs)
    bytes.push(0, 0, 0, 0, (bitLen >>> 24) & 255, (bitLen >>> 16) & 255, (bitLen >>> 8) & 255, bitLen & 255);
    var h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a, h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    var w = new Array(64);
    for (var off = 0; off < bytes.length; off += 64) {
      for (var i = 0; i < 16; i++) {
        w[i] = ((bytes[off + i * 4] << 24) | (bytes[off + i * 4 + 1] << 16) | (bytes[off + i * 4 + 2] << 8) | bytes[off + i * 4 + 3]) | 0;
      }
      for (var j = 16; j < 64; j++) {
        var s0 = ((w[j - 15] >>> 7) | (w[j - 15] << 25)) ^ ((w[j - 15] >>> 18) | (w[j - 15] << 14)) ^ (w[j - 15] >>> 3);
        var s1 = ((w[j - 2] >>> 17) | (w[j - 2] << 15)) ^ ((w[j - 2] >>> 19) | (w[j - 2] << 13)) ^ (w[j - 2] >>> 10);
        w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0;
      }
      var a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (var k = 0; k < 64; k++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[k] + w[k]) | 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
      h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
    }
    return [h0, h1, h2, h3, h4, h5, h6, h7].map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
  }
  function randomHex(len) {
    var arr = new Uint8Array(len);
    if (root.crypto && root.crypto.getRandomValues) root.crypto.getRandomValues(arr);
    else for (var i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 256);
    return Array.prototype.map.call(arr, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  function hashPassword(password, salt, iterations) {
    iterations = iterations || ITER;
    var h = sha256(salt + ':' + password);
    for (var i = 1; i < iterations; i++) h = sha256(h + ':' + salt);
    return { algo: 'sha256x' + iterations, salt: salt, hash: h };
  }
  function verifyPassword(password, pass) {
    if (!pass || !pass.salt || !pass.hash) return false;
    var iters = parseInt(String(pass.algo || '').replace('sha256x', ''), 10) || ITER;
    return hashPassword(password, pass.salt, iters).hash === pass.hash;
  }

  // ------------------------------ Storage ----------------------------------
  var state = null;

  function defaultSettings() {
    return {
      volumes: { music: 0.45, sfx: 0.7, ambience: 0.4 },
      enabled: { music: true, sfx: true, ambience: true },
      graphics: 'high', highContrast: false, largeText: false, notifications: true,
      tutorial: true, language: 'en', serverUrl: '', playerName: ''
    };
  }
  function newProfile(name, isGuest) {
    return {
      name: name || 'Guest Investigator', isGuest: !!isGuest,
      avatar: { appearance: 'doctor', palette: isGuest ? 'teal' : 'blue' },
      xp: 0, investigationScore: 0, profileTitle: '',
      stats: {
        completedInvestigations: 0, imposterDetections: 0, mathSolved: 0, mathCorrect: 0,
        mathByType: { diff: 0, integral: 0 }, mathByDiff: { medium: 0, hard: 0 },
        levelsCompleted: [], cluesCollected: 0, meetingsHeld: 0, votesCast: 0,
        sabotageRecovered: 0, fullVictories: 0, partialVictories: 0, imposterVictories: 0,
        survivalWins: 0, gamesPlayed: 0, wrongAnswers: 0, hintsUsed: 0, perfectReconstructions: 0
      },
      achievements: {},
      activeCampaign: null,
      settings: defaultSettings(),
      createdAt: Date.now(), lastPlayed: Date.now()
    };
  }
  function emptyState() { return { version: 1, currentId: null, accounts: {}, guest: null }; }
  function load() {
    if (state) return state;
    try {
      var raw = root.localStorage ? root.localStorage.getItem(KEY) : null;
      state = raw ? JSON.parse(raw) : null;
    } catch (e) { state = null; }
    if (!state || !state.accounts) state = emptyState();
    if (!state.version) state.version = 1;
    return state;
  }
  function save() {
    try { if (root.localStorage) root.localStorage.setItem(KEY, JSON.stringify(load())); } catch (e) {}
  }
  function migrateProfile(p) {
    var d = newProfile(p.name, p.isGuest);
    var out = Object.assign({}, d, p);
    out.stats = Object.assign({}, d.stats, p.stats || {});
    out.stats.mathByType = Object.assign({}, d.stats.mathByType, (p.stats && p.stats.mathByType) || {});
    out.stats.mathByDiff = Object.assign({}, d.stats.mathByDiff, (p.stats && p.stats.mathByDiff) || {});
    out.stats.levelsCompleted = (p.stats && p.stats.levelsCompleted) || [];
    out.achievements = p.achievements || {};
    out.settings = Object.assign({}, d.settings, p.settings || {});
    out.settings.volumes = Object.assign({}, d.settings.volumes, (p.settings && p.settings.volumes) || {});
    out.settings.enabled = Object.assign({}, d.settings.enabled, (p.settings && p.settings.enabled) || {});
    out.avatar = Object.assign({}, d.avatar, p.avatar || {});
    return out;
  }
  function currentAccount() {
    var s = load();
    if (s.currentId === 'guest') {
      if (!s.guest) { s.guest = { id: 'guest', profile: newProfile('Guest Investigator', true) }; save(); }
      s.guest.profile = migrateProfile(s.guest.profile); s.guest.profile.isGuest = true;
      return s.guest;
    }
    if (s.currentId && s.accounts[s.currentId]) {
      var a = s.accounts[s.currentId];
      a.profile = migrateProfile(a.profile);
      return a;
    }
    return null;
  }
  function current() { var a = currentAccount(); return a ? a.profile : null; }
  function currentUsername() {
    var a = currentAccount();
    if (!a) return null;
    return a.id === 'guest' ? 'Guest' : a.username;
  }
  function isGuest() { var s = load(); return s.currentId === 'guest'; }

  // ------------------------------ Accounts ---------------------------------
  function normEmail(e) { return String(e || '').trim().toLowerCase(); }
  function validateUsername(u) {
    u = String(u || '').trim();
    if (u.length < 3 || u.length > 20) return 'Username must be 3–20 characters.';
    if (!/^[A-Za-z0-9_ ]+$/.test(u)) return 'Username may contain letters, numbers, spaces and underscores only.';
    return '';
  }
  function validateEmail(e) {
    e = String(e || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return 'Enter a valid email address.';
    return '';
  }
  function validatePassword(p) {
    p = String(p || '');
    if (p.length < 8) return 'Password must be at least 8 characters.';
    if (!/[A-Za-z]/.test(p) || !/[0-9]/.test(p)) return 'Password must include at least one letter and one number.';
    return '';
  }
  function findAccount(identifier) {
    var s = load(), id = String(identifier || '').trim().toLowerCase();
    if (!id) return null;
    var ids = Object.keys(s.accounts);
    for (var i = 0; i < ids.length; i++) {
      var a = s.accounts[ids[i]];
      if (a.username.toLowerCase() === id || a.emailLower === id) return a;
    }
    return null;
  }
  function register(info) {
    var s = load();
    var username = String(info.username || '').trim(), email = String(info.email || '').trim(), pw = String(info.password || '');
    var err = validateUsername(username) || validateEmail(email) || validatePassword(pw);
    if (err) throw new Error(err);
    if (String(info.confirm || '') !== pw) throw new Error('Passwords do not match.');
    if (findAccount(username)) throw new Error('That username is already registered on this device.');
    if (findAccount(email)) throw new Error('That email is already registered on this device.');
    var id = 'u_' + Date.now().toString(36) + '_' + randomHex(3);
    var salt = randomHex(16);
    var pass = hashPassword(pw, salt);
    var profile = newProfile(username, false);
    profile.id = id;
    var acc = { id: id, username: username, email: email, emailLower: normEmail(email), pass: pass, createdAt: Date.now(), profile: profile };
    s.accounts[id] = acc; s.currentId = id; save();
    return acc;
  }
  function signIn(identifier, password) {
    var a = findAccount(identifier);
    if (!a) throw new Error('No account matches that username or email.');
    if (!verifyPassword(String(password || ''), a.pass)) throw new Error('Incorrect password. Please try again.');
    var s = load(); s.currentId = a.id; a.profile.lastPlayed = Date.now(); save();
    return a;
  }
  function signInGuest() {
    var s = load();
    if (!s.guest) s.guest = { id: 'guest', profile: newProfile('Guest Investigator', true) };
    s.guest.profile = migrateProfile(s.guest.profile); s.guest.profile.isGuest = true;
    s.currentId = 'guest'; save();
    return s.guest;
  }
  function signOut() { var s = load(); s.currentId = null; save(); }
  function localResetPassword(identifier, newPassword) {
    var a = findAccount(identifier);
    if (!a) throw new Error('No local account matches that username or email.');
    var err = validatePassword(newPassword); if (err) throw new Error(err);
    a.pass = hashPassword(String(newPassword), randomHex(16));
    save(); return a;
  }

  // --------------------------- Profile & scoring ---------------------------
  function levelForXp(xp) { return Math.max(1, Math.floor((xp || 0) / 300) + 1); }
  function xpProgress(xp) { var lv = levelForXp(xp); return { level: lv, into: (xp || 0) % 300, need: 300 }; }
  function addScore(points, opts) {
    opts = opts || {};
    var p = current(); if (!p) return { levelUp: false };
    var before = levelForXp(p.xp);
    p.investigationScore = Math.max(0, (p.investigationScore || 0) + points);
    p.xp = Math.max(0, (p.xp || 0) + (opts.xp === false ? 0 : points));
    var after = levelForXp(p.xp);
    save();
    return { levelUp: after > before, level: after, points: points };
  }
  function award(id) {
    var p = current(); if (!p) return false;
    if (p.achievements[id]) return false;
    p.achievements[id] = Date.now();
    var a = HI.ACH_BY_ID && HI.ACH_BY_ID[id];
    if (a) {
      // XP reward text: flat bonus for achievements
      var bonus = a.reward && a.reward.indexOf('XP') >= 0 ? parseInt(a.reward.replace(/[^0-9]/g, ''), 10) || 50 : 40;
      p.xp += bonus;
    }
    save();
    return true;
  }
  function hasAchievement(id) { var p = current(); return !!(p && p.achievements[id]); }
  function paletteUnlocked(palId) {
    var pal = HI.PALETTES[palId]; if (!pal) return false;
    if (pal.unlocked) return true;
    var p = current();
    return !!(p && pal.unlockAchievement && p.achievements[pal.unlockAchievement]);
  }
  function updateProfile(fn) {
    var p = current(); if (!p) return;
    fn(p); save();
  }
  function resetCurrentProgress() {
    var a = currentAccount(); if (!a) return;
    var fresh = newProfile(a.id === 'guest' ? 'Guest Investigator' : a.username, a.id === 'guest');
    fresh.id = a.profile.id || a.id; if (a.profile.avatar) fresh.avatar = Object.assign({}, a.profile.avatar);
    if (a.profile.avatar && !paletteUnlocked(a.profile.avatar.palette)) fresh.avatar.palette = 'blue';
    fresh.settings = a.profile.settings;
    a.profile = fresh; save();
  }
  function exportProfile() {
    var a = currentAccount(); if (!a) return '';
    return JSON.stringify({ heartImposter: 1, username: a.id === 'guest' ? 'Guest' : a.username, profile: a.profile });
  }

  HI.Store = {
    load: load, save: save, current: current, currentAccount: currentAccount, currentUsername: currentUsername, isGuest: isGuest,
    register: register, signIn: signIn, signInGuest: signInGuest, signOut: signOut, localResetPassword: localResetPassword,
    validateUsername: validateUsername, validateEmail: validateEmail, validatePassword: validatePassword,
    addScore: addScore, award: award, hasAchievement: hasAchievement, paletteUnlocked: paletteUnlocked, updateProfile: updateProfile,
    levelForXp: levelForXp, xpProgress: xpProgress, resetCurrentProgress: resetCurrentProgress, exportProfile: exportProfile,
    defaultSettings: defaultSettings, hashPassword: hashPassword, verifyPassword: verifyPassword,
    _key: KEY, _sha256: sha256
  };
})(window);
