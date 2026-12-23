/* HEART IMPOSTER - 2.5D canvas hospital: procedural rooms, objects, characters, input. */
(function (root) {
  'use strict';
  var HI = root.HI = root.HI || {};
  var World = {};
  var W = 1280, H = 720;
  var canvas = null, ctx = null, raf = null, lastTs = 0, running = false, active = false;
  var dpr = 1, view = { w: W, h: H, s: 1, ox: 0, oy: 0 };
  var roomId = 'corridor';
  var player = { x: 640, y: 625, vx: 0, vy: 0, facing: 1, walk: 0, speed: 255 };
  var keys = {}, joy = { x: 0, y: 0 };
  var npcs = {};            // id -> {id,room,x,y,tx,ty,speed,wait,seed,walk}
  var particles = [];
  var time = 0, started = 0, roomFlash = 0;
  var lastLevelKey = '';
  var lastError = null;

  function emit(name, detail) {
    try { document.dispatchEvent(new CustomEvent('hi:' + name, { detail: detail || {} })); } catch (e) {}
  }
  function G() { return HI.Game; }
  function currentRun() { return HI.Game && HI.Game.getRun ? HI.Game.getRun() : null; }
  function roomsList() {
    var r = currentRun();
    var list = (r && r.level && r.level.rooms) ? r.level.rooms.slice() : ['corridor'];
    if (list.indexOf('corridor') < 0) list.unshift('corridor');
    return list;
  }
  function roomMeta(id) { return (HI.ROOMS && HI.ROOMS[id]) || { id: id, name: id, short: id, accent: '#3db8ff', icon: '✚', floor: '#0a1b2f' }; }
  function rr(c, x, y, w, h, r) {
    r = Math.min(r == null ? 10 : r, Math.abs(w) / 2, Math.abs(h) / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function hashStr(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function seeded(seed) { var a = seed >>> 0; return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // --------------------------------------------------------------- objects
  function objectsForRoom(rid) {
    var list = [];
    var base = (HI.ROOM_OBJECTS && HI.ROOM_OBJECTS[rid]) || [];
    base.forEach(function (o) { list.push(Object.assign({ room: rid, interactY: o.y + (o.type === 'door' ? 10 : 34) }, o)); });
    if (rid === 'corridor') {
      var allowed = roomsList();
      (HI.CORRIDOR_DOORS || []).forEach(function (d) {
        if (allowed.indexOf(d.room) < 0) return;
        list.push({
          key: d.key, label: d.label, x: d.x, y: 352, interactY: 405, type: 'corridorDoor', targetRoom: d.room,
          r: 78, room: 'corridor', doorRoom: d.room
        });
      });
    }
    return list;
  }
  World.objectsForRoom = objectsForRoom;

  // ------------------------------------------------------------------ NPCs
  function placeRoomNpcs() {
    var run = currentRun();
    if (!run || !HI.Game) return;
    var alive = HI.Game.aliveNpcIds();
    var rooms = roomsList();
    // drop removed NPCs
    Object.keys(npcs).forEach(function (id) { if (alive.indexOf(id) < 0) delete npcs[id]; });
    var counts = {};
    rooms.forEach(function (r) { counts[r] = 0; });
    Object.keys(npcs).forEach(function (id) { if (npcs[id] && counts[npcs[id].room] != null) counts[npcs[id].room]++; });
    alive.forEach(function (id, idx) {
      if (npcs[id]) return;
      // distribute to the least populated room, with some variation
      var targetRoom = rooms[idx % rooms.length];
      var min = Infinity;
      rooms.forEach(function (r) { if (counts[r] < min) { min = counts[r]; targetRoom = r; } });
      counts[targetRoom] = (counts[targetRoom] || 0) + 1;
      var seed = hashStr(id + roomId + idx);
      var rng = seeded(seed);
      var x = targetRoom === 'corridor' ? 190 + rng() * 900 : 170 + rng() * 920;
      var y = targetRoom === 'corridor' ? 470 + rng() * 170 : 455 + rng() * 190;
      npcs[id] = { id: id, room: targetRoom, x: x, y: y, tx: x, ty: y, speed: 48 + rng() * 38, wait: rng() * 2.2, seed: seed, walk: 0, facing: rng() > 0.5 ? 1 : -1, visible: targetRoom === roomId };
    });
    // mark visibility
    Object.keys(npcs).forEach(function (id) { npcs[id].visible = npcs[id].room === roomId; });
  }
  World.syncNPCs = function () { placeRoomNpcs(); };

  function boundsFor(rid) {
    return { x0: 80, x1: 1200, y0: rid === 'corridor' ? 445 : 410, y1: 682 };
  }
  function updateNpcs(dt) {
    var run = currentRun(); if (!run) return;
    for (var id in npcs) {
      var n = npcs[id];
      if (!n.visible) continue;
      var b = boundsFor(roomId);
      if (n.wait > 0) { n.wait -= dt; n.walk *= 0.85; continue; }
      var dx = n.tx - n.x, dy = n.ty - n.y, dist = Math.hypot(dx, dy);
      if (dist < 10) {
        if (Math.random() < 0.45) n.wait = 1.2 + Math.random() * 3.4;
        else {
          // pick a nearby target, keeping to the current room
          var nx = n.x + rand(-190, 190), ny = n.y + rand(-100, 110);
          if (nx < b.x0 || nx > b.x1 || ny < b.y0 || ny > b.y1) { nx = rand(b.x0 + 40, b.x1 - 40); ny = rand(b.y0 + 30, b.y1 - 20); }
          n.tx = nx; n.ty = ny;
        }
        continue;
      }
      var vx = dx / dist * n.speed, vy = dy / dist * n.speed * 0.82;
      n.x += vx * dt; n.y += vy * dt;
      n.x = Math.max(b.x0, Math.min(b.x1, n.x)); n.y = Math.max(b.y0, Math.min(b.y1, n.y));
      if (Math.abs(dx) > 2) n.facing = dx > 0 ? 1 : -1;
      n.walk += dt * 2.4;
    }
  }

  // --------------------------------------------------------------- nearest
  function npcMeta(id) {
    var c = HI.Game && HI.Game.getCase ? HI.Game.getCase() : null;
    return (c && c.castMeta && c.castMeta[id]) || (HI.CHAR_BY_ID && HI.CHAR_BY_ID[id]) || { id: id, short: id, name: id, appearance: 'doctor', palette: 'teal' };
  }
  World.getNearest = function () {
    var run = currentRun(); if (!run) return null;
    var best = null, bestD = Infinity;
    var objs = objectsForRoom(roomId);
    objs.forEach(function (o) {
      var d = Math.hypot(player.x - o.x, player.y - o.interactY);
      var reach = o.type === 'corridorDoor' ? 88 : (72 + (o.r || 70) * 0.38);
      if (d > reach) return;
      // Prefer closer and prefer task objects over empty doors.
      var ti = HI.Game.taskAt(o.room, o.key);
      var score = d - (ti && ti.status !== 'done' ? 18 : 0) - (o.type !== 'corridorDoor' && ti ? 12 : 0);
      if (score < bestD) {
        bestD = score;
        best = {
          type: 'object', key: o.key, label: o.label, room: o.room, obj: o, distance: d,
          taskInfo: ti, targetRoom: o.type === 'corridorDoor' ? o.targetRoom : (o.target || null)
        };
      }
    });
    var alive = HI.Game.aliveNpcIds();
    alive.forEach(function (id) {
      var n = npcs[id]; if (!n || n.room !== roomId) return;
      var d = Math.hypot(player.x - n.x, player.y - n.y);
      if (d > 104) return;
      var score = d - 8; // conversations are a little easier to target
      if (score < bestD) {
        bestD = score;
        best = { type: 'npc', id: id, label: npcMeta(id).short || npcMeta(id).name, meta: npcMeta(id), room: roomId, distance: d };
      }
    });
    return best;
  };

  World.interact = function () {
    if (!active) return null;
    var target = World.getNearest();
    if (!target) { emit('no-target', {}); return null; }
    emit('interact', target);
    return target;
  };

  // ----------------------------------------------------------- room / load
  function spawnAt(x, y, facing) { player.x = x; player.y = y; player.vx = 0; player.vy = 0; player.facing = facing || 1; }
  function setRoom(id, opts) {
    opts = opts || {};
    if (roomsList().indexOf(id) < 0) id = 'corridor';
    roomId = id;
    roomFlash = 1;
    if (id === 'corridor') spawnAt(opts.fromRoom ? 640 : 640, 628, -1);
    else spawnAt(opts.entry === 'right' ? 1060 : 300, 622, -1);
    if (HI.Game && HI.Game.enterRoom) HI.Game.enterRoom(id);
    placeRoomNpcs();
    emit('room-change', { room: id, meta: roomMeta(id) });
  }
  World.setRoom = setRoom;
  World.getRoom = function () { return roomId; };
  World.getPlayer = function () { return player; };
  World.load = function () {
    var run = currentRun();
    if (!run) return false;
    npcs = {};
    lastLevelKey = run.id || '';
    var rid = run.currentRoom && roomsList().indexOf(run.currentRoom) >= 0 ? run.currentRoom : 'corridor';
    roomId = rid;
    if (rid === 'corridor') spawnAt(640, 628, -1); else spawnAt(1060, 622, -1);
    placeRoomNpcs();
    roomFlash = 1;
    active = true;
    return true;
  };
  World.unload = function () { active = false; npcs = {}; keys = {}; joy.x = 0; joy.y = 0; };
  World.setActive = function (v) {
    active = !!v;
    if (!active) { keys = {}; joy.x = 0; joy.y = 0; player.vx = 0; player.vy = 0; }
  };
  World.isActive = function () { return active; };
  World.setJoystick = function (x, y) { joy.x = Math.max(-1, Math.min(1, +x || 0)); joy.y = Math.max(-1, Math.min(1, +y || 0)); };

  // ---------------------------------------------------------------- input
  function keyBlocked(e) {
    var t = e.target;
    if (!t) return false;
    var tag = (t.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable;
  }
  function onKeyDown(e) {
    if (!active || keyBlocked(e)) return;
    if (e.key === 'Escape') { emit('escape'); return; }
    var k = (e.key || '').toLowerCase();
    keys[k] = true;
    if (k === 'e' || k === ' ' || k === 'enter') { e.preventDefault(); if (!e.repeat) World.interact(); }
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].indexOf(k) >= 0) e.preventDefault();
  }
  function onKeyUp(e) {
    var k = (e.key || '').toLowerCase();
    keys[k] = false;
  }
  function bindInput() {
    root.addEventListener('keydown', onKeyDown);
    root.addEventListener('keyup', onKeyUp);
    root.addEventListener('blur', function () { keys = {}; joy.x = 0; joy.y = 0; });
  }

  // ---------------------------------------------------------------- update
  function inputVector() {
    var x = joy.x, y = joy.y;
    if (keys['a'] || keys['arrowleft']) x -= 1;
    if (keys['d'] || keys['arrowright']) x += 1;
    if (keys['w'] || keys['arrowup']) y -= 1;
    if (keys['s'] || keys['arrowdown']) y += 1;
    var m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    return { x: x, y: y };
  }
  function update(dt) {
    time += dt;
    roomFlash = Math.max(0, roomFlash - dt * 1.6);
    var run = currentRun();
    if (run && run.id !== lastLevelKey) { lastLevelKey = run.id; World.load(); }
    if (!run) { updateParticles(dt); return; }
    if (active) {
      var v = inputVector();
      var speed = player.speed;
      // Focused movement slows slightly while a task modal is open (active is false then anyway).
      var tvx = v.x * speed, tvy = v.y * speed * 0.86;
      player.vx += (tvx - player.vx) * Math.min(1, dt * 12);
      player.vy += (tvy - player.vy) * Math.min(1, dt * 12);
      if (Math.abs(player.vx) < 3 && Math.abs(tvx) < 3) player.vx = 0;
      if (Math.abs(player.vy) < 3 && Math.abs(tvy) < 3) player.vy = 0;
      player.x += player.vx * dt; player.y += player.vy * dt;
      var b = boundsFor(roomId);
      player.x = Math.max(b.x0, Math.min(b.x1, player.x));
      player.y = Math.max(b.y0, Math.min(b.y1, player.y));
      if (Math.abs(player.vx) > 8) player.facing = player.vx > 0 ? 1 : -1;
      var moving = Math.hypot(player.vx, player.vy) > 12;
      player.walk += dt * (moving ? 2.5 + Math.hypot(player.vx, player.vy) / 110 : 0.6);
      updateNpcs(dt);
    } else {
      player.walk += dt * 0.4;
    }
    updateParticles(dt);
  }
  function updateParticles(dt) {
    // dust motes for the current room
    while (particles.length < 34) particles.push({ x: rand(0, W), y: rand(70, 690), vx: rand(-5, 9), vy: rand(-10, 4), r: rand(0.8, 2.4), a: rand(0.08, 0.3), ph: rand(0, 6.28) });
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < -10) p.x = W + 10; if (p.x > W + 10) p.x = -10;
      if (p.y < 40) p.y = 700; if (p.y > 710) p.y = 420;
    }
  }

  // ---------------------------------------------------------------- resize
  function resize() {
    if (!canvas) return;
    var rect = canvas.getBoundingClientRect();
    var cw = Math.max(320, rect.width || root.innerWidth || W), ch = Math.max(200, rect.height || root.innerHeight || H);
    dpr = Math.min(root.devicePixelRatio || 1, 2);
    var pw = Math.round(cw * dpr), ph = Math.round(ch * dpr);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    var s = Math.min(cw / W, ch / H);
    view = { w: cw, h: ch, s: s, ox: (cw - W * s) / 2, oy: (ch - H * s) / 2 };
  }
  World.resize = resize;

  function loop(ts) {
    if (!running) return;
    try {
      var dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000 || 0));
      lastTs = ts;
      update(dt);
      render(ts / 1000);
      lastError = null;
    } catch (e) {
      lastError = String(e && e.message || e);
      if (root.console && console.warn && !loop._warned) { loop._warned = true; console.warn('World render error', e); }
    }
    raf = root.requestAnimationFrame(loop);
  }
  World.init = function (cv) {
    canvas = cv;
    ctx = canvas.getContext('2d', { alpha: false });
    bindInput();
    root.addEventListener('resize', resize);
    resize();
    started = performance.now();
  };
  World.start = function () {
    if (running) return; running = true; lastTs = performance.now();
    raf = root.requestAnimationFrame(loop);
  };
  World.stop = function () {
    running = false; if (raf) root.cancelAnimationFrame(raf); raf = null;
  };
  World.getError = function () { return lastError; };

  // --------------------------------------------------------------- render
  function hexRgb(hex) {
    var h = String(hex || '#3db8ff').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(hex, a) { var c = hexRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function lerpColor(a, b, t) { var A = hexRgb(a), B = hexRgb(b); return 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * t) + ',' + Math.round(A[1] + (B[1] - A[1]) * t) + ',' + Math.round(A[2] + (B[2] - A[2]) * t) + ')'; }

  function markerYFor(o) {
    switch (o.type) {
      case 'corridorDoor': return 184;
      case 'door': return o.y - 250;
      case 'terminal': return o.y - 140;
      case 'bed': return o.y - 108;
      case 'monitor': return o.y - 174;
      case 'chart': return o.y - 150;
      case 'table': return o.y - 98;
      case 'heart': return o.y - 238;
      case 'bigscreen': return o.y - 192;
      case 'device': return o.y - 160;
      case 'microscope': return o.y - 172;
      case 'fridge': return o.y - 158;
      case 'bench': return o.y - (o.room === 'staff' ? 142 : 120);
      case 'model': return o.y - 178;
      case 'racks': return o.y - 180;
      case 'shelves': return o.y - 174;
      case 'boxes': return o.y - 114;
      case 'lockers': return o.y - 182;
      case 'board': return o.y - 156;
      default: return o.y - 110;
    }
  }

  function drawMarker(c, x, y, info, t, accent, dynamic) {
    if (!info) return;
    var st = info.status;
    var col = accent, symbol = '!';
    if (st === 'done') { col = '#34d399'; symbol = '✓'; }
    else if (st === 'locked') { col = '#fbbf24'; symbol = '🔒'; }
    else if (st === 'blocked') { col = '#ff3b5c'; symbol = '⚠'; }
    else if (st === 'available') { col = dynamic ? '#ffb547' : accent; symbol = dynamic ? '⚠' : '!'; }
    var bob = Math.sin(t * 2.6 + x * 0.02) * 3.5;
    var pulse = 0.65 + 0.35 * Math.sin(t * 4 + x * 0.013);
    c.save();
    c.translate(x, y + bob);
    var r = st === 'available' ? 16 : 13;
    if (st === 'available' || st === 'blocked') {
      var g = c.createRadialGradient(0, 0, 2, 0, 0, r * 2.4);
      g.addColorStop(0, rgba(col, 0.55 * pulse)); g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * 2.4, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = 'rgba(4,12,24,.9)'; c.strokeStyle = rgba(col, 0.95); c.lineWidth = 2;
    c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = (symbol === '!' ? '800 20px Rajdhani, sans-serif' : '700 13px Rajdhani, "Segoe UI Emoji", sans-serif');
    c.fillText(symbol, 0, 1);
    c.restore();
  }
  function drawFloorRing(c, x, y, info, t, accent) {
    if (!info) return;
    var st = info.status;
    var col = st === 'done' ? '#34d399' : st === 'locked' ? '#fbbf24' : st === 'blocked' ? '#ff3b5c' : (info.task && info.task.dynamic ? '#ffb547' : accent);
    var pulse = 0.5 + 0.5 * Math.sin(t * 3.4 + x * 0.01);
    c.save();
    c.strokeStyle = rgba(col, st === 'done' ? 0.28 : 0.42 + 0.32 * pulse);
    c.lineWidth = 2.4;
    c.setLineDash(st === 'done' ? [] : [8, 6]);
    c.lineDashOffset = -t * 20;
    c.beginPath(); c.ellipse(x, y, 46 + pulse * 5, 15 + pulse * 2, 0, 0, Math.PI * 2); c.stroke();
    c.setLineDash([]);
    if (st === 'available' || st === 'blocked') {
      c.fillStyle = rgba(col, 0.07 + 0.05 * pulse);
      c.beginPath(); c.ellipse(x, y, 46, 15, 0, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }

  function drawRoomBase(c, rid, t) {
    var meta = roomMeta(rid), accent = meta.accent, rgb = hexRgb(accent);
    // ceiling + back wall
    var wg = c.createLinearGradient(0, 0, 0, 334);
    wg.addColorStop(0, '#030a15'); wg.addColorStop(0.16, '#07182d'); wg.addColorStop(0.72, '#0a2039'); wg.addColorStop(1, '#0d2944');
    c.fillStyle = wg; c.fillRect(0, 0, W, 334);

    // ceiling lights and soft light cones
    for (var i = 0; i < 5; i++) {
      var lx = 136 + i * 252;
      var cone = c.createLinearGradient(0, 46, 0, 470);
      cone.addColorStop(0, rgba(accent, 0.15)); cone.addColorStop(0.5, rgba(accent, 0.05)); cone.addColorStop(1, rgba(accent, 0));
      c.fillStyle = cone;
      c.beginPath(); c.moveTo(lx - 34, 48); c.lineTo(lx + 34, 48); c.lineTo(lx + 150, 480); c.lineTo(lx - 150, 480); c.closePath(); c.fill();
      c.fillStyle = '#061321'; rr(c, lx - 44, 20, 88, 16, 7); c.fill();
      c.fillStyle = rgba('#d9f4ff', 0.85); rr(c, lx - 34, 33, 68, 6, 3); c.fill();
      c.save(); c.shadowColor = accent; c.shadowBlur = 22; c.fillStyle = rgba(accent, 0.55); rr(c, lx - 30, 33, 60, 2.5, 2); c.fill(); c.restore();
    }
    // ceiling seam
    c.fillStyle = '#051120'; c.fillRect(0, 54, W, 12);
    c.strokeStyle = 'rgba(110,185,255,.14)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 66); c.lineTo(W, 66); c.stroke();
    // ceiling cable trays with blinking dots
    c.strokeStyle = 'rgba(90,160,235,.16)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, 80); c.lineTo(W, 80); c.moveTo(0, 86); c.lineTo(W, 86); c.stroke();
    for (var d = 0; d < 14; d++) {
      var on = Math.sin(t * 2 + d * 1.7) > 0.2;
      c.fillStyle = on ? 'rgba(80,230,255,.7)' : 'rgba(80,140,190,.22)';
      c.beginPath(); c.arc(70 + d * 94, 83, 2, 0, Math.PI * 2); c.fill();
    }

    // wall panels
    c.strokeStyle = 'rgba(125,195,255,.09)'; c.lineWidth = 1.5;
    for (var px = 0; px <= W; px += 160) { c.beginPath(); c.moveTo(px, 94); c.lineTo(px, 310); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.018)';
    c.fillRect(0, 94, 160, 216); c.fillRect(320, 94, 160, 216); c.fillRect(640, 94, 160, 216); c.fillRect(960, 94, 160, 216); c.fillRect(1120, 94, 160, 216);
    // horizontal service rail
    var rail = c.createLinearGradient(0, 0, 0, 16);
    rail.addColorStop(0, 'rgba(100,175,245,.25)'); rail.addColorStop(0.5, 'rgba(40,95,160,.2)'); rail.addColorStop(1, 'rgba(10,30,60,.1)');
    c.fillStyle = rail; c.fillRect(0, 288, W, 14);
    c.fillStyle = rgba(accent, 0.16); c.fillRect(0, 302, W, 3);
    c.fillStyle = 'rgba(4,12,24,.9)'; c.fillRect(0, 314, W, 20);
    c.fillStyle = rgba(accent, 0.24); c.fillRect(0, 314, W, 2);

    // faint wall ECG trace
    c.save();
    c.strokeStyle = rgba(accent, 0.12); c.lineWidth = 2; c.lineJoin = 'round';
    c.beginPath();
    for (var ex = 0; ex <= W; ex += 6) {
      var u = ((ex / W) * 9 + t * 0.035) % 1;
      var ev = 0;
      if (u > 0.08 && u < 0.16) ev = -7 * Math.sin((u - 0.08) / 0.08 * Math.PI);
      else if (u > 0.28 && u < 0.32) ev = 10 * ((u - 0.28) / 0.04);
      else if (u >= 0.32 && u < 0.365) ev = -42 * (1 - Math.abs((u - 0.342) / 0.022)) + 8;
      else if (u >= 0.365 && u < 0.41) ev = 18 * (1 - (u - 0.365) / 0.045) - 3;
      else if (u > 0.55 && u < 0.68) ev = -12 * Math.sin((u - 0.55) / 0.13 * Math.PI);
      var ey = 178 + ev;
      if (ex === 0) c.moveTo(ex, ey); else c.lineTo(ex, ey);
    }
    c.stroke(); c.restore();

    // wall hex / tech arcs behind title
    c.save(); c.globalAlpha = 0.16; c.strokeStyle = accent; c.lineWidth = 1.4;
    c.beginPath(); c.arc(640, 150, 270, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
    c.beginPath(); c.arc(640, 150, 292, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
    c.setLineDash([4, 9]); c.beginPath(); c.arc(640, 150, 245, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); c.restore();

    // room-specific wall decor
    if (rid === 'corridor') {
      // double row of direction arrows and big hospital label
      c.save(); c.textAlign = 'center'; c.fillStyle = rgba(accent, 0.24); c.font = '700 46px Rajdhani, sans-serif';
      c.fillText('HEARTLAB MEDICAL CENTER', 640, 128); c.restore();
    } else if (rid === 'icu') {
      // ward windows with blinds at far right / far left
      [[70, '#0c2a4d'], [1160, '#0c2a4d']].forEach(function (w) {
        c.fillStyle = 'rgba(4,14,28,.75)'; rr(c, w[0] - 44, 118, 88, 150, 8); c.fill();
        var wg2 = c.createLinearGradient(0, 120, 0, 266); wg2.addColorStop(0, 'rgba(70,150,220,.32)'); wg2.addColorStop(1, 'rgba(10,30,58,.25)');
        c.fillStyle = wg2; rr(c, w[0] - 36, 126, 72, 134, 5); c.fill();
        c.strokeStyle = 'rgba(5,16,32,.65)'; c.lineWidth = 4;
        for (var by = 136; by < 258; by += 14) { c.beginPath(); c.moveTo(w[0] - 36, by); c.lineTo(w[0] + 36, by); c.stroke(); }
        c.strokeStyle = rgba(accent, 0.35); c.lineWidth = 2; rr(c, w[0] - 36, 126, 72, 134, 5); c.stroke();
      });
      c.fillStyle = 'rgba(255,80,110,.18)'; c.font = '700 72px Rajdhani, sans-serif'; c.textAlign = 'center'; c.fillText('✚', 640, 292);
    } else if (rid === 'lab') {
      // shelf silhouettes and faint molecular rings
      c.save(); c.strokeStyle = rgba(accent, 0.22); c.lineWidth = 2;
      for (var m = 0; m < 3; m++) {
        var mx = 180 + m * 460, my = 232;
        c.beginPath(); c.arc(mx, my, 22, 0, Math.PI * 2); c.stroke();
        for (var k = 0; k < 6; k++) { var a = k * Math.PI / 3 + m; c.beginPath(); c.moveTo(mx + Math.cos(a) * 22, my + Math.sin(a) * 22); c.lineTo(mx + Math.cos(a) * 38, my + Math.sin(a) * 38); c.stroke(); c.beginPath(); c.arc(mx + Math.cos(a) * 38, my + Math.sin(a) * 38, 6, 0, Math.PI * 2); c.stroke(); }
      }
      c.restore();
    } else if (rid === 'monitor') {
      // matrix dots
      for (var ix = 0; ix < 24; ix++) for (var iy = 0; iy < 3; iy++) {
        var al = 0.08 + 0.22 * (0.5 + 0.5 * Math.sin(t * 2 + ix * 0.7 + iy));
        c.fillStyle = rgba(accent, al); c.fillRect(110 + ix * 16, 232 + iy * 14, 7, 7);
        c.fillRect(1076 + (ix % 10) * 14, 232 + iy * 14, 6, 6);
      }
    } else if (rid === 'or') {
      // surgical light discs
      [[430, 130], [850, 130]].forEach(function (l, idx) {
        c.save(); c.translate(l[0], l[1]);
        c.strokeStyle = 'rgba(150,200,240,.3)'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, -60); c.lineTo(0, -16); c.stroke();
        var lg = c.createRadialGradient(0, 0, 4, 0, 0, 42);
        var pulse = 0.85 + 0.15 * Math.sin(t * 2 + idx);
        lg.addColorStop(0, 'rgba(215,245,255,' + (0.5 * pulse) + ')'); lg.addColorStop(0.6, 'rgba(90,180,235,.22)'); lg.addColorStop(1, 'rgba(40,90,140,0)');
        c.fillStyle = lg; c.beginPath(); c.arc(0, 0, 42, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(10,30,52,.9)'; c.strokeStyle = 'rgba(160,215,250,.5)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 26, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = 'rgba(210,245,255,.75)'; for (var j = 0; j < 6; j++) { var an = j * Math.PI / 3; c.beginPath(); c.arc(Math.cos(an) * 15, Math.sin(an) * 15, 4, 0, Math.PI * 2); c.fill(); }
        c.restore();
      });
    } else if (rid === 'archive') {
      // wall drawers / catalog cabinets
      for (var ay = 0; ay < 2; ay++) for (var ax = 0; ax < 8; ax++) {
        var dx = 70 + ax * 22, dy = 228 + ay * 28; c.fillStyle = 'rgba(120,150,200,.08)'; c.fillRect(dx, dy, 16, 22);
      }
    } else if (rid === 'bme') {
      // circuit traces
      c.save(); c.strokeStyle = rgba(accent, 0.2); c.lineWidth = 1.6;
      [120, 240, 1010, 1130].forEach(function (cx0, idx) {
        c.beginPath(); c.moveTo(cx0, 214); c.lineTo(cx0 + 26, 214); c.lineTo(cx0 + 26, 246); c.lineTo(cx0 + 62, 246); c.lineTo(cx0 + 62, 232);
        if (idx % 2 === 0) { c.lineTo(cx0 + 82, 232); c.lineTo(cx0 + 82, 280); } c.stroke();
        c.fillStyle = rgba(accent, 0.45); c.beginPath(); c.arc(cx0 + (idx % 2 ? 62 : 82), idx % 2 ? 232 : 280, 3.5, 0, Math.PI * 2); c.fill();
      });
      c.restore();
    } else if (rid === 'staff') {
      // cosy warm wall panels / clock
      c.save(); c.strokeStyle = rgba(accent, 0.3); c.lineWidth = 2.5; c.beginPath(); c.arc(1120, 150, 32, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(1120, 150); c.lineTo(1120, 130); c.moveTo(1120, 150); c.lineTo(1136, 158); c.stroke(); c.restore();
      c.fillStyle = rgba(accent, 0.08); c.fillRect(0, 94, W, 216);
    } else if (rid === 'control') {
      // threat map arcs
      c.save(); c.strokeStyle = rgba(accent, 0.25); c.lineWidth = 1.5;
      for (var q = 0; q < 4; q++) { c.beginPath(); c.ellipse(640, 240, 160 + q * 42, 36 + q * 11, 0, Math.PI, Math.PI * 2); c.stroke(); }
      c.restore();
    }

    // room title plaque
    var title = meta.name.toUpperCase();
    c.save();
    c.font = '700 30px Rajdhani, sans-serif';
    var tw = Math.max(330, c.measureText(title).width + 118);
    var tx = 640 - tw / 2;
    var pg = c.createLinearGradient(0, 106, 0, 162); pg.addColorStop(0, 'rgba(8,26,48,.92)'); pg.addColorStop(1, 'rgba(4,14,28,.88)');
    c.fillStyle = pg; c.strokeStyle = rgba(accent, 0.55); c.lineWidth = 2; rr(c, tx, 106, tw, 56, 14); c.fill(); c.stroke();
    c.fillStyle = rgba(accent, 0.2); rr(c, tx + 10, 115, 44, 38, 10); c.fill();
    c.fillStyle = accent; c.font = '700 24px Rajdhani, "Segoe UI Symbol", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(meta.icon || '✚', tx + 32, 135);
    c.fillStyle = '#eaf5ff'; c.font = '700 29px Rajdhani, sans-serif'; c.textAlign = 'left'; c.fillText(title, tx + 66, 135);
    c.fillStyle = rgba(accent, 0.85); c.font = '600 12px Rajdhani, sans-serif'; c.textAlign = 'right';
    c.fillText('HEARTLAB · ' + ((currentRun() && currentRun().caseCode) || 'HL'), tx + tw - 16, 122);
    c.restore();

    // floor
    var fg = c.createLinearGradient(0, 330, 0, H);
    fg.addColorStop(0, '#102a45'); fg.addColorStop(0.35, '#0a1d35'); fg.addColorStop(1, '#040b16');
    c.fillStyle = fg; c.fillRect(0, 330, W, H - 330);
    // floor perspective tiles
    c.save();
    c.strokeStyle = 'rgba(120,190,255,.075)'; c.lineWidth = 1.4;
    for (var s = -8; s <= 8; s++) {
      var xb = 640 + s * 170;
      c.beginPath(); c.moveTo(640 + (xb - 640) * 0.16, 332); c.lineTo(xb, H); c.stroke();
    }
    for (var h = 1; h <= 10; h++) {
      var u = h / 10, yy = 332 + Math.pow(u, 1.85) * (H - 332);
      c.beginPath(); c.moveTo(0, yy); c.lineTo(W, yy); c.stroke();
    }
    c.restore();
    // soft accent pools on floor
    var floorGlow = c.createRadialGradient(640, 470, 30, 640, 470, 520);
    floorGlow.addColorStop(0, rgba(accent, 0.11)); floorGlow.addColorStop(0.6, rgba(accent, 0.035)); floorGlow.addColorStop(1, rgba(accent, 0));
    c.fillStyle = floorGlow; c.fillRect(0, 330, W, H - 330);
    // walkway edge guides
    c.strokeStyle = rgba(accent, 0.22); c.lineWidth = 2.5; c.setLineDash([22, 18]);
    c.beginPath(); c.moveTo(46, 706); c.lineTo(44, 342); c.moveTo(W - 46, 706); c.lineTo(W - 44, 342); c.stroke(); c.setLineDash([]);
    // foreground floor vignette
    var vg = c.createLinearGradient(0, 560, 0, H); vg.addColorStop(0, 'rgba(2,6,14,0)'); vg.addColorStop(1, 'rgba(2,6,14,.55)');
    c.fillStyle = vg; c.fillRect(0, 560, W, H - 560);
  }

  // -------------------------------------------------------------- characters
  function charMetaFor(id) {
    var c = HI.Game && HI.Game.getCase ? HI.Game.getCase() : null;
    return (c && c.castMeta && c.castMeta[id]) || null;
  }
  function drawCharacter(c, ch, t, isPlayer, highlight) {
    var meta = isPlayer ? ch.meta : (ch.meta || charMetaFor(ch.id));
    if (!meta) meta = { id: ch.id, name: ch.id, short: ch.id, appearance: 'doctor', palette: 'teal', seed: 7 };
    var pal = (HI.PALETTES && HI.PALETTES[meta.palette]) || { color: '#22d3ee', dark: '#0e7490' };
    var accent = pal.color, dark = pal.dark;
    var seed = (meta.seed || hashStr(meta.id || ch.id || 'p')) >>> 0;
    var skins = ['#f6d2b8', '#efc09f', '#d9a273', '#b97a50', '#8a5739', '#f2c9a5'];
    var hairs = ['#1d1714', '#2f211a', '#4a2f20', '#0f1218', '#6b4a2f', '#8e99aa', '#3a2a22'];
    var skin = skins[seed % skins.length], hair = hairs[(seed >> 2) % hairs.length], hs = (seed >> 4) % 5;
    var appearance = meta.appearance || 'doctor';
    var moving = Math.abs(ch.vx || 0) + Math.abs(ch.vy || 0) > 14 || (ch.moving === true);
    var walk = ch.walk || 0;
    var bob = Math.sin(walk * 3.1) * (moving ? 2.6 : 1.1);
    var sway = Math.sin(walk * 3.1) * (moving ? 1 : 0.2);
    var accentCol = isPlayer ? '#38e1ff' : accent;
    var coat = appearance === 'nurse' ? dark : appearance === 'patient' ? '#cfe2f2' : appearance === 'engineer' ? '#dbe7f6' : '#eef5ff';
    var coatShade = appearance === 'nurse' ? '#07101f' : appearance === 'patient' ? '#8aa8c2' : '#8fa9c4';
    var scrubs = appearance === 'nurse' ? pal.color : '#163354';
    var floorY = ch.y;
    c.save();
    // shadow + selection ring
    c.fillStyle = 'rgba(0,0,0,.52)';
    c.beginPath(); c.ellipse(ch.x + 2, floorY + 4, 29, 10, 0, 0, Math.PI * 2); c.fill();
    if (highlight) {
      var pulse = 0.6 + 0.4 * Math.sin(t * 4);
      c.strokeStyle = rgba(accentCol, 0.65 + 0.3 * pulse); c.lineWidth = 3; c.setLineDash([7, 5]); c.lineDashOffset = -t * 24;
      c.beginPath(); c.ellipse(ch.x, floorY + 2, 37 + pulse * 2, 13, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
      c.fillStyle = rgba(accentCol, 0.12); c.beginPath(); c.ellipse(ch.x, floorY + 2, 37, 13, 0, 0, Math.PI * 2); c.fill();
    }
    // floor reflection glow
    var ring = c.createRadialGradient(ch.x, floorY + 4, 2, ch.x, floorY + 4, 62);
    if (isPlayer) { ring.addColorStop(0, rgba(accentCol, 0.24)); ring.addColorStop(1, rgba(accentCol, 0)); c.fillStyle = ring; c.beginPath(); c.ellipse(ch.x, floorY + 4, 62, 22, 0, 0, Math.PI * 2); c.fill(); }

    c.translate(ch.x, floorY + bob);
    c.scale(ch.facing || 1, 1);

    // legs
    c.fillStyle = appearance === 'patient' ? '#7fa4c4' : '#0f2239';
    rr(c, -13, -40, 11, 36 + sway * 2, 5); c.fill();
    rr(c, 2, -40, 11, 36 - sway * 2, 5); c.fill();
    // shoes
    c.fillStyle = '#07101d'; rr(c, -16, -6 + sway * 1.2, 17, 8, 4); c.fill(); rr(c, 1, -6 - sway * 1.2, 17, 8, 4); c.fill();

    // back arm
    c.fillStyle = coatShade; rr(c, -27, -79 - sway * 2, 12, 38, 6); c.fill();
    // torso / coat
    var bg = c.createLinearGradient(-24, -88, 24, -34);
    if (appearance === 'nurse') { bg.addColorStop(0, pal.color); bg.addColorStop(1, dark); }
    else if (appearance === 'patient') { bg.addColorStop(0, '#e3f0fb'); bg.addColorStop(1, '#9bb9d2'); }
    else { bg.addColorStop(0, coat); bg.addColorStop(1, coatShade); }
    c.fillStyle = bg;
    c.beginPath(); c.moveTo(-21, -83); c.quadraticCurveTo(-27, -66, -23, -36); c.lineTo(23, -36); c.quadraticCurveTo(27, -66, 21, -83); c.quadraticCurveTo(0, -92, -21, -83); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1.3; c.stroke();

    // outfit details
    if (appearance === 'doctor' || appearance === 'engineer') {
      c.fillStyle = appearance === 'engineer' ? dark : '#12304f';
      c.beginPath(); c.moveTo(-9, -84); c.lineTo(0, -66); c.lineTo(9, -84); c.lineTo(5, -46); c.lineTo(-5, -46); c.closePath(); c.fill();
      // lapels
      c.strokeStyle = '#ffffff'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-12, -84); c.lineTo(-3, -62); c.lineTo(-9, -48); c.moveTo(12, -84); c.lineTo(3, -62); c.lineTo(9, -48); c.stroke();
      // badge
      c.fillStyle = accentCol; rr(c, 11, -64, 9, 7, 2); c.fill();
      if (appearance === 'doctor') {
        c.strokeStyle = '#10253d'; c.lineWidth = 2; c.beginPath(); c.arc(0, -52, 9, 0.15, Math.PI - 0.15); c.stroke();
        c.fillStyle = '#cfe0f2'; c.beginPath(); c.arc(0, -41, 4, 0, Math.PI * 2); c.fill();
      } else {
        c.strokeStyle = accentCol; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-15, -57); c.lineTo(-10, -57); c.lineTo(-7, -62); c.lineTo(-3, -51); c.lineTo(1, -57); c.lineTo(8, -57); c.stroke();
      }
    } else if (appearance === 'nurse') {
      c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-10, -83); c.lineTo(0, -68); c.lineTo(10, -83); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.85)'; rr(c, 11, -60, 10, 8, 2); c.fill();
      c.fillStyle = accentCol; c.fillRect(14, -59, 4, 1.5);
      c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(-2, -66, 2, 28);
    } else {
      // patient gown pattern + electrodes
      c.fillStyle = rgba(accentCol, 0.45);
      [[-12, -58, 3], [10, -50, 2.6], [-5, -44, 2.4], [15, -68, 2.2], [-15, -70, 2.2]].forEach(function (d) { c.beginPath(); c.arc(d[0], d[1], d[2], 0, Math.PI * 2); c.fill(); });
      c.fillStyle = '#ff5d75'; c.beginPath(); c.arc(-8, -72, 3, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffd166'; c.beginPath(); c.arc(10, -70, 3, 0, Math.PI * 2); c.fill();
    }

    // front arm
    c.fillStyle = coatShade; rr(c, 15, -81 + sway * 2, 12, 38, 6); c.fill();
    c.fillStyle = skin; c.beginPath(); c.arc(21, -44 + sway * 2, 5.5, 0, Math.PI * 2); c.fill();

    // neck + head
    c.fillStyle = skin; rr(c, -6, -94, 12, 12, 4); c.fill();
    c.fillStyle = '#132a44'; // collar shadow
    c.beginPath(); c.ellipse(0, -93, 11, 5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = skin;
    c.beginPath(); c.ellipse(0, -108, 18, 20, 0, 0, Math.PI * 2); c.fill();
    // ear
    c.beginPath(); c.ellipse(-16, -106, 4, 6, 0, 0, Math.PI * 2); c.fill();
    // hair styles
    c.fillStyle = hair;
    if (hs === 0) { // long hair back + fringe
      c.beginPath(); c.ellipse(0, -106, 21, 23, 0, Math.PI * 0.86, Math.PI * 2.18); c.fill();
      c.beginPath(); c.moveTo(-19, -106); c.quadraticCurveTo(-24, -84, -15, -78); c.lineTo(-12, -98); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(19, -106); c.quadraticCurveTo(24, -84, 15, -78); c.lineTo(12, -98); c.closePath(); c.fill();
    } else if (hs === 1) { // bun
      c.beginPath(); c.arc(-2, -130, 8, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse(0, -114, 19, 15, 0, Math.PI, Math.PI * 2); c.fill();
    } else if (hs === 2) { // short side part
      c.beginPath(); c.moveTo(-18, -110); c.quadraticCurveTo(-16, -130, 2, -129); c.quadraticCurveTo(19, -128, 18, -110); c.quadraticCurveTo(8, -120, -4, -118); c.quadraticCurveTo(-12, -117, -18, -110); c.closePath(); c.fill();
    } else if (hs === 3) { // curls
      [[-10, -126, 9], [2, -131, 10], [13, -124, 8], [-17, -113, 6], [18, -112, 6]].forEach(function (d) { c.beginPath(); c.arc(d[0], d[1], d[2], 0, Math.PI * 2); c.fill(); });
    } else { // doctor cap/hair
      c.beginPath(); c.ellipse(0, -116, 18.5, 13, 0, Math.PI, Math.PI * 2); c.fill();
    }
    if (appearance === 'nurse') {
      c.fillStyle = '#f6fbff'; c.strokeStyle = rgba(accent, 0.9); c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(-15, -122); c.lineTo(-11, -135); c.quadraticCurveTo(0, -139, 11, -135); c.lineTo(15, -122); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = pal.dark; c.lineWidth = 2.2; c.beginPath(); c.moveTo(0, -133); c.lineTo(0, -125); c.moveTo(-4, -129); c.lineTo(4, -129); c.stroke();
    }
    // face
    c.fillStyle = '#1c2b3a';
    c.beginPath(); c.ellipse(-6, -109, 2.2, 2.6, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(6, -109, 2.2, 2.6, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(-5.3, -110, 0.7, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(6.7, -110, 0.7, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#7c3440'; c.lineWidth = 1.7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-4, -98); c.quadraticCurveTo(0, -95.5, 5, -98); c.stroke();
    if (appearance === 'engineer') {
      c.strokeStyle = accentCol; c.lineWidth = 1.6;
      c.beginPath(); c.arc(-6, -109, 5, 0, Math.PI * 2); c.moveTo(-1, -109); c.lineTo(1, -109); c.arc(6, -109, 5, 0, Math.PI * 2); c.stroke();
    }
    c.restore();

    // name pill
    var name = isPlayer ? ('YOU' + (ch.sub ? ' · ' + ch.sub : '')) : (meta.short || meta.name || ch.id);
    c.save();
    c.font = '700 15px Rajdhani, sans-serif';
    var tw = c.measureText(name).width + 24;
    var ny = floorY - 145 + bob;
    c.fillStyle = 'rgba(4,12,24,.86)'; c.strokeStyle = rgba(accentCol, isPlayer ? 0.9 : 0.6); c.lineWidth = 1.5;
    rr(c, ch.x - tw / 2, ny - 13, tw, 24, 10); c.fill(); c.stroke();
    c.fillStyle = isPlayer ? '#e8fbff' : '#e8f2ff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, ch.x, ny);
    if (isPlayer) {
      c.fillStyle = rgba(accentCol, 0.18); c.beginPath(); c.moveTo(ch.x - 6, ny + 10); c.lineTo(ch.x + 6, ny + 10); c.lineTo(ch.x, ny + 17); c.closePath(); c.fill();
    }
    c.restore();
  }

  function drawParticles(c, t, accent) {
    c.save();
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      c.fillStyle = rgba(accent, p.a * (0.55 + 0.45 * Math.sin(t * 2 + p.ph)));
      c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }

  function drawSabotageOverlay(c, sab, t) {
    c.save();
    // red vignette
    var vg = c.createRadialGradient(640, 360, 260, 640, 360, 760);
    vg.addColorStop(0, 'rgba(255,40,70,0)'); vg.addColorStop(1, 'rgba(255,30,60,' + (0.18 + 0.1 * Math.sin(t * 7)) + ')');
    c.fillStyle = vg; c.fillRect(0, 0, W, H);
    if ((sab.type === 'signal' || sab.type === 'interference') && sab.targetRoom === roomId) {
      // scanlines + random glitch bands
      c.fillStyle = 'rgba(0,0,0,.10)';
      for (var y = 70; y < H; y += 6) c.fillRect(0, y, W, 2);
      var rng = seeded(Math.floor(t * 11) * 7919 + 13);
      var bars = 7;
      for (var i = 0; i < bars; i++) {
        var by = 80 + rng() * 560, bh = 4 + rng() * 16, bx = rng() * 50, bw = W - rng() * 120;
        var col = i % 3 === 0 ? 'rgba(255,70,100,.22)' : 'rgba(70,220,255,.16)';
        c.fillStyle = col; c.fillRect(bx, by, bw, bh);
      }
      c.fillStyle = 'rgba(255,90,110,.85)'; c.font = '700 18px Rajdhani, monospace'; c.textAlign = 'center';
      c.fillText('▲ SIGNAL COMPROMISED — RECOVER VIA CORRIDOR ACCESS PANEL ▲', 640, 350 + Math.sin(t * 20) * 4);
    }
    if (sab.type === 'lockdown' && roomId === 'corridor') {
      var doors = objectsForRoom('corridor').filter(function (o) { return o.type === 'corridorDoor' && o.targetRoom === sab.targetRoom; });
      doors.forEach(function (d) {
        c.save(); c.strokeStyle = 'rgba(255,60,90,' + (0.45 + 0.35 * Math.sin(t * 7)) + ')'; c.lineWidth = 4;
        c.setLineDash([9, 5]); c.lineDashOffset = t * 27;
        rr(c, d.x - 54, 204, 108, 200, 12); c.stroke(); c.restore();
      });
    }
    c.restore();
  }

  // ------------------------------------------------- object rendering kit
  function objAccent(o) {
    if (o.type === 'corridorDoor') return roomMeta(o.targetRoom).accent;
    if (o.type === 'door') return roomMeta(o.target || 'corridor').accent;
    return roomMeta(o.room).accent;
  }
  function objShadow(c, x, y, rx, ry, a) {
    c.save();
    var g = c.createRadialGradient(x, y, 2, x, y, rx);
    a = a == null ? 0.55 : a;
    g.addColorStop(0, 'rgba(0,0,0,' + a + ')'); g.addColorStop(0.65, 'rgba(0,0,0,' + (a * 0.55) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill();
    c.restore();
  }
  function drawEcgTrace(c, x, y, w, h, t, col, opts) {
    opts = opts || {};
    var speed = opts.speed == null ? 0.55 : opts.speed, beats = opts.beats || 2.2, amp = opts.amp == null ? 0.8 : opts.amp;
    c.save();
    c.strokeStyle = col; c.lineWidth = opts.lw || 1.8; c.lineJoin = 'round'; c.lineCap = 'round';
    c.beginPath();
    var steps = 80;
    for (var i = 0; i <= steps; i++) {
      var u = i / steps, per = ((u * beats + t * speed) % 1 + 1) % 1;
      var v = 0;
      if (per > 0.06 && per < 0.14) v = -0.14 * Math.sin((per - 0.06) / 0.08 * Math.PI);
      else if (per > 0.24 && per < 0.29) v = 0.18 * ((per - 0.24) / 0.05);
      else if (per >= 0.29 && per < 0.335) v = -(1 - Math.abs((per - 0.312) / 0.022)) * 0.95 + 0.18;
      else if (per >= 0.335 && per < 0.39) v = 0.36 * (1 - (per - 0.335) / 0.055) - 0.08;
      else if (per > 0.52 && per < 0.68) v = -0.2 * Math.sin((per - 0.52) / 0.16 * Math.PI);
      var px = x + u * w, py = y + v * h * amp;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.stroke();
    if (opts.glow) { c.globalAlpha *= 0.3; c.lineWidth = (opts.lw || 1.8) * 3.2; c.stroke(); }
    c.restore();
  }
  function drawPill(c, x, y, text, col, solid) {
    c.save();
    c.font = '700 15px Rajdhani, "Segoe UI", sans-serif';
    text = String(text || '');
    var tw = c.measureText(text).width + 28;
    var px = Math.max(14, Math.min(W - tw - 14, x - tw / 2));
    c.fillStyle = solid ? 'rgba(5,16,32,.94)' : 'rgba(5,14,28,.82)';
    c.strokeStyle = rgba(col, solid ? 0.85 : 0.5); c.lineWidth = 1.6;
    rr(c, px, y - 13, tw, 26, 12); c.fill(); c.stroke();
    c.fillStyle = solid ? '#f2faff' : '#cfe6ff'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText(text, px + 14, y + 1);
    c.restore();
  }

  function drawTerminal(c, o, t, hi, accent) {
    var x = o.x, y = o.y;
    objShadow(c, x, y + 12, 104, 22, 0.5);
    // pedestal / cabinet
    var dg = c.createLinearGradient(0, y - 48, 0, y + 12);
    dg.addColorStop(0, '#1a3c63'); dg.addColorStop(1, '#081a30');
    c.fillStyle = dg; rr(c, x - 74, y - 46, 148, 58, 8); c.fill();
    c.strokeStyle = 'rgba(140,205,255,.3)'; c.lineWidth = 1.5; rr(c, x - 74, y - 46, 148, 58, 8); c.stroke();
    c.strokeStyle = 'rgba(120,190,255,.18)'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(x - 58, y - 18); c.lineTo(x + 58, y - 18); c.moveTo(x - 58, y - 2); c.lineTo(x + 58, y - 2); c.stroke();
    c.fillStyle = rgba(accent, 0.85); rr(c, x + 40, y - 32, 14, 4, 2); c.fill();
    // vertical vents
    for (var v = 0; v < 4; v++) { c.fillStyle = 'rgba(120,190,255,.12)'; c.fillRect(x - 58 + v * 8, y - 38, 4, 14); }
    // desk top
    var tg = c.createLinearGradient(0, y - 62, 0, y - 46);
    tg.addColorStop(0, '#2a5688'); tg.addColorStop(1, '#102b4a');
    c.fillStyle = tg; rr(c, x - 90, y - 62, 180, 16, 6); c.fill();
    c.fillStyle = rgba(accent, 0.4); c.fillRect(x - 82, y - 62, 164, 2);
    // keyboard
    c.fillStyle = '#0a1c31'; rr(c, x - 40, y - 59, 80, 9, 3); c.fill();
    c.fillStyle = 'rgba(150,205,255,.35)';
    for (var k = 0; k < 9; k++) c.fillRect(x - 35 + k * 8, y - 56, 5, 2);
    // monitor
    c.fillStyle = '#0b2138'; c.fillRect(x - 8, y - 92, 16, 32);
    var mg = c.createLinearGradient(0, y - 124, 0, y - 84);
    mg.addColorStop(0, '#1b416c'); mg.addColorStop(1, '#07172b');
    c.fillStyle = mg; rr(c, x - 54, y - 124, 108, 46, 8); c.fill();
    c.strokeStyle = hi ? rgba(accent, 0.98) : 'rgba(150,210,255,.42)'; c.lineWidth = hi ? 2.6 : 1.5;
    rr(c, x - 54, y - 124, 108, 46, 8); c.stroke();
    // screen
    c.save(); rr(c, x - 46, y - 117, 92, 30, 4); c.clip();
    var sg = c.createLinearGradient(x - 46, y - 117, x + 46, y - 87);
    sg.addColorStop(0, '#06223b'); sg.addColorStop(1, '#0b3a59'); c.fillStyle = sg; c.fillRect(x - 46, y - 117, 92, 30);
    c.strokeStyle = 'rgba(120,200,255,.12)'; c.lineWidth = 1;
    for (var gx = x - 40; gx < x + 46; gx += 12) { c.beginPath(); c.moveTo(gx, y - 117); c.lineTo(gx, y - 87); c.stroke(); }
    var code = ({ info: 'INFO', badge: 'ACCESS', idpanel: 'PATIENT ID', workstation: 'CARE', labpc: 'LAB AUDIT', ws1: 'MODEL', ws2: 'SIGNAL', terminal: 'ARCHIVE', archivepc: 'ACCESS LOG', pc: 'STAFF', console: 'COMPARE', uplink: 'UPLINK', recon: 'RECON', panel: 'THEATRE' })[o.key] || String(o.room || 'TERM').toUpperCase().slice(0, 8);
    var isRecon = o.key === 'recon';
    if (isRecon) {
      for (var r = 0; r < 3; r++) {
        c.strokeStyle = rgba(accent, 0.55 - r * 0.13); c.lineWidth = 1.6;
        c.beginPath(); c.ellipse(x + 24, y - 102, 18 - r * 5 + Math.sin(t * 2 + r) * 1.5, 11 - r * 3, 0, 0, Math.PI * 2); c.stroke();
      }
      c.fillStyle = '#ff7b93'; c.beginPath(); c.arc(x + 24, y - 102, 3 + Math.sin(t * 4) * 0.8, 0, Math.PI * 2); c.fill();
    } else {
      c.save(); c.globalAlpha = 0.9;
      drawEcgTrace(c, x - 42, y - 100, 66, 17, t, rgba(accent, 0.95), { speed: 0.45, beats: 1.6, lw: 1.5 });
      c.restore();
    }
    c.fillStyle = '#c9ecff'; c.font = '700 9px Rajdhani, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.fillText(code.slice(0, 12), x - 42, y - 108);
    c.fillStyle = rgba(accent, 0.9); c.fillRect(x - 42, y - 94, 14, 2); c.fillRect(x - 26, y - 94, 8, 2);
    var cursorOn = Math.sin(t * 5) > 0;
    if (cursorOn) { c.fillStyle = '#9fe8ff'; c.fillRect(x + 30, y - 92, 7, 2); }
    // scanline
    var sy = y - 117 + ((t * 14) % 30);
    c.fillStyle = 'rgba(180,240,255,.12)'; c.fillRect(x - 46, sy, 92, 2);
    c.restore();
    // power LED
    var on = Math.sin(t * 3 + x) > -0.3;
    c.fillStyle = on ? accent : rgba(accent, 0.25);
    c.beginPath(); c.arc(x + 47, y - 89, 2, 0, Math.PI * 2); c.fill();
    if (hi) {
      c.save(); c.globalAlpha = 0.55 + 0.3 * Math.sin(t * 5); c.strokeStyle = accent; c.lineWidth = 2;
      rr(c, x - 58, y - 128, 116, 54, 11); c.stroke(); c.restore();
    }
  }

  function drawCorridorDoor(c, o, t, info, hi, accent, sab) {
    var x = o.x, tm = roomMeta(o.targetRoom), locked = HI.Game && HI.Game.roomLocked ? HI.Game.roomLocked(o.targetRoom) : false;
    var targeted = !!(sab && sab.targetRoom === o.targetRoom && (sab.type === 'lockdown' || sab.type === 'signal' || sab.type === 'interference'));
    // floor threshold
    objShadow(c, x, 330, 70, 14, 0.6);
    // frame
    var fg = c.createLinearGradient(x - 56, 0, x + 56, 0);
    fg.addColorStop(0, '#0a1c33'); fg.addColorStop(0.5, '#1a3a61'); fg.addColorStop(1, '#0a1c33');
    c.fillStyle = fg; rr(c, x - 56, 226, 112, 104, 12); c.fill();
    c.strokeStyle = locked ? 'rgba(255,70,100,.9)' : rgba(tm.accent, hi ? 1 : 0.55); c.lineWidth = hi ? 3 : 2;
    rr(c, x - 56, 226, 112, 104, 12); c.stroke();
    // door panel
    var dg = c.createLinearGradient(x - 44, 236, x + 44, 322);
    dg.addColorStop(0, locked ? '#3a2030' : '#1c4068'); dg.addColorStop(1, locked ? '#1a0d18' : '#0a2038');
    c.fillStyle = dg; rr(c, x - 44, 236, 88, 92, 6); c.fill();
    c.strokeStyle = 'rgba(160,215,255,.25)'; c.lineWidth = 1.2; rr(c, x - 44, 236, 88, 92, 6); c.stroke();
    // seam + handle
    c.strokeStyle = 'rgba(4,12,24,.6)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, 238); c.lineTo(x, 326); c.stroke();
    c.fillStyle = 'rgba(190,230,255,.5)'; rr(c, x - 9, 282, 4, 18, 2); c.fill(); rr(c, x + 5, 282, 4, 18, 2); c.fill();
    // windows with room glow
    [x - 27, x + 27].forEach(function (wx) {
      c.fillStyle = locked ? '#40121e' : rgba(tm.accent, 0.28 + 0.08 * Math.sin(t * 2 + wx));
      rr(c, wx - 15, 246, 30, 22, 4); c.fill();
      c.strokeStyle = locked ? 'rgba(255,90,120,.55)' : rgba(tm.accent, 0.6); c.lineWidth = 1.4; rr(c, wx - 15, 246, 30, 22, 4); c.stroke();
    });
    // sign plate above
    c.font = '700 13px Rajdhani, sans-serif';
    var label = tm.short || tm.name, tw = Math.max(76, c.measureText(label).width + 44);
    var sg = c.createLinearGradient(0, 200, 0, 224); sg.addColorStop(0, '#0e2947'); sg.addColorStop(1, '#061525');
    c.fillStyle = sg; rr(c, x - tw / 2, 200, tw, 24, 8); c.fill();
    c.strokeStyle = rgba(tm.accent, 0.65); c.lineWidth = 1.5; rr(c, x - tw / 2, 200, tw, 24, 8); c.stroke();
    c.fillStyle = tm.accent; c.font = '700 14px Rajdhani, "Segoe UI Symbol", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText(tm.icon || '✚', x - tw / 2 + 10, 213);
    c.fillStyle = '#e6f4ff'; c.font = '700 13px Rajdhani, sans-serif'; c.fillText(label, x - tw / 2 + 30, 213);
    // access panel
    var px = x + 58, py = 282;
    c.fillStyle = '#0a1828'; rr(c, px - 3, py, 18, 26, 4); c.fill();
    c.strokeStyle = 'rgba(140,200,255,.35)'; c.lineWidth = 1.2; rr(c, px - 3, py, 18, 26, 4); c.stroke();
    var led = locked ? '#ff3b5c' : (Math.sin(t * 4 + x) > 0 ? '#34d399' : '#0e5a45');
    c.fillStyle = led; c.beginPath(); c.arc(px + 6, py + 8, 3, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(160,210,250,.4)'; c.fillRect(px + 1, py + 16, 10, 2); c.fillRect(px + 1, py + 20, 10, 2);
    // lockdown bars
    if (locked) {
      c.save(); c.strokeStyle = 'rgba(255,70,100,' + (0.65 + 0.3 * Math.sin(t * 7)) + ')'; c.lineWidth = 5; c.lineCap = 'round';
      for (var b = 0; b < 3; b++) { c.beginPath(); c.moveTo(x - 36, 264 + b * 24); c.lineTo(x + 36, 279 + b * 24); c.stroke(); }
      c.fillStyle = '#ff6b82'; c.font = '700 13px Rajdhani, sans-serif'; c.textAlign = 'center'; c.fillText('LOCKDOWN', x, 346);
      c.restore();
    } else if (targeted) {
      c.fillStyle = 'rgba(255,80,110,' + (0.65 + 0.3 * Math.sin(t * 8)) + ')'; c.font = '700 13px Rajdhani, sans-serif'; c.textAlign = 'center';
      c.fillText('COMPROMISED', x, 346);
    }
    // exit arrow under the sign of the floor
    c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 3 + x * 0.02);
    c.strokeStyle = tm.accent; c.lineWidth = 2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, 356); c.lineTo(x, 372); c.moveTo(x - 7, 365); c.lineTo(x, 373); c.lineTo(x + 7, 365); c.stroke();
    c.restore();
    if (hi) {
      c.save(); c.shadowColor = tm.accent; c.shadowBlur = 22; c.strokeStyle = rgba(tm.accent, 0.8); c.lineWidth = 2.5;
      rr(c, x - 59, 223, 118, 110, 14); c.stroke(); c.restore();
    }
  }
  function drawExitDoor(c, o, t, info, hi, accent) {
    var x = o.x, y = o.y, top = 186, bot = 390;
    objShadow(c, x - 6, bot + 6, 62, 13, 0.55);
    var fg = c.createLinearGradient(x - 50, 0, x + 50, 0);
    fg.addColorStop(0, '#091a30'); fg.addColorStop(0.5, '#1a3a61'); fg.addColorStop(1, '#091a30');
    c.fillStyle = fg; rr(c, x - 50, top, 100, bot - top, 12); c.fill();
    c.strokeStyle = rgba(accent, hi ? 1 : 0.55); c.lineWidth = hi ? 3 : 2; rr(c, x - 50, top, 100, bot - top, 12); c.stroke();
    var dg = c.createLinearGradient(x - 38, top, x + 38, bot);
    dg.addColorStop(0, '#193c62'); dg.addColorStop(1, '#081d34');
    c.fillStyle = dg; rr(c, x - 38, top + 12, 76, bot - top - 20, 7); c.fill();
    c.strokeStyle = 'rgba(160,215,255,.25)'; c.lineWidth = 1.2; rr(c, x - 38, top + 12, 76, bot - top - 20, 7); c.stroke();
    // exit sign
    c.save(); c.shadowColor = '#34d399'; c.shadowBlur = 16;
    c.fillStyle = 'rgba(8,56,42,.95)'; rr(c, x - 30, top + 22, 60, 22, 5); c.fill();
    c.strokeStyle = 'rgba(52,211,153,.9)'; c.lineWidth = 1.5; rr(c, x - 30, top + 22, 60, 22, 5); c.stroke();
    c.restore();
    c.fillStyle = '#7df3c8'; c.font = '700 14px Rajdhani, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('EXIT →', x, top + 34);
    // window
    c.fillStyle = 'rgba(90,180,240,' + (0.22 + 0.06 * Math.sin(t * 2)) + ')'; rr(c, x - 24, top + 58, 48, 54, 6); c.fill();
    c.strokeStyle = 'rgba(160,220,255,.45)'; c.lineWidth = 1.4; rr(c, x - 24, top + 58, 48, 54, 6); c.stroke();
    // push bar
    c.fillStyle = 'rgba(190,230,255,.55)'; rr(c, x - 30, top + 136, 60, 6, 3); c.fill();
    c.fillStyle = 'rgba(160,215,255,.35)'; c.font = '600 11px Rajdhani, sans-serif'; c.fillText('MAIN CORRIDOR', x, top + 160);
    // floor light
    var lg = c.createLinearGradient(0, bot - 8, 0, bot + 24);
    lg.addColorStop(0, rgba(accent, 0.4)); lg.addColorStop(1, rgba(accent, 0));
    c.fillStyle = lg; c.beginPath(); c.moveTo(x - 38, bot - 4); c.lineTo(x + 38, bot - 4); c.lineTo(x + 66, bot + 26); c.lineTo(x - 66, bot + 26); c.closePath(); c.fill();
  }

  function drawBed(c, o, t, info, hi, accent) {
    var x = o.x, y = o.y;
    objShadow(c, x + 4, y + 10, 128, 24, 0.55);
    // IV pole
    c.strokeStyle = '#8fb4d6'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x + 112, y - 128); c.lineTo(x + 112, y + 4); c.stroke();
    c.lineWidth = 2; c.beginPath(); c.moveTo(x + 112, y - 128); c.lineTo(x + 126, y - 124); c.stroke();
    c.fillStyle = 'rgba(120,220,255,.35)'; rr(c, x + 118, y - 124, 20, 30, 6); c.fill();
    c.strokeStyle = 'rgba(180,235,255,.65)'; c.lineWidth = 1.3; rr(c, x + 118, y - 124, 20, 30, 6); c.stroke();
    c.strokeStyle = 'rgba(190,235,255,.6)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x + 128, y - 94); c.quadraticCurveTo(x + 104, y - 70, x + 72, y - 62); c.stroke();
    c.fillStyle = '#90a9c2'; c.beginPath(); c.ellipse(x + 112, y + 6, 16, 5, 0, 0, Math.PI * 2); c.fill();
    // bed base + legs
    c.fillStyle = '#0b1f36'; rr(c, x - 90, y - 20, 188, 20, 6); c.fill();
    c.fillStyle = '#5d7fa3'; rr(c, x - 100, y - 84, 12, 104, 5); c.fill();        // headboard
    rr(c, x + 92, y - 62, 10, 82, 5); c.fill();                                  // footboard
    c.strokeStyle = 'rgba(200,230,255,.3)'; c.lineWidth = 1.2; rr(c, x - 100, y - 84, 12, 104, 5); c.stroke(); rr(c, x + 92, y - 62, 10, 82, 5); c.stroke();
    c.fillStyle = '#0a1829'; c.fillRect(x - 88, y, 12, 12); c.fillRect(x + 74, y, 12, 12);
    // mattress
    var mg = c.createLinearGradient(0, y - 70, 0, y - 32);
    mg.addColorStop(0, '#d7e9fb'); mg.addColorStop(1, '#8aa7c4');
    c.fillStyle = mg; rr(c, x - 88, y - 70, 176, 36, 10); c.fill();
    c.strokeStyle = 'rgba(30,60,95,.5)'; c.lineWidth = 1.5; rr(c, x - 88, y - 70, 176, 36, 10); c.stroke();
    // pillow
    c.fillStyle = '#f2f9ff'; rr(c, x - 84, y - 88, 52, 24, 11); c.fill();
    c.strokeStyle = 'rgba(120,160,200,.5)'; c.lineWidth = 1.2; rr(c, x - 84, y - 88, 52, 24, 11); c.stroke();
    // patient: head + hair
    c.fillStyle = '#d9a273'; c.beginPath(); c.arc(x - 56, y - 82, 15, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2f211a'; c.beginPath(); c.ellipse(x - 59, y - 92, 16, 9, -0.25, Math.PI, Math.PI * 2); c.fill();
    c.fillStyle = '#1c2b3a'; c.beginPath(); c.arc(x - 51, y - 83, 1.8, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#7c3440'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 51, y - 75); c.quadraticCurveTo(x - 48, y - 73, x - 45, y - 75); c.stroke();
    // blanket with breathing motion
    var br = Math.sin(t * 1.7) * 2.2;
    var bg = c.createLinearGradient(0, y - 76, 0, y - 36);
    bg.addColorStop(0, rgba(accent, 0.75)); bg.addColorStop(1, '#164a6b');
    c.fillStyle = bg;
    c.beginPath(); c.moveTo(x - 38, y - 66); c.quadraticCurveTo(x - 12, y - 82 + br, x + 20, y - 74 + br);
    c.quadraticCurveTo(x + 60, y - 66 + br * 0.6, x + 86, y - 62); c.lineTo(x + 86, y - 38); c.lineTo(x - 38, y - 38); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(220,245,255,.45)'; c.lineWidth = 1.5; c.stroke();
    // blanket pattern dots
    c.fillStyle = 'rgba(255,255,255,.22)';
    for (var i = 0; i < 6; i++) { c.beginPath(); c.arc(x - 24 + i * 20, y - 54 + (i % 2) * 6, 2.2, 0, Math.PI * 2); c.fill(); }
    // arm + pulse ox clip
    c.strokeStyle = '#d9a273'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 34, y - 62); c.lineTo(x - 6, y - 52); c.stroke();
    c.fillStyle = '#0e2942'; rr(c, x - 10, y - 58, 10, 10, 3); c.fill();
    c.fillStyle = '#ff5c7a'; c.beginPath(); c.arc(x - 5, y - 53, 2.2, 0, Math.PI * 2); c.fill();
    // side rail
    c.strokeStyle = '#9fbfe0'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 28, y - 30); c.lineTo(x - 28, y - 66); c.lineTo(x + 66, y - 66); c.lineTo(x + 66, y - 30); c.stroke();
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(x + 4, y - 66); c.lineTo(x + 4, y - 36); c.moveTo(x + 36, y - 66); c.lineTo(x + 36, y - 36); c.stroke();
    if (hi) {
      c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5); c.strokeStyle = accent; c.lineWidth = 2;
      rr(c, x - 108, y - 96, 224, 118, 16); c.stroke(); c.restore();
    }
  }

  function drawMonitorObj(c, o, t, info, hi, accent) {
    var x = o.x, y = o.y;
    objShadow(c, x, y + 10, 76, 16, 0.55);
    // wheeled base + pole
    c.fillStyle = '#122b47'; rr(c, x - 46, y - 12, 92, 16, 7); c.fill();
    c.strokeStyle = 'rgba(150,210,255,.35)'; c.lineWidth = 1.4; rr(c, x - 46, y - 12, 92, 16, 7); c.stroke();
    c.fillStyle = '#0a1626';
    [-34, -12, 12, 34].forEach(function (dx) { c.beginPath(); c.arc(x + dx, y + 10, 7, 0, Math.PI * 2); c.fill(); });
    c.fillStyle = '#1c436e'; c.fillRect(x - 6, y - 90, 12, 82);
    c.fillStyle = rgba(accent, 0.5); c.fillRect(x - 6, y - 80, 3, 64);
    var pulse = 0.5 + 0.5 * Math.sin(t * 5.5);
    c.save(); c.shadowColor = accent; c.shadowBlur = 10 + pulse * 8;
    var cg = c.createLinearGradient(0, y - 160, 0, y - 84);
    cg.addColorStop(0, '#1c436e'); cg.addColorStop(1, '#06182d');
    c.fillStyle = cg; rr(c, x - 64, y - 160, 128, 78, 11); c.fill();
    c.restore();
    c.strokeStyle = hi ? rgba(accent, 1) : 'rgba(160,215,255,.42)'; c.lineWidth = hi ? 2.8 : 1.6; rr(c, x - 64, y - 160, 128, 78, 11); c.stroke();
    // screen
    c.save(); rr(c, x - 55, y - 151, 110, 58, 6); c.clip();
    var sg = c.createLinearGradient(x - 55, y - 151, x + 55, y - 93);
    sg.addColorStop(0, '#052014'); sg.addColorStop(0.5, '#06281f'); sg.addColorStop(1, '#04131b');
    c.fillStyle = sg; c.fillRect(x - 55, y - 151, 110, 58);
    c.strokeStyle = 'rgba(90,240,180,.13)'; c.lineWidth = 1;
    for (var gx = x - 51; gx < x + 55; gx += 10) { c.beginPath(); c.moveTo(gx, y - 151); c.lineTo(gx, y - 93); c.stroke(); }
    for (var gy = y - 147; gy < y - 93; gy += 10) { c.beginPath(); c.moveTo(x - 55, gy); c.lineTo(x + 55, gy); c.stroke(); }
    drawEcgTrace(c, x - 50, y - 132, 100, 30, t, '#4df0b0', { speed: 0.62, beats: 2.6, lw: 2.1, glow: true });
    c.fillStyle = '#4df0b0'; c.font = '700 13px Rajdhani, monospace'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.fillText('HR 182', x - 50, y - 100);
    c.fillStyle = '#ffd166'; c.fillText('VT', x + 22, y - 100);
    var blink = Math.sin(t * 6) > 0;
    c.fillStyle = blink ? '#ff5c7a' : 'rgba(255,92,122,.3)'; c.beginPath(); c.arc(x + 47, y - 144, 4, 0, Math.PI * 2); c.fill();
    c.restore();
    // knobs
    c.fillStyle = '#0c2038'; c.fillRect(x - 46, y - 88, 28, 10);
    c.fillStyle = '#7fb0dd'; c.beginPath(); c.arc(x - 40, y - 83, 4, 0, Math.PI * 2); c.fill();
    c.fillStyle = accent; c.beginPath(); c.arc(x - 26, y - 83, 4, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ff5c7a'; c.beginPath(); c.arc(x + 46, y - 86, 5, 0, Math.PI * 2); c.fill();
    // cables
    c.strokeStyle = 'rgba(180,225,255,.35)'; c.lineWidth = 2.2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x + 12, y - 86); c.quadraticCurveTo(x + 26, y - 40, x + 42, y - 6); c.stroke();
    c.strokeStyle = rgba(accent, 0.7); c.lineWidth = 2.2; c.beginPath(); c.moveTo(x - 30, y - 108); c.lineTo(x - 44, y - 100); c.lineTo(x - 44, y - 60); c.stroke();
    if (hi) {
      c.save(); c.globalAlpha = 0.55 + 0.3 * Math.sin(t * 5); c.strokeStyle = accent; c.lineWidth = 2;
      rr(c, x - 69, y - 165, 138, 88, 14); c.stroke(); c.restore();
    }
  }

  function drawChartObj(c, o, t, info, hi, accent) {
    var x = o.x, y = o.y;
    objShadow(c, x, y + 8, 58, 14, 0.5);
    // stand base + pole
    c.fillStyle = '#132c49'; rr(c, x - 34, y - 6, 68, 14, 6); c.fill();
    c.fillStyle = '#0a1626'; c.beginPath(); c.arc(x - 24, y + 9, 5, 0, Math.PI * 2); c.arc(x + 24, y + 9, 5, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1d446f'; c.fillRect(x - 5, y - 48, 10, 46);
    // clipboard
    var bg = c.createLinearGradient(x - 40, y - 136, x + 40, y - 38);
    bg.addColorStop(0, '#b78a55'); bg.addColorStop(1, '#7a5630');
    c.save(); c.translate(x, y - 86); c.rotate(-0.035);
    c.fillStyle = bg; rr(c, -42, -50, 84, 100, 8); c.fill();
    c.strokeStyle = hi ? rgba(accent, 1) : 'rgba(255,225,180,.4)'; c.lineWidth = hi ? 2.8 : 1.5; rr(c, -42, -50, 84, 100, 8); c.stroke();
    // clip
    c.fillStyle = '#8ea9c4'; rr(c, -15, -57, 30, 14, 4); c.fill();
    c.fillStyle = '#d7e6f5'; rr(c, -9, -53, 18, 5, 2); c.fill();
    // paper
    c.fillStyle = '#eef6ff'; rr(c, -34, -40, 68, 82, 3); c.fill();
    c.fillStyle = '#1c3d63'; c.font = '700 10px Rajdhani, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.fillText('CHART · BED 3', -29, -28);
    c.fillStyle = 'rgba(30,70,110,.45)';
    [-19, -14, -9, -4].forEach(function (ly, i) { c.fillRect(-29, ly, 40 - (i % 2) * 12, 2.2); });
    // mini ecg
    c.strokeStyle = '#1c8f74'; c.lineWidth = 1.5; c.beginPath();
    for (var i = 0; i <= 30; i++) {
      var u = i / 30, px = -29 + u * 58, py = 12;
      var p = ((u * 2 + t * 0.25) % 1 + 1) % 1;
      if (p > 0.42 && p < 0.46) py -= 14; else if (p >= 0.46 && p < 0.5) py += 8; else if (p > 0.7 && p < 0.82) py -= 3;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.stroke();
    c.fillStyle = 'rgba(30,70,110,.4)'; c.fillRect(-29, 24, 56, 2.2); c.fillRect(-29, 30, 34, 2.2);
    // red flag stamp
    c.save(); c.translate(16, 28); c.rotate(-0.18);
    c.strokeStyle = 'rgba(255,70,95,.85)'; c.lineWidth = 1.8; rr(c, -17, -8, 34, 16, 3); c.stroke();
    c.fillStyle = 'rgba(255,70,95,.9)'; c.font = '700 10px Rajdhani, sans-serif'; c.textAlign = 'center'; c.fillText('FLAGGED', 0, 4); c.restore();
    c.restore();
    if (hi) {
      c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5); c.strokeStyle = accent; c.lineWidth = 2;
      rr(c, x - 48, y - 144, 96, 118, 12); c.stroke(); c.restore();
    }
  }

  function drawTableObj(c, o, t, info, hi, accent) {
    var x = o.x, y = o.y, isOR = o.room === 'or';
    if (isOR) {
      objShadow(c, x, y + 12, 122, 24, 0.55);
      // pedestal
      var bg = c.createLinearGradient(x - 26, 0, x + 26, 0);
      bg.addColorStop(0, '#0c2138'); bg.addColorStop(0.5, '#2c547f'); bg.addColorStop(1, '#0c2138');
      c.fillStyle = bg; rr(c, x - 30, y - 34, 60, 42, 7); c.fill();
      c.fillStyle = '#0a1829'; rr(c, x - 58, y + 2, 116, 10, 5); c.fill();
      c.strokeStyle = rgba(accent, 0.5); c.lineWidth = 1.4; c.beginPath(); c.moveTo(x - 22, y - 26); c.lineTo(x + 22, y - 26); c.stroke();
      // table top + pad
      var tg = c.createLinearGradient(0, y - 64, 0, y - 34);
      tg.addColorStop(0, '#b9d4ee'); tg.addColorStop(1, '#5a7fa6');
      c.fillStyle = tg; rr(c, x - 106, y - 62, 212, 26, 12); c.fill();
      c.strokeStyle = 'rgba(220,245,255,.45)'; c.lineWidth = 1.5; rr(c, x - 106, y - 62, 212, 26, 12); c.stroke();
      c.fillStyle = 'rgba(20,50,85,.35)'; rr(c, x - 96, y - 54, 192, 12, 6); c.fill();
      // sterile drape
      c.fillStyle = rgba(accent, 0.26); c.beginPath(); c.moveTo(x - 30, y - 62); c.quadraticCurveTo(x + 30, y - 70, x + 88, y - 58); c.lineTo(x + 96, y - 40); c.lineTo(x - 36, y - 40); c.closePath(); c.fill();
      // instrument tray
      c.fillStyle = '#d7e9fb'; rr(c, x - 92, y - 72, 46, 8, 3); c.fill();
      c.strokeStyle = '#6b8fb5'; c.lineWidth = 2; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - 86, y - 74); c.lineTo(x - 72, y - 78); c.moveTo(x - 68, y - 74); c.lineTo(x - 56, y - 79); c.stroke();
      c.fillStyle = '#ff5c7a'; c.beginPath(); c.arc(x - 76, y - 76, 3, 0, Math.PI * 2); c.fill();
      // hanging lamp arm glow
      c.save(); c.globalAlpha = 0.16 + 0.05 * Math.sin(t * 2.4);
      var lg = c.createRadialGradient(x, y - 64, 8, x, y - 64, 130);
      lg.addColorStop(0, '#cfefff'); lg.addColorStop(1, 'rgba(120,200,255,0)');
      c.fillStyle = lg; c.beginPath(); c.ellipse(x, y - 56, 130, 40, 0, 0, Math.PI * 2); c.fill(); c.restore();
      if (hi) { c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5); c.strokeStyle = accent; c.lineWidth = 2; rr(c, x - 112, y - 74, 224, 76, 16); c.stroke(); c.restore(); }
    } else {
      objShadow(c, x, y + 12, 104, 22, 0.5);
      // chair backs
      c.fillStyle = '#2a4c72'; rr(c, x - 104, y - 66, 18, 52, 7); c.fill(); rr(c, x + 86, y - 66, 18, 52, 7); c.fill();
      c.strokeStyle = 'rgba(160,215,255,.3)'; c.lineWidth = 1.3; rr(c, x - 104, y - 66, 18, 52, 7); c.stroke(); rr(c, x + 86, y - 66, 18, 52, 7); c.stroke();
      // pedestal
      c.fillStyle = '#132c49'; rr(c, x - 10, y - 36, 20, 40, 5); c.fill();
      c.fillStyle = '#0c1d33'; c.beginPath(); c.ellipse(x, y + 6, 46, 10, 0, 0, Math.PI * 2); c.fill();
      // table top (perspective ellipse + rim)
      c.fillStyle = '#5a3c22'; c.beginPath(); c.ellipse(x, y - 34, 86, 24, 0, 0, Math.PI * 2); c.fill();
      var tg2 = c.createLinearGradient(0, y - 62, 0, y - 26);
      tg2.addColorStop(0, '#39628f'); tg2.addColorStop(1, '#1b3c61');
      c.fillStyle = tg2; c.beginPath(); c.ellipse(x, y - 44, 88, 26, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = rgba(accent, 0.65); c.lineWidth = 2; c.beginPath(); c.ellipse(x, y - 44, 88, 26, 0, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1.4; c.beginPath(); c.ellipse(x, y - 44, 66, 18, 0, 0, Math.PI * 2); c.stroke();
      // mugs
      [[-42, -48, '#ffd166'], [8, -40, '#fb7185'], [44, -52, '#67e8f9']].forEach(function (m, i) {
        c.fillStyle = m[2]; rr(c, x + m[0] - 7, y + m[1] - 10, 14, 14, 3); c.fill();
        c.fillStyle = 'rgba(20,35,55,.55)'; c.beginPath(); c.ellipse(x + m[0], y + m[1] - 10, 7, 3, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = m[2]; c.lineWidth = 2.2; c.beginPath(); c.arc(x + m[0] + 8, y + m[1] - 3, 4.5, -1.2, 1.2); c.stroke();
        // steam
        c.strokeStyle = 'rgba(230,245,255,' + (0.18 + 0.12 * Math.sin(t * 2 + i)) + ')'; c.lineWidth = 1.5; c.lineCap = 'round';
        var sx = x + m[0], sy = y + m[1] - 16;
        c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(sx + Math.sin(t * 2 + i) * 4, sy - 6, sx + 1, sy - 12); c.stroke();
      });
      // papers + plate
      c.save(); c.translate(x - 6, y - 36); c.rotate(0.06);
      c.fillStyle = '#e9f3ff'; rr(c, -16, -10, 32, 18, 2); c.fill();
      c.fillStyle = 'rgba(30,70,110,.4)'; c.fillRect(-11, -5, 20, 2); c.fillRect(-11, -1, 14, 2); c.restore();
      if (hi) { c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5); c.strokeStyle = accent; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y - 40, 102, 42, 0, 0, Math.PI * 2); c.stroke(); c.restore(); }
    }
  }

  function drawHeartObj(c, o, t, info, hi, accent) {
    var x = o.x, y = o.y, run = currentRun();
    var guess = (run && run.reconstruction && run.reconstruction.guess) || { ventricle: 'LV', region: 'Anterior' };
    // pedestal
    objShadow(c, x, y + 12, 108, 22, 0.55);
    var pg = c.createLinearGradient(0, y - 8, 0, y + 20);
    pg.addColorStop(0, '#1d426b'); pg.addColorStop(1, '#061424');
    c.fillStyle = pg; c.beginPath(); c.ellipse(x, y + 12, 84, 22, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#12304f'; c.fillRect(x - 84, y - 2, 168, 14);
    c.beginPath(); c.ellipse(x, y + 12, 84, 22, 0, 0, Math.PI * 2); c.fill();
    var topg = c.createRadialGradient(x, y - 2, 4, x, y - 2, 90);
    topg.addColorStop(0, rgba(accent, 0.36)); topg.addColorStop(0.7, '#12304f'); topg.addColorStop(1, '#0a1c31');
    c.fillStyle = topg; c.beginPath(); c.ellipse(x, y - 2, 84, 22, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = rgba(accent, 0.7); c.lineWidth = 2; c.beginPath(); c.ellipse(x, y - 2, 84, 22, 0, 0, Math.PI * 2); c.stroke();
    // pedestal rings + emitter lights
    for (var r = 0; r < 3; r++) {
      var pr = 0.5 + 0.5 * Math.sin(t * 2.6 - r * 0.9);
      c.strokeStyle = rgba(accent, 0.25 + 0.45 * pr); c.lineWidth = 1.6;
      c.beginPath(); c.ellipse(x, y - 2, 24 + r * 20 + pr * 5, 6 + r * 5, 0, 0, Math.PI * 2); c.stroke();
    }
    for (var i = 0; i < 9; i++) {
      var a = i / 9 * Math.PI * 2;
      c.fillStyle = rgba(i % 2 ? '#7fe8ff' : accent, 0.4 + 0.5 * Math.abs(Math.sin(t * 2 + i)));
      c.beginPath(); c.arc(x + Math.cos(a) * 66, y - 2 + Math.sin(a) * 17, 2, 0, Math.PI * 2); c.fill();
    }
    // projection cone
    var cone = c.createLinearGradient(0, y - 4, 0, y - 210);
    cone.addColorStop(0, rgba(accent, 0.24)); cone.addColorStop(0.55, rgba(accent, 0.07)); cone.addColorStop(1, rgba(accent, 0));
    c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = cone;
    c.beginPath(); c.moveTo(x - 58, y - 2); c.lineTo(x + 58, y - 2); c.lineTo(x + 94, y - 206); c.lineTo(x - 94, y - 206); c.closePath(); c.fill();
    c.restore();
    // scan rings rising
    for (var s = 0; s < 3; s++) {
      var u = ((t * 0.22 + s / 3) % 1), sy = y - 6 - u * 170, rr2 = 26 + u * 46;
      c.strokeStyle = rgba(accent, 0.34 * (1 - u)); c.lineWidth = 1.5;
      c.beginPath(); c.ellipse(x, sy, rr2, rr2 * 0.26, 0, 0, Math.PI * 2); c.stroke();
    }
    // heart hologram
    if (HI.Heart && HI.Heart.drawHeart) {
      try {
        HI.Heart.drawHeart(c, x, y - 116, 0.42, {
          t: t, rotation: Math.sin(t * 0.42) * 0.42, zoom: 1,
          highlight: { ventricle: guess.ventricle || 'LV', region: guess.region || 'Anterior' },
          ghost: true, showScar: false, labels: false
        });
      } catch (e) {}
    }
    // tiny hologram base ticks
    c.fillStyle = rgba(accent, 0.8); c.font = '600 10px Rajdhani, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('HOLO-RECONSTRUCTION', x, y + 12);
    if (hi) {
      c.save(); c.globalAlpha = 0.45 + 0.3 * Math.sin(t * 5); c.strokeStyle = accent; c.lineWidth = 2.2;
      c.beginPath(); c.ellipse(x, y + 2, 100, 32, 0, 0, Math.PI * 2); c.stroke(); c.restore();
    }
  }

  function drawBigScreen(c, o, t, info, hi, accent) {
    var x = o.x, y = o.y;
    objShadow(c, x, y + 12, 118, 22, 0.55);
    // stand legs
    c.fillStyle = '#0f2743'; rr(c, x - 62, y - 26, 16, 34, 5); c.fill(); rr(c, x + 46, y - 26, 16, 34, 5); c.fill();
    c.fillStyle = '#12304f'; rr(c, x - 74, y - 10, 148, 12, 5); c.fill();
    // casing
    var cg = c.createLinearGradient(0, y - 168, 0, y - 28);
    cg.addColorStop(0, '#1e466f'); cg.addColorStop(1, '#07182b');
    c.fillStyle = cg; rr(c, x - 108, y - 168, 216, 144, 12); c.fill();
    c.strokeStyle = hi ? rgba(accent, 1) : 'rgba(150,210,255,.45)'; c.lineWidth = hi ? 3 : 1.8; rr(c, x - 108, y - 168, 216, 144, 12); c.stroke();
    // screen
    c.save(); rr(c, x - 99, y - 159, 198, 120, 7); c.clip();
    var sg = c.createLinearGradient(x - 99, y - 159, x + 99, y - 39);
    sg.addColorStop(0, '#041824'); sg.addColorStop(0.5, '#052030'); sg.addColorStop(1, '#03121c');
    c.fillStyle = sg; c.fillRect(x - 99, y - 159, 198, 120);
    // grid
    c.strokeStyle = rgba(accent, 0.1); c.lineWidth = 1;
    for (var gx = x - 92; gx < x + 100; gx += 14) { c.beginPath(); c.moveTo(gx, y - 159); c.lineTo(gx, y - 39); c.stroke(); }
    for (var gy = y - 152; gy < y - 39; gy += 14) { c.beginPath(); c.moveTo(x - 99, gy); c.lineTo(x + 99, gy); c.stroke(); }
    // three traces
    var cols = ['#4df0b0', accent, '#ffcf6e'];
    for (var l = 0; l < 3; l++) {
      c.save(); c.globalAlpha = 0.88 - l * 0.12;
      drawEcgTrace(c, x - 92, y - 128 + l * 36, 184, 20, t, cols[l], { speed: 0.5 + l * 0.16, beats: 2 + l, lw: 1.8, amp: 0.85, glow: l === 1 });
      c.restore();
      c.fillStyle = cols[l]; c.font = '700 9px Rajdhani, monospace'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      c.fillText(['LEAD II', 'V2', 'V5'][l], x - 91, y - 134 + l * 36);
    }
    // corrupted block glitch once in a while
    var gl = Math.sin(t * 1.3) > 0.93;
    if (gl) { c.fillStyle = 'rgba(255,70,100,.35)'; c.fillRect(x - 70, y - 110 + ((t * 57) % 50), 150, 6); }
    var scanY = y - 159 + ((t * 26) % 120);
    c.fillStyle = rgba(accent, 0.1); c.fillRect(x - 99, scanY, 198, 3);
    c.fillStyle = rgba(accent, 0.85); c.font = '700 10px Rajdhani, sans-serif'; c.textAlign = 'right'; c.fillText('MONITOR WALL · LIVE', x + 92, y - 146);
    c.restore();
    // bottom buttons
    for (var b = 0; b < 3; b++) { c.fillStyle = b === 1 ? accent : 'rgba(130,185,235,.4)'; c.beginPath(); c.arc(x - 12 + b * 12, y - 34, 3, 0, Math.PI * 2); c.fill(); }
    if (hi) { c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5); c.strokeStyle = accent; c.lineWidth = 2; rr(c, x - 114, y - 174, 228, 156, 14); c.stroke(); c.restore(); }
  }

  function drawDevice(c, o, t, info, hi, accent) {
    var x = o.x, y = o.y;
    objShadow(c, x, y + 10, 92, 20, 0.55);
    // vault cabinet
    var bg = c.createLinearGradient(x - 64, y - 140, x + 64, y + 10);
    bg.addColorStop(0, '#1c3f66'); bg.addColorStop(0.5, '#0d2540'); bg.addColorStop(1, '#07182b');
    c.fillStyle = bg; rr(c, x - 66, y - 138, 132, 148, 10); c.fill();
    c.strokeStyle = hi ? rgba(accent, 1) : 'rgba(150,210,255,.42)'; c.lineWidth = hi ? 2.8 : 1.6; rr(c, x - 66, y - 138, 132, 148, 10); c.stroke();
    // top panel
    c.fillStyle = '#0a1c31'; rr(c, x - 56, y - 130, 112, 20, 5); c.fill();
    c.fillStyle = accent; c.font = '700 12px Rajdhani, monospace'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('M-3 ORIGINAL VAULT', x - 50, y - 120);
    // glass window with tape reels
    c.save(); rr(c, x - 54, y - 102, 108, 72, 6); c.clip();
    var gg = c.createLinearGradient(0, y - 102, 0, y - 30);
    gg.addColorStop(0, 'rgba(20,60,95,.9)'); gg.addColorStop(1, 'rgba(5,18,34,.95)'); c.fillStyle = gg; c.fillRect(x - 54, y - 102, 108, 72);
    [[-24, -66], [24, -66]].forEach(function (p, i) {
      c.save(); c.translate(x + p[0], y + p[1]);
      c.fillStyle = '#0a1a2c'; c.beginPath(); c.arc(0, 0, 26, 0, Math.PI * 2); c.fill();
      c.strokeStyle = rgba(accent, 0.8); c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 25, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#cfe6fb'; c.beginPath(); c.arc(0, 0, 10, 0, Math.PI * 2); c.fill();
      c.rotate(t * (i ? -2.2 : 2.2));
      c.strokeStyle = '#2b4b6d'; c.lineWidth = 3; c.lineCap = 'round';
      for (var s = 0; s < 3; s++) { var a = s * Math.PI * 2 / 3; c.beginPath(); c.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); c.lineTo(Math.cos(a) * 24, Math.sin(a) * 24); c.stroke(); }
      c.fillStyle = accent; c.beginPath(); c.arc(0, 0, 3.5, 0, Math.PI * 2); c.fill();
      c.restore();
    });
    // tape path
    c.strokeStyle = 'rgba(220,240,255,.4)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 24, y - 42); c.lineTo(x + 24, y - 42); c.stroke();
    // glass shine
    var sh = c.createLinearGradient(x - 54, y - 102, x + 10, y - 30); sh.addColorStop(0, 'rgba(255,255,255,.18)'); sh.addColorStop(0.4, 'rgba(255,255,255,0)');
    c.fillStyle = sh; c.fillRect(x - 54, y - 102, 108, 72); c.restore();
    c.strokeStyle = 'rgba(170,220,255,.4)'; c.lineWidth = 1.4; rr(c, x - 54, y - 102, 108, 72, 6); c.stroke();
    // status LEDs + slot
    for (var i = 0; i < 5; i++) {
      c.fillStyle = i < 3 ? '#34d399' : (Math.sin(t * 5 + i) > 0 ? '#ffcf6e' : 'rgba(255,207,110,.25)');
      c.beginPath(); c.arc(x - 44 + i * 12, y - 20, 2.6, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = '#05101d'; rr(c, x + 20, y - 26, 34, 9, 3); c.fill();
    c.fillStyle = rgba(accent, 0.65); c.fillRect(x + 24, y - 22, 22, 2);
    if (hi) { c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5); c.strokeStyle = accent; c.lineWidth = 2; rr(c, x - 72, y - 144, 144, 160, 14); c.stroke(); c.restore(); }
  }
  function drawMicroscope(c, o, t, info, hi, accent) {
    var x = o.x, y = o.y;
    objShadow(c, x, y + 12, 94, 20, 0.5);
    // bench cabinet + top
    c.fillStyle = '#0f2743'; rr(c, x - 74, y - 44, 148, 52, 8); c.fill();
    c.strokeStyle = 'rgba(150,210,255,.3)'; c.lineWidth = 1.4; rr(c, x - 74, y - 44, 148, 52, 8); c.stroke();
    c.fillStyle = '#1a3f69'; rr(c, x - 80, y - 56, 160, 14, 5); c.fill();
    c.fillStyle = rgba(accent, 0.4); c.fillRect(x - 72, y - 56, 144, 2);
    c.fillStyle = '#0a1829'; for (var d = 0; d < 3; d++) { rr(c, x - 64 + d * 46, y - 34, 38, 30, 4); c.fill(); }
    for (var d2 = 0; d2 < 3; d2++) { c.fillStyle = 'rgba(150,205,255,.4)'; rr(c, x - 50 + d2 * 46, y - 22, 10, 3, 2); c.fill(); }
    // microscope base
    c.fillStyle = '#d7e6f6'; rr(c, x - 30, y - 68, 60, 14, 6); c.fill();
    c.fillStyle = '#8fa9c4'; rr(c, x - 30, y - 62, 60, 8, 4); c.fill();
    // arm
    c.fillStyle = '#cfe0f2'; c.beginPath(); c.moveTo(x + 16, y - 68); c.lineTo(x + 28, y - 68); c.lineTo(x + 30, y - 138); c.lineTo(x + 18, y - 142); c.closePath(); c.fill();
    c.fillStyle = '#8fa9c4'; c.beginPath(); c.moveTo(x + 18, y - 140); c.lineTo(x + 46, y - 146); c.lineTo(x + 50, y - 132); c.lineTo(x + 26, y - 122); c.closePath(); c.fill();
    // eyepiece
    c.save(); c.translate(x + 40, y - 148); c.rotate(0.35);
    c.fillStyle = '#16293f'; rr(c, -6, -26, 12, 26, 4); c.fill();
    c.fillStyle = '#0b1a2c'; rr(c, -8, -34, 16, 12, 4); c.fill(); c.restore();
    // objective turret
    c.fillStyle = '#8fa9c4'; rr(c, x - 8, y - 118, 22, 16, 5); c.fill();
    c.fillStyle = '#16293f'; c.fillRect(x - 4, y - 104, 5, 18); c.fillRect(x + 4, y - 104, 5, 14);
    // stage + glowing slide
    c.fillStyle = '#0c1d33'; rr(c, x - 44, y - 86, 62, 8, 3); c.fill();
    var pulse = 0.55 + 0.45 * Math.sin(t * 3.4);
    c.save(); c.shadowColor = accent; c.shadowBlur = 12 + pulse * 10;
    c.fillStyle = rgba(accent, 0.7 + 0.25 * pulse); rr(c, x - 30, y - 92, 34, 6, 2); c.fill(); c.restore();
    // beam down to slide
    var beam = c.createLinearGradient(0, y - 100, 0, y - 88); beam.addColorStop(0, rgba(accent, 0.7)); beam.addColorStop(1, rgba(accent, 0.1));
    c.fillStyle = beam; c.beginPath(); c.moveTo(x - 1, y - 100); c.lineTo(x + 8, y - 100); c.lineTo(x + 18, y - 90); c.lineTo(x - 11, y - 90); c.closePath(); c.fill();
    // slide box + petri dish
    c.fillStyle = '#224b78'; rr(c, x + 44, y - 68, 22, 12, 3); c.fill();
    c.fillStyle = 'rgba(140,240,255,.6)'; rr(c, x - 62, y - 64, 16, 7, 3); c.fill();
    if (hi) { c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5); c.strokeStyle = accent; c.lineWidth = 2; rr(c, x - 86, y - 154, 172, 168, 16); c.stroke(); c.restore(); }
  }

  function drawFridge(c, o, t, info, hi, accent) {
    var x = o.x, y = o.y;
    objShadow(c, x, y + 12, 78, 18, 0.55);
    var bg = c.createLinearGradient(x - 60, y - 134, x + 60, y + 10);
    bg.addColorStop(0, '#22496f'); bg.addColorStop(0.6, '#102b47'); bg.addColorStop(1, '#081a2e');
    c.fillStyle = bg; rr(c, x - 60, y - 132, 120, 142, 10); c.fill();
    c.strokeStyle = hi ? rgba(accent, 1) : 'rgba(150,210,255,.42)'; c.lineWidth = hi ? 2.8 : 1.6; rr(c, x - 60, y - 132, 120, 142, 10); c.stroke();
    // top display
    c.fillStyle = '#061423'; rr(c, x - 48, y - 124, 96, 18, 5); c.fill();
    c.fillStyle = '#7fe8ff'; c.font = '700 12px Rajdhani, monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('−80 °C  ·  SAMPLE STORE', x, y - 114);
    // glass door
    c.save(); rr(c, x - 48, y - 100, 96, 96, 6); c.clip();
    var gg = c.createLinearGradient(0, y - 100, 0, y - 4);
    gg.addColorStop(0, '#164b70'); gg.addColorStop(0.5, '#0c2f4c'); gg.addColorStop(1, '#071c30'); c.fillStyle = gg; c.fillRect(x - 48, y - 100, 96, 96);
    // frost breath
    var frost = c.createRadialGradient(x, y - 6, 4, x, y - 6, 80); frost.addColorStop(0, 'rgba(180,240,255,.22)'); frost.addColorStop(1, 'rgba(180,240,255,0)');
    c.fillStyle = frost; c.fillRect(x - 48, y - 100, 96, 96);
    // shelves + vials
    var vialCols = ['#ffd166', '#fb7185', '#67e8f9', '#9be564', '#c4a7ff', '#ffcf6e'];
    for (var s = 0; s < 3; s++) {
      var sy = y - 74 + s * 27;
      c.fillStyle = 'rgba(190,230,255,.35)'; c.fillRect(x - 46, sy + 13, 92, 2);
      for (var i = 0; i < 7; i++) {
        if ((s === 1 && i === 3)) continue; // one slot empty
        var vx = x - 40 + i * 12, vc = vialCols[(i + s * 2) % vialCols.length];
        c.fillStyle = 'rgba(215,240,255,.55)'; rr(c, vx, sy + 1, 7, 13, 3); c.fill();
        c.fillStyle = rgba(vc, 0.9); rr(c, vx + 1, sy + 6, 5, 7, 2); c.fill();
        c.fillStyle = '#e8f6ff'; rr(c, vx, sy - 1, 7, 4, 2); c.fill();
      }
    }
    // glass shine + frost corner
    c.fillStyle = 'rgba(255,255,255,.08)'; c.beginPath(); c.moveTo(x - 48, y - 100); c.lineTo(x - 10, y - 100); c.lineTo(x - 48, y - 40); c.closePath(); c.fill();
    c.restore();
    c.strokeStyle = 'rgba(170,220,255,.45)'; c.lineWidth = 1.5; rr(c, x - 48, y - 100, 96, 96, 6); c.stroke();
    // handle
    c.fillStyle = '#b9d6f0'; rr(c, x + 38, y - 62, 6, 30, 3); c.fill();
    // vents
    c.strokeStyle = 'rgba(140,200,250,.3)'; c.lineWidth = 1.4;
    for (var v = 0; v < 4; v++) { c.beginPath(); c.moveTo(x - 40, y + 2 - v * 0); c.stroke(); }
    if (hi) { c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5); c.strokeStyle = accent; c.lineWidth = 2; rr(c, x - 66, y - 138, 132, 154, 14); c.stroke(); c.restore(); }
  }

  function drawBenchObj(c, o, t, info, hi, accent) {
    var x = o.x, y = o.y, coffee = o.room === 'staff';
    if (!coffee) {
      objShadow(c, x, y + 12, 112, 22, 0.5);
      c.fillStyle = '#0f2743'; rr(c, x - 94, y - 44, 188, 54, 8); c.fill();
      c.strokeStyle = 'rgba(150,210,255,.3)'; c.lineWidth = 1.4; rr(c, x - 94, y - 44, 188, 54, 8); c.stroke();
      for (var d = 0; d < 4; d++) { c.fillStyle = '#0a1829'; rr(c, x - 86 + d * 45, y - 35, 38, 34, 5); c.fill(); c.fillStyle = 'rgba(150,205,255,.4)'; rr(c, x - 74 + d * 45, y - 26, 12, 3, 2); c.fill(); }
      c.fillStyle = '#1b416c'; rr(c, x - 102, y - 60, 204, 16, 6); c.fill();
      c.fillStyle = rgba(accent, 0.42); c.fillRect(x - 94, y - 60, 188, 2);
      // test tube rack
      c.fillStyle = '#0c1e34'; rr(c, x - 86, y - 76, 62, 16, 4); c.fill();
      for (var i = 0; i < 5; i++) {
        var tc = ['#ff6b81', '#ffd166', '#67e8f9', '#9be564', '#c4a7ff'][i];
        c.fillStyle = 'rgba(225,245,255,.5)'; rr(c, x - 81 + i * 11, y - 92, 7, 20, 3); c.fill();
        c.fillStyle = rgba(tc, 0.9); rr(c, x - 80 + i * 11, y - 84, 5, 11, 2); c.fill();
      }
      // analyzer box
      c.fillStyle = '#d7e6f6'; rr(c, x + 2, y - 88, 54, 28, 5); c.fill();
      c.fillStyle = '#0a2036'; rr(c, x + 8, y - 83, 28, 17, 3); c.fill();
      drawEcgTrace(c, x + 10, y - 75, 24, 8, t, accent, { speed: 0.6, beats: 1.7, lw: 1.4 });
      c.fillStyle = Math.sin(t * 4) > 0 ? '#34d399' : 'rgba(52,211,153,.3)'; c.beginPath(); c.arc(x + 46, y - 74, 3, 0, Math.PI * 2); c.fill();
      // petri dishes + pipette
      [[x + 68, y - 64, 12, '#67e8f9'], [x + 88, y - 60, 9, '#fb7185']].forEach(function (p) {
        c.fillStyle = 'rgba(210,240,255,.3)'; c.beginPath(); c.ellipse(p[0], p[1], p[2], p[2] * 0.42, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = rgba(p[3], 0.6); c.beginPath(); c.ellipse(p[0], p[1], p[2] * 0.6, p[2] * 0.24, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(200,235,255,.6)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(p[0], p[1], p[2], p[2] * 0.42, 0, 0, Math.PI * 2); c.stroke();
      });
      c.strokeStyle = '#d7e6f6'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 12, y - 66); c.lineTo(x + 22, y - 72); c.stroke();
      if (hi) { c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5); c.strokeStyle = accent; c.lineWidth = 2; rr(c, x - 108, y - 102, 216, 120, 14); c.stroke(); c.restore(); }
    } else {
      objShadow(c, x, y + 12, 96, 20, 0.5);
      // coffee counter
      var bg = c.createLinearGradient(x - 84, y - 56, x + 84, y + 10);
      bg.addColorStop(0, '#3a2c22'); bg.addColorStop(1, '#1a1410');
      c.fillStyle = bg; rr(c, x - 84, y - 50, 168, 60, 8); c.fill();
      c.strokeStyle = rgba(accent, 0.4); c.lineWidth = 1.5; rr(c, x - 84, y - 50, 168, 60, 8); c.stroke();
      c.fillStyle = '#5a4433'; rr(c, x - 92, y - 62, 184, 14, 6); c.fill();
      c.fillStyle = rgba(accent, 0.4); c.fillRect(x - 84, y - 62, 168, 2);
      c.fillStyle = '#221811'; for (var pnl = 0; pnl < 2; pnl++) { rr(c, x - 76 + pnl * 80, y - 40, 72, 42, 5); c.fill(); }
      // coffee machine
      c.fillStyle = '#1d2a3a'; rr(c, x - 66, y - 112, 58, 52, 7); c.fill();
      c.strokeStyle = 'rgba(180,215,250,.4)'; c.lineWidth = 1.4; rr(c, x - 66, y - 112, 58, 52, 7); c.stroke();
      c.fillStyle = '#0a1420'; rr(c, x - 58, y - 92, 42, 26, 4); c.fill();
      c.fillStyle = Math.sin(t * 3.1) > 0 ? '#ff6b81' : '#5b2531'; c.beginPath(); c.arc(x - 22, y - 104, 3, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffcf6e'; c.beginPath(); c.arc(x - 32, y - 104, 2.4, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#cfe0f2'; rr(c, x - 50, y - 78, 14, 16, 3); c.fill(); rr(c, x - 30, y - 78, 14, 16, 3); c.fill();
      c.fillStyle = '#5a3a1e'; rr(c, x - 48, y - 68, 10, 7, 2); c.fill(); rr(c, x - 28, y - 68, 10, 7, 2); c.fill();
      // steam
      c.strokeStyle = 'rgba(230,245,255,' + (0.3 + 0.15 * Math.sin(t * 2)) + ')'; c.lineWidth = 2; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - 43, y - 96); c.quadraticCurveTo(x - 48 + Math.sin(t * 2) * 4, y - 106, x - 42, y - 118); c.stroke();
      c.beginPath(); c.moveTo(x - 23, y - 96); c.quadraticCurveTo(x - 18 + Math.sin(t * 2 + 1) * 4, y - 106, x - 24, y - 118); c.stroke();
      // stacked mugs + sugar jar
      [[-2, '#fb7185'], [10, '#67e8f9'], [22, '#ffd166']].forEach(function (m, i) {
        c.fillStyle = m[1]; rr(c, x + m[0], y - 74 - i * 3, 12, 14, 3); c.fill();
        c.fillStyle = 'rgba(10,20,35,.5)'; c.beginPath(); c.ellipse(x + m[0] + 6, y - 74 - i * 3, 6, 2.4, 0, 0, Math.PI * 2); c.fill();
      });
      c.fillStyle = 'rgba(200,235,255,.35)'; rr(c, x + 46, y - 82, 20, 30, 5); c.fill();
      c.fillStyle = '#8a5a34'; rr(c, x + 49, y - 68, 14, 14, 4); c.fill();
      if (hi) { c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5); c.strokeStyle = accent; c.lineWidth = 2; rr(c, x - 98, y - 126, 196, 146, 14); c.stroke(); c.restore(); }
    }
  }

  function drawModel(c, o, t, info, hi, accent) {
    var x = o.x, y = o.y;
    objShadow(c, x, y + 12, 88, 20, 0.55);
    // base
    var bg = c.createLinearGradient(0, y - 20, 0, y + 18);
    bg.addColorStop(0, '#1e456f'); bg.addColorStop(1, '#071829');
    c.fillStyle = bg; rr(c, x - 52, y - 16, 104, 30, 9); c.fill();
    c.strokeStyle = rgba(accent, 0.6); c.lineWidth = 1.8; rr(c, x - 52, y - 16, 104, 30, 9); c.stroke();
    c.fillStyle = rgba(accent, 0.5 + 0.4 * Math.sin(t * 3)); c.beginPath(); c.arc(x - 36, y - 1, 3, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(150,210,255,.5)'; c.fillRect(x - 22, y - 3, 40, 2); c.fillRect(x - 22, y + 2, 26, 2); c.fill();
    // glass tank
    var top = y - 138, bot = y - 16, rx = 48;
    c.save();
    c.beginPath(); c.ellipse(x, bot, rx, 12, 0, 0, Math.PI); c.lineTo(x - rx, top); c.ellipse(x, top, rx, 12, 0, Math.PI, 0, true); c.closePath();
    var gg = c.createLinearGradient(0, top, 0, bot);
    gg.addColorStop(0, 'rgba(90,180,235,.22)'); gg.addColorStop(0.5, 'rgba(30,90,140,.16)'); gg.addColorStop(1, 'rgba(80,170,225,.24)');
    c.fillStyle = gg; c.fill(); c.clip();
    // liquid level
    c.fillStyle = rgba(accent, 0.1); c.fillRect(x - rx, y - 70, rx * 2, 70);
    var wave = Math.sin(t * 1.8) * 3;
    c.strokeStyle = rgba(accent, 0.55); c.lineWidth = 1.6; c.beginPath(); c.ellipse(x, y - 70 + wave, rx - 4, 7, 0, 0, Math.PI * 2); c.stroke();
    // simulated tissue organoid
    var pul = 1 + 0.05 * Math.sin(t * 3.2);
    var tg = c.createRadialGradient(x - 8, y - 92, 4, x, y - 86, 34);
    tg.addColorStop(0, 'rgba(255,170,190,.75)'); tg.addColorStop(0.6, 'rgba(230,70,100,.55)'); tg.addColorStop(1, 'rgba(120,30,60,.15)');
    c.fillStyle = tg; c.beginPath(); c.ellipse(x, y - 86, 26 * pul, 28 * pul, 0.1, 0, Math.PI * 2); c.fill();
    // tube loops
    c.strokeStyle = 'rgba(255,170,190,.6)'; c.lineWidth = 3.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 12, y - 104); c.bezierCurveTo(x - 2, y - 122, x + 12, y - 112, x + 10, y - 100); c.stroke();
    // scar point
    c.save(); c.shadowColor = '#ffd166'; c.shadowBlur = 12;
    c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(x + 8, y - 88, 4.5 + Math.sin(t * 4) * 0.9, 0, Math.PI * 2); c.fill(); c.restore();
    // bubbles
    for (var i = 0; i < 5; i++) {
      var bu = ((t * 0.14 + i * 0.21) % 1), bx = x - 30 + i * 15 + Math.sin(t * 2 + i) * 4, by = y - 24 - bu * 92;
      c.strokeStyle = rgba('#bfeaff', 0.5 * (1 - bu)); c.lineWidth = 1.2; c.beginPath(); c.arc(bx, by, 2.4 + (i % 2), 0, Math.PI * 2); c.stroke();
    }
    // glass highlight
    c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.moveTo(x - rx + 8, top + 14); c.lineTo(x - rx + 20, top + 14); c.lineTo(x - rx + 20, bot - 8); c.lineTo(x - rx + 8, bot - 8); c.closePath(); c.fill();
    c.restore();
    // tank outlines
    c.strokeStyle = hi ? rgba(accent, 1) : 'rgba(160,220,255,.5)'; c.lineWidth = hi ? 2.8 : 1.8;
    c.beginPath(); c.ellipse(x, top, rx, 12, 0, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.ellipse(x, bot, rx, 12, 0, 0.15, Math.PI - 0.15); c.stroke();
    c.beginPath(); c.moveTo(x - rx, top); c.lineTo(x - rx, bot); c.moveTo(x + rx, top); c.lineTo(x + rx, bot); c.stroke();
    // cap
    c.fillStyle = '#17375a'; rr(c, x - 30, top - 16, 60, 16, 5); c.fill();
    c.strokeStyle = 'rgba(160,215,255,.4)'; c.lineWidth = 1.4; rr(c, x - 30, top - 16, 60, 16, 5); c.stroke();
    c.fillStyle = rgba(accent, 0.85); c.beginPath(); c.arc(x, top - 8, 3, 0, Math.PI * 2); c.fill();
    if (hi) { c.save(); c.globalAlpha = 0.45 + 0.3 * Math.sin(t * 5); c.strokeStyle = accent; c.lineWidth = 2; rr(c, x - 60, top - 24, 120, bot - top + 48, 16); c.stroke(); c.restore(); }
  }

  function drawRacks(c, o, t, info, hi, accent) {
    var x = o.x, y = o.y;
    objShadow(c, x, y + 12, 84, 18, 0.55);
    var bg = c.createLinearGradient(x - 58, y - 150, x + 58, y + 12);
    bg.addColorStop(0, '#1b3e64'); bg.addColorStop(0.55, '#0b223b'); bg.addColorStop(1, '#061524');
    c.fillStyle = bg; rr(c, x - 58, y - 148, 116, 158, 9); c.fill();
    c.strokeStyle = hi ? rgba(accent, 1) : 'rgba(150,210,255,.4)'; c.lineWidth = hi ? 2.8 : 1.6; rr(c, x - 58, y - 148, 116, 158, 9); c.stroke();
    // two bays of blades
    for (var bay = 0; bay < 2; bay++) {
      var bx = x - 50 + bay * 52;
      for (var b = 0; b < 9; b++) {
        var by = y - 138 + b * 15;
        c.fillStyle = b % 2 ? '#0d2741' : '#102c49'; rr(c, bx, by, 46, 12, 3); c.fill();
        c.fillStyle = 'rgba(150,205,255,.28)'; for (var v = 0; v < 4; v++) c.fillRect(bx + 5 + v * 7, by + 4, 4, 4);
        for (var l = 0; l < 3; l++) {
          var on = Math.sin(t * (2.2 + l * 0.7) + b * 1.3 + bay * 2 + l * 2) > (l === 1 ? 0.1 : -0.2);
          c.fillStyle = on ? ['#34d399', accent, '#ffcf6e'][l] : 'rgba(80,120,160,.3)';
          c.beginPath(); c.arc(bx + 38 - l * 6, by + 6, 1.8, 0, Math.PI * 2); c.fill();
        }
      }
    }
    // cables at top
    c.strokeStyle = 'rgba(140,200,250,.35)'; c.lineWidth = 2.2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 30, y - 148); c.quadraticCurveTo(x - 16, y - 162, x, y - 150); c.quadraticCurveTo(x + 16, y - 160, x + 30, y - 148); c.stroke();
    // vents bottom
    c.fillStyle = 'rgba(5,14,26,.8)'; rr(c, x - 44, y - 6, 88, 10, 4); c.fill();
    c.fillStyle = rgba(accent, 0.6); c.font = '700 9px Rajdhani, monospace'; c.textAlign = 'center'; c.fillText('RECON COMPUTE', x, y - 112);
    if (hi) { c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5); c.strokeStyle = accent; c.lineWidth = 2; rr(c, x - 64, y - 154, 128, 170, 13); c.stroke(); c.restore(); }
  }

  function drawShelves(c, o, t, info, hi, accent) {
    var x = o.x, y = o.y;
    objShadow(c, x, y + 12, 112, 22, 0.5);
    var bg = c.createLinearGradient(0, y - 154, 0, y + 12);
    bg.addColorStop(0, '#1b3557'); bg.addColorStop(1, '#0a1c32');
    c.fillStyle = bg; rr(c, x - 104, y - 152, 208, 162, 6); c.fill();
    c.strokeStyle = hi ? rgba(accent, 1) : 'rgba(150,210,255,.4)'; c.lineWidth = hi ? 2.8 : 1.6; rr(c, x - 104, y - 152, 208, 162, 6); c.stroke();
    // back panel
    c.fillStyle = 'rgba(4,12,24,.55)'; c.fillRect(x - 96, y - 144, 192, 146);
    var cols = ['#3b6ea5', '#8a5a9e', '#b5793c', '#2f8f83', '#a8485e', '#6b7fbf', '#c4a7ff', '#5a8f5a'];
    for (var s = 0; s < 4; s++) {
      var sy = y - 140 + s * 36;
      c.fillStyle = '#20466e'; c.fillRect(x - 98, sy + 26, 196, 6);
      c.fillStyle = rgba(accent, 0.35); c.fillRect(x - 98, sy + 26, 196, 1.5);
      for (var b = 0; b < 13; b++) {
        if ((s === 1 && (b === 4 || b === 5)) || (s === 3 && b === 11)) { // gaps with leaning files
          c.save(); c.translate(x - 90 + b * 14, sy + 25); c.rotate(-0.32);
          c.fillStyle = cols[(b + s + 3) % cols.length]; rr(c, 0, -24, 10, 24, 2); c.fill(); c.restore();
          continue;
        }
        var bw = 8 + ((b + s) % 3), bh = 22 + ((b * 3 + s) % 4);
        c.fillStyle = cols[(b + s * 3) % cols.length]; rr(c, x - 94 + b * 14, sy + 25 - bh, bw, bh, 2); c.fill();
        c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x - 92 + b * 14, sy + 25 - bh + 5, bw - 4, 2);
        c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x - 94 + b * 14 + bw - 2, sy + 25 - bh, 2, bh);
      }
    }
    // side posts
    c.fillStyle = 'rgba(90,140,195,.5)'; c.fillRect(x - 102, y - 150, 5, 158); c.fillRect(x + 97, y - 150, 5, 158);
    if (hi) { c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5); c.strokeStyle = accent; c.lineWidth = 2; rr(c, x - 110, y - 158, 220, 174, 10); c.stroke(); c.restore(); }
  }

  function drawBoxes(c, o, t, info, hi, accent) {
    var x = o.x, y = o.y;
    objShadow(c, x, y + 12, 94, 20, 0.5);
    function box(bx, by, bw, bh, label, tilt, open) {
      c.save(); c.translate(bx, by); if (tilt) c.rotate(tilt);
      var g = c.createLinearGradient(0, -bh, 0, 0); g.addColorStop(0, '#b98a55'); g.addColorStop(1, '#7c5a34');
      c.fillStyle = g; rr(c, -bw / 2, -bh, bw, bh, 4); c.fill();
      c.strokeStyle = 'rgba(60,38,18,.6)'; c.lineWidth = 1.5; rr(c, -bw / 2, -bh, bw, bh, 4); c.stroke();
      // lid
      c.fillStyle = '#8d663c'; rr(c, -bw / 2 - 4, -bh - 5, bw + 8, 11, 4); c.fill();
      c.fillStyle = 'rgba(255,235,200,.25)'; c.fillRect(-bw / 2 + 4, -bh - 2, bw - 8, 2);
      // label
      c.fillStyle = '#f3e9d6'; rr(c, -bw / 2 + 10, -bh + 14, bw - 20, bh * 0.34, 2); c.fill();
      c.fillStyle = '#38506e'; c.font = '700 10px Rajdhani, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, 0, -bh + 14 + bh * 0.17);
      if (open) { c.fillStyle = 'rgba(20,12,6,.55)'; rr(c, -bw / 2 + 6, -bh - 10, bw - 12, 7, 2); c.fill(); }
      c.restore();
    }
    box(x - 34, y + 6, 72, 46, 'HL-2019', -0.03, false);
    box(x + 34, y + 8, 64, 40, 'HL-2021', 0.04, false);
    box(x - 6, y - 38, 76, 44, 'HL-2023', 0.02, true);
    box(x - 58, y - 36, 40, 34, 'MISC', -0.16, false);
    // papers sticking out
    c.fillStyle = '#e9f3ff'; c.save(); c.translate(x + 2, y - 84); c.rotate(0.14); c.fillRect(-14, -10, 30, 12); c.restore();
    if (hi) { c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5); c.strokeStyle = accent; c.lineWidth = 2; rr(c, x - 96, y - 102, 192, 122, 14); c.stroke(); c.restore(); }
  }

  function drawLockers(c, o, t, info, hi, accent) {
    var x = o.x, y = o.y;
    objShadow(c, x, y + 12, 104, 20, 0.55);
    var bg = c.createLinearGradient(0, y - 162, 0, y + 12);
    bg.addColorStop(0, '#1d446e'); bg.addColorStop(1, '#0a1e35');
    c.fillStyle = bg; rr(c, x - 92, y - 160, 184, 172, 7); c.fill();
    c.strokeStyle = hi ? rgba(accent, 1) : 'rgba(150,210,255,.42)'; c.lineWidth = hi ? 2.8 : 1.6; rr(c, x - 92, y - 160, 184, 172, 7); c.stroke();
    for (var i = 0; i < 3; i++) {
      var lx = x - 86 + i * 58, lw = 54, ly = y - 152, lh = 158;
      var ajar = i === 2;
      c.save(); if (ajar) { c.translate(lx + lw, ly + lh / 2); c.rotate(-0.07); c.translate(-(lx + lw), -(ly + lh / 2)); }
      var dg = c.createLinearGradient(lx, ly, lx + lw, ly + lh);
      dg.addColorStop(0, ajar ? '#2a5c8f' : '#1a4068'); dg.addColorStop(1, ajar ? '#0f2c4a' : '#0a223b');
      c.fillStyle = dg; rr(c, lx, ly, lw, lh, 5); c.fill();
      c.strokeStyle = rgba(accent, ajar ? 0.85 : 0.35); c.lineWidth = 1.6; rr(c, lx, ly, lw, lh, 5); c.stroke();
      // vents
      c.fillStyle = 'rgba(5,16,30,.75)';
      for (var v = 0; v < 4; v++) { rr(c, lx + 12, ly + 14 + v * 7, lw - 24, 3, 1.5); c.fill(); }
      // number plate
      c.fillStyle = '#e8f2ff'; c.font = '700 13px Rajdhani, monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(10 + i), lx + lw / 2, ly + 58);
      c.fillStyle = rgba(accent, 0.6); c.fillRect(lx + 14, ly + 70, lw - 28, 1.5);
      // handle
      c.fillStyle = '#cfe2f5'; rr(c, lx + lw - 13, ly + 84, 6, 20, 3); c.fill();
      c.fillStyle = '#8ea9c4'; c.beginPath(); c.arc(lx + lw - 10, ly + 94, 3.4, 0, Math.PI * 2); c.fill();
      // inside peek when ajar
      if (ajar) {
        c.fillStyle = '#07182b'; rr(c, lx, ly, 9, lh, 4); c.fill();
        c.fillStyle = '#e9f3ff'; c.save(); c.translate(lx + 4, ly + 120); c.rotate(-0.2); c.fillRect(-5, 0, 14, 22); c.restore();
      }
      // vents at bottom
      c.fillStyle = 'rgba(5,16,30,.7)'; rr(c, lx + 12, ly + lh - 20, lw - 24, 3, 1.5); c.fill(); rr(c, lx + 12, ly + lh - 13, lw - 24, 3, 1.5); c.fill();
      c.restore();
    }
    if (hi) { c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5); c.strokeStyle = accent; c.lineWidth = 2; rr(c, x - 98, y - 166, 196, 184, 12); c.stroke(); c.restore(); }
  }

  function drawBoard(c, o, t, info, hi, accent) {
    var x = o.x, y = o.y;
    objShadow(c, x, y + 10, 76, 16, 0.45);
    c.fillStyle = '#132c49'; c.fillRect(x - 5, y - 44, 10, 48); c.fillStyle = '#0d2138'; rr(c, x - 34, y - 6, 68, 12, 5); c.fill();
    // board
    c.fillStyle = '#5a4028'; rr(c, x - 68, y - 134, 136, 96, 8); c.fill();
    var bg = c.createLinearGradient(0, y - 128, 0, y - 46);
    bg.addColorStop(0, '#1f3d5e'); bg.addColorStop(1, '#122a45');
    c.fillStyle = bg; rr(c, x - 62, y - 128, 124, 84, 5); c.fill();
    c.strokeStyle = hi ? rgba(accent, 1) : rgba(accent, 0.45); c.lineWidth = hi ? 2.8 : 1.5; rr(c, x - 68, y - 134, 136, 96, 8); c.stroke();
    // pinned papers
    var papers = [[-46, -122, 38, 46, -0.05, '#f2f8ff'], [4, -120, 40, 34, 0.04, '#fff4d6'], [-30, -72, 46, 24, 0.02, '#e8fbff'], [26, -82, 30, 34, -0.06, '#ffe4ea']];
    papers.forEach(function (p, i) {
      c.save(); c.translate(x + p[0] + p[2] / 2, y + p[1] + p[3] / 2); c.rotate(p[4]);
      c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 5; c.shadowOffsetY = 2;
      c.fillStyle = p[5]; c.fillRect(-p[2] / 2, -p[3] / 2, p[2], p[3]); c.restore();
      c.fillStyle = 'rgba(25,55,90,.5)';
      for (var l = 0; l < 4; l++) c.fillRect(-p[2] / 2 + 5, -p[3] / 2 + 9 + l * 6, p[2] - 10 - (l % 2) * 8, 2);
      c.fillStyle = ['#ff5c7a', '#ffd166', '#34d399', '#67e8f9'][i]; c.beginPath(); c.arc(0, -p[3] / 2 + 4, 3, 0, Math.PI * 2); c.fill();
      c.restore();
    });
    c.fillStyle = '#eaf4ff'; c.font = '700 10px Rajdhani, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('NIGHT SHIFT ROTA', x, y - 39);
    if (hi) { c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5); c.strokeStyle = accent; c.lineWidth = 2; rr(c, x - 74, y - 140, 148, 108, 11); c.stroke(); c.restore(); }
  }

  var OBJ_DRAW = {
    terminal: drawTerminal, corridorDoor: drawCorridorDoor, door: drawExitDoor, bed: drawBed, monitor: drawMonitorObj,
    chart: drawChartObj, table: drawTableObj, heart: drawHeartObj, bigscreen: drawBigScreen, device: drawDevice,
    microscope: drawMicroscope, fridge: drawFridge, bench: drawBenchObj, model: drawModel, racks: drawRacks,
    shelves: drawShelves, boxes: drawBoxes, lockers: drawLockers, board: drawBoard
  };

  function drawObject(c, o, t, sab, highlight) {
    var info = HI.Game && HI.Game.taskAt ? HI.Game.taskAt(o.room, o.key) : null;
    var accent = objAccent(o);
    if (info) drawFloorRing(c, o.x, o.interactY, info, t, accent);
    var fn = OBJ_DRAW[o.type] || drawTerminal;
    try { fn(c, o, t, info, highlight, accent, sab); } catch (e) { drawTerminal(c, o, t, highlight, accent); }
    if (info) drawMarker(c, o.x, markerYFor(o), info, t, accent, !!(info.task && info.task.dynamic));
    if (highlight) {
      if (o.type === 'corridorDoor') {
        drawPill(c, o.x, 356, o.label + (HI.Game.roomLocked && HI.Game.roomLocked(o.targetRoom) ? ' · LOCKED' : ''), accent, true);
      } else {
        var my = markerYFor(o);
        drawPill(c, o.x, my - (info ? 38 : 8), (info ? 'INTERACT · ' : '') + o.label, accent, !!info);
      }
    }
  }

  function render(t) {
    if (!ctx) return;
    // keep the backing store in sync with CSS size (layout can change when screens switch)
    if (canvas.parentElement) {
      var rw = canvas.clientWidth, rh = canvas.clientHeight;
      if (Math.abs(rw - view.w) > 1 || Math.abs(rh - view.h) > 1) resize();
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var bg = ctx.createLinearGradient(0, 0, view.w, view.h);
    bg.addColorStop(0, '#030812'); bg.addColorStop(0.5, '#071427'); bg.addColorStop(1, '#02060d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, view.w, view.h);
    ctx.save();
    ctx.translate(view.ox, view.oy); ctx.scale(view.s, view.s);
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    var meta = roomMeta(roomId);
    drawRoomBase(ctx, roomId, t);
    var run = currentRun();
    var sab = run && run.sabotage ? run.sabotage.active : null;
    var nearest = run ? World.getNearest() : null;
    var nearestObjKey = nearest && nearest.type === 'object' ? nearest.key : null;
    var nearestNpc = nearest && nearest.type === 'npc' ? nearest.id : null;

    var drawables = [];
    var objs = objectsForRoom(roomId);
    objs.forEach(function (o) {
      drawables.push({
        y: o.type === 'corridorDoor' ? 286 : (o.type === 'door' ? 300 : o.y),
        draw: function () { drawObject(ctx, o, t, sab, nearestObjKey === o.key); }
      });
    });
    var playerMeta = null;
    if (HI.Store && HI.Store.current) {
      var p = HI.Store.current();
      if (p) playerMeta = { short: 'You', name: p.name, appearance: (p.avatar && p.avatar.appearance) || 'doctor', palette: (p.avatar && p.avatar.palette) || 'blue', seed: hashStr(p.name || 'player') % 99991 };
    }
    var pCh = { x: player.x, y: player.y, facing: player.facing, walk: player.walk, vx: player.vx, vy: player.vy, moving: Math.hypot(player.vx, player.vy) > 12, meta: playerMeta, sub: run && run.playerEjected ? 'REMOTE' : '' };
    drawables.push({ y: player.y, draw: function () { drawCharacter(ctx, pCh, t, true, !nearest || nearest.type !== 'npc'); } });
    for (var id in npcs) {
      var n = npcs[id];
      if (!n.visible || n.room !== roomId) continue;
      var nm = npcMeta(id);
      var nmCh = { id: id, x: n.x, y: n.y, facing: n.facing, walk: n.walk, vx: 0, vy: 0, moving: false, meta: nm };
      // set moving flag from velocity approx using target distance
      nmCh.moving = Math.hypot(n.tx - n.x, n.ty - n.y) > 12 && n.wait <= 0;
      (function (ch) { drawables.push({ y: ch.y, draw: function () { drawCharacter(ctx, ch, t, false, nearestNpc === ch.id); } }); })(nmCh);
    }
    drawables.sort(function (a, b) { return a.y - b.y; });
    drawables.forEach(function (d) { d.draw(); });

    drawParticles(ctx, t, meta.accent);
    if (sab) drawSabotageOverlay(ctx, sab, t);
    // room transition flash
    if (roomFlash > 0) { ctx.fillStyle = 'rgba(180,235,255,' + (roomFlash * 0.22) + ')'; ctx.fillRect(0, 0, W, H); }
    // lower edge fade for touch controls legibility
    var lf = ctx.createLinearGradient(0, H - 110, 0, H); lf.addColorStop(0, 'rgba(2,6,14,0)'); lf.addColorStop(1, 'rgba(2,6,14,.55)');
    ctx.fillStyle = lf; ctx.fillRect(0, H - 110, W, 110);
    ctx.restore();
  }

  HI.World = World;
  if (typeof module !== 'undefined' && module.exports) module.exports = World;
})(typeof window !== 'undefined' ? window : globalThis);
