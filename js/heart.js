/* HEART IMPOSTER - procedural anatomical heart renderer.
 * Draws a stylised external heart and a short-axis myocardial section with
 * ventricle / region / depth / size overlays. No bitmap assets required.
 */
(function (root) {
  'use strict';
  var HI = root.HI = root.HI || {};

  var REGION_CENTER = {
    LV: { Anterior: [46, 12], Lateral: [80, 40], Septal: [6, 34], Posterior: [-8, 122] },
    RV: { Anterior: [-42, 10], Lateral: [-82, 40], Septal: [-10, 36], Posterior: [-42, 108] }
  };
  var REGION_ANGLE = { Anterior: -90, Lateral: 0, Posterior: 90, Septal: 180 }; // degrees in section view
  var SIZE_RADIUS = { small: 14, medium: 22, large: 31 };

  function heartScalePulse(t) {
    // double-beat (systole) pulse
    var p = (t || 0) % 1.0;
    var a = Math.exp(-Math.pow((p - 0.12) / 0.06, 2));
    var b = Math.exp(-Math.pow((p - 0.32) / 0.08, 2)) * 0.55;
    return 1 + 0.028 * (a + b);
  }

  function tube(ctx, pts, width, col, hi, hiW) {
    // pts: [[x,y],...] smooth polyline with quadratic midpoints
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length - 1; i++) {
      var mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    var l = pts[pts.length - 1];
    ctx.lineTo(l[0], l[1]);
    ctx.strokeStyle = col; ctx.lineWidth = width; ctx.stroke();
    if (hi) {
      ctx.strokeStyle = hi; ctx.lineWidth = hiW || Math.max(2, width * 0.22); ctx.stroke();
    }
  }

  function drawVesselsBehind(ctx) {
    // Aorta arch + branches
    tube(ctx, [[6, -40], [-10, -112], [2, -165], [48, -176], [82, -143], [86, -76]], 32, '#8e1731', 'rgba(255,160,170,.35)', 8);
    tube(ctx, [[20, -168], [16, -208], [10, -236]], 15, '#a51d3b', 'rgba(255,170,180,.35)', 4);
    tube(ctx, [[44, -174], [46, -214], [44, -245]], 14, '#a51d3b', 'rgba(255,170,180,.35)', 4);
    tube(ctx, [[68, -164], [84, -200], [96, -226]], 14, '#a51d3b', 'rgba(255,170,180,.35)', 4);
    // Vena cava (blue)
    tube(ctx, [[-84, -238], [-80, -160], [-58, -78]], 25, '#2a4c9c', 'rgba(150,200,255,.35)', 6);
    // Pulmonary veins behind
    tube(ctx, [[86, -92], [124, -108], [148, -126]], 17, '#c23a58', 'rgba(255,170,185,.3)', 4);
    tube(ctx, [[78, -66], [120, -64], [146, -56]], 17, '#b52e4c', 'rgba(255,170,185,.3)', 4);
    tube(ctx, [[-86, -108], [-126, -124], [-146, -142]], 15, '#b52e4c', 'rgba(255,170,185,.3)', 4);
  }

  function drawHeartShape(ctx) {
    // silhouette
    ctx.beginPath();
    ctx.moveTo(8, -82);
    ctx.bezierCurveTo(56, -88, 108, -42, 100, 22);
    ctx.bezierCurveTo(94, 78, 54, 128, 6, 162);
    ctx.bezierCurveTo(-12, 175, -46, 148, -64, 114);
    ctx.bezierCurveTo(-98, 58, -104, -8, -74, -50);
    ctx.bezierCurveTo(-52, -82, -16, -88, 8, -82);
    ctx.closePath();
    var g = ctx.createLinearGradient(-70, -90, 70, 160);
    g.addColorStop(0, '#e04a63');
    g.addColorStop(0.32, '#b92545');
    g.addColorStop(0.68, '#8f1733');
    g.addColorStop(1, '#5e0d24');
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,150,165,.36)'; ctx.stroke();

    // right ventricle shading (image left) - clip to silhouette
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(8, -82); ctx.bezierCurveTo(56, -88, 108, -42, 100, 22);
    ctx.bezierCurveTo(94, 78, 54, 128, 6, 162); ctx.bezierCurveTo(-12, 175, -46, 148, -64, 114);
    ctx.bezierCurveTo(-98, 58, -104, -8, -74, -50); ctx.bezierCurveTo(-52, -82, -16, -88, 8, -82);
    ctx.closePath(); ctx.clip();

    var grv = ctx.createLinearGradient(-95, -30, 20, 90);
    grv.addColorStop(0, 'rgba(70,8,28,.52)');
    grv.addColorStop(0.55, 'rgba(110,15,42,.30)');
    grv.addColorStop(1, 'rgba(40,5,20,.06)');
    ctx.fillStyle = grv;
    ctx.beginPath();
    ctx.moveTo(-110, -90); ctx.lineTo(-18, -86);
    ctx.bezierCurveTo(-2, -20, 14, 50, -6, 166);
    ctx.lineTo(-110, 166); ctx.closePath(); ctx.fill();

    // left ventricle warm highlight
    var glv = ctx.createRadialGradient(48, -20, 4, 40, 20, 120);
    glv.addColorStop(0, 'rgba(255,120,132,.50)');
    glv.addColorStop(0.5, 'rgba(255,90,110,.16)');
    glv.addColorStop(1, 'rgba(255,90,110,0)');
    ctx.fillStyle = glv;
    ctx.beginPath(); ctx.ellipse(42, 2, 90, 110, -0.25, 0, Math.PI * 2); ctx.fill();

    // right atrium bulge shading & highlight
    var gra = ctx.createRadialGradient(-66, -58, 4, -60, -40, 70);
    gra.addColorStop(0, 'rgba(255,130,140,.45)');
    gra.addColorStop(0.5, 'rgba(190,45,70,.22)');
    gra.addColorStop(1, 'rgba(80,10,30,0)');
    ctx.fillStyle = gra;
    ctx.beginPath(); ctx.ellipse(-62, -42, 52, 56, 0.25, 0, Math.PI * 2); ctx.fill();

    // anterior interventricular groove with fat and vessels
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,196,130,.20)'; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.moveTo(-4, -62); ctx.bezierCurveTo(12, -20, 6, 42, -4, 96); ctx.bezierCurveTo(-7, 118, -2, 138, 4, 152); ctx.stroke();
    ctx.strokeStyle = 'rgba(55,6,22,.42)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-4, -62); ctx.bezierCurveTo(12, -20, 6, 42, -4, 96); ctx.bezierCurveTo(-7, 118, -2, 138, 4, 152); ctx.stroke();

    // diagonal branches (LAD territory)
    ctx.strokeStyle = '#ffb0ba'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(4, -28); ctx.bezierCurveTo(28, -14, 48, 8, 66, 24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(3, 6); ctx.bezierCurveTo(24, 26, 40, 48, 52, 74); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 48); ctx.bezierCurveTo(14, 64, 24, 82, 30, 104); ctx.stroke();
    // RCA branches on RV
    ctx.strokeStyle = '#f59aa6'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-8, -34); ctx.bezierCurveTo(-32, -28, -58, -14, -78, 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-58, -14); ctx.bezierCurveTo(-62, 10, -58, 34, -48, 56); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-44, 38); ctx.bezierCurveTo(-34, 58, -24, 72, -18, 92); ctx.stroke();
    // great cardiac vein
    ctx.strokeStyle = 'rgba(90,140,235,.65)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-2, -58); ctx.bezierCurveTo(14, -18, 8, 42, -2, 92); ctx.stroke();
    // small fat drops
    ctx.fillStyle = 'rgba(255,214,150,.35)';
    [[8, -6, 5], [-4, 28, 4], [4, 70, 4.5], [52, 14, 3.5], [-38, -22, 3.5], [-60, 36, 3.5]].forEach(function (p) {
      ctx.beginPath(); ctx.ellipse(p[0], p[1], p[2] * 1.5, p[2], 0.4, 0, Math.PI * 2); ctx.fill();
    });
    // specular gloss
    var gl = ctx.createLinearGradient(-40, -80, 20, 40);
    gl.addColorStop(0, 'rgba(255,255,255,.24)'); gl.addColorStop(0.6, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl;
    ctx.beginPath(); ctx.ellipse(-22, -42, 46, 28, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawVesselsFront(ctx) {
    // pulmonary trunk crossing in front of aortic root
    tube(ctx, [[12, -76], [-4, -108], [-34, -140]], 26, '#2e58b3', 'rgba(140,195,255,.42)', 7);
    tube(ctx, [[-34, -140], [-74, -158], [-112, -158]], 19, '#2b50a4', 'rgba(140,195,255,.36)', 5);
    tube(ctx, [[-34, -140], [0, -168], [26, -178]], 17, '#2a4b9b', 'rgba(140,195,255,.3)', 4);
    // small auricle
    ctx.save();
    ctx.translate(44, -70); ctx.rotate(0.35);
    var ga = ctx.createRadialGradient(-5, -6, 2, 0, 0, 34);
    ga.addColorStop(0, '#f47a86'); ga.addColorStop(1, '#a51f3d');
    ctx.fillStyle = ga;
    ctx.beginPath(); ctx.ellipse(0, 0, 28, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,170,180,.4)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
    // tiny vessel highlight strokes
    ctx.strokeStyle = 'rgba(255,210,215,.35)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-12, -98); ctx.quadraticCurveTo(-24, -122, -42, -136); ctx.stroke();
  }

  function regionPoint(ventricle, region) {
    var c = (REGION_CENTER[ventricle] || REGION_CENTER.LV)[region] || [20, 20];
    return c;
  }

  function drawScarGlow(ctx, x, y, r, opts, t) {
    opts = opts || {};
    var pulse = 1 + 0.12 * Math.sin((t || 0) * 5.2);
    var alpha = opts.ghost ? 0.42 : 0.95;
    ctx.save();
    var g = ctx.createRadialGradient(x, y, 1, x, y, r * 2.2 * pulse);
    g.addColorStop(0, 'rgba(255,255,255,' + (0.95 * alpha) + ')');
    g.addColorStop(0.28, 'rgba(255,214,120,' + (0.88 * alpha) + ')');
    g.addColorStop(0.6, 'rgba(255,90,110,' + (0.52 * alpha) + ')');
    g.addColorStop(1, 'rgba(255,60,90,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 2.2 * pulse, 0, Math.PI * 2); ctx.fill();
    // cross-hatched fibrotic core
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = 'rgba(255,244,210,.9)'; ctx.lineWidth = 1.6;
    if (!opts.ghost) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, Math.PI * 2); ctx.stroke();
      for (var a = 0; a < 8; a++) {
        var ang = a * Math.PI / 4 + 0.2;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(ang) * r * 0.25, y + Math.sin(ang) * r * 0.25);
        ctx.lineTo(x + Math.cos(ang) * r * 0.95, y + Math.sin(ang) * r * 0.95); ctx.stroke();
      }
    }
    ctx.restore();
  }

  /**
   * Draw the stylised external heart.
   * opts: {t, rotation, zoom, highlight:{ventricle,region,depth,size}, showScar, ghost, labels, section}
   */
  function drawExternal(ctx, cx, cy, scale, opts) {
    opts = opts || {};
    var t = opts.t || 0;
    var rot = opts.rotation == null ? Math.sin(t * 0.6) * 0.10 : opts.rotation;
    var zoom = opts.zoom == null ? 1 : opts.zoom;
    var pulse = heartScalePulse(t * 0.9);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale * zoom, scale * zoom);

    // soft aura
    var aura = ctx.createRadialGradient(0, 10, 20, 0, 10, 270);
    aura.addColorStop(0, 'rgba(255,70,100,.22)');
    aura.addColorStop(0.5, 'rgba(60,130,255,.08)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(0, 10, 270, 0, Math.PI * 2); ctx.fill();

    // pseudo 3D sway: squash horizontally & tilt slightly
    var sx = 0.86 + 0.14 * Math.cos(rot);
    ctx.rotate(Math.sin(rot) * 0.10);
    ctx.scale(sx * pulse, (1 / sx) * 0.25 + 0.75 * pulse);

    drawVesselsBehind(ctx);
    drawHeartShape(ctx);
    drawVesselsFront(ctx);

    // region highlight
    var hl = opts.highlight || {};
    if (hl.ventricle && hl.region) {
      var pt = regionPoint(hl.ventricle, hl.region);
      var pulseA = 0.72 + 0.28 * Math.sin(t * 3.2);
      var rg = ctx.createRadialGradient(pt[0], pt[1], 4, pt[0], pt[1], 62);
      rg.addColorStop(0, 'rgba(90,220,255,' + (0.72 * pulseA) + ')');
      rg.addColorStop(0.55, 'rgba(60,170,255,' + (0.35 * pulseA) + ')');
      rg.addColorStop(1, 'rgba(60,170,255,0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(pt[0], pt[1], 62, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(180,240,255,' + (0.85 * pulseA) + ')'; ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(pt[0], pt[1], 28 + (hl.region === 'Posterior' ? 6 : 0), 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (opts.showScar && hl.ventricle && hl.region) {
      var sp = regionPoint(hl.ventricle, hl.region);
      var r = SIZE_RADIUS[hl.size] || SIZE_RADIUS.medium;
      drawScarGlow(ctx, sp[0], sp[1], r, { ghost: opts.ghost }, t);
      if (hl.region === 'Posterior') {
        ctx.fillStyle = 'rgba(210,240,255,.85)'; ctx.font = '600 10px Rajdhani, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('posterior wall (far side)', sp[0], sp[1] - r * 2 - 8);
      }
    }

    if (opts.labels) {
      ctx.font = '700 11px Rajdhani, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(190,225,255,.8)';
      ctx.fillText('RV', -54, 92); ctx.fillText('LV', 54, 86);
      ctx.fillStyle = 'rgba(255,170,180,.7)'; ctx.font = '600 9px Rajdhani, sans-serif';
      ctx.fillText('LAD', 24, 66);
      ctx.fillStyle = 'rgba(140,190,255,.7)'; ctx.fillText('PA', -62, -150);
    }
    ctx.restore();
  }

  /** Short-axis myocardial section: LV ring + RV crescent with 3 depth bands. */
  function drawSection(ctx, cx, cy, scale, opts) {
    opts = opts || {};
    var t = opts.t || 0;
    var zoom = opts.zoom == null ? 1 : opts.zoom;
    var hl = opts.highlight || {};
    var R_OUT = 112, R_MID = 93, R_IN = 74, R_CAV = 61;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale * zoom, scale * zoom);

    // grid rings/axes background
    ctx.strokeStyle = 'rgba(120,190,255,.10)'; ctx.lineWidth = 1;
    for (var gr = 60; gr <= 160; gr += 25) { ctx.beginPath(); ctx.arc(20, 0, gr, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-160, 0); ctx.lineTo(190, 0); ctx.moveTo(20, -160); ctx.lineTo(20, 150); ctx.stroke();

    // RV crescent (left)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-42, -92);
    ctx.bezierCurveTo(-128, -128, -180, -48, -164, 8);
    ctx.bezierCurveTo(-152, 70, -104, 118, -34, 96);
    ctx.bezierCurveTo(-62, 70, -74, 40, -74, 0);
    ctx.bezierCurveTo(-74, -44, -64, -72, -42, -92);
    ctx.closePath();
    var grv = ctx.createLinearGradient(-170, -100, -30, 100);
    grv.addColorStop(0, '#aa2a48'); grv.addColorStop(0.5, '#7e1734'); grv.addColorStop(1, '#5a0f26');
    ctx.fillStyle = grv; ctx.fill();
    ctx.strokeStyle = 'rgba(255,160,175,.45)'; ctx.lineWidth = 2; ctx.stroke();
    // RV cavity (inner crescent)
    ctx.beginPath();
    ctx.moveTo(-62, -66);
    ctx.bezierCurveTo(-112, -82, -146, -34, -136, 6);
    ctx.bezierCurveTo(-128, 48, -98, 82, -50, 72);
    ctx.bezierCurveTo(-78, 44, -88, 20, -88, -4);
    ctx.bezierCurveTo(-88, -34, -80, -54, -62, -66);
    ctx.closePath();
    var grc = ctx.createRadialGradient(-106, -8, 4, -106, -8, 86);
    grc.addColorStop(0, '#1d446b'); grc.addColorStop(0.7, '#102b48'); grc.addColorStop(1, '#0a1a2e');
    ctx.fillStyle = grc; ctx.fill();
    ctx.strokeStyle = 'rgba(120,180,240,.25)'; ctx.lineWidth = 1.2; ctx.stroke();
    // RV region overlay
    if (hl.ventricle === 'RV' && hl.region) {
      var rvA = REGION_ANGLE[hl.region];
      // map RV region to local angles around RV crescent centre (-105, 0)
      var ang = rvA === 180 ? 0 : rvA === 90 ? 70 : rvA === -90 ? -70 : 180;
      ctx.save();
      ctx.translate(-104, 0);
      var pulseA = 0.7 + 0.3 * Math.sin(t * 3.2);
      ctx.fillStyle = 'rgba(80,215,255,' + (0.55 * pulseA) + ')';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 95, (ang - 38) * Math.PI / 180, (ang + 38) * Math.PI / 180); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // LV wall rings, drawn as bands by stacking circles
    function ring(r, color) { ctx.beginPath(); ctx.arc(20, 0, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); }
    var gOuter = ctx.createRadialGradient(8, -22, 20, 20, 0, 116);
    gOuter.addColorStop(0, '#d44260'); gOuter.addColorStop(1, '#9a1e3b');
    ring(R_OUT, gOuter);
    ctx.strokeStyle = 'rgba(255,170,185,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(20, 0, R_OUT, 0, Math.PI * 2); ctx.stroke();
    // depth bands: outer R_OUT..R_MID, mid R_MID..R_IN, inner R_IN..R_CAV
    ctx.beginPath(); ctx.arc(20, 0, R_MID, 0, Math.PI * 2); ctx.fillStyle = '#a52442'; ctx.fill();
    ctx.beginPath(); ctx.arc(20, 0, R_IN, 0, Math.PI * 2); ctx.fillStyle = '#7f1732'; ctx.fill();
    // band separators
    ctx.strokeStyle = 'rgba(255,190,200,.30)'; ctx.lineWidth = 1.2;
    [R_MID, R_IN].forEach(function (r) { ctx.beginPath(); ctx.arc(20, 0, r, 0, Math.PI * 2); ctx.stroke(); });
    // blood pool
    var gc = ctx.createRadialGradient(6, -14, 4, 20, 0, R_CAV);
    gc.addColorStop(0, '#1b4169'); gc.addColorStop(0.65, '#0f2945'); gc.addColorStop(1, '#091a2e');
    ctx.beginPath(); ctx.arc(20, 0, R_CAV, 0, Math.PI * 2); ctx.fillStyle = gc; ctx.fill();
    ctx.strokeStyle = 'rgba(255,180,195,.55)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(20, 0, R_CAV, 0, Math.PI * 2); ctx.stroke();
    // papillary muscles hint
    ctx.fillStyle = 'rgba(70,125,170,.35)';
    ctx.beginPath(); ctx.ellipse(38, -24, 10, 17, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(34, 28, 9, 15, -0.3, 0, Math.PI * 2); ctx.fill();

    // septal boundary shared wall (left side of LV ring)
    ctx.strokeStyle = 'rgba(255,210,170,.18)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(-68, -76); ctx.quadraticCurveTo(-82, 0, -70, 78); ctx.stroke(); ctx.setLineDash([]);

    // LV depth + region highlight
    if (hl.ventricle === 'LV') {
      var pulse = 0.72 + 0.28 * Math.sin(t * 3.2);
      if (hl.region) {
        var angDeg = REGION_ANGLE[hl.region];
        var a0 = (angDeg - 42) * Math.PI / 180 + 0, a1 = (angDeg + 42) * Math.PI / 180;
        ctx.save();
        ctx.beginPath(); ctx.moveTo(20, 0); ctx.arc(20, 0, R_OUT, a0, a1); ctx.closePath(); ctx.clip();
        ctx.fillStyle = 'rgba(86,218,255,' + (0.28 * pulse) + ')';
        ctx.fillRect(-110, -120, 260, 240);
        ctx.restore();
        // bright arc rim for region
        ctx.strokeStyle = 'rgba(170,240,255,' + (0.9 * pulse) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(20, 0, R_OUT + 2, a0, a1); ctx.stroke();
      }
      if (hl.depth) {
        var bands = { outer: [R_MID, R_OUT], mid: [R_IN, R_MID], inner: [R_CAV, R_IN] };
        var b = bands[hl.depth];
        ctx.save();
        var aD0 = hl.region ? (REGION_ANGLE[hl.region] - 42) * Math.PI / 180 : 0;
        var aD1 = hl.region ? (REGION_ANGLE[hl.region] + 42) * Math.PI / 180 : Math.PI * 2;
        ctx.strokeStyle = 'rgba(255,215,110,' + (0.78 * pulse) + ')';
        ctx.lineWidth = b[1] - b[0] - 4; ctx.lineCap = 'butt';
        var rmid = (b[0] + b[1]) / 2;
        ctx.beginPath(); ctx.arc(20, 0, rmid, aD0, aD1); ctx.stroke();
        ctx.restore();
        // depth separators echoed
        ctx.strokeStyle = 'rgba(255,235,180,' + (0.65 * pulse) + ')'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(20, 0, b[0] + 2, hl.region ? aD0 : 0, hl.region ? aD1 : Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(20, 0, b[1] - 2, hl.region ? aD0 : 0, hl.region ? aD1 : Math.PI * 2); ctx.stroke();
      }
    }

    // Scars (LV, RV)
    if (opts.showScar) {
      var size = hl.size || 'medium';
      if (hl.ventricle === 'LV' && hl.region && hl.depth) {
        var bands2 = { outer: [R_MID, R_OUT], mid: [R_IN, R_MID], inner: [R_CAV, R_IN] };
        var bb = bands2[hl.depth]; var rr = (bb[0] + bb[1]) / 2;
        var angR = (REGION_ANGLE[hl.region] || 0) * Math.PI / 180;
        var px = 20 + Math.cos(angR) * rr, py = Math.sin(angR) * rr;
        drawScarGlow(ctx, px, py, (SIZE_RADIUS[size] || 22) * 0.82, { ghost: opts.ghost }, t);
      } else if (hl.ventricle === 'RV' && hl.region) {
        var rvAng = REGION_ANGLE[hl.region];
        var rvPt = rvAng === 180 ? [-176, 0] : rvAng === 90 ? [-120, 82] : rvAng === -90 ? [-120, -82] : [-160, 0];
        drawScarGlow(ctx, rvPt[0], rvPt[1] - 62, (SIZE_RADIUS[size] || 22) * 0.78, { ghost: opts.ghost }, t);
      }
    }

    // labels
    if (opts.labels !== false) {
      ctx.fillStyle = 'rgba(210,235,255,.9)'; ctx.textAlign = 'center';
      ctx.font = '700 13px Rajdhani, sans-serif';
      ctx.fillText('ANTERIOR', 20, -130);
      ctx.fillText('POSTERIOR', 20, 142);
      ctx.fillText('LATERAL', 158, 5);
      ctx.fillText('SEPTAL', -22, -104);
      ctx.font = '700 12px Rajdhani, sans-serif'; ctx.fillStyle = 'rgba(140,205,255,.9)';
      ctx.fillText('RV', -118, 5);
      ctx.fillStyle = 'rgba(255,190,200,.85)'; ctx.fillText('LV', 20, 5);
      ctx.font = '500 9px Rajdhani, sans-serif'; ctx.fillStyle = 'rgba(200,225,250,.55)';
      ctx.fillText('OUTER', 20, -R_OUT + 12); ctx.fillText('MID', 20, -R_MID + 11); ctx.fillText('INNER', 20, -R_IN + 11);
    }
    ctx.restore();
  }

  function drawHeart(ctx, cx, cy, scale, opts) {
    opts = opts || {};
    if (opts.section) drawSection(ctx, cx, cy, scale, opts);
    else drawExternal(ctx, cx, cy, scale, opts);
  }

  // ------------------------------------------------------------------------
  // Opening / menu animated background controllers
  // ------------------------------------------------------------------------
  function sizeCanvas(canvas, maxDpr) {
    var rect = canvas.getBoundingClientRect();
    var dpr = Math.min(root.devicePixelRatio || 1, maxDpr || 2);
    var w = Math.max(1, Math.round(rect.width * dpr)), h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    return { w: rect.width, h: rect.height, dpr: dpr };
  }

  function drawOpeningFrame(ctx, w, h, t) {
    ctx.clearRect(0, 0, w, h);
    // deep background gradient
    var bg = ctx.createRadialGradient(w * 0.55, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    bg.addColorStop(0, '#0d2444'); bg.addColorStop(0.5, '#071326'); bg.addColorStop(1, '#02060d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    // grid
    ctx.strokeStyle = 'rgba(70,150,230,.07)'; ctx.lineWidth = 1;
    var step = 46;
    for (var x = (w * 0.5) % step; x < w; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (var y = (h * 0.4) % step; y < h; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    // vignette
    var vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.62)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);

    // ECG trace across full width, synced to beat phase
    var baseY = h * 0.82;
    var beatPhase = (t * 0.9) % 1.0;
    var sweepX = ((t * 0.28) % 1.15 - 0.075) * w;
    function ecgOffset(px) {
      var u = ((px / w) * 3.2 + t * 0.28) % 1;
      // one P-QRS-T complex per 1.0 u
      if (u > 0.08 && u < 0.16) return -h * 0.018 * Math.sin((u - 0.08) / 0.08 * Math.PI);
      if (u > 0.28 && u < 0.32) return h * 0.024 * ((u - 0.28) / 0.04);
      if (u >= 0.32 && u < 0.37) return -h * 0.085 * (1 - Math.abs((u - 0.345) / 0.025)) + h * 0.018;
      if (u >= 0.37 && u < 0.41) return h * 0.04 * (1 - (u - 0.37) / 0.04) - h * 0.006;
      if (u > 0.52 && u < 0.66) return -h * 0.028 * Math.sin((u - 0.52) / 0.14 * Math.PI);
      return 0;
    }
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (var pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (var px = 0; px <= w; px += 4) {
        var yy = baseY + ecgOffset(px);
        if (px === 0) ctx.moveTo(px, yy); else ctx.lineTo(px, yy);
      }
      ctx.strokeStyle = pass === 0 ? 'rgba(34,211,238,.16)' : 'rgba(90,235,255,.85)';
      ctx.lineWidth = pass === 0 ? 10 : 2.2;
      ctx.shadowColor = 'rgba(34,211,238,.8)'; ctx.shadowBlur = pass === 0 ? 24 : 10;
      ctx.stroke();
    }
    ctx.restore();
    // moving sweep glow on ECG
    var sy = baseY + ecgOffset(sweepX);
    var sg = ctx.createRadialGradient(sweepX, sy, 0, sweepX, sy, 34);
    sg.addColorStop(0, 'rgba(220,250,255,.95)'); sg.addColorStop(0.25, 'rgba(60,220,255,.65)'); sg.addColorStop(1, 'rgba(60,220,255,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sweepX, sy, 34, 0, Math.PI * 2); ctx.fill();

    // rotating, beating heart on the right half
    var hx = w * 0.72, hy = h * 0.46;
    var hs = Math.min(w / 1280, h / 720) * 1.02;
    // orbit rings
    ctx.save(); ctx.translate(hx, hy);
    ctx.strokeStyle = 'rgba(80,180,255,.18)'; ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 10]); ctx.lineDashOffset = -t * 12;
    ctx.beginPath(); ctx.ellipse(0, 10, 235 * hs, 235 * hs, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([3, 9]); ctx.strokeStyle = 'rgba(255,90,120,.25)'; ctx.lineDashOffset = t * 9;
    ctx.beginPath(); ctx.ellipse(0, 10, 278 * hs, 215 * hs, 0.25, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    drawHeart(ctx, hx, hy, hs * 0.98, { t: t, rotation: Math.sin(t * 0.55) * 0.55 + Math.sin(t * 0.21) * 0.12, zoom: 1.0, labels: false });

    // floating monitor particles
    for (var i = 0; i < 18; i++) {
      var seed = i * 127.1;
      var fx = ((Math.sin(seed) * 0.5 + 0.5) * w + t * (8 + (i % 5) * 3)) % w;
      var fy = (Math.cos(seed * 1.7) * 0.5 + 0.5) * h * 0.8 + Math.sin(t * 0.5 + i) * 12;
      var al = 0.12 + 0.18 * (0.5 + 0.5 * Math.sin(t * 1.4 + i));
      ctx.fillStyle = i % 4 === 0 ? 'rgba(255,110,135,' + al + ')' : 'rgba(100,215,255,' + al + ')';
      ctx.beginPath(); ctx.arc(fx, fy, 1.2 + (i % 3) * 0.7, 0, Math.PI * 2); ctx.fill();
    }
  }

  function startOpening(canvas) {
    var raf = null, running = true, start = performance.now();
    function frame(now) {
      if (!running) return;
      var info = sizeCanvas(canvas, 2);
      var ctx = canvas.getContext('2d');
      ctx.setTransform(info.dpr, 0, 0, info.dpr, 0, 0);
      drawOpeningFrame(ctx, info.w, info.h, (now - start) / 1000);
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return { stop: function () { running = false; if (raf) cancelAnimationFrame(raf); } };
  }

  // Menu background: control centre with monitors, ECG and a small rotating heart.
  function drawMenuFrame(ctx, w, h, t) {
    var bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#061226'); bg.addColorStop(0.55, '#08182e'); bg.addColorStop(1, '#030812');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    // perspective floor grid at bottom
    ctx.strokeStyle = 'rgba(70,150,230,.10)'; ctx.lineWidth = 1;
    for (var i = 0; i < 14; i++) {
      var y = h * 0.68 + i * i * 0.9 + i * 8;
      if (y > h) break;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    for (var j = -10; j <= 10; j++) {
      ctx.beginPath(); ctx.moveTo(w / 2 + j * w * 0.035, h * 0.68); ctx.lineTo(w / 2 + j * w * 0.22, h); ctx.stroke();
    }
    // monitor wall panels on right half
    function panel(x, y, pw, ph, title, color, fn) {
      ctx.save();
      ctx.fillStyle = 'rgba(5,16,32,.78)'; ctx.strokeStyle = 'rgba(90,170,240,.28)'; ctx.lineWidth = 1.2;
      roundRect(ctx, x, y, pw, ph, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(150,205,245,.6)'; ctx.font = '600 10px Rajdhani, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(title, x + 10, y + 16);
      ctx.beginPath(); ctx.rect(x + 6, y + 22, pw - 12, ph - 28); ctx.clip();
      fn(x + 6, y + 22, pw - 12, ph - 28, color);
      ctx.restore();
    }
    function trace(x, y, pw, ph, color, speed, amp) {
      ctx.strokeStyle = color; ctx.lineWidth = 1.7; ctx.lineJoin = 'round';
      ctx.beginPath();
      for (var px = 0; px <= pw; px += 3) {
        var u = ((px / pw) * 2.4 + t * speed) % 1;
        var v = 0;
        if (u > 0.08 && u < 0.16) v = -0.12 * Math.sin((u - 0.08) / 0.08 * Math.PI);
        else if (u > 0.28 && u < 0.32) v = 0.18 * ((u - 0.28) / 0.04);
        else if (u >= 0.32 && u < 0.37) v = -0.85 * (1 - Math.abs((u - 0.345) / 0.025)) + 0.1;
        else if (u >= 0.37 && u < 0.41) v = 0.34 * (1 - (u - 0.37) / 0.04);
        else if (u > 0.52 && u < 0.66) v = -0.24 * Math.sin((u - 0.52) / 0.14 * Math.PI);
        var yy = y + ph * (0.58 - v * (amp || 0.62));
        if (px === 0) ctx.moveTo(x + px, yy); else ctx.lineTo(x + px, yy);
      }
      ctx.shadowColor = color; ctx.shadowBlur = 8; ctx.stroke(); ctx.shadowBlur = 0;
    }
    var s = Math.min(w / 1280, h / 720);
    var ox = w * 0.56, oy = h * 0.08;
    panel(ox, oy, 280 * s, 128 * s, 'ICU · BED 3 · ECG II', '#37e6ff', function (x, y, pw, ph, c) { trace(x, y, pw, ph, c, 0.36, 0.6); });
    panel(ox + 296 * s, oy, 210 * s, 128 * s, 'V-TACH BURDEN', '#ff5c7a', function (x, y, pw, ph, c) {
      for (var k = 0; k < 9; k++) {
        var bh = (0.25 + 0.6 * Math.abs(Math.sin(t * 1.2 + k * 0.8))) * (ph - 22);
        ctx.fillStyle = 'rgba(255,92,122,.5)'; ctx.fillRect(x + 8 + k * (pw - 16) / 9, y + ph - 8 - bh, (pw - 16) / 9 - 5, bh);
      }
    });
    panel(ox, oy + 142 * s, 506 * s, 112 * s, 'SIGNAL MATRIX · SIMULATION', '#65f0c5', function (x, y, pw, ph, c) { trace(x, y, pw, ph, c, 0.23, 0.52); trace(x, y + 20, pw, ph * 0.7, 'rgba(120,170,255,.6)', 0.29, 0.4); });
    // big heart display pedestal right
    var hx = w * 0.80, hy = h * 0.52;
    ctx.save();
    ctx.strokeStyle = 'rgba(90,190,255,.24)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(hx, hy + 150 * s, 190 * s, 36 * s, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(50,130,220,.12)'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(hx, hy + 150 * s, 140 * s, 24 * s, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    drawHeart(ctx, hx, hy, s * 0.60, { t: t, rotation: Math.sin(t * 0.5) * 0.45, labels: false });
    // subtle vignette left for menu readability
    var lg = ctx.createLinearGradient(0, 0, w * 0.62, 0);
    lg.addColorStop(0, 'rgba(3,8,18,.92)'); lg.addColorStop(0.72, 'rgba(3,8,18,.62)'); lg.addColorStop(1, 'rgba(3,8,18,0)');
    ctx.fillStyle = lg; ctx.fillRect(0, 0, w * 0.62, h);
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function startMenuBackground(canvas) {
    var raf = null, running = true, start = performance.now();
    function frame(now) {
      if (!running) return;
      var info = sizeCanvas(canvas, 2);
      var ctx = canvas.getContext('2d');
      ctx.setTransform(info.dpr, 0, 0, info.dpr, 0, 0);
      drawMenuFrame(ctx, info.w, info.h, (now - start) / 1000);
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return { stop: function () { running = false; if (raf) cancelAnimationFrame(raf); } };
  }

  // ------------------------------------------------------------------------
  // Interactive HeartViewer
  // ------------------------------------------------------------------------
  function HeartViewer(canvas, options) {
    options = options || {};
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.options = options;
    this.state = {
      view: options.view || 'external', rotation: options.rotation == null ? 0.15 : options.rotation, zoom: 1,
      highlight: { ventricle: options.ventricle || 'LV', region: options.region || 'Anterior', depth: options.depth || 'mid', size: options.size || 'medium' },
      showScar: !!options.showScar, ghost: options.ghost !== false, labels: true, t: 0
    };
    this._raf = null;
    this._bind();
    this.start();
  }
  HeartViewer.prototype._bind = function () {
    var self = this, drag = null;
    function pos(e) {
      var r = self.canvas.getBoundingClientRect();
      var p = e.touches ? e.touches[0] : e;
      return { x: p.clientX - r.left, y: p.clientY - r.top };
    }
    function down(e) { if (e.touches && e.touches.length > 1) return; drag = { p: pos(e), rot: self.state.rotation }; if (e.cancelable) e.preventDefault(); }
    function move(e) {
      if (!drag) return;
      var p = pos(e);
      self.state.rotation = Math.max(-0.75, Math.min(0.75, drag.rot + (p.x - drag.p.x) * 0.008));
      if (e.cancelable) e.preventDefault();
    }
    function up() { drag = null; }
    this.canvas.addEventListener('pointerdown', down);
    root.addEventListener('pointermove', move);
    root.addEventListener('pointerup', up);
    this.canvas.addEventListener('touchstart', down, { passive: false });
    this.canvas.addEventListener('touchmove', move, { passive: false });
    this.canvas.addEventListener('touchend', up);
    this._handlers = { down: down, move: move, up: up };
  };
  HeartViewer.prototype.set = function (patch) {
    if (patch.highlight) Object.assign(this.state.highlight, patch.highlight);
    ['view', 'showScar', 'ghost', 'rotation', 'zoom', 'labels'].forEach(function (k) { if (patch[k] !== undefined) this.state[k] = patch[k]; }, this);
  };
  HeartViewer.prototype.render = function (now) {
    var info = sizeCanvas(this.canvas, 2);
    var ctx = this.ctx;
    ctx.setTransform(info.dpr, 0, 0, info.dpr, 0, 0);
    ctx.clearRect(0, 0, info.w, info.h);
    // subtle background
    var bg = ctx.createRadialGradient(info.w * 0.5, info.h * 0.48, 10, info.w * 0.5, info.h * 0.5, Math.max(info.w, info.h) * 0.7);
    bg.addColorStop(0, 'rgba(20,58,102,.55)'); bg.addColorStop(1, 'rgba(4,10,22,0)');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, info.w, info.h);
    var st = this.state;
    var scale = Math.min(info.w / 560, info.h / 460) * 1.28;
    if (this.options.compact) scale = Math.min(info.w / 460, info.h / 380) * 1.16;
    var cx = info.w * (st.view === 'section' ? 0.53 : 0.5), cy = info.h * (st.view === 'section' ? 0.53 : 0.52);
    drawHeart(ctx, cx, cy, scale, {
      t: (now || 0) / 1000, section: st.view === 'section', rotation: st.rotation, zoom: st.zoom,
      highlight: st.highlight, showScar: st.showScar, ghost: st.ghost, labels: true
    });
  };
  HeartViewer.prototype.start = function () {
    var self = this;
    if (this._raf) return;
    function loop(now) { self.render(now); self._raf = requestAnimationFrame(loop); }
    this._raf = requestAnimationFrame(loop);
  };
  HeartViewer.prototype.stop = function () {
    if (this._raf) { cancelAnimationFrame(this._raf); this._raf = null; }
    if (this._handlers) {
      root.removeEventListener('pointermove', this._handlers.move);
      root.removeEventListener('pointerup', this._handlers.up);
    }
  };

  HI.Heart = {
    drawHeart: drawHeart, drawExternal: drawExternal, drawSection: drawSection,
    startOpening: startOpening, startMenuBackground: startMenuBackground,
    HeartViewer: HeartViewer, roundRect: roundRect, sizeCanvas: sizeCanvas,
    SIZE_RADIUS: SIZE_RADIUS, REGION_ANGLE: REGION_ANGLE, REGION_CENTER: REGION_CENTER
  };
})(window);
