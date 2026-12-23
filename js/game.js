/* HEART IMPOSTER - core investigation rules, tasks, sabotage, meetings and campaign state.
 * Pure game logic (no rendering). The UI and World layers call into HI.Game and
 * listen for 'hi:*' CustomEvents on document for asynchronous updates.
 */
(function (root) {
  'use strict';
  var HI = root.HI = root.HI || {};
  var Game = {};
  var run = null;          // active run
  var campaign = null;     // active campaign / one-off case wrapper
  var lastResult = null;
  var SAVE_EVERY = 4;      // seconds of real play between autosaves
  var _saveClock = 0;

  var TASK_POINTS = { brief: 30, choice: 70, audit: 85, anatomy: 45, depth: 120, recon: 150, math: 40, final: 0 };
  var DEFAULT_ROOMS = ['corridor', 'icu', 'or', 'monitor', 'lab', 'bme', 'archive', 'staff', 'control'];

  // ---------------------------------------------------------------- helpers
  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function emit(name, detail) {
    if (typeof document !== 'undefined' && document.dispatchEvent) {
      try { document.dispatchEvent(new CustomEvent('hi:' + name, { detail: detail || {} })); } catch (e) {}
    }
  }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function pick(arr) { return arr[rnd(arr.length)]; }
  function shuffle(arr) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function uniq(arr) { var seen = {}, out = []; arr.forEach(function (x) { if (!seen[x]) { seen[x] = 1; out.push(x); } }); return out; }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function profile() { return HI.Store ? HI.Store.current() : null; }
  function updateProfile(fn) { if (HI.Store) HI.Store.updateProfile(fn); }
  function saveStore() { if (HI.Store) HI.Store.save(); }
  function roomInfo(id) { return (HI.ROOMS && HI.ROOMS[id]) || { id: id, name: id, short: id, accent: '#3db8ff' }; }
  function roomName(id) { return roomInfo(id).name; }
  function C() { return campaign ? campaign.caseObj : null; }
  function queue() { return (run && (run.level.rooms || DEFAULT_ROOMS).slice()) || ['corridor']; }

  // ------------------------------------------------------------- campaigns
  function normalizeCustom(opts) {
    opts = opts || {};
    var players = clamp(parseInt(opts.players, 10) || 8, 5, 8);
    var maxImp = HI.CaseEngine.maxImposterCount(players);
    var imposters = clamp(parseInt(opts.imposters, 10) || 2, 1, maxImp);
    var minutes = clamp(parseInt(opts.minutes, 10) || 15, 5, 40);
    var meetings = clamp(parseInt(opts.meetings, 10) || 3, 1, 6);
    return {
      players: players, imposters: imposters, minutes: minutes, meetings: meetings,
      difficulty: ['easy', 'normal', 'hard'].indexOf(opts.difficulty) >= 0 ? opts.difficulty : 'normal',
      mathDifficulty: opts.mathDifficulty === 'medium' ? 'medium' : 'mixed',
      clueGuidance: opts.clueGuidance === 'minimal' ? 'minimal' : 'guided',
      sabotage: ['off', 'rare', 'normal', 'frequent'].indexOf(opts.sabotage) >= 0 ? opts.sabotage : 'normal'
    };
  }
  function normalizeSurvival(opts) {
    opts = opts || {};
    return { minutes: clamp(parseFloat(opts.minutes) || 3.5, 2, 8), seed: opts.seed };
  }
  function newCampaign(mode, opts) {
    opts = opts || {};
    var CE = HI.CaseEngine, X = HI.ExtraLevels;
    if (mode === 'campaign' || mode === 'detective') {
      var c = CE.generateCase(opts.seed == null ? null : opts.seed, {
        caseLabel: 'The HeartLab Incident', difficulty: 'campaign', castIds: CE.castForPlayerCount(8)
      });
      return { mode: 'campaign', nextLevel: 1, completedLevels: [], caseObj: c, evidence: [], totalScore: 0, startedAt: Date.now(), suspectMarks: {}, suspectNotes: {} };
    }
    if (mode === 'custom') {
      var cfg = normalizeCustom(opts);
      var cast = CE.castForPlayerCount(cfg.players);
      var c2 = CE.generateCase(opts.seed == null ? null : opts.seed, {
        imposterCount: cfg.imposters, castIds: cast, caseLabel: 'Custom Investigation', difficulty: cfg.difficulty
      });
      cfg.imposters = c2.imposterCount;
      return { mode: 'custom', nextLevel: 1, completedLevels: [], caseObj: c2, evidence: [], totalScore: 0, startedAt: Date.now(), opts: cfg };
    }
    if (mode === 'survival') {
      var cfg2 = normalizeSurvival(opts);
      var c3 = CE.generateCase(cfg2.seed == null ? null : cfg2.seed, {
        imposterCount: 2, castIds: CE.castForPlayerCount(8), caseLabel: 'Code Blue Countdown', difficulty: 'survival'
      });
      return { mode: 'survival', nextLevel: 0, completedLevels: [], caseObj: c3, evidence: [], totalScore: 0, startedAt: Date.now(), opts: cfg2 };
    }
    return null;
  }
  function levelDefFor(camp, levelN) {
    if (camp.mode === 'campaign') {
      var meta = null, list = HI.LEVELS || [];
      for (var i = 0; i < list.length; i++) if (list[i].n === +levelN) meta = list[i];
      if (!meta) return null;
      var def = clone(meta);
      def.rooms = meta.rooms.slice();
      def.tasks = HI.getTasksForLevel(meta.n);
      def.hasFinal = def.tasks.some(function (t) { return t.kind === 'final'; });
      return def;
    }
    if (camp.mode === 'custom') {
      var d = HI.ExtraLevels.buildCustom(camp.opts || {});
      d.hasFinal = true;
      return d;
    }
    if (camp.mode === 'survival') {
      var s = HI.ExtraLevels.buildSurvival({ minutes: (camp.opts && camp.opts.minutes) || 3.5 });
      d = s; s.hasFinal = false; s.survival = true;
      return s;
    }
    return null;
  }
  function buildRun(camp, def) {
    var tasks = clone(def.tasks || []);
    var state = {};
    tasks.forEach(function (t) { state[t.id] = 'todo'; if (!t.requires) t.requires = []; });
    var carried = clone(camp.evidence || []);
    var conf = def.config || camp.opts || {};
    var firstDelay = def.firstDelay != null ? def.firstDelay : 36;
    var interval = def.sabotageInterval != null ? def.sabotageInterval : 85;
    var maxSab = Math.max(0, def.maxSabotages == null ? 2 : def.maxSabotages);
    // Custom difficulty nudges the base time.
    var time = def.time;
    if (camp.mode === 'custom' && conf.difficulty === 'hard') time = Math.round(time * 0.88);
    if (camp.mode === 'custom' && conf.difficulty === 'easy') time = Math.round(time * 1.15);
    return {
      id: 'run_' + Date.now().toString(36) + '_' + rnd(9999),
      mode: camp.mode, level: def, caseCode: camp.caseObj.caseCode,
      timeTotal: time, timeLeft: time,
      startedAt: Date.now(), updatedAt: Date.now(), finished: false, paused: false,
      currentRoom: 'corridor',
      tasks: tasks, taskState: state, baseTaskCount: tasks.length,
      clues: carried, reconstruction: null, finalSelection: null,
      suspectMarks: clone(camp.suspectMarks || {}), suspectNotes: clone(camp.suspectNotes || {}),
      taskHints: {}, mathPicks: {}, mathState: {}, depthTries: {}, choiceWrong: {},
      meetingCooldown: 15, meetingsHeld: 0, votesCast: 0,
      meetingsLeft: def.meetings == null ? 2 : def.meetings,
      eliminated: [], playerEjected: false,
      sabotage: {
        count: 0, max: maxSab, interval: interval, firstDelay: firstDelay, nextIn: maxSab > 0 ? firstDelay : Infinity,
        active: null, recovered: 0, expired: 0, history: [], pendingComplete: false
      },
      flags: { firstLevelTutorial: false, exactRecon: false },
      score: 0, xpGained: 0, achievements: [], result: null,
      stats: { correctChoices: 0, wrongChoices: 0, mathSolved: 0, mathWrong: 0, hintsUsed: 0, cluesAdded: 0, tasksDone: 0, meetings: 0, votes: 0, sabotageRecovered: 0 }
    };
  }

  // ----------------------------------------------------- campaign lifecycle
  Game.startMode = function (mode, opts) {
    opts = opts || {};
    if (mode === 'detective') mode = 'campaign';
    campaign = newCampaign(mode, opts);
    if (!campaign) return null;
    run = null; lastResult = null;
    updateProfile(function (p) { p.activeCampaign = { campaign: campaign, run: null }; });
    saveStore();
    if (mode === 'campaign') return Game.startLevel(1);
    return Game.startLevel(mode === 'custom' ? 5 : 0);
  };

  Game.startLevel = function (levelN) {
    if (!campaign) {
      var p = profile();
      if (!p || !p.activeCampaign || !p.activeCampaign.campaign) return null;
      campaign = p.activeCampaign.campaign;
    }
    var n = campaign.mode === 'campaign' ? (levelN == null ? campaign.nextLevel : +levelN) : (campaign.mode === 'custom' ? 5 : 0);
    var def = levelDefFor(campaign, n);
    if (!def) return null;
    if (campaign.mode === 'campaign') campaign.nextLevel = n;
    run = buildRun(campaign, def);
    campaign.evidence = clone(run.clues || []);
    lastResult = null;
    persistActive();
    emit('level-start', { run: run, campaign: campaign });
    return run;
  };

  Game.retryLevel = function () {
    if (!campaign) {
      var p = profile();
      if (p && p.activeCampaign && p.activeCampaign.campaign) campaign = p.activeCampaign.campaign;
    }
    if (!campaign) return null;
    var n = campaign.mode === 'campaign' ? campaign.nextLevel : (campaign.mode === 'custom' ? 5 : 0);
    return Game.startLevel(n);
  };

  Game.startNextLevel = function () {
    if (!campaign) return null;
    if (campaign.mode !== 'campaign' || campaign.nextLevel > 5) return null;
    return Game.startLevel(campaign.nextLevel);
  };

  Game.newCampaign = function (opts) { return Game.startMode('campaign', opts || {}); };
  Game.getRun = function () { return run; };
  Game.getCampaign = function () { return campaign; };
  Game.getCase = function () { return campaign ? campaign.caseObj : null; };
  Game.getTarget = function () { return campaign ? campaign.caseObj.target : null; };
  Game.getLevelDef = function () { return run ? run.level : null; };
  Game.getLastResult = function () { return lastResult; };
  Game.setPaused = function (p) { if (run) run.paused = !!p; };

  // Persist the active campaign/run into the signed-in profile.
  function persistActive() {
    updateProfile(function (p) {
      if (campaign && run && !run.finished) {
        p.activeCampaign = { campaign: campaign, run: run };
      } else if (campaign && campaign.mode === 'campaign' && campaign.nextLevel <= 5) {
        p.activeCampaign = { campaign: campaign, run: null };
      } else {
        p.activeCampaign = null;
      }
    });
    saveStore();
  }
  Game.saveNow = function () {
    if (run && !run.finished) {
      run.updatedAt = Date.now();
      if (campaign) {
        campaign.evidence = clone(run.clues || []);
        campaign.suspectMarks = clone(run.suspectMarks || {});
        campaign.suspectNotes = clone(run.suspectNotes || {});
      }
    }
    persistActive();
  };

  Game.hasActiveSave = function () {
    var p = profile();
    return !!(p && p.activeCampaign && p.activeCampaign.campaign);
  };
  Game.peekActiveSave = function () {
    var p = profile();
    if (!p || !p.activeCampaign || !p.activeCampaign.campaign) return null;
    var ac = p.activeCampaign, c = ac.campaign, r = ac.run;
    var modeName = c.mode === 'campaign' ? 'Detective Campaign' : (c.mode === 'custom' ? 'Custom Room' : 'Survival Investigation');
    var levelTitle = c.mode === 'campaign' && c.nextLevel <= 5 && HI.LEVELS && HI.LEVELS[c.nextLevel - 1] ? HI.LEVELS[c.nextLevel - 1].title : (c.mode === 'custom' ? 'Custom Investigation' : 'Code Blue Countdown');
    return {
      mode: c.mode, modeName: modeName, nextLevel: c.nextLevel, levelTitle: levelTitle,
      inProgress: !!r, timeLeft: r ? r.timeLeft : null, tasksDone: r ? r.tasks.filter(function (t) { return t && !t.dynamic; }).filter(function (t) { return r.taskState[t.id] === 'done'; }).length : 0,
      tasksTotal: r ? r.baseTaskCount : 0, clues: r ? (r.clues || []).length : (c.evidence || []).length
    };
  };

  Game.resumeActive = function () {
    var p = profile();
    if (!p || !p.activeCampaign || !p.activeCampaign.campaign) return false;
    campaign = p.activeCampaign.campaign;
    if (p.activeCampaign.run && !p.activeCampaign.run.finished) {
      run = p.activeCampaign.run;
      if (!run.level || !run.tasks) return false;
      run.paused = false;
      // Guard against older snapshots.
      if (!run.sabotage) run.sabotage = { count: 0, max: 0, nextIn: Infinity, active: null, recovered: 0, expired: 0, history: [], pendingComplete: false };
      if (!run.stats) run.stats = {};
      if (!run.eliminated) run.eliminated = [];
      if (!run.taskHints) run.taskHints = {};
      if (!run.depthTries) run.depthTries = {};
      if (!run.choiceWrong) run.choiceWrong = {};
      if (!run.flags) run.flags = {};
      if (run.level.hasFinal == null) run.level.hasFinal = (run.tasks || []).some(function (t) { return t.kind === 'final'; });
      emit('run-resumed', { run: run, campaign: campaign });
      return true;
    }
    // Campaign is between levels.
    run = null;
    if (campaign.mode === 'campaign' && campaign.nextLevel <= 5) return Game.startLevel(campaign.nextLevel);
    return false;
  };
  Game.continueActive = function () { return Game.resumeActive(); };
  Game.abandonActive = function () {
    run = null; campaign = null;
    updateProfile(function (p) { p.activeCampaign = null; });
    saveStore();
    emit('campaign-abandoned', {});
    return true;
  };

  // ----------------------------------------------------------- text / clues
  Game.fill = function (text, c) {
    c = c || C();
    if (!c) return String(text == null ? '' : text);
    var T = c.target, D = c.decoys, CE = HI.CaseEngine;
    var otherVent = T.ventricle === 'LV' ? 'RV' : 'LV';
    var map = {
      REGION: T.region, DECOY: D.regionA, REGION_DECOY: D.regionA,
      DEPTH: CE.depthShort[T.depth], DEPTH_NAME: CE.depthName[T.depth], DEPTH_DECOY: CE.depthShort[D.depthA], DEPTH_DECOY_NAME: CE.depthName[D.depthA],
      SIZE: T.size, SIZE_DECOY: D.sizeA,
      VENTRICLE: T.ventricle, VENTRICLE_NAME: CE.ventName[T.ventricle], OTHER_VENTRICLE_NAME: CE.ventName[otherVent],
      AREA: String(T.areaCm2), CASE_CODE: c.caseCode || ''
    };
    return String(text == null ? '' : text).replace(/\{([A-Z_]+)\}/g, function (m, k) { return map[k] != null ? map[k] : m; });
  };
  Game.roomName = roomName;

  function findClue(id) { return run ? run.clues.filter(function (c) { return c.id === id; })[0] || null : null; }
  Game.getClues = function () { return run ? run.clues : []; };
  Game.getClue = function (id) { return findClue(id); };
  Game.hasClue = function (id) { return !!findClue(id); };

  function syncEvidence() {
    if (campaign && run) campaign.evidence = clone(run.clues || []);
  }

  function addClue(key, opts) {
    if (!run || !C()) return null;
    opts = opts || {};
    var clue = null, c = C();
    if (key && typeof key === 'object') {
      clue = clone(key);
    } else if (key === 'false_report') {
      clue = HI.CaseEngine.falseReportClue(c, opts);
    } else {
      clue = HI.CaseEngine.generateClue(c, key, opts);
    }
    if (!clue) return null;
    clue.id = clue.id || ('clue_' + run.clues.length);
    if (findClue(clue.id)) return null;
    clue.mark = clue.mark || '';
    clue.related = clue.related || [];
    clue.supports = clue.supports || {};
    clue.addedAt = Date.now();
    if (clue.category == null) clue.category = 'anatomy';
    run.clues.push(clue);
    run.stats.cluesAdded = (run.stats.cluesAdded || 0) + 1;
    syncEvidence();
    updateProfile(function (p) { p.stats.cluesCollected = (p.stats.cluesCollected || 0) + 1; });
    emit('clue', { clue: clue });
    return clue;
  }
  Game.addClue = addClue;

  function debunkFalseReport() {
    if (!run || !C()) return null;
    var cl = findClue('false_report');
    if (!cl || !cl.isFalse || cl.debunked) return null;
    HI.CaseEngine.debunkFalseReport(cl, C());
    cl.debunkedAt = Date.now();
    syncEvidence();
    emit('clue-debunked', { clue: cl });
    return cl;
  }
  Game.debunkFalseReport = debunkFalseReport;

  function addAuditEvidence(level) {
    if (!C()) return [];
    var c = C(), added = [];
    var levels = level >= 5 ? [1, 2, 3, 4, 5] : [level];
    levels.forEach(function (lv) {
      var a = c.audit[lv]; if (!a) return;
      [ 'audit_strong_' + lv, 'audit_weak_' + lv, 'statement_' + a.suspectId, 'statement_' + a.innocentId,
        'contradiction_' + a.suspectId, 'alibi_' + a.innocentId ].forEach(function (k) {
        var cl = addClue(k); if (cl) added.push(cl);
      });
    });
    if (level >= 5) {
      c.castIds.forEach(function (id) {
        var cl = addClue('statement_' + id); if (cl) added.push(cl);
        if (c.imposters.indexOf(id) >= 0) { cl = addClue('contradiction_' + id); if (cl) added.push(cl); }
        else { cl = addClue('alibi_' + id); if (cl) added.push(cl); }
      });
    }
    if (level >= 2) {
      var d = debunkFalseReport();
      if (d) added.push(d);
    }
    return added;
  }

  // --------------------------------------------------------- task scaffolding
  Game.getTasks = function () { return run ? run.tasks : []; };
  Game.getTask = function (id) {
    if (!run) return null;
    for (var i = 0; i < run.tasks.length; i++) if (run.tasks[i].id === id) return run.tasks[i];
    return null;
  };
  Game.isDone = function (id) { return !!(run && run.taskState[id] === 'done'); };
  Game.taskClueText = function (task, field) { return Game.fill(task[field], C()); };
  Game.choiceOptions = function (task) {
    return (task.options || []).map(function (o) { return Game.fill(o, C()); });
  };

  Game.missingRequirements = function (task) {
    if (!task) return [];
    return (task.requires || []).filter(function (id) { return !Game.isDone(id); }).map(function (id) {
      var t = Game.getTask(id); return { id: id, title: t ? t.title : id };
    });
  };

  // Is this (non-dynamic) task currently blocked by an active sabotage effect?
  Game.isTaskBlocked = function (task) {
    if (!run || !task || task.dynamic) return false;
    var s = run.sabotage && run.sabotage.active;
    if (!s) return false;
    if (s.type === 'false_report') return false;
    return task.room === s.targetRoom;
  };
  Game.roomLocked = function (roomId) {
    if (!run) return false;
    var s = run.sabotage.active;
    return !!(s && s.type === 'lockdown' && s.targetRoom === roomId && roomId !== 'corridor');
  };
  Game.activeSabotage = function () { return run && run.sabotage ? run.sabotage.active : null; };

  // Returns {task, status, missing} where status is available|locked|blocked|done.
  Game.taskAt = function (roomId, objKey) {
    if (!run) return null;
    var tasks = run.tasks.filter(function (t) { return t.room === roomId && t.obj === objKey; });
    if (!tasks.length) return null;
    // Undone dynamic recovery tasks win; then available tasks; then done/locked info.
    var undone = tasks.filter(function (t) { return run.taskState[t.id] !== 'done'; });
    if (undone.length) {
      var dyn = undone.filter(function (t) { return t.dynamic; })[0];
      if (dyn) return { task: dyn, status: 'available', missing: [] };
      var open = undone.filter(function (t) { return Game.missingRequirements(t).length === 0; })[0] || undone[0];
      if (Game.isTaskBlocked(open)) return { task: open, status: 'blocked', missing: [], reason: Game.blockedReason() };
      var miss = Game.missingRequirements(open);
      if (miss.length) return { task: open, status: 'locked', missing: miss };
      return { task: open, status: 'available', missing: [] };
    }
    return { task: tasks[tasks.length - 1], status: 'done', missing: [] };
  };
  Game.blockedReason = function () {
    var s = run && run.sabotage.active;
    if (!s) return '';
    if (s.type === 'lockdown') return s.targetRoom + ' is under lockdown.';
    if (s.type === 'signal') return 'Signal distortion is corrupting evidence in the ' + roomName(s.targetRoom) + '.';
    if (s.type === 'interference') return 'Evidence interference is blocking the ' + roomName(s.targetRoom) + '.';
    return 'The system is compromised.';
  };

  // Which tasks exist in a room (for map / progress).
  Game.tasksInRoom = function (roomId) {
    if (!run) return [];
    return run.tasks.filter(function (t) { return t.room === roomId; }).map(function (t) {
      return { task: t, done: run.taskState[t.id] === 'done', available: Game.missingRequirements(t).length === 0, blocked: Game.isTaskBlocked(t), dynamic: !!t.dynamic };
    });
  };

  Game.enterRoom = function (roomId) {
    if (!run) return;
    run.currentRoom = roomId;
    emit('room-enter', { room: roomId });
  };

  // ----------------------------------------------------------- scoring / XP
  function addPoints(points) {
    points = Math.round(points || 0);
    if (!run || !points) return;
    run.score += points;
    run.xpGained += points;
    if (HI.Store && HI.Store.addScore) HI.Store.addScore(points);
  }
  function award(id) {
    if (!run || !HI.Store || !HI.Store.award) return false;
    var fresh = HI.Store.award(id);
    if (!fresh) return false;
    var a = (HI.ACH_BY_ID && HI.ACH_BY_ID[id]) || null;
    var bonus = 40;
    if (a && a.reward && a.reward.indexOf('XP') >= 0) bonus = parseInt(a.reward.replace(/[^0-9]/g, ''), 10) || 40;
    run.achievements.push(id);
    run.xpGained += bonus;
    emit('achievement', { id: id, def: a, bonus: bonus });
    return true;
  }
  Game.award = award;
  Game.addPoints = addPoints;

  function taskTitle(id) { var t = Game.getTask(id); return t ? t.title : id; }

  // --------------------------------------------------------- wake / tick
  Game.tick = function (dt) {
    if (!run || run.finished || run.paused) return;
    dt = Math.min(Math.max(+dt || 0, 0), 1.0);
    if (dt <= 0) return;
    run.timeLeft = Math.max(0, run.timeLeft - dt);
    if (run.timeLeft <= 0) { finishLevel('timeout'); return; }
    if (run.meetingCooldown > 0) run.meetingCooldown = Math.max(0, run.meetingCooldown - dt);

    var sab = run.sabotage;
    if (sab.active) {
      sab.active.remaining = Math.max(0, sab.active.remaining - dt);
      if (sab.active.remaining <= 0) {
        var ended = sab.active;
        sab.expired++;
        clearSabotage('expired');
        emit('sabotage-expired', { active: ended });
        checkCompletion();
      }
    } else if (sab.max > 0 && sab.count < sab.max) {
      if (!isFinite(sab.nextIn)) sab.nextIn = sab.firstDelay;
      sab.nextIn = Math.max(0, sab.nextIn - dt);
      if (sab.nextIn <= 0) {
        var started = startSabotage();
        if (!started) sab.nextIn = sab.interval;
      }
    }
    _saveClock += dt;
    if (_saveClock >= SAVE_EVERY) { _saveClock = 0; Game.saveNow(); }
  };

  // --------------------------------------------------------------- sabotage
  function sabotageSpec(type, targetRoom, stage) {
    var shortName = roomInfo(targetRoom).short;
    var base = {
      signal: {
        title: 'Signal distortion · ' + shortName, icon: '∿', duration: 38, points: 85,
        context: 'An injected waveform is corrupting every monitor in the ' + roomInfo(targetRoom).name + '. Access the corridor panel for ' + shortName + ', isolate the interference and restore the original data before the sabotage window closes.',
        options: [
          'Overwrite the stored recordings with the distorted trace so the display matches.',
          'Isolate the injected interference pattern, keep the original data and restore the ' + shortName + ' channel.',
          'Delete the ' + shortName + ' evidence so nobody can be misled by it.',
          'Wait for the distortion to become a real clinical finding before acting.'
        ],
        hint: 'Sabotage is temporary interference — never delete or overwrite primary evidence.',
        explain: 'The injected interference is isolated, the original ' + shortName + ' data is restored, and the corridor access trail is preserved for the notebook.'
      },
      interference: {
        title: 'Evidence interference · ' + shortName, icon: '▤', duration: 36, points: 85,
        context: 'Stored values in the ' + roomInfo(targetRoom).name + ' are being overwritten with plausible-looking noise. Use the corridor panel for ' + shortName + ' to separate the injected noise from the primary evidence.',
        options: [
          'Trust the corrupted values and submit them as evidence.',
          'Separate the injected noise from the primary evidence, preserve the originals and restore the ' + shortName + ' channel.',
          'Delete the original files because they might be contaminated too.',
          'Replace every value with zero and continue.'
        ],
        hint: 'The original evidence is still intact underneath the noise. Preserve it and strip the interference.',
        explain: 'The injected noise is stripped away, the original ' + shortName + ' evidence is intact, and the access trail reveals who touched the system.'
      },
      lockdown: {
        title: 'Lockdown · ' + shortName, icon: '🔒', duration: 32, points: 85,
        context: 'The door to the ' + roomInfo(targetRoom).name + ' has been electronically locked. Release the temporary lock from the corridor panel without destroying the audit log.',
        options: [
          'Force the door open and ignore the access panel.',
          'Release the temporary electronic lock from the corridor panel and preserve its audit log.',
          'Cycle the entire hospital power grid.',
          'Abandon the ' + shortName + ' investigation permanently.'
        ],
        hint: 'The lockout is temporary and electronic. The access panel is the safe way to release it.',
        explain: 'The electronic lock is released, the door to the ' + shortName + ' opens again, and the lockout audit record is kept in your notebook.'
      },
      false_report: {
        title: 'Planted false report', icon: '⚠', duration: 42, points: 90,
        context: 'An unsigned addendum with a confident but unverified claim has appeared in your notebook. Cross-check it against the primary evidence from the corridor panel and expose the mismatch.',
        options: [
          'Accept the unsigned addendum as verified.',
          'Cross-check the addendum against primary data, mark it debunked and preserve the valid evidence.',
          'Delete every laboratory record so the addendum cannot mislead anyone.',
          'Ignore all tissue evidence permanently.'
        ],
        hint: 'An unsigned addendum that conflicts with primary data is planted until proven otherwise. Debunk it, do not delete real evidence.',
        explain: 'The planted addendum is debunked and removed from your working conclusions. The primary evidence remains intact, and the cross-check logs an access trail.'
      }
    };
    var spec = base[type]; if (!spec) return null;
    spec.type = type; spec.targetRoom = targetRoom; spec.stage = stage;
    return spec;
  }

  function chooseRecoveryStage() {
    for (var l = 1; l <= 5; l++) if (!findClue('audit_strong_' + l)) return l;
    return (run.sabotage.count % 5) + 1;
  }

  function startSabotage(forcedType, forcedRoom) {
    if (!run || !C() || !run.level || run.level.sabotageEnabled === false) return null;
    var sab = run.sabotage, c = C();
    if (run.finished) return null;
    if (sab.max <= 0 || sab.count >= sab.max || sab.active) return null;
    var todo = run.tasks.filter(function (t) { return !t.dynamic && run.taskState[t.id] !== 'done' && t.kind !== 'final'; });
    var todoRooms = uniq(todo.filter(function (t) { return t.room !== 'corridor'; }).map(function (t) { return t.room; }));
    var types = [];
    if (todoRooms.length) {
      types.push('signal', 'interference');
      if (todoRooms.filter(function (r) { return r !== run.currentRoom; }).length) types.push('lockdown');
    }
    if (!findClue('false_report') && queue().length > 1) types.push('false_report');
    if (forcedType) {
      if (types.indexOf(forcedType) < 0) {
        if (forcedType === 'false_report' && !findClue('false_report')) types.push('false_report');
        else if (forcedType !== 'false_report' && todoRooms.length) types.push(forcedType);
      }
      types = [forcedType];
    }
    if (!types.length) return null;
    var type = forcedType || pick(types);
    var targetRoom = forcedRoom;
    if (!targetRoom) {
      if (type === 'false_report') {
        targetRoom = todoRooms.indexOf('lab') >= 0 ? 'lab' : (queue().filter(function (r) { return r !== 'corridor'; })[0] || 'lab');
      } else if (type === 'lockdown') {
        var lockPool = todoRooms.filter(function (r) { return r !== run.currentRoom; });
        targetRoom = pick(lockPool.length ? lockPool : todoRooms);
      } else {
        // Prefer a room different from where the player currently stands, when possible.
        var other = todoRooms.filter(function (r) { return r !== run.currentRoom; });
        targetRoom = pick(other.length ? other : todoRooms);
      }
    }
    if (type === 'false_report') {
      if (findClue('false_report')) return null;
      var fc = addClue('false_report');
      if (!fc) return null;
    }
    var stage = chooseRecoveryStage();
    var spec = sabotageSpec(type, targetRoom, stage);
    if (!spec) return null;
    var count = sab.count + 1;
    sab.count = count;
    var recId = 'sab_rec_' + count;
    var roomShort = roomInfo(targetRoom).short;
    var clueKey = 'audit_strong_' + stage;
    // Door keys exist for every room in the corridor renderer; make sure the room is accessible.
    var task = {
      id: recId, title: spec.title, room: 'corridor', obj: 'door_' + targetRoom, kind: 'choice', dynamic: true, sabotageType: type,
      icon: spec.icon, heading: 'SABOTAGE RECOVERY · ' + spec.title, context: spec.context,
      options: spec.options.slice(), answer: 1, hint: spec.hint, explain: spec.explain, clues: [clueKey], points: spec.points,
      recovery: { type: type, targetRoom: targetRoom, stage: stage }
    };
    run.tasks.push(task);
    run.taskState[recId] = 'todo';
    var blockedTaskIds = [];
    if (type !== 'false_report') {
      todo.forEach(function (t) { if (t.room === targetRoom) blockedTaskIds.push(t.id); });
    }
    var active = {
      id: 'sab_' + count, count: count, type: type, targetRoom: targetRoom, targetRoomName: roomInfo(targetRoom).name,
      title: spec.title, icon: spec.icon, context: spec.context, doorObj: 'door_' + targetRoom,
      remaining: spec.duration, total: spec.duration, recoveryTaskId: recId, stage: stage, blockedTaskIds: blockedTaskIds,
      startedAt: Date.now()
    };
    sab.active = active;
    emit('sabotage', { active: active, task: task });
    return active;
  }

  function clearSabotage(reason) {
    if (!run || !run.sabotage || !run.sabotage.active) return null;
    var sab = run.sabotage, ended = sab.active;
    ended.remaining = Math.max(0, ended.remaining);
    sab.history.push({ type: ended.type, targetRoom: ended.targetRoom, count: ended.count, outcome: reason, at: Date.now() });
    sab.active = null;
    sab.nextIn = sab.interval;
    emit('sabotage-ended', { active: ended, reason: reason });
    return ended;
  }
  Game.startSabotage = function (type, room) { return startSabotage(type || null, room || null); };
  Game.clearSabotage = function (reason) { var e = clearSabotage(reason || 'cleared'); return e; };

  // ------------------------------------------------------ task completion
  function isBaseDone() {
    if (!run) return false;
    var base = run.tasks.filter(function (t) { return !t.dynamic; });
    if (!base.length) return false;
    for (var i = 0; i < base.length; i++) if (run.taskState[base[i].id] !== 'done') return false;
    return true;
  }

  function completeTask(taskId, opts) {
    opts = opts || {};
    if (!run) return null;
    var task = Game.getTask(taskId);
    if (!task) return null;
    if (run.taskState[taskId] === 'done') return { task: task, alreadyDone: true, clues: [] };
    run.taskState[taskId] = 'done';
    run.stats.tasksDone = (run.stats.tasksDone || 0) + 1;
    var added = [];
    (task.clues || []).forEach(function (k) { var cl = addClue(k); if (cl) added.push(cl); });
    (opts.extraClues || []).forEach(function (k) { var cl = addClue(k); if (cl) added.push(cl); });
    if (task.kind === 'audit') {
      addAuditEvidence(task.auditLevel || 1).forEach(function (cl) { added.push(cl); });
    }
    var recovered = null;
    var points = opts.points != null ? opts.points : (task.points != null ? task.points : (TASK_POINTS[task.kind] || 0));
    if (task.dynamic) {
      var sab = run.sabotage;
      if (sab.active && sab.active.type === 'false_report') { var d = debunkFalseReport(); if (d) added.push(d); }
      var ended = clearSabotage('recovered');
      if (ended) {
        recovered = ended;
        run.stats.sabotageRecovered = (run.stats.sabotageRecovered || 0) + 1;
        updateProfile(function (p) { p.stats.sabotageRecovered = (p.stats.sabotageRecovered || 0) + 1; });
        award('sabotage_recoverer');
      }
    }
    if (points) addPoints(points);
    emit('task-complete', { task: task, clues: added, points: points, recovered: recovered });
    saveNowDebounced();
    checkCompletion();
    return { task: task, clues: added, points: points, recovered: recovered };
  }
  var _saveSoon = null;
  function saveNowDebounced() {
    if (_saveSoon) return;
    _saveSoon = setTimeout(function () { _saveSoon = null; if (run && !run.finished) Game.saveNow(); }, 120);
  }

  function checkCompletion() {
    if (!run || run.finished) return;
    var def = run.level;
    if (def.survival) return;                  // survival ends on a successful reconstruction
    if (def.hasFinal) return;                  // final-verdict levels end when the report is filed
    if (!isBaseDone()) return;
    if (run.sabotage && run.sabotage.active) {
      run.sabotage.pendingComplete = true;
      emit('completion-blocked', { active: run.sabotage.active });
      return;
    }
    finishLevel('complete');
  }
  Game.checkCompletion = checkCompletion;
  // Public wrapper for non-quiz task kinds (brief, audit, anatomy).
  Game.completeTask = function (taskId, opts) {
    if (!run) return { ok: false, message: 'No active investigation.' };
    var task = Game.getTask(taskId);
    if (!task) return { ok: false, message: 'Task not found.' };
    if (run.taskState[taskId] === 'done') return { ok: false, alreadyDone: true, message: 'Already completed.' };
    if (['brief', 'audit', 'anatomy'].indexOf(task.kind) < 0) return { ok: false, message: 'This task needs its own analysis interface.' };
    if (Game.isTaskBlocked(task)) return { ok: false, blocked: true, message: Game.blockedReason() };
    var missing = Game.missingRequirements(task);
    if (missing.length) return { ok: false, missing: missing, message: 'Complete the required tasks first: ' + missing.map(function (m) { return m.title; }).join(', ') };
    var res = completeTask(taskId, opts || {});
    res = res || { task: task, clues: [], points: 0, recovered: null };
    res.ok = true;
    return res;
  };

  // ------------------------------------------------------------ choice tasks
  Game.submitChoice = function (taskId, index) {
    if (!run) return { ok: false, message: 'No active investigation.' };
    var task = Game.getTask(taskId);
    if (!task || task.kind !== 'choice') return { ok: false, message: 'This is not a choice task.' };
    if (run.taskState[taskId] === 'done') return { ok: false, message: 'Already completed.', alreadyDone: true };
    if (Game.missingRequirements(task).length) return { ok: false, message: 'Prerequisite tasks are not complete.' };
    if (Game.isTaskBlocked(task)) return { ok: false, message: Game.blockedReason(), blocked: true };
    index = +index;
    if (!(index >= 0 && index < (task.options || []).length)) return { ok: false, message: 'Select an option first.' };
    if (index === task.answer) {
      run.stats.correctChoices = (run.stats.correctChoices || 0) + 1;
      var res = completeTask(taskId);
      emit('choice-correct', { task: task, index: index });
      return { ok: true, explain: Game.fill(task.explain || '', C()), clues: res ? res.clues : [], recovered: res ? res.recovered : null, points: res ? res.points : 0 };
    }
    run.stats.wrongChoices = (run.stats.wrongChoices || 0) + 1;
    run.choiceWrong[taskId] = (run.choiceWrong[taskId] || 0) + 1;
    updateProfile(function (p) { p.stats.wrongAnswers = (p.stats.wrongAnswers || 0) + 1; });
    emit('choice-wrong', { task: task, index: index });
    saveNowDebounced();
    return { ok: false, message: 'That interpretation is not supported by the evidence. Read the hint and try again.', hint: Game.fill(task.hint || '', C()) };
  };

  // ------------------------------------------------------------- math tasks
  Game.getMathQuestion = function (taskId) {
    if (!run) return null;
    var task = Game.getTask(taskId);
    if (!task) return null;
    var qid = run.mathPicks[taskId];
    if (qid && HI.QBANK.byId[qid]) return HI.QBANK.byId[qid];
    var poolKey = task.qpool || 'final';
    var pool = (HI.QBANK.pools[poolKey] || []).slice();
    if (!pool.length) pool = ['D1', 'I1'];
    var used = {};
    Object.keys(run.mathPicks).forEach(function (k) { if (k !== taskId) used[run.mathPicks[k]] = 1; });
    var unused = pool.filter(function (id) { return !used[id]; });
    qid = pick(unused.length ? unused : pool);
    run.mathPicks[taskId] = qid;
    run.mathState[taskId] = { attempts: 0, hintUsed: false, solutionUsed: false, firstTry: true, solved: false };
    saveNowDebounced();
    return HI.QBANK.byId[qid];
  };
  Game.getMathState = function (taskId) {
    if (!run) return null;
    if (!run.mathState[taskId]) run.mathState[taskId] = { attempts: 0, hintUsed: false, solutionUsed: false, firstTry: true, solved: false };
    return run.mathState[taskId];
  };
  Game.markMathHint = function (taskId, viaSolution) {
    if (!run) return;
    var st = Game.getMathState(taskId);
    if (viaSolution) st.solutionUsed = true;
    if (!st.hintUsed) {
      st.hintUsed = true;
      run.stats.hintsUsed = (run.stats.hintsUsed || 0) + 1;
      updateProfile(function (p) { p.stats.hintsUsed = (p.stats.hintsUsed || 0) + 1; });
      saveNowDebounced();
    }
  };
  Game.submitMath = function (taskId, input) {
    if (!run) return { ok: false, message: 'No active investigation.' };
    var task = Game.getTask(taskId);
    if (!task || task.kind !== 'math') return { ok: false, message: 'This is not a mathematics task.' };
    if (run.taskState[taskId] === 'done') return { ok: false, message: 'Already solved.', alreadyDone: true };
    if (Game.isTaskBlocked(task)) return { ok: false, message: Game.blockedReason(), blocked: true };
    if (Game.missingRequirements(task).length) return { ok: false, message: 'Prerequisite tasks are not complete.' };
    var q = Game.getMathQuestion(taskId);
    if (!q) return { ok: false, message: 'No question available.' };
    var st = Game.getMathState(taskId);
    var res = HI.MathEngine.checkAnswer(q, input);
    if (!res.ok) {
      st.attempts++;
      st.firstTry = false;
      run.stats.mathWrong = (run.stats.mathWrong || 0) + 1;
      updateProfile(function (p) { p.stats.wrongAnswers = (p.stats.wrongAnswers || 0) + 1; });
      emit('math-wrong', { task: task, question: q, attempts: st.attempts });
      saveNowDebounced();
      return { ok: false, message: res.message, attempts: st.attempts, parseError: !!res.parseError };
    }
    st.solved = true;
    var base = q.difficulty === 'hard' ? 150 : 100;
    var penalty = Math.min(60, st.attempts * 20) + (st.hintUsed ? 25 : 0);
    var points = Math.max(30, base - penalty);
    run.stats.mathSolved = (run.stats.mathSolved || 0) + 1;
    addPoints(points);
    updateProfile(function (p) {
      p.stats.mathSolved = (p.stats.mathSolved || 0) + 1;
      p.stats.mathCorrect = (p.stats.mathCorrect || 0) + 1;
      if (!p.stats.mathByType) p.stats.mathByType = { diff: 0, integral: 0 };
      if (!p.stats.mathByDiff) p.stats.mathByDiff = { medium: 0, hard: 0 };
      p.stats.mathByType[q.type] = (p.stats.mathByType[q.type] || 0) + 1;
      p.stats.mathByDiff[q.difficulty] = (p.stats.mathByDiff[q.difficulty] || 0) + 1;
    });
    if (q.type === 'diff') award('first_derivative'); else award('first_integral');
    if (st.hintUsed) award('generous');
    if (task.introClue) addClue(task.introClue);
    emit('math-solved', { task: task, question: q, points: points, firstTry: st.firstTry });
    var cRes = completeTask(taskId);
    return {
      ok: true, question: q, points: points, attempts: st.attempts, firstTry: st.firstTry, hintUsed: st.hintUsed,
      unlockTitle: q.unlockTitle, unlockText: q.unlockText, clues: cRes ? cRes.clues : [], recovered: cRes ? cRes.recovered : null, totalPoints: (cRes ? cRes.points : 0) + points
    };
  };

  // ------------------------------------------------------ depth / anatomy
  Game.submitDepth = function (taskId, depthId) {
    if (!run || !C()) return { ok: false, message: 'No active investigation.' };
    var task = Game.getTask(taskId);
    if (!task || task.kind !== 'depth') return { ok: false, message: 'This is not a depth-selection task.' };
    if (run.taskState[taskId] === 'done') return { ok: false, message: 'Already completed.', alreadyDone: true };
    if (Game.isTaskBlocked(task)) return { ok: false, message: Game.blockedReason(), blocked: true };
    if (Game.missingRequirements(task).length) return { ok: false, message: 'Prerequisite tasks are not complete.' };
    if (['outer', 'mid', 'inner'].indexOf(depthId) < 0) return { ok: false, message: 'Select a myocardial layer.' };
    run.depthTries[taskId] = (run.depthTries[taskId] || 0) + 1;
    if (depthId === C().target.depth) {
      run.stats.correctChoices = (run.stats.correctChoices || 0) + 1;
      addClue('depth_confirm');
      var res = completeTask(taskId, { extraClues: [] });
      return { ok: true, explain: 'The corrected activation timing and low-diffusivity volume are consistent only with the ' + HI.CaseEngine.depthName[depthId] + '. The depth model is logged in your notebook.', clues: res ? res.clues : [], recovered: res ? res.recovered : null };
    }
    run.stats.wrongChoices = (run.stats.wrongChoices || 0) + 1;
    updateProfile(function (p) { p.stats.wrongAnswers = (p.stats.wrongAnswers || 0) + 1; });
    emit('depth-wrong', { task: task, depthId: depthId });
    saveNowDebounced();
    return { ok: false, message: 'That layer does not fit both the activation timing and the simulated tissue volume. Re-examine the tissue evidence and the anatomical model.', tries: run.depthTries[taskId] };
  };

  // ------------------------------------------------------- reconstruction
  Game.submitReconstruction = function (taskId, guess) {
    if (!run || !C()) return { ok: false, message: 'No active investigation.' };
    var task = Game.getTask(taskId);
    if (!task || task.kind !== 'recon') return { ok: false, message: 'This is not a reconstruction task.' };
    if (run.taskState[taskId] === 'done') return { ok: false, message: 'Reconstruction already submitted.', alreadyDone: true };
    if (Game.isTaskBlocked(task)) return { ok: false, message: Game.blockedReason(), blocked: true };
    if (Game.missingRequirements(task).length) return { ok: false, message: 'Prerequisite tasks are not complete.' };
    guess = guess || {};
    if (['LV', 'RV'].indexOf(guess.ventricle) < 0) return { ok: false, message: 'Choose a ventricle.' };
    if (['Anterior', 'Posterior', 'Septal', 'Lateral'].indexOf(guess.region) < 0) return { ok: false, message: 'Choose an anatomical region.' };
    if (['outer', 'mid', 'inner'].indexOf(guess.depth) < 0) return { ok: false, message: 'Choose a depth layer.' };
    if (['small', 'medium', 'large'].indexOf(guess.size) < 0) return { ok: false, message: 'Choose a scar size category.' };
    var clean = { ventricle: guess.ventricle, region: guess.region, depth: guess.depth, size: guess.size };
    var score = HI.CaseEngine.scoreReconstruction(C(), clean);
    var prevAttempts = run.reconstruction ? (run.reconstruction.attempts || 1) : 0;
    var survival = !!(run.level && run.level.survival);
    var canRetry = survival && (task.canRetry !== false);
    if (survival) {
      if (!score.sufficient) {
        if (canRetry) {
          run.reconstructionRejected = { guess: clean, score: score, attempts: prevAttempts + 1 };
          run.reconAttempts = (run.reconAttempts || 0) + 1;
          emit('recon-rejected', { score: score, guess: clean });
          saveNowDebounced();
          return {
            ok: false, accepted: false, retry: true, score: score, attempts: run.reconAttempts,
            message: 'The model rejects the reconstruction as insufficiently accurate. The ventricle, region and depth must all be correct. Revise your choice — the clock is still running.'
          };
        }
      }
    }
    run.reconstruction = { guess: clean, score: score, attempts: prevAttempts + 1, submittedAt: Date.now() };
    run.flags.exactRecon = !!score.perfect;
    run.stats.correctChoices = (run.stats.correctChoices || 0) + 1;
    var res = completeTask(taskId, { points: 120 });
    if (survival) {
      finishLevel('survival');
      return { ok: true, accepted: true, score: score, finished: true, clues: res ? res.clues : [] };
    }
    return { ok: true, accepted: true, score: score, finalized: true, clues: res ? res.clues : [], recovered: res ? res.recovered : null };
  };

  // ------------------------------------------------------------- final report
  Game.aliveNpcIds = function () {
    if (!run || !C()) return [];
    var dead = {};
    run.eliminated.forEach(function (e) { dead[e.id] = 1; });
    return C().castIds.filter(function (id) { return !dead[id]; });
  };
  Game.isAlive = function (id) { return Game.aliveNpcIds().indexOf(id) >= 0; };
  Game.getEliminated = function (id) { return run ? run.eliminated.filter(function (e) { return e.id === id; })[0] || null : null; };

  Game.submitFinal = function (selection, confidence) {
    if (!run || !C()) return { ok: false, message: 'No active investigation.' };
    var task = null;
    run.tasks.forEach(function (t) { if (t.kind === 'final' && !task) task = t; });
    if (!task) return { ok: false, message: 'No final report task in this case.' };
    if (run.taskState[task.id] === 'done') return { ok: false, message: 'Report already filed.' };
    if (Game.isTaskBlocked(task)) return { ok: false, message: Game.blockedReason(), blocked: true };
    var missing = Game.missingRequirements(task);
    if (missing.length) return { ok: false, message: 'Complete the required tasks first: ' + missing.map(function (m) { return m.title; }).join(', ') };
    var alive = Game.aliveNpcIds();
    var ids = [];
    (selection || []).forEach(function (id) { if (alive.indexOf(id) >= 0 && ids.indexOf(id) < 0) ids.push(id); });
    var conf = clamp(parseInt(confidence, 10) || 50, 0, 100);
    run.finalSelection = { ids: ids, confidence: conf, filedAt: Date.now() };
    // Mark the final task complete without triggering auto-completion.
    run.taskState[task.id] = 'done';
    run.stats.tasksDone = (run.stats.tasksDone || 0) + 1;
    emit('task-complete', { task: task, clues: [], points: 0, recovered: null });
    finishLevel('final');
    return { ok: true, result: lastResult };
  };

  // ------------------------------------------------------- NPC interviews
  var FLAVOR = {
    confident: 'I have already told the night team everything relevant. Ask what you need, quickly.',
    quiet: 'Dr. Chen looks up from the chart and waits for a precise question.',
    warm: 'Nurse Nair gives you a tired but welcoming nod. "Long shift. What do you need to know?"',
    nervous: 'Nurse Brooks straightens his badge. "I... I was where I said I was. Check the logs if you like."',
    talkative: 'Amara leans forward. "Finally, someone asking real questions! The coffee here is a crime scene."',
    calm: 'Elias folds his hands. "Patterns are just numbers with better manners. Ask your question."',
    analytical: 'Kai gestures at the nearest trace. "Statements are noisy. Badge logs are cleaner."',
    ambitious: 'Sofia barely glances up from her screen. "Make it quick — the reconstruction queue is waiting."'
  };
  Game.interview = function (id) {
    if (!run || !C()) return { ok: false };
    if (!Game.isAlive(id)) return { ok: false, alive: false, message: 'This person has already been removed from the investigation.' };
    var c = C(), meta = c.castMeta[id] || HI.CHAR_BY_ID[id] || { id: id, name: id, short: id, profession: 'Staff' };
    var st = c.statements[id];
    var firstTime = !findClue('statement_' + id);
    var cl = addClue('statement_' + id);
    saveNowDebounced();
    return {
      ok: true, id: id, meta: meta, statement: st, firstTime: firstTime, clue: cl,
      flavor: FLAVOR[meta.personality] || 'They pause and answer carefully.'
    };
  };
  Game.getStatements = function () {
    if (!C()) return [];
    return C().castIds.map(function (id) { return { id: id, meta: C().castMeta[id] || HI.CHAR_BY_ID[id], statement: C().statements[id] }; });
  };

  // ------------------------------------------------------------- meetings
  var meeting = null;
  function aliveSet() { var o = {}; Game.aliveNpcIds().forEach(function (id) { o[id] = 1; }); return o; }
  Game.callMeeting = function () {
    if (!run || run.finished) return { ok: false, reason: 'No active investigation.' };
    if (run.playerEjected) return { ok: false, reason: 'You were removed from the floor and can no longer call meetings.' };
    if (run.sabotage && run.sabotage.active) return { ok: false, reason: 'Resolve the active sabotage before calling a meeting.' };
    if (run.meetingsLeft <= 0) return { ok: false, reason: 'No emergency meetings remain in this investigation.' };
    if (run.meetingCooldown > 0) return { ok: false, reason: 'Meeting cooldown: ' + Math.ceil(run.meetingCooldown) + 's remaining.' };
    if (run.level && run.level.survival) return { ok: false, reason: 'There is no time for meetings during a Code Blue countdown.' };
    run.meetingsLeft--;
    run.meetingsHeld++;
    run.meetingCooldown = 22;
    run.stats.meetings = (run.stats.meetings || 0) + 1;
    updateProfile(function (p) { p.stats.meetingsHeld = (p.stats.meetingsHeld || 0) + 1; });
    meeting = { calledAt: Date.now(), number: run.meetingsHeld };
    var c = C();
    var present = Game.aliveNpcIds().map(function (id) {
      var meta = c.castMeta[id] || HI.CHAR_BY_ID[id] || { id: id, short: id, name: id };
      return { id: id, meta: meta, statement: c.statements[id] };
    });
    emit('meeting-called', { number: run.meetingsHeld });
    saveNowDebounced();
    return { ok: true, number: run.meetingsHeld, meetingsLeft: run.meetingsLeft, present: present, playerEjected: run.playerEjected };
  };

  // Suspicion is derived ONLY from discovered, non-debunked clues.
  function suspicion(target) {
    var score = 0, reasons = [];
    if (!run || target === 'player' || target === 'skip') return { score: 0, reasons: reasons };
    run.clues.forEach(function (cl) {
      if (!cl || cl.isFalse || cl.debunked) return;
      var w = 0;
      if (cl.supportsSuspect === target) w += (cl.strength === 'strong' ? 4 : 2);
      if (cl.category === 'character' && cl.strength === 'strong' && cl.supportsSuspect === target) w += 1;
      if (cl.exoneratesSuspect === target) w -= 4;
      if (cl.explainsSuspect === target) w -= 1.5;
      if (w > 0) {
        score += w;
        if (reasons.indexOf(cl.title) < 0) reasons.push(cl.title);
      } else if (w < 0) score += w;
    });
    return { score: score, reasons: reasons };
  }
  Game.suspicion = suspicion;

  function aiVote(voterId) {
    var alive = Game.aliveNpcIds().filter(function (id) { return id !== voterId; });
    var scored = alive.map(function (id) { var s = suspicion(id); return { id: id, score: s.score, reasons: s.reasons }; });
    scored.sort(function (a, b) { return b.score - a.score; });
    if (scored.length && scored[0].score >= 2) {
      var top = scored.filter(function (x) { return x.score === scored[0].score; });
      var chosen = pick(top);
      return { target: chosen.id, reason: 'evidence', note: 'Cites: ' + chosen.reasons.slice(0, 2).join('; ') };
    }
    // Not enough evidence: most abstain, some make an uncertain guess. No hidden role data is used.
    if (Math.random() < 0.60) return { target: 'skip', reason: 'no_evidence', note: 'Not enough evidence to accuse.' };
    var pool = [];
    alive.forEach(function (id) { pool.push(id); });
    if (!run.playerEjected) { pool.push('player'); pool.push('player'); pool.push('player'); } // slight tendency to wonder about the newcomer
    if (!pool.length) return { target: 'skip', reason: 'no_evidence', note: 'No valid target.' };
    return { target: pick(pool), reason: 'uncertain', note: 'Uncertain — no clear evidence.' };
  }

  Game.finishMeeting = function (voteTargetId) {
    if (!run || run.finished) return { ok: false, message: 'No active investigation.' };
    if (!meeting) return { ok: false, message: 'No meeting is currently in session.' };
    if (run.playerEjected) return { ok: false, message: 'You were removed from the floor and cannot vote.' };
    var c = C(), alive = Game.aliveNpcIds();
    var playerVote = (voteTargetId === 'skip' || alive.indexOf(voteTargetId) >= 0) ? voteTargetId : 'skip';
    var votes = [{ voterId: 'player', target: playerVote, reason: 'your_vote', note: 'Your vote', isPlayer: true }];
    var present = alive.map(function (id) { return { id: id, meta: c.castMeta[id] || HI.CHAR_BY_ID[id] || { id: id, short: id } }; });
    present.forEach(function (p) {
      var av = aiVote(p.id);
      votes.push({ voterId: p.id, voterName: p.meta.short || p.meta.name || p.id, target: av.target, reason: av.reason, note: av.note });
    });
    var counts = { skip: 0 };
    votes.forEach(function (v) { counts[v.target] = (counts[v.target] || 0) + 1; });
    var max = 0, leaders = [];
    Object.keys(counts).forEach(function (k) {
      if (k === 'skip') return;
      if (counts[k] > max) { max = counts[k]; leaders = [k]; }
      else if (counts[k] === max) leaders.push(k);
    });
    if (counts.skip > max) { max = counts.skip; leaders = ['skip']; }
    else if (counts.skip === max && leaders.length >= 0 && max > 0) leaders.push('skip');
    var unique = leaders.length === 1 ? leaders[0] : null;
    var tied = !unique || unique === 'skip';
    var ejectedId = null, role = null, playerEjected = false;
    if (!tied && unique !== 'skip') {
      ejectedId = unique;
      var wasAlive = true;
      if (ejectedId === 'player') {
        role = 'investigator'; playerEjected = true;
        run.playerEjected = true;
        run.meetingsLeft = 0;
        run.eliminated.push({ id: 'player', role: 'investigator', voteCount: max, round: run.meetingsHeld, at: Date.now(), via: 'vote' });
        emit('player-ejected', { voteCount: max });
      } else {
        var isImp = c.imposters.indexOf(ejectedId) >= 0;
        role = isImp ? 'imposter' : 'innocent';
        var meta = c.castMeta[ejectedId] || HI.CHAR_BY_ID[ejectedId] || { id: ejectedId, short: ejectedId, name: ejectedId };
        run.eliminated.push({ id: ejectedId, role: role, voteCount: max, round: run.meetingsHeld, at: Date.now(), via: 'vote' });
        if (isImp) {
          addPoints(80);
          award('imposter_hunter');
          var caughtNow = c.imposters.filter(function (id) { return run.eliminated.some(function (e) { return e.id === id && e.role === 'imposter'; }); });
          if (caughtNow.length >= 2) award('multiple_imposters');
        } else {
          updateProfile(function (p) { p.stats.wrongAnswers = (p.stats.wrongAnswers || 0) + 1; });
        }
        emit('npc-eliminated', { id: ejectedId, role: role, voteCount: max });
      }
    }
    run.votesCast++;
    run.stats.votes = (run.stats.votes || 0) + 1;
    updateProfile(function (p) { p.stats.votesCast = (p.stats.votesCast || 0) + 1; });
    award('meeting_caller');
    meeting = null;
    run.meetingCooldown = Math.max(run.meetingCooldown, 18);
    var result = {
      ok: true, votes: votes, counts: counts, max: max, leaders: leaders, tied: tied, ejectedId: ejectedId,
      role: role, playerEjected: playerEjected, round: run.meetingsHeld, meetingNumber: run.meetingsHeld,
      votersPresent: present.length,
      ejectedName: ejectedId === 'player' ? 'You' : (ejectedId && (c.castMeta[ejectedId] || HI.CHAR_BY_ID[ejectedId] || {}).name) || null,
      remainingImpostersHidden: true
    };
    if (ejectedId && ejectedId !== 'player') {
      // The ejected character's identity is revealed; do not reveal how many remain.
      result.revealedRole = role;
    }
    saveNowDebounced();
    emit('meeting-result', result);
    return result;
  };

  // --------------------------------------------------------- results / finish
  function outcomeTitle(outcome) {
    return ({
      complete: 'Level Complete', full_victory: 'Full Victory', partial_victory: 'Partial Victory',
      imposters_win: 'Imposters Win', timeout: 'Time Expired', survival_win: 'Code Blue Stabilised'
    })[outcome] || 'Investigation Closed';
  }
  function prettyTarget(c) {
    var T = c.target, CE = HI.CaseEngine;
    return {
      ventricle: T.ventricle, ventricleName: CE.ventName[T.ventricle],
      region: T.region, depth: T.depth, depthName: CE.depthName[T.depth], depthShort: CE.depthShort[T.depth],
      size: T.size, sizeDetail: CE.sizeDetail[T.size], areaCm2: T.areaCm2,
      line: CE.ventName[T.ventricle] + ' · ' + T.region + ' region · ' + CE.depthName[T.depth] + ' · ' + CE.sizeDetail[T.size]
    };
  }
  function namesOf(c, ids) {
    return ids.map(function (id) { var m = c.castMeta[id] || HI.CHAR_BY_ID[id] || { short: id, name: id }; return m.short || m.name || id; }).join(', ');
  }
  function prelimReconDetail(r) {
    function hasAny(ids) { return r.clues.some(function (cl) { return ids.indexOf(cl.id) >= 0; }); }
    var bits = [];
    if (hasAny(['ecg_abnormal', 'ecg_compare', 'signal_original', 'display_anomaly'])) bits.push('electrical activation evidence recorded');
    if (hasAny(['lab_diffusivity', 'lab_integral', 'sample_id'])) bits.push('tissue profile narrowed');
    if (hasAny(['depth_confirm'])) bits.push('myocardial depth confirmed');
    if (hasAny(['recon_region'])) bits.push('reconstruction seed confirmed');
    if (!bits.length) return 'No reconstruction evidence logged yet.';
    return bits.join(' · ') + (hasAny(['recon_region']) ? ' · Final reconstruction is filed in Level 5.' : '');
  }

  function finishLevel(kind) {
    if (!run || run.finished) return null;
    var r = run, c = C(), mode = r.mode, def = r.level || {}, n = def.n || 0, CE = HI.CaseEngine;
    if (!c) return null;
    var hasFinal = mode === 'custom' || (mode === 'campaign' && n === 5);
    var isSurvival = mode === 'survival' || !!def.survival;
    var isPrelim = !hasFinal && !isSurvival;
    var recon = r.reconstruction && r.reconstruction.guess ? CE.scoreReconstruction(c, r.reconstruction.guess) : null;
    var reconSufficient = !!(recon && recon.sufficient);
    var reconPerfect = !!(recon && recon.perfect);
    var eliminatedImps = c.imposters.filter(function (id) { return r.eliminated.some(function (e) { return e.id === id && e.role === 'imposter'; }); });
    var selected = r.finalSelection ? r.finalSelection.ids.slice() : [];
    var selectedImps = hasFinal ? selected.filter(function (id) { return c.imposters.indexOf(id) >= 0; }) : [];
    var falseSelected = hasFinal ? selected.filter(function (id) { return c.imposters.indexOf(id) < 0; }) : [];
    var caughtIds = uniq(eliminatedImps.concat(selectedImps));
    var caughtCount = caughtIds.length;
    var missedImps = hasFinal ? c.imposters.filter(function (id) { return caughtIds.indexOf(id) < 0; }) : c.imposters.slice();
    var imposterSuccess = false;
    if (hasFinal && kind === 'final' && r.finalSelection) imposterSuccess = (missedImps.length === 0 && falseSelected.length === 0);

    var outcome;
    if (isSurvival) outcome = (kind === 'survival' && reconSufficient) ? 'survival_win' : 'timeout';
    else if (isPrelim) outcome = (kind === 'complete') ? 'complete' : 'timeout';
    else {
      if (kind === 'final' && r.finalSelection) {
        if (imposterSuccess && reconSufficient) outcome = 'full_victory';
        else if (imposterSuccess || reconSufficient) outcome = 'partial_victory';
        else outcome = 'imposters_win';
      } else outcome = 'timeout';
    }
    var completed = ['complete', 'full_victory', 'partial_victory', 'survival_win'].indexOf(outcome) >= 0;
    var victory = completed, partial = outcome === 'partial_victory';
    var bonus = outcome === 'full_victory' ? 300 : outcome === 'partial_victory' ? 150 : outcome === 'survival_win' ? 200 : outcome === 'complete' ? 150 : 0;
    if (bonus) addPoints(bonus);

    // ---- campaign progression
    var campaignLevelDone = false;
    if (mode === 'campaign' && campaign) {
      if (n < 5 && outcome === 'complete') {
        campaignLevelDone = true;
        if (campaign.completedLevels.indexOf(n) < 0) campaign.completedLevels.push(n);
        campaign.completedLevels.sort(function (a, b) { return a - b; });
        campaign.nextLevel = Math.min(5, Math.max(campaign.nextLevel || 1, n + 1));
      } else if (n === 5 && kind === 'final' && (outcome === 'full_victory' || outcome === 'partial_victory')) {
        campaignLevelDone = true;
        if (campaign.completedLevels.indexOf(5) < 0) campaign.completedLevels.push(5);
        campaign.completedLevels.sort(function (a, b) { return a - b; });
        campaign.nextLevel = 6;
        campaign.complete = true;
      } else {
        // Timeout or a failed final verdict: the level must be attempted again.
        campaign.nextLevel = n;
      }
    }
    var allFive = !!(campaign && campaign.completedLevels && [1, 2, 3, 4, 5].every(function (x) { return campaign.completedLevels.indexOf(x) >= 0; }));

    // ---- profile statistics
    updateProfile(function (p) {
      var s = p.stats;
      s.gamesPlayed = (s.gamesPlayed || 0) + 1;
      if (completed) s.completedInvestigations = (s.completedInvestigations || 0) + 1;
      if (outcome === 'full_victory') s.fullVictories = (s.fullVictories || 0) + 1;
      if (outcome === 'partial_victory') s.partialVictories = (s.partialVictories || 0) + 1;
      if (outcome === 'imposters_win') s.imposterVictories = (s.imposterVictories || 0) + 1;
      if (outcome === 'survival_win') s.survivalWins = (s.survivalWins || 0) + 1;
      s.imposterDetections = (s.imposterDetections || 0) + caughtCount;
      if (reconPerfect) s.perfectReconstructions = (s.perfectReconstructions || 0) + 1;
      if (campaignLevelDone) {
        if (!s.levelsCompleted) s.levelsCompleted = [];
        if (s.levelsCompleted.indexOf('level' + n) < 0) s.levelsCompleted.push('level' + n);
      }
    });

    // ---- achievements
    if (completed) award('first_investigation');
    if (reconPerfect) award('perfect_reconstruction');
    if (caughtCount >= 1) award('imposter_hunter');
    if (caughtCount >= 2) award('multiple_imposters');
    if (mode === 'campaign' && campaignLevelDone && n === 2) award('lab_detective');
    if (mode === 'campaign' && campaignLevelDone && n === 3) award('signal_analyst');
    if (mode === 'campaign' && allFive && outcome !== 'imposters_win' && outcome !== 'timeout') award('master_investigator');
    if (outcome === 'survival_win') award('survivor');

    // ---- objectives
    var imposterObjective, reconObjective;
    if (isPrelim) {
      imposterObjective = {
        id: 'imposters', name: 'Identify every imposter', required: false, success: false, status: 'pending',
        detail: 'The imposter verdict is filed in Level 5 — The Final Verdict. Access, statement and contradiction evidence carries forward in your notebook.'
      };
      var pct = 0, chan = [
        r.clues.some(function (cl) { return ['ecg_abnormal', 'ecg_compare', 'signal_original', 'display_anomaly'].indexOf(cl.id) >= 0; }),
        r.clues.some(function (cl) { return ['lab_diffusivity', 'lab_integral', 'sample_id'].indexOf(cl.id) >= 0; }),
        r.clues.some(function (cl) { return cl.id === 'depth_confirm'; }),
        r.clues.some(function (cl) { return cl.id === 'recon_region'; })
      ];
      chan.forEach(function (x) { if (x) pct += 25; });
      reconObjective = {
        id: 'reconstruction', name: 'Reconstruct the hidden scar', required: false, success: false, status: 'in_progress',
        percent: pct, sufficient: false, perfect: false, detail: prelimReconDetail(r)
      };
    } else {
      var impDetail;
      if (isSurvival) {
        impDetail = 'Survival Investigation is won by reconstructing the scar accurately before the clock expires. Imposter identities are revealed below for learning.';
      } else if (outcome === 'timeout' && !r.finalSelection) {
        impDetail = 'No final verdict was filed before the clock ran out.' + (caughtCount ? ' ' + caughtCount + ' of ' + c.imposters.length + ' imposter(s) had been identified.' : '');
      } else if (imposterSuccess) {
        impDetail = 'All ' + c.imposters.length + ' imposter(s) were caught' + (falseSelected.length ? '' : ' and nobody else was named in the final report.') +
          (eliminatedImps.length ? ' Removed by vote: ' + namesOf(c, eliminatedImps) + '.' : '') +
          (selectedImps.length ? ' Named in the final report: ' + namesOf(c, selectedImps) + '.' : '');
      } else {
        var parts = [];
        parts.push(caughtCount + ' of ' + c.imposters.length + ' imposter(s) caught.');
        if (missedImps.length) parts.push('Still at large: ' + namesOf(c, missedImps) + '.');
        if (falseSelected.length) parts.push('Innocent(s) wrongly named: ' + namesOf(c, falseSelected) + '.');
        impDetail = parts.join(' ');
      }
      imposterObjective = {
        id: 'imposters', name: 'Identify every imposter', required: !isSurvival, success: isSurvival ? null : imposterSuccess,
        status: isSurvival ? 'not_required' : (imposterSuccess ? 'success' : 'failed'),
        caught: caughtCount, total: c.imposters.length, detail: impDetail
      };
      var recDetail, recStatus;
      if (!recon) {
        recDetail = (isSurvival ? 'No valid reconstruction was locked before time expired.' : 'No reconstruction was submitted.');
        recStatus = 'not_submitted';
      } else {
        var missDims = [];
        if (!recon.hit.ventricle) missDims.push('ventricle');
        if (!recon.hit.region) missDims.push('region');
        if (!recon.hit.depth) missDims.push('depth');
        if (!recon.hit.size) missDims.push('size');
        recDetail = 'Accuracy ' + recon.percent + '%. ' + (recon.perfect
          ? 'Perfect reconstruction: ventricle, region, depth and size all correct.'
          : (recon.sufficient ? 'Sufficient: ventricle, region and depth are correct' + (missDims.length ? '; size is off.' : '.')
            : 'Insufficient: ' + missDims.join(', ') + ' incorrect. Sufficient requires the ventricle, region and depth.'));
        recStatus = reconSufficient ? ((kind === 'final' || kind === 'survival') ? 'success' : 'secured') : 'failed';
      }
      reconObjective = {
        id: 'reconstruction', name: 'Reconstruct the hidden scar', required: true, success: reconSufficient, status: recStatus,
        percent: recon ? recon.percent : 0, sufficient: reconSufficient, perfect: reconPerfect,
        hint: 'Accuracy weights — ventricle 25%, region 30%, depth 30%, size 15%. Sufficient requires ventricle + region + depth.',
        detail: recDetail
      };
    }

    var imposters = c.castIds.filter(function (id) { return c.imposters.indexOf(id) >= 0; }).map(function (id) {
      var ev = r.eliminated.filter(function (e) { return e.id === id && e.role === 'imposter'; })[0];
      var by = ev ? 'vote' : (isSurvival ? null : (selectedImps.indexOf(id) >= 0 ? 'final' : null));
      return {
        id: id, meta: c.castMeta[id] || HI.CHAR_BY_ID[id] || { id: id, short: id, name: id },
        caughtBy: by, eliminatedByVote: !!ev, atLarge: !by
      };
    });
    var innocentsEliminated = r.eliminated.filter(function (e) { return e.id !== 'player' && c.imposters.indexOf(e.id) < 0; }).map(function (e) {
      return { id: e.id, meta: c.castMeta[e.id] || HI.CHAR_BY_ID[e.id] || { id: e.id, short: e.id }, voteCount: e.voteCount, round: e.round };
    });

    // ---- human-readable summary lines
    var lines = [];
    var levelTitle = mode === 'campaign' ? ((HI.LEVELS[n - 1] && HI.LEVELS[n - 1].title) || ('Level ' + n)) : (def.title || 'Investigation');
    if (isPrelim) {
      lines.push('Tasks completed in this level: ' + r.tasks.filter(function (t) { return !t.dynamic; }).filter(function (t) { return r.taskState[t.id] === 'done'; }).length + ' / ' + r.baseTaskCount + '.');
      lines.push('Evidence now in your notebook: ' + r.clues.length + ' clue(s). Everything carries forward to the next level.');
      var nextN = mode === 'campaign' ? n + 1 : null;
      if (nextN && nextN <= 5 && HI.LEVELS[nextN - 1]) lines.push('Next: Level ' + nextN + ' — ' + HI.LEVELS[nextN - 1].title + '.');
    } else {
      if (recon) {
        lines.push('Ventricle: ' + (recon.hit.ventricle ? '✓' : '✗') + ' you chose ' + r.reconstruction.guess.ventricle + ' — actual ' + c.target.ventricle + ' (' + CE.ventName[c.target.ventricle] + ').');
        lines.push('Region: ' + (recon.hit.region ? '✓' : '✗') + ' you chose ' + r.reconstruction.guess.region + ' — actual ' + c.target.region + '.');
        lines.push('Depth: ' + (recon.hit.depth ? '✓' : '✗') + ' you chose ' + CE.depthShort[r.reconstruction.guess.depth] + ' — actual ' + CE.depthShort[c.target.depth] + '.');
        lines.push('Size: ' + (recon.hit.size ? '✓' : '✗') + ' you chose ' + r.reconstruction.guess.size + ' — actual ' + c.target.size + ' (' + CE.sizeDetail[c.target.size] + ').');
      }
      lines.push('Imposters (' + c.imposters.length + '): ' + imposters.map(function (im) {
        return (im.meta.short || im.meta.name) + ' — ' + (im.caughtBy === 'vote' ? 'caught by vote' : im.caughtBy === 'final' ? 'named in final report' : 'never caught');
      }).join(' · ') + '.');
      if (r.finalSelection) lines.push('Final report named: ' + (r.finalSelection.ids.length ? namesOf(c, r.finalSelection.ids) : 'nobody') + ' · confidence ' + r.finalSelection.confidence + '%.');
      if (innocentsEliminated.length) lines.push('Innocents removed by vote: ' + innocentsEliminated.map(function (x) { return x.meta.short || x.meta.name; }).join(', ') + '.');
      if (r.playerEjected) lines.push('You were removed from the floor by vote and continued as a remote analyst.');
      if (bonus) lines.push('Completion bonus: +' + bonus + ' points.');
    }

    var subtitle;
    if (outcome === 'full_victory') subtitle = 'Both objectives secured: every imposter was caught and the hidden scar was reconstructed with sufficient accuracy.';
    else if (outcome === 'partial_victory') subtitle = imposterSuccess
      ? 'You caught every imposter, but the reconstruction was not sufficient. Full victory needs both objectives.'
      : 'Your reconstruction was sufficient, but the imposter objective was not secured. Full victory needs both objectives.';
    else if (outcome === 'imposters_win') subtitle = 'Neither objective was secured. The imposters kept control of the investigation — study the evidence and try again.';
    else if (outcome === 'complete') subtitle = 'Level ' + n + ' is complete. Evidence, notebook notes and achievements carry forward.';
    else if (outcome === 'survival_win') subtitle = 'The hidden scar was reconstructed accurately before the Code Blue clock expired.';
    else if (isSurvival) subtitle = 'The clock reached zero before an accurate reconstruction was locked.';
    else subtitle = n === 5 ? 'The clock reached zero. The verdict was not filed in time — the level can be replayed.' : 'The clock reached zero before the investigation was finished. Try again.';

    var next = { campaign: false, canRetry: false, campaignComplete: !!(campaign && campaign.complete), nextLevel: null, nextTitle: null };
    if (mode === 'campaign' && campaign && !campaign.complete && campaign.nextLevel <= 5) {
      next.campaign = true;
      next.nextLevel = campaign.nextLevel;
      var nl = HI.LEVELS[campaign.nextLevel - 1];
      next.nextTitle = nl ? nl.title : null;
      next.canRetry = !campaignLevelDone;
    } else if (mode === 'campaign') {
      next.campaignComplete = !!(campaign && campaign.complete);
      next.canRetry = false;
    } else {
      next.canRetry = true;
    }

    var result = {
      outcome: outcome, kind: kind, title: outcomeTitle(outcome), subtitle: subtitle,
      victory: victory, partial: partial, defeat: !victory, completed: completed,
      mode: mode, modeName: mode === 'campaign' ? 'Single-Player Detective' : mode === 'custom' ? 'Custom Room' : 'Survival Investigation',
      levelTitle: levelTitle, levelN: mode === 'campaign' ? n : null,
      caseCode: c.caseCode, caseLabel: c.caseLabel,
      target: clone(c.target), targetPretty: prettyTarget(c),
      reconstruction: {
        exists: !!recon, guess: r.reconstruction ? clone(r.reconstruction.guess) : null,
        score: recon ? clone(recon) : null, percent: recon ? recon.percent : 0,
        sufficient: reconSufficient, perfect: reconPerfect
      },
      objectives: [imposterObjective, reconObjective],
      imposters: imposters, innocentsEliminated: innocentsEliminated, playerEjected: !!r.playerEjected,
      caughtCount: caughtCount, totalImposters: c.imposters.length,
      finalSelection: r.finalSelection ? clone(r.finalSelection) : null,
      wrongFinalAccusations: falseSelected.slice(),
      score: r.score, xpGained: r.xpGained, bonus: bonus,
      timeTotal: r.timeTotal, timeLeft: Math.round(r.timeLeft), timeUsed: Math.max(0, Math.round(r.timeTotal - r.timeLeft)),
      stats: clone(r.stats),
      achievements: r.achievements.map(function (id) { return clone(HI.ACH_BY_ID[id] || { id: id, name: id, icon: '★', desc: '' }); }),
      next: next,
      config: mode === 'campaign' ? null : clone(campaign ? campaign.opts : null),
      cluesCount: r.clues.length, lines: lines
    };

    // ---- finalize state
    if (campaign && mode === 'campaign') {
      campaign.totalScore = (campaign.totalScore || 0) + r.score;
      campaign.evidence = clone(r.clues || []);
      campaign.suspectMarks = clone(r.suspectMarks || {});
      campaign.suspectNotes = clone(r.suspectNotes || {});
    }
    r.finished = true; r.finishedAt = Date.now(); r.result = result; r.paused = true;
    lastResult = result;
    meeting = null;
    var keepCampaign = mode === 'campaign' && campaign && !campaign.complete && campaign.nextLevel <= 5;
    run = null;
    if (!keepCampaign) campaign = null;
    persistActive();
    emit('finish', { result: result });
    return result;
  }
  Game._finishLevel = finishLevel;

  // ------------------------------------------------------------- exports
  Game.Constants = { TASK_POINTS: TASK_POINTS, SAVE_EVERY: SAVE_EVERY };
  HI.Game = Game;
  if (typeof module !== 'undefined' && module.exports) module.exports = Game;
})(typeof window !== 'undefined' ? window : globalThis);
