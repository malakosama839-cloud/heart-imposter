/* HEART IMPOSTER - small animated medical/analysis charts used inside task modals. */
(function (root) {
  'use strict';
  var HI = root.HI = root.HI || {};

  function prep(canvas) {
    var rect = canvas.getBoundingClientRect();
    var w = Math.max(240, Math.round(rect.width || canvas.clientWidth || 520));
    var h = Math.max(120, Math.round(rect.height || canvas.clientHeight || 220));
    var dpr = Math.min(root.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h };
  }

  function grid(ctx, x, y, w, h, step) {
    ctx.save();
    ctx.fillStyle = '#04140f';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(60,220,160,.10)'; ctx.lineWidth = 1;
    for (var gx = x; gx <= x + w; gx += step) { ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke(); }
    for (var gy = y; gy <= y + h; gy += step) { ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(60,220,160,.22)';
    for (var gx2 = x; gx2 <= x + w; gx2 += step * 5) { ctx.beginPath(); ctx.moveTo(gx2, y); ctx.lineTo(gx2, y + h); ctx.stroke(); }
    for (var gy2 = y; gy2 <= y + h; gy2 += step * 5) { ctx.beginPath(); ctx.moveTo(x, gy2); ctx.lineTo(x + w, gy2); ctx.stroke(); }
    ctx.restore();
  }

  function waveValue(u, mode, beats) {
    // u in [0,1] across strip
    var phase = ((u * beats) % 1 + 1) % 1;
    if (mode === 'sinus') {
      var v = 0;
      v += -0.10 * Math.exp(-Math.pow((phase - 0.16) / 0.035, 2));
      v += 0.12 * Math.exp(-Math.pow((phase - 0.27) / 0.012, 2));
      v += -1.0 * Math.exp(-Math.pow((phase - 0.30) / 0.016, 2));
      v += 0.32 * Math.exp(-Math.pow((phase - 0.335) / 0.018, 2));
      v += -0.22 * Math.exp(-Math.pow((phase - 0.56) / 0.075, 2));
      return v;
    }
    if (mode === 'vt') {
      // broad monomorphic complexes
      var s = Math.sin(phase * Math.PI * 2);
      return 0.82 * Math.sin(phase * Math.PI * 2) + 0.25 * Math.sin(phase * Math.PI * 4 + 0.4) - 0.08;
    }
    if (mode === 'flat') return 0.04 * Math.sin(phase * Math.PI * 2);
    return 0;
  }

  function drawTrace(ctx, x, y, w, h, opts) {
    var mode = opts.mode || 'sinus', beats = opts.beats || 5, color = opts.color || '#4df0b0', t = opts.t || 0;
    var amp = opts.amp || h * 0.34, base = y + h * (opts.baseY || 0.56);
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    if (mode === 'delayed') {
      // fiducial ticks on top
      ctx.strokeStyle = 'rgba(255,210,110,.55)'; ctx.lineWidth = 1.5;
      for (var b = 0; b < beats; b++) {
        var txx = x + w * ((b + 0.05) / beats);
        ctx.beginPath(); ctx.moveTo(txx, y + 8); ctx.lineTo(txx, y + 20); ctx.stroke();
      }
    }
    ctx.beginPath();
    for (var px = 0; px <= w; px += 2) {
      var u = px / w;
      var v;
      if (mode === 'delayed') {
        var shift = u > 0.5 ? 0.07 * Math.min(1, (u - 0.5) / 0.12) : 0;
        var uu = u - shift;
        v = waveValue(Math.max(0, uu), 'vt', beats);
        var baseLift = u > 0.5 ? -0.14 : 0;
        var yy = base + baseLift * h * 0.3 - v * amp;
        if (px === 0) ctx.moveTo(x + px, yy); else ctx.lineTo(x + px, yy);
      } else {
        v = waveValue(u, mode, beats);
        var yy2 = base - v * amp;
        if (px === 0) ctx.moveTo(x + px, yy2); else ctx.lineTo(x + px, yy2);
      }
    }
    ctx.strokeStyle = color; ctx.lineWidth = opts.lineWidth || 2.2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.shadowColor = color; ctx.shadowBlur = 10; ctx.stroke();
    ctx.shadowBlur = 0;
    // sweeping scan glow
    var sx = x + ((t * 0.16) % 1) * w;
    var gg = ctx.createLinearGradient(sx - 40, 0, sx + 10, 0);
    gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(0.8, 'rgba(255,255,255,.07)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gg; ctx.fillRect(sx - 40, y, 50, h);
    ctx.restore();
  }

  function label(ctx, text, x, y, color, size, align) {
    ctx.save();
    ctx.fillStyle = color || 'rgba(200,230,255,.8)';
    ctx.font = (size || 12) + 'px Rajdhani, sans-serif';
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function draw(ctx, w, h, spec, t) {
    ctx.clearRect(0, 0, w, h);
    var type = spec.type;

    if (type === 'ecgCompare') {
      grid(ctx, 0, 0, w, h, 12);
      var beats = spec.variant === 'vt' ? 9 : 6;
      drawTrace(ctx, 0, 12, w, h - 24, { mode: 'vt', beats: beats, t: t, color: '#4df0b0', amp: h * 0.30, baseY: 0.54 });
      label(ctx, 'LEAD II  ·  25 mm/s  ·  10 mm/mV', 14, 22, 'rgba(150,235,205,.8)', 12);
      label(ctx, spec.label || '', w - 14, 22, 'rgba(255,210,120,.9)', 13, 'right');
      label(ctx, 'Broad regular complexes · no consistent P waves', 14, h - 12, 'rgba(255,150,165,.9)', 12);
      return;
    }

    if (type === 'ecgPair') {
      var half = (h - 34) / 2;
      var isSignal = spec.variant === 'signal';
      grid(ctx, 0, 0, w, half, 12);
      drawTrace(ctx, 0, 4, w, half - 8, { mode: isSignal ? 'vt' : 'sinus', beats: isSignal ? 8 : 5, t: t, color: isSignal ? '#58c8ff' : '#4df0b0', amp: half * 0.30, baseY: 0.56 });
      label(ctx, isSignal ? 'ORIGINAL (raw checksum-verified) · M-3' : 'A · Ambulance baseline', 12, 20, 'rgba(130,220,255,.95)', 12);
      grid(ctx, 0, half + 26, w, half, 12);
      drawTrace(ctx, 0, half + 30, w, half - 8, { mode: isSignal ? 'delayed' : 'vt', beats: isSignal ? 8 : 7, t: t, color: isSignal ? '#ffbf5a' : '#ff6b81', amp: half * 0.30, baseY: 0.56 });
      label(ctx, isSignal ? 'DISPLAYED (stored) · late complexes + baseline shift' : 'B · Admission strip', 12, half + 46, 'rgba(255,205,130,.95)', 12);
      // divider
      ctx.strokeStyle = 'rgba(120,190,255,.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, half + 22); ctx.lineTo(w, half + 22); ctx.stroke();
      return;
    }

    if (type === 'signalDistortion') {
      grid(ctx, 0, 0, w, h, 12);
      drawTrace(ctx, 0, 10, w, h - 20, { mode: 'delayed', beats: 8, t: t, color: '#ffbf5a', amp: h * 0.30, baseY: 0.56 });
      label(ctx, 'DISPLAYED FILE M-3', 14, 22, 'rgba(255,205,130,.95)', 13);
      label(ctx, '▲ gold ticks = independent hardware fiducial markers', 14, h - 12, 'rgba(255,205,130,.8)', 12);
      return;
    }

    if (type === 'diffusivity') {
      ctx.fillStyle = '#061523'; ctx.fillRect(0, 0, w, h);
      var padL = 52, padB = 38, padT = 34, padR = 24;
      var cw = w - padL - padR, ch = h - padT - padB;
      // axes
      ctx.strokeStyle = 'rgba(140,200,250,.4)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(padL, padT - 6); ctx.lineTo(padL, padT + ch); ctx.lineTo(padL + cw, padT + ch); ctx.stroke();
      for (var g = 0; g <= 4; g++) {
        var gy = padT + ch - ch * g / 4;
        ctx.strokeStyle = 'rgba(140,200,250,.12)'; ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(padL + cw, gy); ctx.stroke();
        label(ctx, (0.05 * g).toFixed(2), padL - 8, gy + 4, 'rgba(160,200,235,.65)', 11, 'right');
      }
      var bars = [
        { name: 'Normal simulated tissue', val: 0.20, color: '#4df0b0', note: 'D_normal' },
        { name: 'Suspect scar zone', val: 0.04, color: '#ff6b81', note: 'D_scar' },
        { name: 'Candidate A / B', val: 0.00, color: 'rgba(120,180,255,.45)', note: 'depth: 2 options' }
      ];
      var bw = cw * 0.19, gap = cw * 0.11;
      var startX = padL + cw * 0.09;
      for (var i = 0; i < 3; i++) {
        var b = bars[i], bx = startX + i * (bw + gap);
        if (b.val > 0) {
          var bh = ch * (b.val / 0.25);
          var grd = ctx.createLinearGradient(0, padT + ch - bh, 0, padT + ch);
          grd.addColorStop(0, b.color); grd.addColorStop(1, 'rgba(20,40,70,.35)');
          ctx.fillStyle = grd;
          var grow = Math.min(1, (t || 5) / 0.6);
          ctx.fillRect(bx, padT + ch - bh * grow, bw, bh * grow);
          label(ctx, b.val.toFixed(2), bx + bw / 2, padT + ch - bh - 8, b.color, 16, 'center');
        } else {
          ctx.strokeStyle = 'rgba(140,190,250,.4)'; ctx.setLineDash([5, 4]);
          ctx.strokeRect(bx, padT + ch - ch * 0.55, bw, ch * 0.55); ctx.setLineDash([]);
          label(ctx, 'A or B?', bx + bw / 2, padT + ch - ch * 0.55 - 8, 'rgba(160,200,235,.8)', 13, 'center');
          label(ctx, 'not resolved', bx + bw / 2, padT + ch - ch * 0.30, 'rgba(160,200,235,.65)', 11, 'center');
        }
        label(ctx, b.note, bx + bw / 2, padT + ch + 16, 'rgba(190,225,255,.8)', 12, 'center');
        label(ctx, b.name.split(' ')[0], bx + bw / 2, padT + ch + 31, 'rgba(160,200,235,.6)', 11, 'center');
      }
      label(ctx, 'Diffusivity (mm²/ms, simulated)', 12, 17, 'rgba(190,225,255,.8)', 12);
      return;
    }

    if (type === 'rack') {
      ctx.fillStyle = '#071626'; ctx.fillRect(0, 0, w, h);
      var rackW = Math.min(w * 0.56, 360), rackH = h - 40, rx = 18, ry = 20;
      ctx.fillStyle = 'rgba(18,44,74,.85)'; ctx.strokeStyle = 'rgba(110,190,250,.4)'; ctx.lineWidth = 1.4;
      HI.Heart.roundRect(ctx, rx, ry, rackW, rackH, 10); ctx.fill(); ctx.stroke();
      label(ctx, 'RACK A · TISSUE SAMPLES', rx + 12, ry + 20, 'rgba(180,220,250,.85)', 12);
      var slots = [
        { slot: 'A1', id: 'S-2209-B', filled: true, tone: '#7fd4ff' },
        { slot: 'A2', id: 'S-9001-C', filled: true, tone: '#ffd166' },
        { slot: 'A3', id: 'S-1174-D', filled: true, tone: '#b69cff' },
        { slot: 'A4', id: '? — EMPTY', filled: false, tone: '#ff6b81' }
      ];
      var sw = (rackW - 30) / 4;
      slots.forEach(function (s, i) {
        var x = rx + 15 + i * sw + sw / 2, top = ry + 36, bottom = ry + rackH - 30;
        ctx.fillStyle = 'rgba(5,14,28,.8)'; HI.Heart.roundRect(ctx, x - sw * 0.30, top, sw * 0.60, bottom - top, 9); ctx.fill();
        if (s.filled) {
          // cryovial
          var vw = sw * 0.34, vh = (bottom - top) * 0.58;
          var grd = ctx.createLinearGradient(x - vw / 2, 0, x + vw / 2, 0);
          grd.addColorStop(0, 'rgba(20,50,85,.9)'); grd.addColorStop(0.4, s.tone); grd.addColorStop(1, 'rgba(20,50,85,.9)');
          ctx.fillStyle = grd; HI.Heart.roundRect(ctx, x - vw / 2, bottom - vh - 8, vw, vh, 7); ctx.fill();
          ctx.fillStyle = '#e8f5ff'; HI.Heart.roundRect(ctx, x - vw / 2 - 2, bottom - vh - 24, vw + 4, 18, 4); ctx.fill();
          label(ctx, s.slot, x, bottom - vh - 11, '#0b2238', 10, 'center');
        } else {
          ctx.strokeStyle = 'rgba(255,107,129,.75)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
          HI.Heart.roundRect(ctx, x - sw * 0.22, bottom - (bottom - top) * 0.55, sw * 0.44, (bottom - top) * 0.55 - 8, 7); ctx.stroke(); ctx.setLineDash([]);
          label(ctx, 'EMPTY', x, bottom - 30, '#ff8fa0', 11, 'center');
        }
        label(ctx, s.slot, x, ry + rackH - 8, 'rgba(180,220,250,.7)', 11, 'center');
      });
      // manifest panel
      var mx = rx + rackW + 18, mw = w - mx - 16;
      ctx.fillStyle = 'rgba(8,22,40,.9)'; ctx.strokeStyle = 'rgba(110,190,250,.3)';
      HI.Heart.roundRect(ctx, mx, ry, mw, rackH, 10); ctx.fill(); ctx.stroke();
      label(ctx, 'RACK MANIFEST', mx + 12, ry + 22, 'rgba(130,225,255,.95)', 12);
      slots.forEach(function (s, i) {
        var yy = ry + 48 + i * 30;
        label(ctx, s.slot + '  →  ' + (i === 3 ? 'S-4471-A' : s.id), mx + 12, yy, i === 3 ? '#ff9bab' : 'rgba(200,228,250,.85)', i === 3 ? 14 : 12);
        if (i === 3) label(ctx, 'report TISSUE-4471', mx + 12, yy + 15, 'rgba(255,180,190,.75)', 11);
      });
      label(ctx, 'Cryovial missing from its slot', mx + 12, ry + rackH - 14, 'rgba(255,205,130,.8)', 11);
      return;
    }

    // fallback: simple waveform
    grid(ctx, 0, 0, w, h, 12);
    drawTrace(ctx, 0, 0, w, h, { mode: 'sinus', beats: 5, t: t, color: '#4df0b0', amp: h * 0.3, baseY: 0.55 });
    if (spec.label) label(ctx, spec.label, 12, 20, 'rgba(190,230,255,.85)', 12);
  }

  function show(canvas, spec) {
    var stopped = false, raf = null, start = performance.now();
    function frame(now) {
      if (stopped) return;
      var info = prep(canvas);
      draw(info.ctx, info.w, info.h, spec || {}, (now - start) / 1000 + 2);
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return { stop: function () { stopped = true; if (raf) cancelAnimationFrame(raf); } };
  }

  HI.Charts = { show: show, draw: draw };
})(window);
