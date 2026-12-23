/* HEART IMPOSTER - WebAudio synthesizer (no audio files required).
 * All music, ambience and effects are generated at runtime so the APK stays small.
 */
(function (root) {
  'use strict';
  var HI = root.HI = root.HI || {};

  var ctx = null, master = null;
  var gains = { music: null, sfx: null, ambience: null };
  var vol = { music: 0.45, sfx: 0.7, ambience: 0.4 };
  var ambienceNodes = [], musicTimer = null, beepTimer = null, musicStep = 0;
  var enabled = { music: true, sfx: true, ambience: true };

  function ensure() {
    if (ctx) return ctx;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
      ['music', 'sfx', 'ambience'].forEach(function (k) {
        var g = ctx.createGain(); g.gain.value = vol[k]; g.connect(master); gains[k] = g;
      });
    } catch (e) { ctx = null; }
    return ctx;
  }

  function applyVolumes() {
    if (!ctx) return;
    ['music', 'sfx', 'ambience'].forEach(function (k) {
      gains[k].gain.setTargetAtTime(enabled[k] ? vol[k] : 0, ctx.currentTime, 0.05);
    });
  }

  function unlock() {
    ensure();
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
  }

  function setVolumes(v) {
    if (!v) return;
    ['music', 'sfx', 'ambience'].forEach(function (k) {
      if (typeof v[k] === 'number') vol[k] = Math.max(0, Math.min(1, v[k]));
    });
    applyVolumes();
  }
  function setEnabled(e) {
    if (!e) return;
    ['music', 'sfx', 'ambience'].forEach(function (k) { if (typeof e[k] === 'boolean') enabled[k] = e[k]; });
    applyVolumes();
  }

  function now() { return ctx ? ctx.currentTime : 0; }

  function tone(freq, dur, opt) {
    if (!ctx) return;
    opt = opt || {};
    var t0 = now() + (opt.delay || 0);
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = opt.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (opt.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opt.to), t0 + dur);
    var attack = opt.attack == null ? 0.012 : opt.attack;
    var peak = opt.gain == null ? 0.25 : opt.gain;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(opt.bus === 'music' ? gains.music : gains.sfx);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, opt) {
    if (!ctx) return;
    opt = opt || {};
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0), last = 0;
    for (var i = 0; i < len; i++) {
      var white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = opt.brown ? last * 3.5 : white * (opt.rough || 0.7);
    }
    var src = ctx.createBufferSource(); src.buffer = buf;
    var filt = ctx.createBiquadFilter(); filt.type = opt.filter || 'lowpass';
    filt.frequency.setValueAtTime(opt.freq || 1200, now());
    if (opt.toFreq) filt.frequency.exponentialRampToValueAtTime(Math.max(40, opt.toFreq), now() + dur);
    var g = ctx.createGain();
    var peak = opt.gain == null ? 0.2 : opt.gain;
    g.gain.setValueAtTime(peak, now());
    g.gain.exponentialRampToValueAtTime(0.0001, now() + dur);
    src.connect(filt); filt.connect(g); g.connect(opt.bus === 'ambience' ? gains.ambience : opt.bus === 'music' ? gains.music : gains.sfx);
    src.start();
  }

  var fx = {
    click: function () { tone(640, 0.06, { type: 'triangle', gain: 0.16, to: 820 }); },
    back: function () { tone(420, 0.08, { type: 'triangle', gain: 0.14, to: 280 }); },
    hover: function () { tone(880, 0.03, { type: 'sine', gain: 0.05 }); },
    heartbeat: function (strong) {
      var v = strong ? 1 : 0.7;
      tone(62, 0.16, { type: 'sine', gain: 0.75 * v, to: 38, attack: 0.02 });
      tone(50, 0.20, { type: 'sine', gain: 0.55 * v, to: 32, delay: 0.21, attack: 0.02 });
      noise(0.10, { gain: 0.05, freq: 160, filter: 'lowpass', delay: 0 });
    },
    monitor: function () { tone(988, 0.09, { type: 'sine', gain: 0.14 }); tone(988, 0.07, { type: 'sine', gain: 0.1, delay: 0.16 }); },
    alarm: function () {
      for (var i = 0; i < 5; i++) {
        tone(880, 0.16, { type: 'square', gain: 0.10, delay: i * 0.34 });
        tone(660, 0.16, { type: 'square', gain: 0.10, delay: i * 0.34 + 0.17 });
      }
    },
    flatline: function () { tone(720, 1.1, { type: 'sine', gain: 0.2, attack: 0.01 }); },
    door: function () { noise(0.32, { gain: 0.16, freq: 700, toFreq: 180, filter: 'lowpass' }); tone(120, 0.14, { type: 'sine', gain: 0.2, delay: 0.18, to: 70 }); },
    success: function () {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f, 0.24, { type: 'triangle', gain: 0.2, delay: i * 0.085 }); });
    },
    mathSuccess: function () {
      [523.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone(f, 0.3, { type: 'sine', gain: 0.22, delay: i * 0.075 }); });
      tone(261.6, 0.6, { type: 'sine', gain: 0.12, delay: 0.3 });
    },
    fail: function () { tone(220, 0.18, { type: 'sawtooth', gain: 0.15, to: 165, delay: 0 }); tone(165, 0.28, { type: 'sawtooth', gain: 0.15, to: 110, delay: 0.16 }); },
    clue: function () { tone(987.8, 0.18, { type: 'sine', gain: 0.16 }); tone(1318.5, 0.28, { type: 'sine', gain: 0.16, delay: 0.1 }); },
    sabotage: function () {
      [180, 140, 220, 90].forEach(function (f, i) { tone(f, 0.14, { type: 'square', gain: 0.13, delay: i * 0.10 }); });
      noise(0.45, { gain: 0.12, freq: 1600, toFreq: 300, filter: 'bandpass' });
    },
    staticBurst: function () { noise(0.28, { gain: 0.16, freq: 2600, filter: 'highpass', rough: 1 }); },
    vote: function () { tone(190, 0.1, { type: 'square', gain: 0.2, to: 90 }); noise(0.07, { gain: 0.18, freq: 400 }); },
    eliminate: function () { tone(160, 0.5, { type: 'sawtooth', gain: 0.2, to: 60 }); noise(0.5, { gain: 0.15, freq: 500, toFreq: 80 }); },
    victory: function () {
      [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach(function (f, i) { tone(f, 0.42, { type: 'triangle', gain: 0.22, delay: i * 0.13 }); });
      tone(261.63, 1.6, { type: 'sine', gain: 0.16, delay: 0.1 }); tone(392, 1.6, { type: 'sine', gain: 0.12, delay: 0.3 });
    },
    defeat: function () {
      [392, 349.23, 311.13, 261.63].forEach(function (f, i) { tone(f, 0.5, { type: 'sine', gain: 0.2, delay: i * 0.22 }); });
      tone(65.4, 1.2, { type: 'sine', gain: 0.3, delay: 0.6 });
    },
    tick: function () { tone(1200, 0.03, { type: 'square', gain: 0.07 }); },
    levelUp: function () { [440, 554.37, 659.25, 880].forEach(function (f, i) { tone(f, 0.3, { type: 'triangle', gain: 0.2, delay: i * 0.1 }); }); }
  };

  function play(name, opt) {
    if (!ctx || !enabled.sfx) return;
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    var f = fx[name];
    if (f) { try { f(opt); } catch (e) {} }
  }

  var AMBIENCE_NAMES = ['room', 'monitor', 'none'];

  function startAmbience(kind) {
    ensure();
    stopAmbience();
    if (!ctx) return;
    kind = kind || 'room';
    // Low brown-noise air handling hum
    var len = Math.floor(ctx.sampleRate * 2);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0), last = 0;
    for (var i = 0; i < len; i++) { var w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    var filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 320;
    var g = ctx.createGain(); g.gain.value = 0.22;
    src.connect(filt); filt.connect(g); g.connect(gains.ambience);
    src.start();
    ambienceNodes.push({ stop: function () { try { src.stop(); } catch (e) {} } });
    if (kind === 'monitor') {
      beepTimer = setInterval(function () {
        if (!enabled.ambience || !ctx || ctx.state !== 'running') return;
        // very soft distant monitor beep through ambience bus
        var osc = ctx.createOscillator(), gg = ctx.createGain();
        osc.frequency.value = 1046; osc.type = 'sine';
        gg.gain.setValueAtTime(0.0001, now()); gg.gain.exponentialRampToValueAtTime(0.035, now() + 0.01);
        gg.gain.exponentialRampToValueAtTime(0.0001, now() + 0.09);
        osc.connect(gg); gg.connect(gains.ambience); osc.start(); osc.stop(now() + 0.12);
      }, 2600);
    }
  }
  function stopAmbience() {
    ambienceNodes.forEach(function (n) { try { n.stop(); } catch (e) {} });
    ambienceNodes = [];
    if (beepTimer) { clearInterval(beepTimer); beepTimer = null; }
  }

  // Sparse, slow minor pad for menus / opening.
  var PAD = [
    [110.0, 164.81, 220.0], [98.0, 146.83, 196.0], [87.31, 130.81, 174.61], [98.0, 146.83, 207.65],
    [110.0, 164.81, 261.63], [82.41, 123.47, 164.81], [87.31, 130.81, 196.0], [98.0, 146.83, 220.0]
  ];
  function startMusic() {
    ensure();
    stopMusic();
    if (!ctx) return;
    musicStep = 0;
    function step() {
      if (!ctx || !enabled.music) return;
      var chord = PAD[musicStep % PAD.length];
      var delay = 0;
      chord.forEach(function (f, i) {
        [0, 0.35].forEach(function (detuneAmt) {
          var t0 = now() + delay + detuneAmt;
          var osc = ctx.createOscillator(), g = ctx.createGain();
          osc.type = i === 0 ? 'sine' : 'triangle';
          osc.frequency.value = f * (detuneAmt ? 1.004 : 1);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(i === 0 ? 0.10 : 0.045, t0 + 1.6);
          g.gain.linearRampToValueAtTime(0.0001, t0 + 6.2);
          osc.connect(g); g.connect(gains.music);
          osc.start(t0); osc.stop(t0 + 6.4);
        });
      });
      musicStep++;
    }
    step();
    musicTimer = setInterval(step, 5200);
  }
  function stopMusic() {
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  }

  HI.Sfx = {
    ensure: ensure, unlock: unlock, setVolumes: setVolumes, setEnabled: setEnabled, play: play,
    startAmbience: startAmbience, stopAmbience: stopAmbience, startMusic: startMusic, stopMusic: stopMusic,
    isReady: function () { return !!ctx; }
  };
})(window);
