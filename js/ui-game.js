/* HEART IMPOSTER - gameplay UI: tasks, math keypad, notebook, suspect board,
 * map, meetings, pause, tutorial and the Practice Lab.
 * Classic browser globals under window.HI; exposes HI.GameUI.
 */
(function (root) {
  'use strict';
  var HI = root.HI = root.HI || {};
  var UI = HI.UI;
  var Game = HI.Game;
  var doc = root.document;
  var GU = HI.GameUI = {};

  // ------------------------------------------------------------------ helpers
  function $(id) { return doc.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function fmtTime(sec) {
    sec = Math.max(0, Math.ceil(+sec || 0));
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function fmtInt(n) { return Math.round(+n || 0).toLocaleString('en-US'); }
  function fill(text) {
    return (Game && Game.fill && Game.getCase && Game.getCase()) ? Game.fill(String(text == null ? '' : text)) : String(text == null ? '' : text);
  }
  function safeFill(text) { return esc(fill(text)); }
  function fillHtml(text) { return fill(text); }
  function roomMeta(id) {
    return (HI.ROOMS && HI.ROOMS[id]) || { id: id, name: id || 'Room', short: id || 'Room', accent: '#3dd6ff', desc: '' };
  }
  function charMeta(id) {
    var c = (Game && Game.getCase) ? Game.getCase() : null;
    return (c && c.castMeta && c.castMeta[id]) || (HI.CHAR_BY_ID && HI.CHAR_BY_ID[id]) || { id: id, name: id, short: id, profession: 'Staff', job: '' };
  }
  function shortName(id) {
    var m = charMeta(id);
    return m.short || m.name || String(id || 'Unknown');
  }
  function avatarChar(id) {
    try { return HI.Avatars ? HI.Avatars.character(id) : ''; } catch (e) { return ''; }
  }
  function catInfo(id) {
    var list = HI.CLUE_CATEGORIES || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return { id: id || 'other', name: id || 'Other', color: '#8fb6d9' };
  }
  function play(name) { try { if (UI && UI.play) UI.play(name); } catch (e) {} }
  function toast(msg, type, ms) { try { if (UI && UI.toast) UI.toast(msg, type || 'info', ms); } catch (e) {} }
  function kindLabel(k) {
    return ({ brief: 'Observation', audit: 'Access Audit', anatomy: 'Anatomy', choice: 'ECG Interpretation', math: 'Mathematical Analysis', depth: 'Depth Layer', recon: 'Scar Reconstruction', final: 'Final Verdict' })[k] || 'Task';
  }
  function computeScoreLabel(topic, diff) {
    return (topic === 'diff' ? 'Differentiation' : 'Integration') + ' \u00b7 ' + (diff === 'hard' ? 'Hard' : 'Medium');
  }
  function baseProgress(run) {
    var done = 0, total = 0;
    if (!run) return { done: 0, total: 0 };
    (run.tasks || []).forEach(function (t) { if (!t.dynamic && t.kind !== 'final') { total++; if (run.taskState[t.id] === 'done') done++; } });
    return { done: done, total: total };
  }
  function addCleanup(entry, fn) {
    var prev = entry.opts.onClose;
    entry.opts.onClose = function (e) {
      try { fn(e); } catch (err) { try { console.warn('cleanup', err); } catch (x) {} }
      if (typeof prev === 'function') { try { prev(e); } catch (err2) { try { console.warn(err2); } catch (x2) {} } }
    };
  }
  function setFoot(entry, html) {
    entry.setFoot(html);
    bindEntryButtons(entry);
  }
  function bindEntryButtons(entry) {
    if (!entry || entry.closed) return;
    entry.modal.querySelectorAll('.js-close').forEach(function (b) {
      b.addEventListener('click', function () { play('click'); UI.closeModal(entry); });
    });
    entry.modal.querySelectorAll('.js-open-notebook').forEach(function (b) {
      b.addEventListener('click', function () {
        play('click');
        UI.closeModal(entry);
        if (UI.currentScreen() === 'game' && Game.getRun()) openNotebook();
      });
    });
    entry.modal.querySelectorAll('.js-open-board').forEach(function (b) {
      b.addEventListener('click', function () {
        play('click');
        UI.closeModal(entry);
        if (UI.currentScreen() === 'game' && Game.getRun()) openSuspectBoard();
      });
    });
  }
  var FOOT_CLOSE = '<button type="button" class="btn ghost js-close">Close</button>';
  function doneFoot() {
    return '<button type="button" class="btn ghost js-open-notebook">Open Notebook</button><button type="button" class="btn primary js-close">Continue</button>';
  }
  function feedbackHtml(type, title, bodyHtml) {
    return '<div class="task-feedback ' + esc(type) + '"><div class="tf-title">' + esc(title) + '</div>' + (bodyHtml || '') + '</div>';
  }
  function clueChips(clues) {
    if (!clues || !clues.length) return '';
    return '<div class="clue-found-list">' + clues.map(function (cl) {
      return '<div class="clue-found"><span class="cf-ico">i</span><span><b>' + esc(cl.title || cl.id || 'Clue') + '</b></span></div>';
    }).join('') + '</div>';
  }
  function resolveTaskClues(task, extra) {
    var out = [], seen = {};
    function add(c) { if (c && c.id && !seen[c.id]) { seen[c.id] = 1; out.push(c); } }
    (extra || []).forEach(add);
    if (task && task.introClue) add(Game.getClue(task.introClue));
    ((task && task.clues) || []).forEach(function (c) {
      if (!c) return;
      if (typeof c === 'object') add(Game.getClue(c.id) || c);
      else add(Game.getClue(c));
    });
    return out;
  }
  function renderBlocked(entry, task, baseBody) {
    var blocked = !!(Game.isTaskBlocked && Game.isTaskBlocked(task));
    var missing = (Game.missingRequirements && Game.missingRequirements(task)) || [];
    if (!blocked && !missing.length) return false;
    var why = blocked ? (Game.blockedReason ? Game.blockedReason() : 'This task is temporarily blocked by sabotage.') : ('Complete the required tasks first: ' + missing.map(function (m) { return m.title || m; }).join(', ') + '.');
    var tip = blocked ? '<br>Recover the sabotage from the Main Corridor access panel for the affected room. Evidence is never permanently destroyed.' : '';
    entry.setBody(baseBody + feedbackHtml('warn', blocked ? 'Temporarily blocked' : 'Prerequisite tasks incomplete', esc(why) + tip));
    setFoot(entry, FOOT_CLOSE);
    return true;
  }
  function mathStepsHtml(q) {
    if (!q || !q.steps || !q.steps.length) return '';
    return '<div class="math-steps">' + q.steps.map(function (s, i) {
      return '<div class="math-step"><b>' + (i + 1) + '. ' + esc(s.t || '') + '</b>' + esc(String(s.d || '').replace(/&nbsp;/g, '\u00a0')) + '</div>';
    }).join('') + '</div>';
  }
  function keypadKeys() {
    return [
      { t: '7', ins: '7' }, { t: '8', ins: '8' }, { t: '9', ins: '9' }, { t: 'x', ins: 'x', c: 'op' }, { t: '(', ins: '(', c: 'op' }, { t: ')', ins: ')', c: 'op' },
      { t: '4', ins: '4' }, { t: '5', ins: '5' }, { t: '6', ins: '6' }, { t: 'sin(', ins: 'sin(', c: 'fn' }, { t: 'cos(', ins: 'cos(', c: 'fn' }, { t: 'tan(', ins: 'tan(', c: 'fn' },
      { t: '1', ins: '1' }, { t: '2', ins: '2' }, { t: '3', ins: '3' }, { t: 'ln(', ins: 'ln(', c: 'fn' }, { t: 'e', ins: 'e', c: 'fn' }, { t: '&pi;', ins: 'pi', c: 'fn' },
      { t: '0', ins: '0' }, { t: '.', ins: '.' }, { t: '+', ins: '+', c: 'op' }, { t: '&minus;', ins: '-', c: 'op' }, { t: '&times;', ins: '*', c: 'op' }, { t: '&divide;', ins: '/', c: 'op' },
      { t: 'x&sup2;', ins: '^2', c: 'fn' }, { t: 'x&sup3;', ins: '^3', c: 'fn' }, { t: '&radic;(', ins: 'sqrt(', c: 'fn' }, { t: '^', ins: '^', c: 'op' }, { t: 'DEL', act: 'back', c: 'del' }, { t: 'Clear', act: 'clear', c: 'clr' }
    ];
  }
  function mathPadHtml() {
    var keys = keypadKeys();
    return '<div class="kp-grid">' + keys.map(function (k) {
      return '<button type="button" class="kp' + (k.c ? ' ' + k.c : '') + '"' + (k.act ? ' data-act="' + k.act + '"' : ' data-ins="' + esc(k.ins) + '"') + '>' + k.t + '</button>';
    }).join('') + '</div>';
  }
  // Binds keypad buttons inside scope to input; lockedFn() true disables input.
  function bindKeypad(scope, input, lockedFn, onChange) {
    if (!scope || !input) return;
    var saved = null;
    function readCaret() {
      try { if (doc.activeElement === input && typeof input.selectionStart === 'number') saved = input.selectionStart; } catch (e) {}
      if (saved == null) saved = (input.value || '').length;
      return saved;
    }
    function saveCaret() { try { if (typeof input.selectionStart === 'number') saved = input.selectionStart; } catch (e) {} }
    ['click', 'keyup', 'select', 'input'].forEach(function (ev) { input.addEventListener(ev, saveCaret); });
    input.addEventListener('blur', function () { saveCaret(); });
    function apply(fn) {
      if (lockedFn && lockedFn()) return;
      var val = input.value || '';
      var pos = readCaret();
      if (pos < 0) pos = 0; if (pos > val.length) pos = val.length;
      var res = fn(val, pos);
      input.value = res.val;
      saved = res.pos;
      try { input.setSelectionRange(Math.min(res.pos, res.val.length), Math.min(res.pos, res.val.length)); } catch (e) {}
      input.scrollLeft = input.scrollWidth;
      if (onChange) onChange(res.val);
    }
    scope.querySelectorAll('.kp').forEach(function (btn) {
      btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
      btn.addEventListener('click', function () {
        if (lockedFn && lockedFn()) return;
        play('click');
        var act = btn.getAttribute('data-act');
        var ins = btn.getAttribute('data-ins');
        if (act === 'clear') { apply(function () { return { val: '', pos: 0 }; }); return; }
        if (act === 'back') { apply(function (val, pos) { if (pos <= 0) return { val: val, pos: 0 }; return { val: val.slice(0, pos - 1) + val.slice(pos), pos: pos - 1 }; }); return; }
        if (ins != null) { apply(function (val, pos) { return { val: val.slice(0, pos) + ins + val.slice(pos), pos: pos + ins.length }; }); }
      });
    });
  }
  function setKpDisabled(scope, disabled) {
    if (!scope) return;
    scope.querySelectorAll('.kp').forEach(function (b) { b.disabled = !!disabled; });
  }
  // ------------------------------------------------------------------ practice lab
  var practice = {
    topic: 'diff', diff: 'medium', q: null, root: null,
    input: '', hintUsed: false, solUsed: false, attempts: 0, solved: false, loggedWrong: false,
    showSteps: false, feedback: null, history: [],
    stats: { solved: 0, wrong: 0, streak: 0, best: 0 }
  };
  function practicePoolKey() { return practice.topic === 'diff' ? (practice.diff === 'hard' ? 'diffHard' : 'diffMedium') : (practice.diff === 'hard' ? 'intHard' : 'intMedium'); }
  function practicePickQ(keepCurrent) {
    var bank = HI.QBANK || { pools: {}, byId: {} };
    var ids = (bank.pools[practicePoolKey()] || []).filter(function (id) { return bank.byId && bank.byId[id]; });
    if (!ids.length) return null;
    var cur = practice.q;
    if (keepCurrent && cur && cur.type === practice.topic && cur.difficulty === practice.diff && ids.indexOf(cur.id) >= 0) return cur;
    var choices = ids.filter(function (id) { return !cur || id !== cur.id; });
    var pick = choices[Math.floor(Math.random() * choices.length)] || ids[0];
    return bank.byId[pick];
  }
  function practiceReset(keepCurrent) {
    practice.q = practicePickQ(keepCurrent);
    practice.input = ''; practice.hintUsed = false; practice.solUsed = false; practice.attempts = 0;
    practice.solved = false; practice.loggedWrong = false; practice.showSteps = false; practice.feedback = null;
  }
  function practiceStat(label, value, cls) {
    return '<div class="panel" style="padding:.35rem .45rem;min-width:0"><div style="font-size:1.05rem;font-weight:800;font-family:var(--ff-title);color:' + (cls || '#eaf3ff') + '">' + esc(value) + '</div><div style="font-size:.64rem;letter-spacing:.05em;text-transform:uppercase;color:var(--dim)">' + esc(label) + '</div></div>';
  }
  function practiceHistoryHtml() {
    if (!practice.history.length) return '<div class="cfg-note">No attempts yet. Each wrong try and solved question is listed here for this session.</div>';
    return practice.history.slice(0, 12).map(function (h) {
      return '<div class="ph-item"><span class="' + (h.ok ? 'ok' : 'no') + '">' + (h.ok ? '&#10003;' : '&#10007;') + '</span><span><b>' + esc(h.title) + '</b> &middot; ' + esc(computeScoreLabel(h.topic, h.diff)) + (h.ok ? '' : ' &middot; wrong try') + '</span></div>';
    }).join('');
  }
  function practiceSideHtml() {
    var stats = practice.stats;
    return '<div class="panel practice-side">' +
      '<div><div class="section-title">Session Stats</div><div class="stats-grid" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.35rem">' +
        practiceStat('Solved', stats.solved, 'var(--green)') + practiceStat('Wrong tries', stats.wrong, '#ff8fa3') + practiceStat('Streak', stats.streak, 'var(--cyan)') + practiceStat('Best streak', stats.best, 'var(--amber)') +
      '</div></div>' +
      '<div><div class="section-title">Focus</div>' +
        '<div class="lbl">Topic</div><div class="seg small" style="margin-top:.2rem">' +
          '<button type="button" data-pr-topic="diff" class="' + (practice.topic === 'diff' ? 'active' : '') + '">Differentiation</button>' +
          '<button type="button" data-pr-topic="integral" class="' + (practice.topic === 'integral' ? 'active' : '') + '">Integration</button>' +
        '</div>' +
        '<div class="lbl" style="margin-top:.45rem">Difficulty</div><div class="seg small" style="margin-top:.2rem">' +
          '<button type="button" data-pr-diff="medium" class="' + (practice.diff === 'medium' ? 'active' : '') + '">Medium</button>' +
          '<button type="button" data-pr-diff="hard" class="' + (practice.diff === 'hard' ? 'active' : '') + '">Hard</button>' +
        '</div>' +
      '</div>' +
      '<div><div class="section-title">Recent Attempts</div><div class="practice-history" id="prHistory">' + practiceHistoryHtml() + '</div></div>' +
      '<div class="cfg-note" style="margin-top:auto">Practice Lab has no timer and never changes your case progress. Answers are checked for mathematical equivalence, so any correct form is accepted.</div>' +
    '</div>';
  }
  function practiceMainHtml() {
    var q = practice.q;
    if (!q) return '<div class="panel practice-main"><div class="task-feedback warn"><div class="tf-title">No questions available</div>The practice question bank could not be loaded.</div></div>';
    var locked = practice.solved;
    var feedback = practice.feedback ? feedbackHtml(practice.feedback.type, practice.feedback.title, practice.feedback.body) : '';
    var guide = locked ? '' : '<div class="guide-note" style="margin-top:.4rem">Type with the on-screen keypad or a physical keyboard. Press Enter to check. Different equivalent forms are accepted, for example <b>2x</b> and <b>2*x</b>.</div>';
    return '<div class="panel practice-main">' +
      '<div style="display:flex;align-items:flex-start;gap:.5rem;flex-wrap:wrap">' +
        '<div style="flex:1 1 12rem;min-width:0"><div class="section-title" style="margin-bottom:.1rem">Practice Question</div>' +
          '<div class="practice-stat-row"><span class="chip cyan">' + esc(practice.topic === 'diff' ? 'Differentiation' : 'Integration') + '</span><span class="chip dim">' + esc(practice.diff === 'hard' ? 'Hard' : 'Medium') + '</span><span class="chip ghost">' + esc(q.title || '') + '</span></div>' +
        '</div>' +
        '<button type="button" class="btn ghost sm" id="prNew">' + (practice.solved ? 'Next Question' : 'New Question') + '</button>' +
      '</div>' +
      (q.context ? '<div class="task-context" style="margin-bottom:.2rem">' + esc(q.context) + '</div>' : '') +
      '<div class="math-layout">' +
        '<div class="math-qcol">' +
          '<div class="math-expr"><small>' + esc(q.title || '') + '</small>' + esc(q.exprPretty || '') + '</div>' +
          '<div class="math-ask"><b>' + esc(q.instruction || 'Evaluate.') + '</b> ' + esc(q.ask || '') + '</div>' +
          '<input id="practiceInput" class="math-display' + (locked ? ' solved' : '') + '" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Your answer appears here..." value="' + esc(practice.input) + '"' + (locked ? ' readonly' : '') + '>' +
          '<div class="math-help-row">' +
            '<button type="button" class="btn ghost sm" id="prHint"' + (locked ? ' disabled' : '') + '>' + (practice.hintUsed ? 'Hint (used)' : 'Hint') + '</button>' +
            '<button type="button" class="btn ghost sm" id="prSolution"' + (locked ? ' disabled' : '') + '>' + (practice.solUsed ? 'Solution (viewed)' : 'Worked solution') + '</button>' +
          '</div>' +
          '<div id="prFeedback">' + feedback + '</div>' + guide +
        '</div>' +
        '<div class="math-pad-col">' +
          mathPadHtml() +
          '<button type="button" class="btn primary" id="prCheck" style="margin-top:.4rem;width:100%"' + (locked ? ' disabled' : '') + '>' + (locked ? 'Solved' : 'Check Answer') + '</button>' +
        '</div>' +
      '</div>' +
      (practice.showSteps && q.steps && q.steps.length ? '<div class="math-solved-box" style="margin-top:.1rem"><div class="ms-title">Worked solution &middot; model answer: ' + esc(q.answerPretty || q.expected || '') + '</div>' + mathStepsHtml(q) + '</div>' : '') +
    '</div>';
  }
  function practiceRedraw() {
    var root = practice.root;
    if (!root || UI.currentScreen() !== 'practice') return;
    root.innerHTML =
      '<div class="page">' +
        '<div class="page-head">' +
          '<button type="button" class="back-btn" id="prBack">&#8592; Menu</button>' +
          '<div class="ph-titles"><h1 class="page-title">Practice Lab</h1><p class="page-sub">Unlimited calculus drills with keypad, hints, worked solutions and equivalence checking.</p></div>' +
        '</div>' +
        '<div class="page-body"><div class="practice-wrap">' + practiceSideHtml() + practiceMainHtml() + '</div></div>' +
      '</div>';
    bindPractice(root);
  }
  function practiceBindKeypad(root) {
    var input = root.querySelector('#practiceInput');
    if (!input) return;
    bindKeypad(root, input, function () { return practice.solved; }, function (val) { practice.input = val; });
    input.addEventListener('input', function () { practice.input = input.value; });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); practiceCheck(); }
    });
  }
  function practiceCheck() {
    if (practice.solved || !practice.q) return;
    var input = practice.root ? practice.root.querySelector('#practiceInput') : null;
    if (input) practice.input = input.value;
    var raw = String(practice.input || '').trim();
    if (!raw) {
      practice.feedback = { type: 'warn', title: 'Enter an answer', body: 'Use the keypad or a physical keyboard, then check your expression.' };
      practiceRedraw();
      return;
    }
    var q = practice.q;
    var ok = false, res = null;
    try { res = HI.MathEngine.checkAnswer(q, raw); ok = !!(res && res.ok); } catch (e) { ok = false; res = { ok: false, message: 'The answer could not be read.' }; }
    if (ok) {
      practice.solved = true; practice.showSteps = true;
      practice.stats.solved++; practice.stats.streak++; practice.stats.best = Math.max(practice.stats.best, practice.stats.streak);
      practice.history.unshift({ ok: true, title: q.title, topic: practice.topic, diff: practice.diff });
      if (practice.history.length > 12) practice.history.pop();
      practice.feedback = {
        type: 'ok', title: 'Correct - equivalent to the model answer',
        body: '<b>' + esc(raw) + '</b> is equivalent to <b>' + esc(q.answerPretty || q.expected || '') + '</b>.' +
          (practice.hintUsed || practice.solUsed ? ' Hints or the worked solution were used; in a real case that reduces task points, but Practice Lab keeps no score.' : ' No hints were used on this question.') +
          '<br>Read the worked steps below, then start a new question.'
      };
      play('success');
    } else {
      practice.attempts++;
      practice.stats.wrong++; practice.stats.streak = 0;
      if (!practice.loggedWrong) {
        practice.loggedWrong = true;
        practice.history.unshift({ ok: false, title: q.title, topic: practice.topic, diff: practice.diff });
        if (practice.history.length > 12) practice.history.pop();
      }
      practice.feedback = {
        type: 'bad', title: 'Not equivalent yet',
        body: esc((res && (res.message || res.error)) || 'That expression is not equivalent to the expected answer.') +
          (practice.attempts >= 2 && !practice.hintUsed ? '<br><small>If you are stuck, use <b>Hint</b> or view the <b>Worked solution</b>.</small>' : '')
      };
      play('fail');
    }
    practiceRedraw();
  }
  function bindPractice(root) {
    var back = root.querySelector('#prBack');
    if (back) back.addEventListener('click', function () { play('back'); UI.show('menu'); });
    root.querySelectorAll('[data-pr-topic]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = b.getAttribute('data-pr-topic');
        if (t === practice.topic) return;
        play('click'); practice.topic = t; practiceReset(false); practiceRedraw();
      });
    });
    root.querySelectorAll('[data-pr-diff]').forEach(function (b) {
      b.addEventListener('click', function () {
        var d = b.getAttribute('data-pr-diff');
        if (d === practice.diff) return;
        play('click'); practice.diff = d; practiceReset(false); practiceRedraw();
      });
    });
    var nw = root.querySelector('#prNew');
    if (nw) nw.addEventListener('click', function () { play('click'); practiceReset(false); practiceRedraw(); });
    practiceBindKeypad(root);
    var hint = root.querySelector('#prHint');
    if (hint) hint.addEventListener('click', function () {
      if (practice.solved || !practice.q) return;
      play('click'); practice.hintUsed = true;
      practice.feedback = { type: 'warn', title: 'Hint', body: esc(practice.q.hint || 'Apply the relevant rule one step at a time.') + '<br><small>Using a hint reduces task points in a live case, but does not affect Practice Lab stats.</small>' };
      practiceRedraw();
    });
    var sol = root.querySelector('#prSolution');
    if (sol) sol.addEventListener('click', function () {
      if (practice.solved || !practice.q) return;
      play('click'); practice.solUsed = true; practice.hintUsed = true; practice.showSteps = true;
      practice.feedback = { type: 'warn', title: 'Worked solution', body: 'Model answer: <b>' + esc(practice.q.answerPretty || practice.q.expected || '') + '</b>. Enter an equivalent expression and check it; the steps are shown below.' };
      practiceRedraw();
    });
    var chk = root.querySelector('#prCheck');
    if (chk) chk.addEventListener('click', function () { play('click'); practiceCheck(); });
  }
  GU.renderPractice = function (root) {
    if (!root) return;
    practice.root = root;
    if (!practice.q) practiceReset(false);
    practiceRedraw();
  };

  // ------------------------------------------------------------------ task modal dispatch
  function openTaskModal(taskId, opts) {
    opts = opts || {};
    if (UI.currentScreen() !== 'game') return null;
    var run = Game.getRun();
    if (!run || run.finished) return null;
    var task = (run.tasks || []).filter(function (t) { return t.id === taskId; })[0];
    if (!task) { toast('That task is not part of this case.', 'warn'); return null; }
    var modalId = 'task-' + task.id;
    var existing = UI.modalById(modalId);
    if (existing) return existing;
    var done = run.taskState[task.id] === 'done';
    var size = (task.kind === 'math' || task.kind === 'final' || task.kind === 'recon') ? 'xl' : 'lg';
    var kicker = esc(kindLabel(task.kind)) + ' &middot; ' + esc(task.dynamic ? 'Recovery' : roomMeta(task.room).short);
    var entry = UI.openModal({
      id: modalId, size: size, kicker: kicker, kickerClass: task.dynamic ? 'red' : '',
      title: safeFill(task.heading || task.title), body: '', foot: FOOT_CLOSE, closable: true
    });
    if (!entry) return null;
    bindEntryButtons(entry);
    switch (task.kind) {
      case 'audit': renderAuditTask(entry, task, done); break;
      case 'anatomy': renderAnatomyTask(entry, task, done); break;
      case 'choice': renderChoiceTask(entry, task, done); break;
      case 'math': renderMathTask(entry, task, done); break;
      case 'depth': renderDepthTask(entry, task, done); break;
      case 'recon': renderReconTask(entry, task, done); break;
      case 'final': renderFinalTask(entry, task, done); break;
      default: renderBriefTask(entry, task, done);
    }
    return entry;
  }

  // ------------------------------------------------------------------ brief tasks
  function bodyHtmlOf(task) {
    if (Array.isArray(task.body)) return task.body.map(function (p) { return '<p>' + fillHtml(p) + '</p>'; }).join('');
    if (task.body) return '<div class="task-body"><p>' + fillHtml(task.body) + '</p></div>';
    if (task.context) return '<div class="task-body"><p>' + fillHtml(task.context) + '</p></div>';
    return '<div class="task-body"><p>Review this station and record your observation.</p></div>';
  }
  function renderBriefTask(entry, task, done) {
    var base = bodyHtmlOf(task);
    if (done) {
      entry.setBody(base + feedbackHtml('ok', 'Observation recorded', 'This station has already been logged. Its evidence is available in your notebook.') + clueChips(resolveTaskClues(task)));
      setFoot(entry, doneFoot());
      return;
    }
    if (renderBlocked(entry, task, base)) return;
    var action = task.dynamic ? 'Log Recovery' : 'Log Observation';
    entry.setBody(base + '<div id="briefFeedback"></div><div style="margin-top:.6rem"><button type="button" class="btn primary" id="briefAction">' + esc(action) + '</button></div>');
    setFoot(entry, FOOT_CLOSE);
    var btn = entry.modal.querySelector('#briefAction');
    var fb = entry.modal.querySelector('#briefFeedback');
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      btn.disabled = true;
      var res = Game.completeTask(task.id);
      if (entry.closed || UI.currentScreen() !== 'game') return;
      if (res && res.ok) {
        play('success');
        btn.style.display = 'none';
        fb.innerHTML = feedbackHtml('ok', 'Observation recorded', '<b>+' + (res.points || 0) + ' points.</b> The finding is logged in your notebook.' + (res.recovered ? ' Sabotage evidence recovered: <b>' + esc(res.recovered.title || 'event') + '</b>.' : '')) + clueChips(res.clues || []);
        setFoot(entry, doneFoot());
      } else if (res && res.alreadyDone) {
        fb.innerHTML = feedbackHtml('ok', 'Already recorded', 'This station was logged earlier.');
        setFoot(entry, doneFoot());
      } else {
        btn.disabled = false;
        fb.innerHTML = feedbackHtml(res && res.blocked ? 'warn' : 'bad', res && res.blocked ? 'Temporarily blocked' : 'Cannot record yet', esc((res && res.message) || 'Try again.') + (res && res.blocked ? '<br>Recover the sabotage from the Main Corridor access panel.' : ''));
      }
    });
  }

  // ------------------------------------------------------------------ audit tasks
  function renderAuditTask(entry, task, done) {
    var ctx = task.context ? '<div class="task-context">' + safeFill(task.context) + '</div>' : '';
    var steps = [
      'Pull the badge events and timestamps for the relevant doors.',
      'Compare the access timeline against each character\'s claimed movements.',
      'Flag anyone whose account is contradicted by the record.',
      'Check innocent explanations before treating a discrepancy as proof.'
    ];
    var checklist = '<div class="audit-checklist">' + steps.map(function (s, i) {
      return '<div class="audit-item"><span class="ai-ico">' + (i + 1) + '</span><span>' + esc(s) + '</span></div>';
    }).join('') + '</div>';
    var base = ctx + checklist + '<div class="cfg-note" style="margin-top:.5rem">The audit returns verified access-log evidence for this level. It does not depend on whether a character looks trustworthy.</div>';
    if (done) {
      entry.setBody(ctx + feedbackHtml('ok', 'Access audit logged', 'The badge timeline is secured and its evidence is in your notebook.') + clueChips(resolveTaskClues(task)));
      setFoot(entry, doneFoot());
      return;
    }
    if (renderBlocked(entry, task, base)) return;
    entry.setBody(base + '<div id="auditFeedback"></div><div style="margin-top:.6rem"><button type="button" class="btn primary" id="auditAction">Run Access Audit</button></div>');
    setFoot(entry, FOOT_CLOSE);
    var btn = entry.modal.querySelector('#auditAction');
    var fb = entry.modal.querySelector('#auditFeedback');
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      btn.disabled = true;
      var res = Game.completeTask(task.id);
      if (entry.closed || UI.currentScreen() !== 'game') return;
      if (res && res.ok) {
        play('success');
        btn.style.display = 'none';
        fb.innerHTML = feedbackHtml('ok', 'Timeline verified', '<b>+' + (res.points || 0) + ' points.</b> The badge events have been cross-checked and the access evidence is logged.') + clueChips(res.clues || []);
        setFoot(entry, doneFoot());
      } else if (res && res.alreadyDone) {
        fb.innerHTML = feedbackHtml('ok', 'Already audited', 'This access record was logged earlier.');
        setFoot(entry, doneFoot());
      } else {
        btn.disabled = false;
        fb.innerHTML = feedbackHtml(res && res.blocked ? 'warn' : 'bad', res && res.blocked ? 'Temporarily blocked' : 'Audit failed', esc((res && res.message) || 'Try again.') + (res && res.blocked ? '<br>Recover the sabotage from the Main Corridor access panel.' : ''));
      }
    });
  }

  // ------------------------------------------------------------------ anatomy task
  function renderAnatomyTask(entry, task, done) {
    var desc = task.body ? (Array.isArray(task.body) ? bodyHtmlOf(task) : '<div class="task-body"><p>' + fillHtml(task.body) + '</p></div>') : '';
    var clues = resolveTaskClues(task);
    if (done) {
      entry.setBody(desc + feedbackHtml('ok', 'Anatomical survey logged', 'The holographic heart survey is complete and the anatomical clue is in your notebook.') + clueChips(clues));
      setFoot(entry, doneFoot());
      return;
    }
    var layout = '<div class="anatomy-layout">' +
      '<div class="heart-stage"><canvas id="taskHeartCanvas"></canvas><div class="hs-hint">Drag to rotate &middot; use the controls to change view</div></div>' +
      '<div class="anatomy-side">' + desc +
        '<div class="toggle-row"><span class="tr-label">View</span><button type="button" class="hv-chip active" data-hvview="external">External view</button><button type="button" class="hv-chip" data-hvview="section">Short-axis section</button><button type="button" class="hv-chip" data-hvreset="1">Reset view</button></div>' +
        '<div class="guide-note">Rotate the model and compare the external surface with the short-axis cut. Note how the outer, mid-wall and inner layers sit between the cavity and the outside of the ventricle.</div>' +
        '<div id="anatomyFeedback"></div>' +
        '<div style="margin-top:.55rem"><button type="button" class="btn primary" id="anatomyAction">Log Survey</button></div>' +
      '</div>' +
    '</div>';
    if (renderBlocked(entry, task, layout)) return;
    entry.setBody(layout);
    setFoot(entry, FOOT_CLOSE);
    var hv = null;
    try {
      hv = new HI.Heart.HeartViewer($('taskHeartCanvas'), { view: 'external', compact: true, ghost: true, showScar: false });
      if (hv && hv.state) hv.state.highlight = {};
    } catch (e) { hv = null; }
    addCleanup(entry, function () { if (hv) { try { hv.stop(); } catch (e) {} hv = null; } });
    function setView(v) {
      if (hv) { try { hv.set({ view: v, rotation: 0.2, zoom: 1 }); if (hv.state) hv.state.highlight = {}; } catch (e) {} }
      entry.modal.querySelectorAll('[data-hvview]').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-hvview') === v); });
    }
    entry.modal.querySelectorAll('[data-hvview]').forEach(function (b) {
      b.addEventListener('click', function () { play('click'); setView(b.getAttribute('data-hvview')); });
    });
    var rst = entry.modal.querySelector('[data-hvreset]');
    if (rst) rst.addEventListener('click', function () { play('click'); setView('external'); });
    var btn = entry.modal.querySelector('#anatomyAction');
    var fb = entry.modal.querySelector('#anatomyFeedback');
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      btn.disabled = true;
      var res = Game.completeTask(task.id);
      if (entry.closed || UI.currentScreen() !== 'game') return;
      if (res && res.ok) {
        play('success');
        if (hv) { try { hv.stop(); } catch (e) {} hv = null; }
        entry.setBody(desc + feedbackHtml('ok', 'Anatomical survey logged', '<b>+' + (res.points || 0) + ' points.</b> The three depth layers and four wall regions are recorded for your reconstruction.') + clueChips(res.clues || clues));
        setFoot(entry, doneFoot());
      } else if (res && res.alreadyDone) {
        if (hv) { try { hv.stop(); } catch (e) {} hv = null; }
        entry.setBody(desc + feedbackHtml('ok', 'Already surveyed', 'This survey was logged earlier.') + clueChips(clues));
        setFoot(entry, doneFoot());
      } else {
        btn.disabled = false;
        fb.innerHTML = feedbackHtml(res && res.blocked ? 'warn' : 'bad', res && res.blocked ? 'Temporarily blocked' : 'Cannot log survey', esc((res && res.message) || 'Try again.') + (res && res.blocked ? '<br>Recover the sabotage from the Main Corridor access panel.' : ''));
      }
    });
  }

  // ------------------------------------------------------------------ choice tasks
  function startChart(entry, canvasId, spec) {
    if (!spec || !HI.Charts) return null;
    var cv = entry.modal.querySelector('#' + canvasId);
    if (!cv) return null;
    var h = null;
    try { h = HI.Charts.show(cv, spec); } catch (e) { try { console.warn('chart', e); } catch (x) {} }
    if (h) addCleanup(entry, function () { try { h.stop(); } catch (e) {} h = null; });
    return h;
  }
  function choiceOptionHtml(o, i) {
    var letter = String.fromCharCode(65 + i);
    return '<button type="button" class="opt" data-opt="' + i + '"><span class="opt-key">' + letter + '</span><span class="opt-txt">' + esc(o) + '</span></button>';
  }
  function renderChoiceTask(entry, task, done) {
    var ctx = task.context ? '<div class="task-context">' + fillHtml(task.context) + '</div>' : '';
    var options = Game.choiceOptions ? Game.choiceOptions(task) : (task.options || []).map(function (o) { return fillHtml(o); });
    var chartHtml = task.chart ? '<div class="task-chart"><canvas id="taskChoiceChart"></canvas></div>' : '';
    var realCorrect = (typeof task.answer === 'number') ? task.answer : 0;
    var clues = resolveTaskClues(task);
    if (done) {
      var explainDone = task.explain ? safeFill(task.explain) : 'The recorded interpretation is shown above.';
      entry.setBody(ctx + chartHtml + '<div class="opt-list">' + options.map(function (o, i) {
        return '<button type="button" class="opt' + (i === realCorrect ? ' correct' : ' dim') + '" disabled><span class="opt-key">' + String.fromCharCode(65 + i) + '</span><span class="opt-txt">' + esc(o) + '</span></button>';
      }).join('') + '</div>' + feedbackHtml('ok', 'Analysis complete', '<b>Correct interpretation:</b> ' + explainDone) + clueChips(clues));
      setFoot(entry, doneFoot());
      startChart(entry, 'taskChoiceChart', task.chart);
      return;
    }
    var base = ctx + chartHtml + '<div class="opt-list" id="choiceList">' + options.map(choiceOptionHtml).join('') + '</div><div id="choiceFeedback"></div>';
    if (renderBlocked(entry, task, base)) return;
    entry.setBody(base);
    setFoot(entry, FOOT_CLOSE);
    var chart = startChart(entry, 'taskChoiceChart', task.chart);
    var list = entry.modal.querySelector('#choiceList');
    var fb = entry.modal.querySelector('#choiceFeedback');
    var locked = false;
    function lockAll(correctIndex) {
      locked = true;
      if (!list) return;
      list.querySelectorAll('.opt').forEach(function (b, i) {
        b.disabled = true;
        b.classList.remove('wrong');
        if (i === correctIndex) { b.classList.add('correct'); b.classList.remove('dim'); }
        else { b.classList.add('dim'); b.classList.remove('correct'); }
      });
    }
    if (!list) return;
    list.querySelectorAll('.opt').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (locked || btn.disabled) return;
        var idx = parseInt(btn.getAttribute('data-opt'), 10);
        var res = Game.submitChoice(task.id, idx);
        if (entry.closed || UI.currentScreen() !== 'game') return;
        if (res && res.ok) {
          play('success');
          lockAll(idx);
          if (chart) { try { chart.stop(); } catch (e) {} chart = null; }
          var explain = res.explain ? safeFill(res.explain) : 'The evidence supports this interpretation.';
          fb.innerHTML = feedbackHtml('ok', 'Interpretation accepted', '<b>+' + (res.points || 0) + ' points.</b> ' + explain + (res.recovered ? ' Sabotage evidence recovered: <b>' + esc(res.recovered.title || 'event') + '</b>.' : '')) + clueChips(res.clues || []);
          setFoot(entry, doneFoot());
        } else if (res && res.alreadyDone) {
          fb.innerHTML = feedbackHtml('ok', 'Already completed', 'This analysis was submitted earlier.');
          setFoot(entry, doneFoot());
        } else if (res && res.blocked) {
          var bmsg = res.message || (Game.blockedReason ? Game.blockedReason() : 'A sabotage is blocking this task.');
          fb.innerHTML = feedbackHtml('warn', 'Temporarily blocked', esc(bmsg) + '<br>Recover the sabotage from the Main Corridor access panel; your attempt was not counted.');
        } else {
          play('fail');
          btn.classList.add('wrong');
          btn.disabled = true;
          var hint = res && res.hint ? '<br><b>Hint:</b> ' + safeFill(res.hint) : '';
          fb.innerHTML = feedbackHtml('bad', 'Not supported by the evidence', esc((res && (res.message || res.error)) || 'That option does not fit the findings. Read the trace or table again and compare it with the measured values.') + hint);
        }
      });
    });
  }

  // ------------------------------------------------------------------ math tasks
  function mathIntroHtml(task) {
    var t = task.contextIntro || task.context || '';
    return t ? '<div class="task-context">' + fillHtml(t) + '</div>' : '';
  }
  function mathExprHtml(q) {
    return '<div class="math-expr"><small>' + esc(q.title || 'Mathematical model') + '</small>' + esc(q.exprPretty || '') + '</div>' +
      '<div class="math-ask"><b>' + esc(q.instruction || 'Evaluate.') + '</b> ' + esc(q.ask || '') + '</div>';
  }
  function renderMathTask(entry, task, done) {
    var intro = mathIntroHtml(task);
    if (done) {
      var qd = Game.getMathQuestion ? Game.getMathQuestion(task.id) : null;
      var cluesDone = resolveTaskClues(task);
      var bodyDone = intro + '<div class="math-layout"><div class="math-qcol">' +
        (qd ? mathExprHtml(qd) : '<div class="math-expr">Analysis complete</div>') +
        feedbackHtml('ok', 'Analysis complete', 'This question is solved and its result is logged in your notebook.' + (qd ? ' Model answer: <b>' + esc(qd.answerPretty || qd.expected || '') + '</b>.' : '')) +
        clueChips(cluesDone) +
        '</div><div class="math-pad-col">' + (qd ? mathStepsHtml(qd) : '') + '</div></div>';
      entry.setBody(bodyDone);
      setFoot(entry, doneFoot());
      return;
    }
    if (renderBlocked(entry, task, intro)) return;
    var q = Game.getMathQuestion ? Game.getMathQuestion(task.id) : null;
    if (!q) {
      entry.setBody(intro + feedbackHtml('warn', 'Module unavailable', 'The question bank did not return a question for this task.'));
      setFoot(entry, FOOT_CLOSE); return;
    }
    var st0 = (Game.getMathState ? Game.getMathState(task.id) : null) || {};
    var body = intro + '<div class="math-layout">' +
      '<div class="math-qcol">' +
        mathExprHtml(q) +
        '<input id="mathInput" class="math-display" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Your answer appears here...">' +
        (q.context ? '<div class="cfg-note" style="margin-top:.3rem">' + esc(q.context) + '</div>' : '') +
        '<div class="math-help-row">' +
          '<button type="button" class="btn ghost sm" id="mathHint">' + (st0.hintUsed ? 'Hint (used)' : 'Hint') + '</button>' +
          '<button type="button" class="btn ghost sm" id="mathSolution">' + (st0.solutionUsed ? 'Worked solution (viewed)' : 'Worked solution') + '</button>' +
        '</div>' +
        '<div id="mathFeedback"></div>' +
      '</div>' +
      '<div class="math-pad-col">' +
        mathPadHtml() +
        '<button type="button" class="btn primary" id="mathSubmit" style="margin-top:.4rem;width:100%">Submit Analysis</button>' +
        '<div class="guide-note" style="margin-top:.35rem">Use the keypad or type an expression. The answer is checked for algebraic equivalence, so different correct forms are accepted. Hint or worked solution use reduces task points.</div>' +
      '</div>' +
    '</div><div id="mathSteps"></div>';
    entry.setBody(body);
    setFoot(entry, FOOT_CLOSE);
    var input = entry.modal.querySelector('#mathInput');
    var fb = entry.modal.querySelector('#mathFeedback');
    var stepsEl = entry.modal.querySelector('#mathSteps');
    var hintBtn = entry.modal.querySelector('#mathHint');
    var solBtn = entry.modal.querySelector('#mathSolution');
    var submitBtn = entry.modal.querySelector('#mathSubmit');
    if (!input || !fb || !submitBtn) return;
    var locked = false;
    bindKeypad(entry.modal, input, function () { return locked; }, null);
    function lockAll() {
      locked = true;
      input.readOnly = true;
      input.classList.add('solved');
      setKpDisabled(entry.modal, true);
      if (hintBtn) hintBtn.disabled = true;
      if (solBtn) solBtn.disabled = true;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Analysis Complete';
    }
    function showHint() {
      if (locked) return;
      play('click');
      Game.markMathHint(task.id, false);
      if (entry.closed || UI.currentScreen() !== 'game') return;
      fb.innerHTML = feedbackHtml('warn', 'Hint', esc(q.hint || 'Apply the relevant rule step by step.') + '<br><small>Hint used. Task points are reduced, but you can still retry freely.</small>');
    }
    function showSolution() {
      if (locked) return;
      play('click');
      Game.markMathHint(task.id, true);
      if (entry.closed || UI.currentScreen() !== 'game') return;
      fb.innerHTML = feedbackHtml('warn', 'Worked solution', 'Model answer: <b>' + esc(q.answerPretty || q.expected || '') + '</b>. Study each step, then enter an equivalent expression to complete the task. Task points are reduced when the worked solution is viewed.');
      if (stepsEl) stepsEl.innerHTML = mathStepsHtml(q);
    }
    function submit() {
      if (locked) return;
      var raw = String(input.value || '').trim();
      if (!raw) {
        fb.innerHTML = feedbackHtml('warn', 'Enter an answer', 'Type an expression with the keypad or a physical keyboard, then submit.');
        return;
      }
      var res = Game.submitMath(task.id, raw);
      if (entry.closed || UI.currentScreen() !== 'game') return;
      if (res && res.ok) {
        play('success');
        lockAll();
        var extra = 'Model answer: <b>' + esc(q.answerPretty || q.expected || '') + '</b>.';
        if (res.unlockTitle) extra += '<br><b>' + safeFill(res.unlockTitle) + '.</b> ' + safeFill(res.unlockText || '');
        if (res.firstTry) extra += '<br><small>First-try solve bonus applied.</small>';
        fb.innerHTML = feedbackHtml('ok', 'Correct - analysis unlocked', '<b>+' + (res.points || 0) + ' points.</b> ' + extra) + clueChips(resolveTaskClues(task, [Game.getClue(task.introClue)].concat(res.clues || [])));
        if (stepsEl) stepsEl.innerHTML = mathStepsHtml(q);
        setFoot(entry, doneFoot());
      } else if (res && res.alreadyDone) {
        lockAll();
        fb.innerHTML = feedbackHtml('ok', 'Already solved', 'This analysis was completed earlier.');
        setFoot(entry, doneFoot());
      } else if (res && res.blocked) {
        var bm = res.message || (Game.blockedReason ? Game.blockedReason() : 'A sabotage is blocking this task.');
        fb.innerHTML = feedbackHtml('warn', 'Temporarily blocked', esc(bm) + '<br>Recover the sabotage from the Main Corridor access panel, then submit again.');
      } else {
        play('fail');
        fb.innerHTML = feedbackHtml('bad', 'Not equivalent yet', esc((res && (res.message || res.error)) || 'That expression is not algebraically equivalent to the expected answer.') +
          (res && res.parseError ? '<br><small>Check brackets, operators and function names. Use * or / for multiplication and division.</small>' : '') +
          (res && res.attempts ? '<br><small>Attempts on this question: ' + esc(res.attempts) + '. Keep trying - there is no lockout.</small>' : ''));
      }
    }
    if (hintBtn) hintBtn.addEventListener('click', showHint);
    if (solBtn) solBtn.addEventListener('click', showSolution);
    submitBtn.addEventListener('click', function () { play('click'); submit(); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
  }

  // ------------------------------------------------------------------ depth task
  function renderDepthTask(entry, task, done) {
    var ctx = task.context ? '<div class="task-context">' + fillHtml(task.context) + '</div>' : '';
    var clues = resolveTaskClues(task, [Game.getClue('depth_confirm')]);
    if (done) {
      entry.setBody(ctx + feedbackHtml('ok', 'Depth layer confirmed', 'Your supported depth layer is recorded and the depth confirmation clue is in your notebook.') + clueChips(clues));
      setFoot(entry, doneFoot());
      return;
    }
    var depths = HI.DEPTHS || [
      { id: 'outer', name: 'Outer layer', sub: 'Just beneath the outer surface' },
      { id: 'mid', name: 'Mid-wall', sub: 'Inside the ventricular wall' },
      { id: 'inner', name: 'Inner layer', sub: 'Next to the ventricular cavity' }
    ];
    var cards = '<div class="depth-cards">' + depths.map(function (d) {
      return '<button type="button" class="depth-card ' + esc(d.id) + '" data-depth="' + esc(d.id) + '"><span class="dc-bar"><i></i></span><span class="dc-name">' + esc(d.name) + '</span><span class="dc-sub">' + esc(d.sub || '') + '</span></button>';
    }).join('') + '</div>';
    var layout = '<div class="anatomy-layout">' +
      '<div class="heart-stage"><canvas id="depthHeartCanvas"></canvas><div class="hs-hint">Short-axis view &middot; outer, mid-wall and inner layers</div></div>' +
      '<div class="anatomy-side">' + ctx +
        '<div class="guide-note">The cut shows the left ventricular ring and right ventricular crescent. Choose the myocardial depth layer best supported by the corrected timing and tissue evidence.</div>' +
        cards +
        '<div id="depthFeedback"></div>' +
      '</div>' +
    '</div>';
    if (renderBlocked(entry, task, layout)) return;
    entry.setBody(layout);
    setFoot(entry, FOOT_CLOSE);
    var hv = null;
    try {
      hv = new HI.Heart.HeartViewer($('depthHeartCanvas'), { view: 'section', compact: true, ghost: true, showScar: false });
      if (hv && hv.state) { hv.state.highlight = {}; }
    } catch (e) { hv = null; }
    addCleanup(entry, function () { if (hv) { try { hv.stop(); } catch (e) {} hv = null; } });
    var fb = entry.modal.querySelector('#depthFeedback');
    var buttons = Array.prototype.slice.call(entry.modal.querySelectorAll('.depth-card'));
    var locked = false;
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (locked || btn.disabled) return;
        var id = btn.getAttribute('data-depth');
        var res = Game.submitDepth(task.id, id);
        if (entry.closed || UI.currentScreen() !== 'game') return;
        if (res && res.ok) {
          locked = true;
          play('success');
          buttons.forEach(function (b) { b.disabled = true; if (b === btn) b.classList.add('correct'); });
          if (hv) { try { if (hv.state) hv.state.highlight = { depth: id }; hv.set({ view: 'section' }); } catch (e) {} }
          var info = res.explain ? '<b>Supported layer.</b> ' + safeFill(res.explain) : 'Your chosen layer is supported by the timing and tissue evidence.';
          fb.innerHTML = feedbackHtml('ok', 'Depth layer confirmed', info + ' A depth confirmation clue has been added to your notebook.') + clueChips(clues);
          setFoot(entry, doneFoot());
        } else if (res && res.alreadyDone) {
          locked = true;
          fb.innerHTML = feedbackHtml('ok', 'Already confirmed', 'This depth choice was recorded earlier.');
          setFoot(entry, doneFoot());
        } else if (res && res.blocked) {
          var bm = res.message || (Game.blockedReason ? Game.blockedReason() : 'A sabotage is blocking this console.');
          fb.innerHTML = feedbackHtml('warn', 'Temporarily blocked', esc(bm) + '<br>Recover the sabotage from the Main Corridor access panel, then choose again.');
        } else {
          play('fail');
          btn.disabled = true;
          btn.classList.add('wrong');
          fb.innerHTML = feedbackHtml('bad', 'Layer not supported', esc((res && res.message) || 'That layer does not fit the evidence. Re-check the clues and try another layer.'));
        }
      });
    });
  }

  // ------------------------------------------------------------------ reconstruction task
  function depthNameOf(id) {
    var list = HI.DEPTHS || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].name;
    return id || 'Unknown';
  }
  function sizeNameOf(id) {
    var list = HI.SIZES || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].name;
    return id ? (String(id).charAt(0).toUpperCase() + String(id).slice(1)) : 'Unknown';
  }
  function reconGuessNormalize(g) {
    g = g || {};
    return {
      ventricle: ['LV', 'RV'].indexOf(g.ventricle) >= 0 ? g.ventricle : 'LV',
      region: ['Anterior', 'Posterior', 'Septal', 'Lateral'].indexOf(g.region) >= 0 ? g.region : 'Anterior',
      depth: ['outer', 'mid', 'inner'].indexOf(g.depth) >= 0 ? g.depth : 'mid',
      size: ['small', 'medium', 'large'].indexOf(g.size) >= 0 ? g.size : 'medium'
    };
  }
  function reconSummaryHtml(g) {
    g = reconGuessNormalize(g);
    var items = [['Ventricle', g.ventricle === 'RV' ? 'Right ventricle' : 'Left ventricle'], ['Region', g.region], ['Depth layer', depthNameOf(g.depth)], ['Size category', sizeNameOf(g.size)]];
    return '<div class="recon-summary" style="margin-top:.45rem;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.3rem">' + items.map(function (it) {
      return '<div style="padding:.3rem .45rem;border-radius:.5rem;border:1px solid var(--line);background:rgba(6,18,34,.6)"><div style="font-size:.62rem;letter-spacing:.08em;text-transform:uppercase;color:var(--dim2)">' + esc(it[0]) + '</div><div style="font-size:.8rem;font-weight:700;color:#fff">' + esc(it[1]) + '</div></div>';
    }).join('') + '</div>';
  }
  function reconScoreHtml(score) {
    if (!score) return '';
    var pct = Math.max(0, Math.min(100, +score.percent || 0));
    return '<div class="recon-score" style="margin-top:.45rem"><div class="res-meter-label" style="display:flex;justify-content:space-between;font-size:.72rem;color:var(--dim);margin-bottom:.2rem"><span>Model accuracy of your reconstruction</span><b style="color:#fff">' + pct + '%</b></div><div class="meter"><i style="width:' + pct + '%"></i></div><div class="cfg-note" style="margin-top:.25rem">Sufficient accuracy requires the ventricle, region and depth all correct. Size category refines the final score.</div></div>';
  }
  function renderReconTask(entry, task, done) {
    var run = Game.getRun();
    if (!run) return;
    var ctx = task.context ? '<div class="task-context">' + fillHtml(task.context) + '</div>' : '';
    if (done) {
      var rec = run.reconstruction || null;
      var gDone = reconGuessNormalize(rec && rec.guess);
      var bodyDone = ctx + reconSummaryHtml(gDone) + reconScoreHtml(rec && rec.score) +
        feedbackHtml('ok', 'Reconstruction submitted', rec ? 'Your scar reconstruction is recorded and will be compared with the hidden case in the final verdict.' : 'This reconstruction task is marked complete.') +
        clueChips(resolveTaskClues(task));
      entry.setBody(bodyDone);
      setFoot(entry, doneFoot());
      return;
    }
    if (renderBlocked(entry, task, ctx)) return;
    var guess = reconGuessNormalize(run.reconstructionRejected ? run.reconstructionRejected.guess : null);
    var layout = ctx + '<div class="recon-layout">' +
      '<div class="heart-stage"><canvas id="reconHeartCanvas"></canvas><div class="hs-hint">Short-axis view &middot; your proposed scar is highlighted</div></div>' +
      '<div class="recon-side">' +
        '<div class="toggle-row"><span class="tr-label">Heart view</span><button type="button" class="hv-chip active" data-rview="section">Section</button><button type="button" class="hv-chip" data-rview="external">External</button></div>' +
        '<div id="reconGroups"></div>' +
        '<div id="reconSummary"></div>' +
        '<div id="reconFeedback"></div>' +
      '</div>' +
    '</div>';
    entry.setBody(layout);
    setFoot(entry, FOOT_CLOSE + '<button type="button" class="btn primary" id="reconSubmit">Submit Reconstruction</button>');
    var groupsEl = entry.modal.querySelector('#reconGroups');
    var sumEl = entry.modal.querySelector('#reconSummary');
    var fb = entry.modal.querySelector('#reconFeedback');
    var hv = null;
    try {
      hv = new HI.Heart.HeartViewer($('reconHeartCanvas'), { view: 'section', compact: true, ghost: false, showScar: true, highlight: guess });
      if (hv && hv.state) hv.state.highlight = { ventricle: guess.ventricle, region: guess.region, depth: guess.depth, size: guess.size };
    } catch (e) { hv = null; }
    addCleanup(entry, function () { if (hv) { try { hv.stop(); } catch (e) {} hv = null; } });
    function paintHeart() {
      if (!hv) return;
      try { hv.state.highlight = { ventricle: guess.ventricle, region: guess.region, depth: guess.depth, size: guess.size }; hv.set({ view: 'section', showScar: true, ghost: false }); } catch (e) {}
    }
    function chips(label, dim, items, useShort) {
      return '<div class="recon-group"><div class="rg-label">' + label + '</div><div class="choice-chips">' + items.map(function (it) {
        return '<button type="button" class="choice-chip' + (guess[dim] === it.id ? ' active' : '') + '" data-rdim="' + dim + '" data-rval="' + esc(it.id) + '">' + esc(it.name) + '</button>';
      }).join('') + '</div></div>';
    }
    function renderGroups() {
      if (!groupsEl) return;
      groupsEl.innerHTML =
        chips('1 &middot; Ventricle', 'ventricle', HI.VENTRICLES || [{ id: 'LV', name: 'Left ventricle' }, { id: 'RV', name: 'Right ventricle' }]) +
        chips('2 &middot; Region', 'region', HI.REGIONS || []) +
        chips('3 &middot; Depth layer', 'depth', HI.DEPTHS || []) +
        chips('4 &middot; Size category', 'size', HI.SIZES || []);
      groupsEl.querySelectorAll('[data-rdim]').forEach(function (b) {
        b.addEventListener('click', function () {
          if (locked) return;
          play('click');
          guess[b.getAttribute('data-rdim')] = b.getAttribute('data-rval');
          paintHeart();
          renderGroups();
        });
      });
      if (sumEl) sumEl.innerHTML = reconSummaryHtml(guess);
    }
    var locked = false;
    renderGroups();
    if (run.reconstructionRejected && run.reconstructionRejected.score) {
      fb.innerHTML = feedbackHtml('warn', 'Previous reconstruction rejected', 'The model scored that attempt at <b>' + (run.reconstructionRejected.score.percent || 0) + '%</b>. Ventricle, region and depth must all be correct. Revise your choices and submit again; the clock is still running.');
    }
    entry.modal.querySelectorAll('[data-rview]').forEach(function (b) {
      b.addEventListener('click', function () {
        play('click');
        var v = b.getAttribute('data-rview');
        if (hv) { try { hv.set({ view: v, showScar: v === 'section', ghost: v !== 'section' }); } catch (e) {} }
        entry.modal.querySelectorAll('[data-rview]').forEach(function (x) { x.classList.toggle('active', x === b); });
      });
    });
    var submitBtn = entry.modal.querySelector('#reconSubmit');
    if (!submitBtn) return;
    submitBtn.addEventListener('click', function () {
      if (locked) return;
      play('click');
      locked = true; submitBtn.disabled = true;
      var res = Game.submitReconstruction(task.id, { ventricle: guess.ventricle, region: guess.region, depth: guess.depth, size: guess.size });
      if (entry.closed || UI.currentScreen() !== 'game') return;
      if (res && res.ok && res.accepted) {
        play('success');
        if (hv) { try { hv.stop(); } catch (e) {} hv = null; }
        var sc = res.score || {};
        var detail = 'Scored accuracy: <b>' + (sc.percent || 0) + '%</b>.' + (sc.perfect ? ' Exact reconstruction!' : '') + (res.recovered ? ' Sabotage evidence recovered: <b>' + esc(res.recovered.title || 'event') + '</b>.' : '') + ' The result is sealed until the final verdict.';
        entry.setBody(ctx + reconSummaryHtml(guess) + reconScoreHtml(sc) + feedbackHtml('ok', 'Reconstruction accepted', detail) + clueChips(resolveTaskClues(task, res.clues || [])));
        setFoot(entry, doneFoot());
        return;
      }
      if (res && res.retry) {
        play('fail');
        locked = false; submitBtn.disabled = false;
        var rejNow = Game.getRun() && Game.getRun().reconstructionRejected;
        if (rejNow && rejNow.guess) guess = reconGuessNormalize(rejNow.guess);
        paintHeart();
        renderGroups();
        fb.innerHTML = feedbackHtml('warn', res.attempts > 1 ? 'Still not accurate enough' : 'Not accurate enough', esc(res.message || 'Revise your choices and submit again.') + (res.score ? '<br>Accuracy for that attempt: <b>' + (res.score.percent || 0) + '%</b>. Sufficient accuracy requires the ventricle, region and depth all correct.' : ''));
        return;
      }
      if (res && res.alreadyDone) {
        if (hv) { try { hv.stop(); } catch (e) {} hv = null; }
        entry.setBody(ctx + feedbackHtml('ok', 'Already submitted', 'This reconstruction was locked in earlier.') + clueChips(resolveTaskClues(task)));
        setFoot(entry, doneFoot());
        return;
      }
      locked = false; submitBtn.disabled = false;
      if (res && res.blocked) {
        var bm = res.message || (Game.blockedReason ? Game.blockedReason() : 'A sabotage is blocking the reconstruction console.');
        fb.innerHTML = feedbackHtml('warn', 'Temporarily blocked', esc(bm) + '<br>Recover the sabotage from the Main Corridor access panel, then submit again.');
      } else {
        fb.innerHTML = feedbackHtml('bad', 'Cannot submit', esc((res && res.message) || 'Check all four choices and try again.'));
      }
    });
  }

  // ------------------------------------------------------------------ final verdict task
  function renderFinalTask(entry, task, done) {
    var run = Game.getRun();
    if (!run) return;
    var ctx = task.context ? '<div class="task-context">' + fillHtml(task.context) + '</div>' : '';
    if (done) {
      entry.setBody(ctx + feedbackHtml('ok', 'Final report filed', 'The report for this investigation has already been submitted.'));
      setFoot(entry, doneFoot());
      return;
    }
    if (renderBlocked(entry, task, ctx)) return;
    var alive = Game.aliveNpcIds ? Game.aliveNpcIds() : [];
    var removed = (run.eliminated || []).filter(function (e) { return e.id !== 'player'; });
    var cards = alive.map(function (id) {
      var m = charMeta(id);
      return '<button type="button" class="cast-pick" data-fid="' + esc(id) + '" aria-pressed="false">' +
        '<span class="cp-ava">' + avatarChar(id) + '</span>' +
        '<span class="cp-info"><span class="cp-name" style="display:block">' + esc(m.short || m.name || id) + '</span><span class="cp-job" style="display:block">' + esc(m.profession || 'Hospital staff') + '</span></span>' +
        '<span class="cp-check">&#10003;</span>' +
      '</button>';
    }).join('');
    var removedNote;
    if (removed.length) {
      removedNote = '<div class="cfg-note" style="margin-top:.45rem"><b>Already removed by vote:</b> ' + removed.map(function (e) {
        var roleTxt = e.role === 'imposter' ? 'revealed imposter' : 'revealed innocent';
        return esc(shortName(e.id)) + ' (' + roleTxt + ')';
      }).join(', ') + '. Only characters still present can be named in this report.</div>';
    } else {
      removedNote = '<div class="cfg-note" style="margin-top:.45rem">No one has been removed by vote on this level. Everyone is still present.</div>';
    }
    var layout = ctx + '<div class="final-layout">' +
      '<div><div class="cast-pick-grid" id="finalCastGrid">' + (cards || '<div class="cfg-note">No characters remain on the floor. You may still file the report with no names; reconstruction alone can earn a Partial Victory.</div>') + '</div>' + removedNote + '</div>' +
      '<div class="final-side">' +
        '<div class="section-title">Name the imposters</div>' +
        '<div class="cfg-note">Select every character you believe is an imposter. Select nobody if you have no reliable identification &mdash; filing with no names fails the imposter objective, but a sufficient scar reconstruction can still earn a Partial Victory.</div>' +
        '<div class="sel-summary" id="finalSelSummary" style="margin-top:.45rem"></div>' +
        '<div class="conf-row"><label for="finalConf">Confidence in this report</label><input type="range" id="finalConf" min="0" max="100" step="5" value="70"><span id="finalConfVal">70%</span></div>' +
        '<div class="guide-note">The report is final once filed: it ends this investigation immediately. Naming imposters and reconstructing the scar are scored as two independent objectives.</div>' +
        '<div id="finalFeedback"></div>' +
      '</div>' +
    '</div>';
    entry.setBody(layout);
    setFoot(entry, FOOT_CLOSE + '<button type="button" class="btn primary" id="finalSubmitBtn">Submit Final Report</button>');
    var grid = entry.modal.querySelector('#finalCastGrid');
    var sum = entry.modal.querySelector('#finalSelSummary');
    var fb = entry.modal.querySelector('#finalFeedback');
    var conf = entry.modal.querySelector('#finalConf');
    var confVal = entry.modal.querySelector('#finalConfVal');
    var submitBtn = entry.modal.querySelector('#finalSubmitBtn');
    var selected = {};
    var locked = false;
    var confidence = conf ? (+conf.value || 0) : 70;
    function selectedIds() { return alive.filter(function (id) { return !!selected[id]; }); }
    function updateSummary() {
      if (!sum) return;
      var ids = selectedIds();
      if (!ids.length) {
        sum.innerHTML = '<b style="color:var(--amber)">No one selected yet.</b> You can still file the report. The imposter objective will fail, but your scar reconstruction is still scored and can earn a Partial Victory.';
      } else {
        sum.innerHTML = '<b>You are naming ' + ids.length + ' character' + (ids.length > 1 ? 's' : '') + ':</b> ' + ids.map(function (id) { return esc(shortName(id)); }).join(', ') + '. Every imposter must be named correctly to secure the imposter objective.';
      }
    }
    updateSummary();
    if (grid) {
      grid.querySelectorAll('[data-fid]').forEach(function (b) {
        b.addEventListener('click', function () {
          if (locked) return;
          play('click');
          var id = b.getAttribute('data-fid');
          selected[id] = !selected[id];
          b.classList.toggle('sel', !!selected[id]);
          b.setAttribute('aria-pressed', selected[id] ? 'true' : 'false');
          updateSummary();
        });
      });
    }
    if (conf) conf.addEventListener('input', function () {
      confidence = Math.max(0, Math.min(100, +conf.value || 0));
      if (confVal) confVal.textContent = confidence + '%';
    });
    if (!submitBtn) return;
    submitBtn.addEventListener('click', function () {
      if (locked) return;
      play('click');
      var ids = selectedIds();
      var lines = [];
      if (ids.length) lines.push('You are naming ' + ids.length + ' character' + (ids.length > 1 ? 's' : '') + ': ' + ids.map(shortName).join(', ') + ' with ' + confidence + '% confidence.');
      else lines.push('You have not named anyone. The imposter objective will fail, but your scar reconstruction is still scored and may still earn a Partial Victory.');
      lines.push('This files the final report, ends the investigation immediately and cannot be undone.');
      UI.confirm({
        kicker: 'Final Report', title: 'File the final report?', body: lines.join(' '), danger: true,
        confirmText: 'File Report', cancelText: 'Go Back',
        onConfirm: function () {
          if (entry.closed || UI.currentScreen() !== 'game') return;
          locked = true;
          if (grid) grid.querySelectorAll('[data-fid]').forEach(function (b) { b.disabled = true; });
          if (conf) conf.disabled = true;
          submitBtn.disabled = true;
          var res = Game.submitFinal(ids, confidence);
          if (entry.closed || UI.currentScreen() !== 'game') return;
          if (res && res.ok) {
            if (fb) fb.innerHTML = feedbackHtml('ok', 'Report filed', 'The final report is being prepared.');
            return;
          }
          locked = false;
          if (grid) grid.querySelectorAll('[data-fid]').forEach(function (b) { b.disabled = false; });
          if (conf) conf.disabled = false;
          submitBtn.disabled = false;
          if (res && res.alreadyDone) {
            if (fb) fb.innerHTML = feedbackHtml('ok', 'Already filed', 'The report for this investigation was already submitted.');
            setFoot(entry, doneFoot());
          } else if (res && res.blocked) {
            if (fb) fb.innerHTML = feedbackHtml('warn', 'Temporarily blocked', esc(res.message || (Game.blockedReason ? Game.blockedReason() : 'A sabotage is blocking the final console.')) + '<br>Recover the sabotage from the Main Corridor access panel, then submit again.');
          } else {
            if (fb) fb.innerHTML = feedbackHtml('bad', 'Report not filed', esc((res && res.message) || 'The report could not be filed. Check your requirements and try again.'));
          }
        }
      });
    });
  }

  // ------------------------------------------------------------------ dialogue / interviews
  function openDialogue(npcId) {
    var modalId = 'dlg-' + npcId;
    if (UI.currentScreen() !== 'game') return null;
    var existing = UI.modalById(modalId);
    if (existing) return existing;
    var res = Game.interview ? Game.interview(npcId) : null;
    if (!res || !res.ok) { toast((res && res.message) || 'That person cannot be interviewed right now.', 'warn'); return null; }
    var meta = res.meta || charMeta(npcId);
    var st = res.statement || {};
    var entry = UI.openModal({
      id: modalId, size: 'lg', kicker: 'Interview &middot; Statement', title: esc(meta.short || meta.name || 'Interview'),
      body: '', foot: '', closable: true, selectable: true
    });
    if (!entry) return null;
    var lie = !!st.isLie;
    var note = lie
      ? '<b>Demeanour:</b> The answer sounds rehearsed, and the claimed location does not quite add up. Test it against the badge records and the other statements before you decide what it means.'
      : '<b>Demeanour:</b> The answer sounds straightforward, but an alibi still needs checking against the badge records and the rest of the evidence.';
    var body =
      '<div class="dlg-wrap">' +
        '<div class="dlg-ava">' + avatarChar(npcId) + '</div>' +
        '<div class="dlg-main">' +
          '<div><div class="dlg-name">' + esc(meta.name || npcId) + '</div><div class="dlg-role">' + esc(meta.profession || 'Hospital staff') + '</div></div>' +
          (res.flavor ? '<div class="dlg-flavor">' + esc(res.flavor) + '</div>' : '') +
          '<div class="dlg-quote">' + esc(st.text || 'No statement was recorded.') +
            '<span class="dq-claim">Claimed location / movement: ' + esc(st.claim || 'not stated') + '</span>' +
          '</div>' +
          '<div class="dlg-note" style="border-color:' + (lie ? 'rgba(255, 90, 120, .55); background: rgba(60, 14, 28, .4)' : 'rgba(56, 225, 255, .4)') + '">' + note + '</div>' +
          '<div class="task-feedback ' + (res.firstTime ? 'ok' : '') + '" style="margin-top:0"><div class="tf-title">Notebook &middot; ' + (res.firstTime ? 'New statement logged' : 'Statement already logged') + '</div>' +
            (res.firstTime ? 'The statement has been added as a character-category clue.' : 'This interview is already in your notebook, so no duplicate clue was added.') +
            ' Cross-check it against badge records, the access audit and the testimony of other staff.' +
          '</div>' +
        '</div>' +
      '</div>';
    entry.setBody(body);
    setFoot(entry, FOOT_CLOSE + '<button type="button" class="btn cyan js-open-notebook">Open Notebook</button>');
    if (res.firstTime && res.clue) {
      play('clue');
      toast('Statement logged: ' + (res.clue.title || 'new clue'), 'clue', 2600);
    } else {
      play('click');
    }
    if (UI.updateHud) UI.updateHud(true);
    return entry;
  }

  // ------------------------------------------------------------------ notebook helpers
  var NB_CAT_LABEL = { electrical: 'Electrical', tissue: 'Tissue', depth: 'Depth', anatomy: 'Anatomy', character: 'Character', access: 'Access', math: 'Maths' };
  var NB_DIMS = ['ventricle', 'region', 'depth', 'size'];
  var NB_DIM_LABEL = { ventricle: 'Ventricle', region: 'Region', depth: 'Depth layer', size: 'Size' };
  function nbCatLabel(id) { return NB_CAT_LABEL[id] || (catInfo(id).name || id || 'Other'); }
  function nbValueLabel(dim, val) {
    if (dim === 'ventricle') return val === 'RV' ? 'Right ventricle' : (val === 'LV' ? 'Left ventricle' : String(val));
    if (dim === 'depth') return depthNameOf(val);
    if (dim === 'size') return sizeNameOf(val);
    return String(val);
  }
  function clueIsUsable(cl) { return !!(cl && !cl.debunked && !cl.isFalse); }
  function clueSuspectParts(cl, usable) {
    var parts = [];
    if (cl.supportsSuspect) parts.push({ txt: 'Points toward ' + shortName(cl.supportsSuspect), color: '#ffb3c0' });
    if (cl.exoneratesSuspect) parts.push({ txt: 'Exonerates ' + shortName(cl.exoneratesSuspect), color: '#9ff0d2' });
    if (cl.explainsSuspect) parts.push({ txt: 'Explains ' + shortName(cl.explainsSuspect), color: '#bfe8ff' });
    if (cl.aboutSuspect) parts.push({ txt: 'Statement about ' + shortName(cl.aboutSuspect), color: 'var(--dim)' });
    if (!usable && (cl.supportsSuspect || cl.exoneratesSuspect || cl.explainsSuspect)) return [{ txt: 'Suspect link ignored: this document is not reliable', color: '#ffb3c0' }];
    return parts;
  }
  function clueDataText(cl) {
    if (cl == null || cl.data == null || cl.data === '') return '';
    if (typeof cl.data === 'string') return cl.data;
    try { return JSON.stringify(cl.data); } catch (e) { return String(cl.data); }
  }
  function clueFlagHtml(cl) {
    if (cl.debunked) return '<div class="cfg-note" style="color:#9ff0d2;margin-top:.2rem"><b>DEBUNKED:</b> This planted report has been checked and exposed. Its claims no longer count as evidence, but it still explains how someone tried to mislead the investigation.</div>';
    if (cl.isFalse) return '<div class="cfg-note" style="color:#ffcfd6;margin-top:.2rem"><b>UNVERIFIED REPORT:</b> This document was not produced by the normal investigation process. Verify it independently before trusting anything it claims.</div>';
    return '';
  }
  function notebookDetailHtml(cl, clues) {
    if (!cl) return '<div class="nb-detail"><div class="nb-empty">Select a clue card to read it. Use <b>Compare clues</b> to check whether two records agree, conflict or depend on the same hidden detail.</div></div>';
    var cat = catInfo(cl.category);
    var found = [], seen = {}, unknown = 0;
    (cl.related || []).forEach(function (rid) {
      if (!rid || seen[rid]) return; seen[rid] = 1;
      var r = Game.getClue(rid);
      if (r) found.push(r); else unknown++;
    });
    var sup = clueSuspectParts(cl, clueIsUsable(cl));
    var marks = [['important', 'Important'], ['suspicious', 'Suspicious'], ['verified', 'Verified']];
    var html = '<div class="nb-detail">' +
      '<div class="nd-cat" style="color:' + esc(cat.color || 'var(--cyan)') + '">' + esc(nbCatLabel(cl.category)) + '</div>' +
      '<div class="nd-title">' + esc(cl.title || cl.id) + '</div>' +
      '<div class="nd-room">Source: ' + esc(cl.room || 'Unknown location') + '</div>' +
      '<div class="nd-desc">' + esc(cl.description || cl.desc || 'No description recorded.') + '</div>' +
      (clueDataText(cl) ? '<div class="nd-data">' + esc(clueDataText(cl)) + '</div>' : '') +
      clueFlagHtml(cl) +
      (sup.length ? '<div><div class="nd-cat">Suspect links</div><div class="nd-related" style="margin-top:.25rem">' + sup.map(function (s) { return '<span class="nd-rel-chip" style="color:' + s.color + '">' + esc(s.txt) + '</span>'; }).join('') + '</div></div>' : '') +
      '<div><div class="nd-cat">Linked records</div>' +
        (found.length || unknown ? '<div class="nd-related" style="margin-top:.25rem">' + found.map(function (r) {
          return '<button type="button" class="nd-rel-chip" data-nbrel="' + esc(r.id) + '" style="cursor:pointer">' + esc(r.title || r.id) + '</button>';
        }).join('') + (unknown ? '<span class="nd-rel-chip" style="opacity:.7">' + unknown + ' linked record' + (unknown > 1 ? 's' : '') + ' not yet collected</span>' : '') + '</div>' : '<div class="cfg-note" style="margin-top:.2rem">No linked records identified yet.</div>') +
      '</div>' +
      '<div class="nb-mark-row"><span class="nd-cat">Your mark</span>' + marks.map(function (m) {
        return '<button type="button" class="nb-mark-btn ' + m[0] + (cl.mark === m[0] ? ' active' : '') + '" data-nbmark="' + m[0] + '">' + m[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="guide-note">Marks and the private suspect board are working notes for you only. They never affect who is guilty.</div>' +
    '</div>';
    return html;
  }
  function notebookCompareAnalysis(a, b) {
    var usableA = clueIsUsable(a), usableB = clueIsUsable(b);
    var aD = usableA ? (a.supports || {}) : {}, bD = usableB ? (b.supports || {}) : {};
    var shared = [], conflicts = [], oneSided = [];
    NB_DIMS.forEach(function (dim) {
      var av = Array.isArray(aD[dim]) ? aD[dim] : [], bv = Array.isArray(bD[dim]) ? bD[dim] : [];
      if (av.length && bv.length) {
        var ov = av.filter(function (v) { return bv.indexOf(v) >= 0; });
        if (ov.length) shared.push({ dim: dim, vals: ov });
        else conflicts.push({ dim: dim, av: av, bv: bv });
      } else if (av.length) oneSided.push({ dim: dim, vals: av, side: 'A' });
      else if (bv.length) oneSided.push({ dim: dim, vals: bv, side: 'B' });
    });
    var cls, title, text;
    var flags = [];
    if (a.isFalse && !a.debunked) flags.push('A is an unverified report');
    if (b.isFalse && !b.debunked) flags.push('B is an unverified report');
    if (a.debunked) flags.push('A is a debunked false report');
    if (b.debunked) flags.push('B is a debunked false report');
    var dimText = function (d) { return NB_DIM_LABEL[d.dim] + ' (' + d.vals.map(function (v) { return nbValueLabel(d.dim, v); }).join(', ') + ')'; };
    if (conflicts.length) {
      cls = 'conflict'; title = 'Evidence conflicts';
      text = 'These clues cannot both be true as stated: ' + conflicts.map(function (c) {
        return '<b>' + esc(NB_DIM_LABEL[c.dim]) + '</b> (A implies ' + esc(c.av.map(function (v) { return nbValueLabel(c.dim, v); }).join(' / ')) + '; B implies ' + esc(c.bv.map(function (v) { return nbValueLabel(c.dim, v); }).join(' / ')) + ')';
      }).join('; ') + '. At least one is mistaken, altered or based on a wrong assumption. Re-check their sources and supporting data.';
    } else if (flags.length) {
      cls = 'warn'; title = 'Check reliability first';
      text = esc(flags.join('; ')) + '. An unverified or debunked document cannot confirm or overturn reliable evidence. Read the source warning and verify it before using any claim.';
    } else if (shared.length) {
      cls = 'good'; title = 'Compatible &middot; constraints overlap';
      text = 'Both clues narrow the hidden scar in the same direction: ' + shared.map(function (s) { return '<b>' + esc(NB_DIM_LABEL[s.dim]) + '</b> (' + esc(s.vals.map(function (v) { return nbValueLabel(s.dim, v); }).join(', ')) + ')'; }).join('; ') + '. They reinforce each other on those dimensions.';
    } else if (oneSided.length < NB_DIMS.length && (Object.keys(aD).length || Object.keys(bD).length)) {
      var aHas = NB_DIMS.some(function (d) { return Array.isArray(aD[d]) && aD[d].length; });
      var bHas = NB_DIMS.some(function (d) { return Array.isArray(bD[d]) && bD[d].length; });
      if (aHas && bHas) {
        cls = 'good'; title = 'Compatible &middot; complementary constraints';
        text = 'The clues narrow different target dimensions, so they do not conflict. Used together they add complementary constraints rather than duplicating the same one.';
      } else {
        cls = 'warn'; title = 'One-sided constraint';
        text = 'Only one of these clues constrains ventricle, region, depth or size. The other adds context or suspect information but cannot confirm or contradict that constraint.';
      }
    } else {
      cls = 'warn'; title = 'No scar constraint to compare';
      text = 'Neither clue narrows the target scar dimensions. Use the suspect links and linked records below to see how they relate.';
    }
    var chips = [];
    shared.forEach(function (s) { chips.push({ cls: 'green', txt: 'Agree: ' + NB_DIM_LABEL[s.dim] + ' (' + s.vals.map(function (v) { return nbValueLabel(s.dim, v); }).join(', ') + ')' }); });
    conflicts.forEach(function (c) { chips.push({ cls: 'red', txt: 'Conflict: ' + NB_DIM_LABEL[c.dim] }); });
    oneSided.forEach(function (o) { if (o.side) chips.push({ cls: 'dim', txt: 'Only ' + (o.side === 'A' ? 'A' : 'B') + ' constrains ' + NB_DIM_LABEL[o.dim] + '(' + o.vals.map(function (v) { return nbValueLabel(o.dim, v); }).join(', ') + ')' }); });
    function dimsPhrase(d) { return NB_DIM_LABEL[d.dim] + ' (' + d.vals.map(function (v) { return nbValueLabel(d.dim, v); }).join(', ') + ')'; }
    var notes = [];
    var aSup = usableA ? a.supportsSuspect : null, bSup = usableB ? b.supportsSuspect : null;
    var aExo = usableA ? a.exoneratesSuspect : null, bExo = usableB ? b.exoneratesSuspect : null;
    if (aSup && bSup) {
      if (aSup === bSup) notes.push({ cls: 'good', txt: 'Both clues point toward <b>' + esc(shortName(aSup)) + '</b>. Two independent indications strengthen the suspicion.' });
      else notes.push({ cls: 'warn', txt: 'The clues point toward different people (<b>' + esc(shortName(aSup)) + '</b> and <b>' + esc(shortName(bSup)) + '</b>). A case can have more than one imposter, so this is not a contradiction.' });
    }
    if (aSup && bExo && aSup === bExo) notes.push({ cls: 'warn', txt: 'Tension around <b>' + esc(shortName(aSup)) + '</b>: one clue points toward them while the other exonerates them. Check which record is stronger and more reliable.' });
    if (aExo && bSup && aExo === bSup) notes.push({ cls: 'warn', txt: 'Tension around <b>' + esc(shortName(bSup)) + '</b>: one clue points toward them while the other exonerates them. Check which record is stronger and more reliable.' });
    if (aExo && bExo && aExo === bExo) notes.push({ cls: 'good', txt: 'Both clues exonerate <b>' + esc(shortName(aExo)) + '</b>, making them a less likely imposter.' });
    if (usableA && usableB && a.explainsSuspect && a.explainsSuspect === b.explainsSuspect) notes.push({ cls: 'good', txt: 'Both clues offer innocent explanations for <b>' + esc(shortName(a.explainsSuspect)) + '</b>. That weakens suspicion unless other evidence contradicts the explanations.' });
    var sharedRel = [];
    (a.related || []).forEach(function (rid) {
      if (rid === a.id || rid === b.id) return;
      if ((b.related || []).indexOf(rid) >= 0 && sharedRel.indexOf(rid) < 0) {
        var rc = Game.getClue(rid);
        if (rc) sharedRel.push(rc.title || rid);
      }
    });
    if (sharedRel.length) notes.push({ cls: 'warn', txt: 'Both clues link to the same record' + (sharedRel.length > 1 ? 's' : '') + ': <b>' + sharedRel.map(esc).join('</b>, <b>') + '</b>. Open that record to see how the two lines of evidence meet.' });
    return { cls: cls, title: title, text: text, chips: chips, notes: notes, shared: shared, conflicts: conflicts, oneSided: oneSided };
  }

  function notebookCompareHtml(sel) {
    var cards = '';
    sel.forEach(function (cl) {
      var parts = clueSuspectParts(cl, clueIsUsable(cl));
      cards += '<div class="cmp-clue"><b>' + esc(cl.title || cl.id) + '</b>' + esc(cl.description || '') +
        '<div class="nd-cat" style="margin-top:.25rem">' + esc(nbCatLabel(cl.category)) + '</div>' +
        (parts.length ? '<div style="margin-top:.25rem;color:#ffcfd6">' + esc(parts.map(function (p) { return p.txt; }).join('; ')) + '</div>' : '') +
        (cl.isFalse && !cl.debunked ? '<div style="margin-top:.2rem;color:#ffb3c0"><b>UNVERIFIED</b></div>' : '') +
        (cl.debunked ? '<div style="margin-top:.2rem;color:#9ff0d2"><b>DEBUNKED</b></div>' : '') +
      '</div>';
    });
    for (var i = sel.length; i < 2; i++) cards += '<div class="cmp-clue" style="border-style:dashed;opacity:.72"><b>Pick another clue</b>Select ' + (i === 0 ? 'a first' : 'a second') + ' card from the list on the left.</div>';
    var verdict, chips = '', notes = '';
    if (sel.length < 2) {
      verdict = '<div class="cmp-verdict warn"><b>Select two clues.' + '</b> Compare mode checks whether two records constrain ventricle, region, depth layer or size in compatible ways. At least two reliable clues that agree are stronger than one; unverified documents do not corroborate anything.</div>';
    } else {
      var an = notebookCompareAnalysis(sel[0], sel[1]);
      verdict = '<div class="cmp-verdict ' + an.cls + '"><b>' + an.title + '.</b> ' + an.text + '</div>';
      if (an.chips.length) chips = '<div class="cmp-dim">' + an.chips.map(function (c) { return '<span class="chip ' + c.cls + '">' + esc(c.txt) + '</span>'; }).join('') + '</div>';
      if (an.notes.length) notes = an.notes.map(function (n) { return '<div class="cmp-verdict ' + n.cls + '">' + n.txt + '</div>'; }).join('');
    }
    return '<div class="nb-compare">' +
      '<div class="cmp-head"><div class="cmp-title">Compare evidence</div><button type="button" class="btn ghost sm" data-cmp-exit="1">Exit compare</button></div>' +
      '<div class="cmp-clues">' + cards + '</div>' + verdict + chips + notes +
      '<div class="guide-note">Compare mode is a reasoning aid, not a verdict. Two clues can agree and still be weak or misleading if one is unreliable; always read the source, data and linked records.</div>' +
    '</div>';
  }
  function notebookCardHtml(cl, st) {
    var cmpSel = st.compare && st.cmp.indexOf(cl.id) >= 0;
    var active = !st.compare && st.selId === cl.id;
    return '<button type="button" class="nb-card' + (active ? ' active' : '') + (cmpSel ? ' compare-sel' : '') + '" data-nbcard="' + esc(cl.id) + '">' +
      (st.compare ? '<span class="nc-check">&#10003;</span>' : '') +
      '<span class="nc-main">' +
        '<span class="nc-title" style="display:block">' + esc(cl.title || cl.id) + '</span>' +
        '<span class="nc-meta">' +
          '<span class="nc-cat">' + esc(nbCatLabel(cl.category)) + '</span>' +
          (cl.mark ? '<span class="nc-mark ' + esc(cl.mark) + '">' + esc(cl.mark) + '</span>' : '') +
          (cl.isFalse && !cl.debunked ? '<span class="nc-flag false">UNVERIFIED</span>' : '') +
          (cl.debunked ? '<span class="nc-flag debunked">DEBUNKED</span>' : '') +
        '</span>' +
      '</span>' +
    '</button>';
  }
  function notebookHtml(st) {
    var clues = Game.getClues() || [];
    var cats = (HI.CLUE_CATEGORIES || []).map(function (c) { return c.id; });
    if (!cats.length) cats = ['electrical', 'tissue', 'depth', 'anatomy', 'character', 'access', 'math'];
    var tabs = [{ id: 'all', label: 'All' }].concat(cats.map(function (id) { return { id: id, label: nbCatLabel(id) }; }));
    var counts = { all: clues.length };
    clues.forEach(function (c) { counts[c.category] = (counts[c.category] || 0) + 1; });
    if (tabs.every(function (t) { return t.id !== st.tab; })) st.tab = 'all';
    var filtered = st.tab === 'all' ? clues.slice() : clues.filter(function (c) { return c.category === st.tab; });
    var tabsHtml = tabs.map(function (t) {
      return '<button type="button" class="nb-tab' + (st.tab === t.id ? ' active' : '') + '" data-nbtab="' + esc(t.id) + '">' + esc(t.label) + '<small>' + (counts[t.id] || 0) + '</small></button>';
    }).join('');
    var listHtml = filtered.length ? filtered.map(function (c) { return notebookCardHtml(c, st); }).join('') :
      '<div class="nb-empty">No clues in this category yet. Explore rooms, interview staff and check the access records. The notebook only records evidence you have actually collected.</div>';
    var canCompare = clues.length >= 2;
    var tools = '<div style="display:flex;align-items:center;justify-content:space-between;gap:.4rem;flex-wrap:wrap;font-size:.68rem;color:var(--dim2)">' +
      '<span>' + filtered.length + ' shown &middot; ' + clues.length + ' total' + (st.compare ? ' &middot; <b style="color:var(--violet)">' + st.cmp.length + '/2 selected</b>' : '') + '</span>' +
      '<button type="button" class="nb-tab' + (st.compare ? ' active' : '') + '" data-nbcompare-toggle="1"' + (!canCompare && !st.compare ? ' disabled style="opacity:.45"' : '') + '>' + (st.compare ? 'Finish comparing' : 'Compare clues') + '</button>' +
    '</div>';
    var rightHtml;
    if (st.compare) {
      var sel = st.cmp.map(function (id) { return Game.getClue(id); }).filter(Boolean);
      rightHtml = notebookCompareHtml(sel);
    } else {
      var selCl = st.selId ? Game.getClue(st.selId) : null;
      rightHtml = notebookDetailHtml(selCl, clues);
    }
    return '<div class="nb-layout">' +
      '<div class="nb-list-col"><div class="nb-tabs">' + tabsHtml + '</div>' + tools + '<div class="nb-list" id="nbList">' + listHtml + '</div></div>' +
      '<div class="nb-detail-col">' + rightHtml + '</div>' +
    '</div>';
  }

  // ------------------------------------------------------------------ evidence notebook
  function openNotebook() {
    if (UI.currentScreen() !== 'game' || !Game.getRun()) return null;
    var existing = UI.modalById('notebook');
    if (existing) return existing;
    var entry = UI.openModal({
      id: 'notebook', size: 'xl', kicker: 'Evidence &middot; Working Notes', title: 'Evidence Notebook',
      body: '', foot: '', closable: true, selectable: true
    });
    if (!entry) return null;
    setFoot(entry, FOOT_CLOSE + '<button type="button" class="btn cyan js-open-board">Suspect Board</button>');
    var st = { tab: 'all', selId: null, compare: false, cmp: [] };
    function draw() {
      var clues = Game.getClues() || [];
      var cats = (HI.CLUE_CATEGORIES || []).map(function (c) { return c.id; });
      if (st.tab !== 'all' && cats.indexOf(st.tab) < 0) st.tab = 'all';
      if (st.compare) st.cmp = st.cmp.filter(function (id) { return !!Game.getClue(id); }).slice(0, 2);
      var filtered = st.tab === 'all' ? clues : clues.filter(function (c) { return c.category === st.tab; });
      if (!st.compare) {
        var keep = st.selId && filtered.some(function (c) { return c.id === st.selId; });
        if (!keep) st.selId = filtered.length ? filtered[0].id : null;
      }
      entry.setBody(notebookHtml(st));
      bind();
    }
    function bind() {
      var root = entry.modal;
      if (!root) return;
      root.querySelectorAll('[data-nbtab]').forEach(function (b) {
        b.addEventListener('click', function () {
          play('click');
          st.tab = b.getAttribute('data-nbtab') || 'all';
          draw();
        });
      });
      var cmpBtn = root.querySelector('[data-nbcompare-toggle]');
      if (cmpBtn) cmpBtn.addEventListener('click', function () {
        var clues = Game.getClues() || [];
        if (!st.compare && clues.length < 2) { toast('Collect at least two clues before comparing evidence.', 'info', 2200); return; }
        play('click');
        st.compare = !st.compare;
        st.cmp = [];
        draw();
      });
      var exitBtn = root.querySelector('[data-cmp-exit]');
      if (exitBtn) exitBtn.addEventListener('click', function () { play('click'); st.compare = false; st.cmp = []; draw(); });
      root.querySelectorAll('[data-nbcard]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-nbcard');
          if (!Game.getClue(id)) return;
          if (st.compare) {
            var i = st.cmp.indexOf(id);
            if (i >= 0) st.cmp.splice(i, 1);
            else if (st.cmp.length >= 2) { toast('Compare holds two clues. Remove one before adding another.', 'info', 2200); return; }
            else st.cmp.push(id);
          } else {
            st.selId = id;
          }
          play('click');
          draw();
        });
      });
      root.querySelectorAll('[data-nbrel]').forEach(function (b) {
        b.addEventListener('click', function () {
          var rid = b.getAttribute('data-nbrel');
          if (!Game.getClue(rid)) { toast('That linked record has not been collected yet.', 'info', 2200); return; }
          play('click');
          st.tab = 'all'; st.compare = false; st.cmp = []; st.selId = rid;
          draw();
        });
      });
      root.querySelectorAll('[data-nbmark]').forEach(function (b) {
        b.addEventListener('click', function () {
          var cl = st.selId ? Game.getClue(st.selId) : null;
          if (!cl) return;
          var mark = b.getAttribute('data-nbmark');
          cl.mark = cl.mark === mark ? '' : mark;
          if (Game.saveNow) { try { Game.saveNow(); } catch (e) {} }
          play('click');
          draw();
        });
      });
    }
    draw();
    return entry;
  }

  // ------------------------------------------------------------------ suspect board
  function openSuspectBoard() {
    if (UI.currentScreen() !== 'game' || !Game.getRun()) return null;
    var existing = UI.modalById('suspects');
    if (existing) return existing;
    var run = Game.getRun();
    if (!run.suspectMarks) run.suspectMarks = {};
    if (!run.suspectNotes) run.suspectNotes = {};
    var marks = run.suspectMarks, notes = run.suspectNotes;
    var entry = UI.openModal({
      id: 'suspects', size: 'xl', kicker: 'Investigation &middot; Private Board', title: 'Suspect Board',
      body: '', foot: '', closable: true
    });
    if (!entry) return null;
    setFoot(entry, FOOT_CLOSE + '<button type="button" class="btn cyan js-open-notebook">Evidence Notebook</button>');
    function saveNow() { if (Game.saveNow) { try { Game.saveNow(); } catch (e) {} } }
    function cardHtml(e) {
      var id = e.id, m = e.meta || charMeta(id);
      var elim = Game.getEliminated(id);
      var susp = Game.suspicion(id);
      var cls = 'sb-card';
      if (elim) cls += ' removed ' + (elim.role === 'imposter' ? 'imposter-revealed' : 'innocent-revealed');
      var top = '<div class="sb-top"><div class="sb-ava">' + avatarChar(id) + '</div><div class="sb-who"><div class="sb-name">' + esc(m.name || m.short || id) + '</div><div class="sb-job">' + esc(m.profession || 'Hospital staff') + '</div></div>' +
        (elim ? '<span class="chip ' + (elim.role === 'imposter' ? 'red' : 'green') + '">' + (elim.role === 'imposter' ? 'IMPOSTER' : 'INNOCENT') + '</span>' : '') + '</div>';
      var html = '<div class="' + cls + '">' + top;
      if (elim) {
        html += '<div class="cfg-note"><b>Removed by vote</b> in meeting round ' + esc(elim.round || '?') + ' with ' + esc(elim.voteCount || 0) + ' vote' + (elim.voteCount === 1 ? '' : 's') + '. Revealed role: <b>' + (elim.role === 'imposter' ? 'IMPOSTER' : 'INNOCENT') + '</b>.</div>';
      } else {
        var pct = Math.max(0, Math.min(100, Math.round((+susp.score || 0) * 10)));
        html += '<div class="sb-susp"><div class="sb-meter"><i style="width:' + pct + '%"></i></div><div class="sb-score">suspicion ' + esc(Math.round((+susp.score || 0) * 10) / 10) + '</div></div>';
        if (susp.reasons && susp.reasons.length) {
          html += '<div class="sb-reasons"><b>Evidence pointing toward them:</b> ' + susp.reasons.slice(0, 4).map(esc).join('; ') + (susp.reasons.length > 4 ? '; +' + (susp.reasons.length - 4) + ' more' : '') + '.</div>';
        }
        if ((+susp.score || 0) < 0) html += '<div class="cfg-note">Exonerating or explanatory clues currently outweigh the suspicion (' + esc(Math.round((+susp.score || 0) * 10) / 10) + '). Negative weight has no reasons listed above.</div>';
        else if (!susp.reasons || !susp.reasons.length) html += '<div class="cfg-note">No collected clue currently points toward this character. That is not proof of innocence.</div>';
      }
      if (e.statement && e.statement.text) {
        html += '<div class="sb-statement"><b>Recorded statement</b>' + esc(e.statement.text) + '<div style="margin-top:.25rem;color:var(--dim)">Claimed location: ' + esc(e.statement.claim || 'not stated') + '</div></div>';
      }
      if (!elim) {
        var cur = marks[id] || '';
        var btns = [['watch', 'Watch'], ['cleared', 'Cleared'], ['', 'No tag']];
        html += '<div class="sb-marks"><span class="cfg-note" style="margin-right:auto;align-self:center">Private tag (click active to clear)</span>' + btns.map(function (b) {
          return '<button type="button" class="sb-mark ' + (b[0] || 'none') + (cur === b[0] ? ' active' : '') + '" data-sbmark="' + b[0] + '" data-sbid="' + esc(id) + '">' + b[1] + '</button>';
        }).join('') + '</div>';
      }
      html += '<textarea class="sb-note" data-sbnote="' + esc(id) + '" maxlength="400" placeholder="Private note: alibi, contradiction, evidence to check...">' + esc(notes[id] || '') + '</textarea>';
      html += '</div>';
      return html;
    }
    function draw() {
      var list = Game.getStatements() || [];
      var body = '<div class="cfg-note" style="margin-bottom:.45rem">Private working board &middot; suspicion scores and reasons come only from clues you have collected and verified. A profession never determines who is an imposter. Notes and tags stay on this device.</div>' +
        '<div class="sb-grid">' + (list.length ? list.map(cardHtml).join('') : '<div class="nb-empty">No character statements are available yet. Explore the hospital and interview the staff.</div>') + '</div>';
      var sc = entry.bodyEl ? entry.bodyEl.scrollTop : 0;
      entry.setBody(body);
      if (entry.bodyEl) entry.bodyEl.scrollTop = sc;
      bind();
    }
    function bind() {
      var root = entry.modal;
      if (!root) return;
      root.querySelectorAll('[data-sbmark]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-sbid');
          var m = b.getAttribute('data-sbmark') || '';
          var cur = marks[id] || '';
          marks[id] = (m === '' || cur === m) ? '' : m;
          play('click');
          saveNow();
          draw();
        });
      });
      root.querySelectorAll('[data-sbnote]').forEach(function (ta) {
        var id = ta.getAttribute('data-sbnote');
        ta.addEventListener('input', function () { notes[id] = ta.value; });
        ta.addEventListener('change', function () { notes[id] = ta.value; saveNow(); });
        ta.addEventListener('blur', function () { notes[id] = ta.value; saveNow(); });
      });
    }
    addCleanup(entry, function () { saveNow(); });
    draw();
    return entry;
  }

  // ------------------------------------------------------------------ hospital map
  function openMap() {
    if (UI.currentScreen() !== 'game' || !Game.getRun()) return null;
    var existing = UI.modalById('map');
    if (existing) return existing;
    var run = Game.getRun();
    var entry = UI.openModal({
      id: 'map', size: 'xl', kicker: 'Navigation &middot; Hospital Map', title: 'Hospital Map',
      body: '', foot: '', closable: true
    });
    if (!entry) return null;
    setFoot(entry, FOOT_CLOSE);
    var here = (HI.World && HI.World.getRoom) ? HI.World.getRoom() : (run.currentRoom || 'corridor');
    var act = Game.activeSabotage ? Game.activeSabotage() : null;
    var rooms = (run.level && run.level.rooms) ? run.level.rooms.slice() : [];
    if (rooms.indexOf('corridor') < 0) rooms.unshift('corridor');
    var notice = '';
    if (act) {
      notice = feedbackHtml('warn', 'Active sabotage: ' + (act.remaining != null ? fmtTime(act.remaining) + ' remaining' : 'in progress'),
        '<b>' + esc(act.title || 'Sabotage') + '</b> in ' + esc(roomMeta(act.targetRoom).name) + '. ' + esc(act.context || '') +
        '<br>Recovery console: <b>Main Corridor access panel</b> for the ' + esc(roomMeta(act.targetRoom).name) + '. Evidence is never permanently destroyed. If it is not recovered in time the disruption clears by itself but unfinished tasks may have to be revisited.');
    }
    var cards = rooms.map(function (rid) {
      var rm = roomMeta(rid);
      var isHere = rid === here;
      var locked = Game.roomLocked ? Game.roomLocked(rid) : false;
      var tis = [];
      try { tis = Game.tasksInRoom(rid) || []; } catch (e) { tis = []; }
      tis = tis.filter(function (ti) { return !(ti.dynamic && ti.done) && !((ti.task || ti).dynamic && ti.done); });
      var taskHtml = tis.length ? tis.map(function (ti) {
        var t = ti.task || ti;
        var dys = !!(ti.dynamic || t.dynamic);
        var cls = ti.done ? 'done' : (ti.blocked ? 'blocked' : (ti.available ? 'open' : 'locked'));
        var label = (dys ? 'Recover: ' : '') + fill(t.title || t.heading || 'Task');
        return '<div class="map-task ' + cls + '"><span class="mt-dot"></span><span>' + esc(label) + (ti.done ? ' &middot; done' : '') + '</span></div>';
      }).join('') : '<div class="cfg-note">No investigation tasks in this room.</div>';
      var clsCard = 'map-room' + (isHere ? ' current' : '') + (locked ? ' locked' : '');
      var badge = isHere ? '<span class="chip cyan">You are here</span>' : (locked ? '<span class="chip red">Locked down</span>' : '<span class="chip dim">' + Math.max(0, tis.filter(function (ti) { return !ti.done; }).length) + ' open</span>');
      var dis = isHere || locked;
      var btn = '<button type="button" class="btn ' + (dis ? 'ghost' : 'cyan') + ' sm" data-mtravel="' + esc(rid) + '"' + (dis ? ' disabled' : '') + '>' + (isHere ? 'Current' : (locked ? 'Locked' : 'Travel')) + '</button>';
      return '<div class="' + clsCard + '">' +
        '<div class="mr-head"><div class="mr-ico" style="color:' + esc(rm.accent || 'var(--cyan)') + '">' + esc(UI.roomCode ? UI.roomCode(rid) : String(rid).slice(0, 3).toUpperCase()) + '</div><div class="mr-name">' + esc(rm.name || rid) + '</div></div>' +
        '<div class="mr-desc">' + esc(rm.desc || '') + '</div>' +
        '<div class="mr-tasks">' + taskHtml + '</div>' +
        '<div class="mr-foot">' + badge + btn + '</div>' +
      '</div>';
    }).join('');
    entry.setBody(notice + '<div class="map-grid">' + cards + '</div>');
    entry.modal.querySelectorAll('[data-mtravel]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.disabled) return;
        var rid = b.getAttribute('data-mtravel');
        if (rid === here) return;
        if (Game.roomLocked && Game.roomLocked(rid)) { toast(roomMeta(rid).name + ' is locked down by sabotage.', 'warn'); return; }
        play('click');
        UI.closeModal(entry);
        if (UI.currentScreen() === 'game' && UI.travelRoom) UI.travelRoom(rid);
      });
    });
    return entry;
  }

  // ------------------------------------------------------------------ emergency meeting
  function openMeeting() {
    if (UI.currentScreen() !== 'game' || !Game.getRun()) return null;
    var existing = UI.modalById('meeting');
    if (existing) return existing;
    var call = Game.callMeeting ? Game.callMeeting() : { ok: false, reason: 'Meetings are unavailable.' };
    if (!call || !call.ok) { toast((call && call.reason) || 'A meeting cannot be called right now.', 'warn', 3200); return null; }
    var entry = UI.openModal({
      id: 'meeting', size: 'xl', kicker: 'Emergency Meeting &middot; #' + call.number, kickerClass: 'amber',
      title: 'Who should be removed?', body: '', foot: '', closable: false
    });
    if (!entry) return null;
    var present = call.present || [];
    var selected = null, voted = false;
    var leftTxt = call.meetingsLeft > 0 ? (call.meetingsLeft + ' emergency meeting' + (call.meetingsLeft === 1 ? '' : 's') + ' will remain after this one.') : 'This is the final emergency meeting of the investigation.';
    function candHtml(p) {
      var m = p.meta || charMeta(p.id);
      var s = Game.suspicion(p.id) || { score: 0, reasons: [] };
      var reason = (s.reasons && s.reasons.length) ? s.reasons.slice(0, 2).join('; ') : ((p.statement && p.statement.claim) ? ('Claimed: ' + p.statement.claim) : 'No direct evidence yet');
      return '<button type="button" class="meet-cand" data-mvote="' + esc(p.id) + '">' +
        '<span class="mc-ava">' + avatarChar(p.id) + '</span>' +
        '<span class="mc-info"><span class="mc-name" style="display:block">' + esc(m.short || m.name || p.id) + '</span><span class="mc-sub" style="display:block">' + esc(m.profession || 'Hospital staff') + '</span><span class="mc-reason">' + esc(reason) + '</span></span>' +
        '<span class="mc-radio"></span>' +
      '</button>';
    }
    var skipHtml = '<button type="button" class="meet-cand skip" data-mvote="skip"><span class="mc-ava txt">SKIP</span><span class="mc-info"><span class="mc-name" style="display:block">Skip vote</span><span class="mc-sub" style="display:block">Remove nobody this meeting</span><span class="mc-reason">Use this if the evidence does not justify removing anyone.</span></span><span class="mc-radio"></span></button>';
    var body = '<div class="meet-intro"><b>Meeting #' + call.number + '.</b> ' + esc(leftTxt) + ' Each character still on the floor has one vote; you have one vote too. Choose a character to remove or vote to skip. A tied vote or a skip removes nobody. Your choice is final once cast.</div>' +
      '<div class="meet-list" id="meetList">' + present.map(candHtml).join('') + skipHtml + '</div>' +
      '<div id="voteDetail" style="margin-top:.55rem"></div>';
    entry.setBody(body);
    setFoot(entry, '<div class="cfg-note" style="margin-right:auto;align-self:center">Meetings remaining after this: <b>' + call.meetingsLeft + '</b></div><button type="button" class="btn primary" id="meetVoteBtn" disabled>Cast Vote</button>');
    var root = entry.modal;
    var voteBtn = root.querySelector('#meetVoteBtn');
    var detail = root.querySelector('#voteDetail');
    function detailHtml(id) {
      if (id === 'skip') return feedbackHtml('warn', 'Vote to skip', 'No one will be removed from the floor. This still uses this emergency meeting and cannot be undone.');
      var m = charMeta(id);
      var stEntry = (Game.getStatements() || []).filter(function (x) { return x.id === id; })[0];
      var quote = stEntry && stEntry.statement && stEntry.statement.text ? '<br><b>Recorded statement:</b> "' + esc(stEntry.statement.text) + '"' : '';
      return feedbackHtml('warn', 'Vote for ' + (m.short || m.name || id), 'If this character has the unique highest vote they leave the floor for the rest of this level; their true role is revealed immediately. If the vote ties, nobody is removed.' + quote);
    }
    root.querySelectorAll('.meet-cand').forEach(function (b) {
      b.addEventListener('click', function () {
        if (voted) return;
        play('click');
        selected = b.getAttribute('data-mvote');
        root.querySelectorAll('.meet-cand').forEach(function (x) { x.classList.toggle('sel', x === b); });
        if (voteBtn) voteBtn.disabled = false;
        if (detail) detail.innerHTML = detailHtml(selected);
      });
    });
    function renderResult(res) {
      var headCls = 'tie', ico = '=', title = 'No one was removed', sub = 'The vote did not remove anyone.';
      if (res.tied) {
        headCls = 'tie'; ico = '='; title = 'Vote tied - nobody removed';
        sub = 'No single character or skip option had the unique highest vote. Nobody leaves the floor. Compare the statements and evidence before the next meeting.';
      } else if (res.ejectedId === 'player' || res.playerEjected) {
        headCls = 'ejected-innocent'; ico = '!'; title = 'You were removed from the floor';
        sub = 'The room voted you out. You continue as a remote analyst: you cannot call more meetings or vote, but you can still investigate, file the final report and reconstruct the scar.';
      } else if (res.role === 'imposter') {
        headCls = 'ejected-imposter'; ico = '*'; title = (res.ejectedName || shortName(res.ejectedId)) + ' was an IMPOSTER';
        sub = 'Role revealed: IMPOSTER. Removing them counts toward the imposter objective. Any other imposters are still hidden; the case does not end here.';
      } else if (res.role === 'innocent') {
        headCls = 'ejected-innocent'; ico = '!'; title = (res.ejectedName || shortName(res.ejectedId)) + ' was INNOCENT';
        sub = 'Role revealed: INNOCENT. An innocent colleague was removed by mistake; the real imposter or imposters remain on the floor.';
      }
      var labels = {};
      function targetLabel(k) {
        if (k === 'skip') return 'Skip';
        if (k === 'player') return 'You';
        var m = charMeta(k);
        return m.short || m.name || k;
      }
      var keys = Object.keys(res.counts || {}).filter(function (k) { return res.counts[k] > 0; });
      keys.sort(function (a, b) { return (res.counts[b] - res.counts[a]) || (a === 'skip' ? 1 : -1); });
      var maxCount = 1;
      keys.forEach(function (k) { if (res.counts[k] > maxCount) maxCount = res.counts[k]; });
      var tally = keys.length ? keys.map(function (k) {
        var pct = Math.round((res.counts[k] / maxCount) * 100);
        var full = targetLabel(k);
        return '<div class="vote-row"><div class="vr-name" title="' + esc(full) + '">' + esc(full) + '</div><div class="vr-bar"><i style="width:' + pct + '%"></i></div><div class="vr-count">' + res.counts[k] + '</div></div>';
      }).join('') : '<div class="cfg-note">No votes were recorded.</div>';
      var logs = (res.votes || []).map(function (v) {
        var voter = v.isPlayer ? 'You' : (v.voterName || shortName(v.voterId));
        var tgt = targetLabel(v.target);
        if (v.isPlayer) return '<div class="vote-line"><b>You</b> voted <b>' + esc(tgt) + '</b>.</div>';
        return '<div class="vote-line"><b>' + esc(voter) + '</b> voted <b>' + esc(tgt) + '</b>' + (v.note ? ' &mdash; ' + esc(v.note) : '') + '.</div>';
      }).join('');
      var runNow = Game.getRun();
      var meetingsLeft = runNow ? Math.max(0, runNow.meetingsLeft || 0) : 0;
      var bodyOut = '<div class="meet-result-head ' + headCls + '"><div class="mrh-ico">' + ico + '</div><div><div class="mrh-title">' + esc(title) + '</div><div class="mrh-sub">' + esc(sub) + '</div></div></div>' +
        '<div class="section-title">Vote tally</div><div class="vote-tally">' + tally + '</div>' +
        '<div class="section-title">Who voted for whom</div><div class="vote-log">' + logs + '</div>' +
        '<div class="cfg-note" style="margin-top:.45rem">Meetings remaining: <b>' + meetingsLeft + '</b>. Voting does not reveal how many imposters remain hidden.</div>';
      entry.setTitle('Meeting #' + res.meetingNumber + ' &middot; Result');
      entry.setBody(bodyOut);
      entry.opts.closable = true;
      setFoot(entry, doneFoot());
      if (res.tied) play('click'); else if (res.role === 'imposter') play('success'); else play('fail');
    }
    if (voteBtn) voteBtn.addEventListener('click', function () {
      if (voted || !selected) return;
      play('click');
      voted = true; voteBtn.disabled = true;
      root.querySelectorAll('.meet-cand').forEach(function (x) { x.disabled = true; });
      var res = Game.finishMeeting(selected);
      if (entry.closed || UI.currentScreen() !== 'game') return;
      if (!res || !res.ok) {
        voted = false; voteBtn.disabled = false;
        root.querySelectorAll('.meet-cand').forEach(function (x) { x.disabled = false; });
        toast((res && res.message) || 'The vote could not be completed.', 'warn', 3200);
        return;
      }
      try { if (HI.World && HI.World.syncNPCs) HI.World.syncNPCs(); } catch (e) {}
      if (UI.updateHud) UI.updateHud(true);
      renderResult(res);
    });
    return entry;
  }

  // ------------------------------------------------------------------ pause menu
  function openPause() {
    if (UI.currentScreen() !== 'game' || !Game.getRun()) return null;
    var existing = UI.modalById('pause');
    if (existing) return existing;
    var run = Game.getRun();
    var entry = UI.openModal({
      id: 'pause', size: 'md', kicker: 'Paused', title: 'Investigation Paused',
      body: '', foot: false, closable: true, pauseGame: true
    });
    if (!entry) return null;
    var prog = baseProgress(run);
    var stat = function (label, val, color) {
      return '<div class="panel" style="padding:.4rem .45rem;min-width:0"><div style="font-family:var(--ff-title);font-weight:800;font-size:1.05rem;color:' + (color || '#fff') + '">' + esc(val) + '</div><div style="font-size:.62rem;letter-spacing:.07em;text-transform:uppercase;color:var(--dim)">' + esc(label) + '</div></div>';
    };
    entry.setBody('<div class="cfg-note">The case clock is paused while this menu is open. Your progress in this run is kept if you save and exit.</div>' +
      '<div class="pause-stats">' + stat('Time left', fmtTime(run.timeLeft)) + stat('Score', fmtInt(run.score), 'var(--cyan)') + stat('Clues', String((run.clues || []).length), 'var(--green)') + stat('Base tasks', prog.done + '/' + prog.total, 'var(--amber)') + '</div>' +
      '<div class="pause-btns">' +
        '<button type="button" class="btn primary" id="pauseResume">Resume Investigation</button>' +
        '<button type="button" class="btn ghost" id="pauseHowTo">How to Play</button>' +
        '<button type="button" class="btn ghost" id="pauseSaveExit">Save &amp; Exit to Menu</button>' +
        '<button type="button" class="btn danger" id="pauseAbandon">Abandon Investigation</button>' +
      '</div>' +
      '<div class="pause-note">Save &amp; Exit keeps this run so you can continue from the main menu. Abandon ends this attempt and discards the current run and its sealed case.</div>');
    var root = entry.modal;
    var resume = root.querySelector('#pauseResume');
    if (resume) resume.addEventListener('click', function () { play('click'); UI.closeModal(entry); });
    var how = root.querySelector('#pauseHowTo');
    if (how) how.addEventListener('click', function () { play('click'); openHowToModal(); });
    var saveExit = root.querySelector('#pauseSaveExit');
    if (saveExit) saveExit.addEventListener('click', function () {
      play('click');
      if (Game.saveNow) { try { Game.saveNow(); } catch (e) {} }
      UI.closeAllModals(true);
      UI.show('menu');
      toast('Investigation saved. Continue it from the main menu.', 'success', 2800);
    });
    var abandon = root.querySelector('#pauseAbandon');
    if (abandon) abandon.addEventListener('click', function () {
      play('click');
      UI.confirm({
        kicker: 'Abandon Investigation', title: 'Abandon this attempt?', danger: true,
        body: 'This ends the current attempt immediately and discards the active run and its sealed case. Notebook marks from this run will be lost.',
        confirmText: 'Abandon Attempt', cancelText: 'Keep Playing',
        onConfirm: function () {
          if (Game.abandonActive) Game.abandonActive();
          UI.closeAllModals(true);
          UI.show('menu');
          toast('Investigation abandoned.', 'warn', 2800);
        }
      });
    });
    return entry;
  }

  // ------------------------------------------------------------------ tutorial
  function openTutorial() {
    if (UI.currentScreen() !== 'game' || !Game.getRun()) return null;
    var existing = UI.modalById('tutorial');
    if (existing) return existing;
    var tips = [
      { t: 'Move and interact', d: 'Use the joystick at the bottom-left to walk through rooms. When a glowing object or a person is in reach, press the red Interact button at the bottom-right (or press E / Space). Doors and corridor signs also respond to Interact.' },
      { t: 'Two separate objectives', d: 'Every case hides secret imposters among the hospital staff AND a simulated fibrotic scar inside the ventricular wall. Identify every imposter and reconstruct the scar ventricle, region, depth layer and size category. One objective can succeed without the other, giving a Partial Victory.' },
      { t: 'Evidence and mathematics', d: 'Inspect rooms, run access audits, interview staff and solve university-level differentiation or integration tasks. Use the on-screen keypad or type your expression. Hints and worked solutions reduce task points but never lock you out. Interview statements and documents feed the Evidence Notebook and Suspect Board; professions never decide who is an imposter.' },
      { t: 'Sabotage and recovery', d: 'Imposters periodically sabotage the hospital on a limited cooldown: signal distortion, interference or lockdown can block tasks, and planted false reports can mislead you. Recover at the Main Corridor access panel for the affected room. Sabotage never destroys evidence permanently, and fixing it awards extra points.' },
      { t: 'Meetings and final verdict', d: 'The Meeting button calls an emergency meeting when available. Read the statements and evidence, then vote for one character or skip. A tied vote or skip removes nobody. Removed characters reveal their true role. At the end, file the Final Report naming every imposter you suspect - filing ends the investigation.' }
    ];
    var body = '<div class="tut-list">' + tips.map(function (x, i) {
      return '<div class="tut-item"><div class="ti-ico">' + (i + 1) + '</div><div><b>' + esc(x.t) + '</b><p>' + esc(x.d) + '</p></div></div>';
    }).join('') + '</div>' +
      '<label class="tut-check"><input type="checkbox" id="tutKeepTips" checked> Keep tutorial tips enabled (you can change this later in Settings)</label>';
    var entry = UI.openModal({ id: 'tutorial', size: 'lg', kicker: 'Orientation &middot; Level 1', title: 'How This Investigation Works', body: body, foot: '', closable: true });
    if (!entry) return null;
    setFoot(entry, '<button type="button" class="btn primary" id="tutStartBtn">Enter the Investigation</button>');
    var btn = entry.modal.querySelector('#tutStartBtn');
    if (btn) btn.addEventListener('click', function () {
      var chk = entry.modal.querySelector('#tutKeepTips');
      if (chk && !chk.checked && HI.Store && HI.Store.updateProfile) {
        try { HI.Store.updateProfile(function (p) { p.settings = p.settings || {}; p.settings.tutorial = false; }); } catch (e) {}
      }
      play('click');
      UI.closeModal(entry);
    });
    return entry;
  }

  // ------------------------------------------------------------------ how to play
  function openHowToModal() {
    if (UI.currentScreen() !== 'game') return null;
    var existing = UI.modalById('howto');
    if (existing) return existing;
    var list = HI.HOW_TO || [];
    var body = '<div class="tut-list">' + list.map(function (x, i) {
      return '<div class="tut-item"><div class="ti-ico">' + (i + 1) + '</div><div><b>' + esc(x.title || '') + '</b><p>' + esc(x.text || '') + '</p></div></div>';
    }).join('') + '</div>';
    var entry = UI.openModal({ id: 'howto', size: 'lg', kicker: 'Field Guide', title: 'How to Play', body: body, foot: '', closable: true, selectable: true });
    if (!entry) return null;
    setFoot(entry, FOOT_CLOSE);
    return entry;
  }

  // ------------------------------------------------------------------ exports
  GU.openTaskModal = openTaskModal;
  GU.openDialogue = openDialogue;
  GU.openNotebook = openNotebook;
  GU.openSuspectBoard = openSuspectBoard;
  GU.openMap = openMap;
  GU.openMeeting = openMeeting;
  GU.openPause = openPause;
  GU.openTutorial = openTutorial;
  GU.openHowToModal = openHowToModal;
})(window);
