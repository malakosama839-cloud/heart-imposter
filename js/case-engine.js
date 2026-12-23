/* HEART IMPOSTER - hidden case generator & clue engine.
 * Pure logic (no DOM) so the same module drives offline single-player and
 * the authoritative Node multiplayer server.
 *
 * Every generated case stores one ground-truth scar target
 * (ventricle, region, depth, size) and generates all medical clues FROM that
 * target, so the evidence can never contradict the solution.
 */
(function (root) {
  'use strict';
  var HI = root.HI = root.HI || {};

  function xfnv1a(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
  function shuffle(rng, arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function minToTime(mins) {
    mins = ((mins % 1440) + 1440) % 1440;
    return pad2(Math.floor(mins / 60)) + ':' + pad2(mins % 60);
  }

  var VENT = ['LV', 'RV'];
  var REGIONS = ['Anterior', 'Posterior', 'Septal', 'Lateral'];
  var DEPTHS = ['outer', 'mid', 'inner'];
  var SIZES = ['small', 'medium', 'large'];
  var VENT_NAME = { LV: 'left ventricle', RV: 'right ventricle' };
  var DEPTH_NAME = { outer: 'outer layer (subepicardial)', mid: 'mid-wall (intramural)', inner: 'inner layer (subendocardial)' };
  var DEPTH_SHORT = { outer: 'outer layer', mid: 'mid-wall', inner: 'inner layer' };
  var SIZE_DETAIL = { small: 'small (<1.5 cm²)', medium: 'medium (1.5–3.0 cm²)', large: 'large (>3.0 cm²)' };
  var SIZE_AREA = { small: 0.9, medium: 2.3, large: 4.1 };

  function defaultImposterCount(n) {
    if (n <= 7) return 1;
    if (n <= 10) return 2;
    return 3;
  }
  function maxImposterCount(n) {
    return Math.max(1, Math.min(3, Math.floor((n - 1) / 2)));
  }

  var FALLBACK_CAST = ['elena', 'priya', 'amara', 'kai', 'marcus', 'sofia', 'jonah', 'elias'];
  function castForPlayerCount(n) {
    if (n >= 8) return FALLBACK_CAST.slice(0, Math.min(8, n));
    return FALLBACK_CAST.slice(0, Math.max(5, Math.min(8, n)));
  }

  function castMetaFromRoster(castIds) {
    var meta = {};
    (castIds || FALLBACK_CAST).forEach(function (id) {
      var c = (HI.CHAR_BY_ID && HI.CHAR_BY_ID[id]) || { id: id, name: id, short: id, profession: 'Staff', appearance: 'doctor', palette: 'teal', seed: 7, personality: 'analytical' };
      meta[id] = { id: c.id, name: c.name, short: c.short, profession: c.profession, appearance: c.appearance, palette: c.palette, seed: c.seed, personality: c.personality };
    });
    return meta;
  }

  /**
   * Generate a complete, consistent hidden case.
   * opts: { imposterCount, castIds, castMeta, caseLabel, difficulty }
   */
  function generateCase(seedInput, opts) {
    opts = opts || {};
    var seed;
    if (typeof seedInput === 'number' && isFinite(seedInput)) seed = (seedInput >>> 0);
    else if (seedInput != null && String(seedInput).length) seed = xfnv1a(String(seedInput));
    else seed = (Math.floor(Math.random() * 0xFFFFFFFF) >>> 0);

    var rng = mulberry32((seed ^ 0x9E3779B9) >>> 0);
    var castIds = (opts.castIds && opts.castIds.length >= 5) ? opts.castIds.slice() : FALLBACK_CAST.slice();
    var castMeta = opts.castMeta || castMetaFromRoster(castIds);
    var n = castIds.length;

    var target = {
      ventricle: pick(rng, VENT),
      region: pick(rng, REGIONS),
      depth: pick(rng, DEPTHS),
      size: pick(rng, SIZES)
    };
    target.areaCm2 = +(SIZE_AREA[target.size] + (rng() * 0.4 - 0.2)).toFixed(2);
    target.diffusivity = 0.04;
    target.normalDiffusivity = 0.20;

    var maxImp = maxImposterCount(n);
    var desired = opts.imposterCount == null ? defaultImposterCount(n) : +opts.imposterCount;
    var impCount = Math.max(1, Math.min(maxImp, desired));
    var order = shuffle(rng, castIds);
    var imposters = order.slice(0, impCount);
    var innocents = order.slice(impCount);

    // Decoys are always different from the truth and from each other.
    var regionDecoys = shuffle(rng, REGIONS.filter(function (r) { return r !== target.region; }));
    var depthDecoys = shuffle(rng, DEPTHS.filter(function (d) { return d !== target.depth; }));
    var sizeDecoys = shuffle(rng, SIZES.filter(function (s) { return s !== target.size; }));

    var falseCat = pick(rng, ['depth', 'region', 'ventricle', 'size']);
    var falseValue = falseCat === 'depth' ? depthDecoys[0] : falseCat === 'region' ? regionDecoys[0] : falseCat === 'ventricle' ? (target.ventricle === 'LV' ? 'RV' : 'LV') : sizeDecoys[0];

    var codeNum = (seed % 9000) + 1000;
    var obj = {
      version: 1,
      seed: seed,
      caseCode: 'HL-' + codeNum,
      createdAt: Date.now(),
      caseLabel: opts.caseLabel || 'HeartLab Incident',
      difficulty: opts.difficulty || 'standard',
      castIds: castIds,
      castMeta: castMeta,
      imposters: imposters,
      innocents: innocents,
      imposterCount: impCount,
      target: target,
      decoys: { regionA: regionDecoys[0], regionB: regionDecoys[1], depthA: depthDecoys[0], depthB: depthDecoys[1], sizeA: sizeDecoys[0], sizeB: sizeDecoys[1] },
      falseReport: { category: falseCat, value: falseValue },
      startMinute: 22 * 60 + Math.floor(rng() * 20),
      audit: {}
    };

    // Deterministic room-access story per stage.
    var incidentRooms = { 1: 'ICU', 2: 'Medical Laboratory', 3: 'Cardiac Monitoring Room', 4: 'Operating Room', 5: 'Medical Archive' };
    var benignReasons = [
      'A countersigned supply slip explains the visit.',
      'The nurse manager countersigned the visit for a stock check.',
      'A witnessed equipment handover explains the visit.',
      'The visit matches the printed shift schedule and a countersignature.',
      'A pharmacy collection receipt explains the badge entry.'
    ];
    for (var lv = 1; lv <= 5; lv++) {
      var imp = imposters[(lv - 1) % impCount];
      var innocent = innocents[(lv * 2 + 1) % innocents.length];
      if (innocent === imp) innocent = innocents[(lv * 2 + 2) % innocents.length];
      var room = incidentRooms[lv];
      var base = obj.startMinute - 18 + lv * 3;
      obj.audit[lv] = {
        suspectId: imp,
        innocentId: innocent,
        room: room,
        timeSuspect: minToTime(base + Math.floor(rng() * 9)),
        timeInnocent: minToTime(base + 11 + Math.floor(rng() * 9)),
        benignReason: benignReasons[(lv - 1 + seed) % benignReasons.length],
        incident: ['early opening of the ICU report', 'disappearance of the tissue report', 'alteration of the monitoring recording', 'unauthorised operating-room lock attempt', 'after-hours archive access'][lv - 1]
      };
    }
    // Alibi map: imposters claim a quiet place that contradicts their audit trail;
    // innocents give a true, checkable location.
    var safePlaces = ['Staff Room', 'Cafeteria', 'Administration Office', 'Pharmacy', 'Staff Room', 'Library'];
    obj.statements = {};
    castIds.forEach(function (id, idx) {
      var isImp = imposters.indexOf(id) >= 0;
      var truthfulRoom = isImp ? safePlaces[(idx + seed) % safePlaces.length] : (idx % 2 === 0 ? 'Staff Room' : 'Main Hospital Corridor');
      obj.statements[id] = {
        claim: truthfulRoom,
        text: isImp
          ? 'I was in the ' + truthfulRoom + ' for the whole handover. I never went near the clinical areas until I was called.'
          : 'I was in the ' + truthfulRoom + ', and my badge plus a colleague can confirm it. Nothing unusual from my side.',
        isLie: isImp
      };
    });
    return obj;
  }

  function metaOf(c, id) {
    return (c.castMeta && c.castMeta[id]) || { id: id, name: id, short: id, profession: 'Staff' };
  }
  function isImposter(c, id) { return c.imposters.indexOf(id) >= 0; }

  /**
   * Build a medical or investigation clue from the hidden case.
   * opts.room / opts.stage override display metadata.
   */
  function generateClue(c, key, opts) {
    opts = opts || {};
    var T = c.target, D = c.decoys;
    var base = {
      id: key, stage: c.caseCode, room: opts.room || 'HeartLab', createdAt: Date.now(),
      mark: '', related: [], source: 'primary', isFalse: false, debunked: false, supports: {}
    };
    function make(x) { for (var k in x) base[k] = x[k]; return base; }

    switch (key) {
      case 'ecg_abnormal':
        return make({
          category: 'electrical', room: opts.room || 'ICU', title: 'Surface ECG: abnormal activation pattern',
          description: 'The surface recording shows monomorphic ventricular tachycardia. The breakout pattern could originate from the ' + T.region + ' or ' + D.regionA + ' territory of either ventricle. Surface leads do not show the internal scar directly.',
          data: 'Breakout territories: ' + T.region + ' / ' + D.regionA + ' · Chamber: LV or RV · Depth: unresolved',
          supports: { ventricle: ['LV', 'RV'], region: [T.region, D.regionA] },
          related: ['ecg_compare', 'signal_original']
        });
      case 'ecg_compare':
        return make({
          category: 'electrical', room: opts.room || 'ICU', title: 'Differential signal comparison',
          description: 'Comparing both surface recordings, the earliest activation delay clusters in the ' + T.region + ' territory. The ' + D.regionA + ' hypothesis predicts a different initial vector and is rejected. The chamber of origin is still open.',
          data: 'Viable territory: ' + T.region + ' · Rejected alternative: ' + D.regionA,
          supports: { region: [T.region] },
          related: ['ecg_abnormal', 'signal_original']
        });
      case 'lab_diffusivity':
        return make({
          category: 'tissue', room: opts.room || 'Medical Laboratory', title: 'Simulated diffusivity: abnormal substrate',
          description: 'In the tissue simulation, diffusivity inside the suspect zone is 0.04 mm²/ms versus 0.20 mm²/ms in normal simulated myocardium. The low-diffusivity volume fits a ' + DEPTH_SHORT[T.depth] + ' or ' + DEPTH_SHORT[D.depthA] + ' depth profile, with a ' + T.size + ' or ' + D.sizeA + ' burden pattern.',
          data: 'D_scar = 0.04 mm²/ms (simulated) · D_normal = 0.20 mm²/ms (simulated) · Depth: ' + T.depth + ' / ' + D.depthA + ' · Size: ' + T.size + ' / ' + D.sizeA,
          supports: { depth: [T.depth, D.depthA], size: [T.size, D.sizeA] },
          related: ['lab_integral', 'depth_confirm'],
          note: '0.04 and 0.20 mm²/ms are fictional game simulation parameters, not clinical thresholds.'
        });
      case 'lab_integral':
        return make({
          category: 'tissue', room: opts.room || 'Medical Laboratory', title: 'Accumulated signal identifies the substrate profile',
          description: 'The recovered integral value matches the accumulated low-diffusivity curve for a ' + DEPTH_SHORT[T.depth] + ' substrate and rejects the ' + DEPTH_SHORT[D.depthA] + ' alternative. Its magnitude places the burden in the ' + SIZE_DETAIL[T.size] + ' range, rejecting a ' + D.sizeA + ' lesion. The histological layer is not yet named.',
          data: 'Integral check → depth ≠ ' + D.depthA + ' · burden = ' + T.size + ' · Depth candidate: ' + T.depth + ' / ' + DEPTH_SHORT[D.depthA],
          supports: { depth: [T.depth], size: [T.size] },
          related: ['lab_diffusivity', 'depth_confirm']
        });
      case 'signal_original':
        return make({
          category: 'electrical', room: opts.room || 'Cardiac Monitoring Room', title: 'Original recording vs displayed signal',
          description: 'The unaltered recording places the earliest electrical breakout in the ' + VENT_NAME[T.ventricle] + '. The displayed trace had been stretched and shifted around the critical interval; once corrected, the chamber assignment is unambiguous and the ' + T.region + ' territory remains the focus.',
          data: 'Verified chamber: ' + T.ventricle + ' (' + VENT_NAME[T.ventricle] + ') · Focus: ' + T.region + ' · Displayed trace: altered',
          supports: { ventricle: [T.ventricle], region: [T.region] },
          related: ['ecg_compare', 'ecg_abnormal']
        });
      case 'depth_confirm':
        return make({
          category: 'depth', room: opts.room || 'Operating Room', title: 'Myocardial depth model',
          description: 'Fusing corrected activation times with the recovered low-diffusivity volume leaves only one consistent depth: the ' + DEPTH_NAME[T.depth] + '. The other two depth hypotheses fail either the activation timing or the simulated tissue volume.',
          data: 'Consistent depth: ' + DEPTH_NAME[T.depth],
          supports: { depth: [T.depth] },
          related: ['lab_integral', 'recon_region']
        });
      case 'recon_region':
        return make({
          category: 'anatomy', room: opts.room || 'Operating Room', title: '3D reconstruction seed',
          description: 'The reconstructed activation map localises the source to the ' + T.region + ' region of the ' + VENT_NAME[T.ventricle] + ', centred in the ' + DEPTH_NAME[T.depth] + '. This is a simulated educational reconstruction, not a clinical finding.',
          data: 'Ventricle: ' + T.ventricle + ' · Region: ' + T.region + ' · Depth: ' + DEPTH_SHORT[T.depth],
          supports: { ventricle: [T.ventricle], region: [T.region], depth: [T.depth] },
          related: ['depth_confirm', 'final_map']
        });
      case 'final_map':
        return make({
          category: 'anatomy', room: opts.room || 'Control Center', title: 'Verified 3D scar map',
          description: 'All verified evidence converges on one simulated lesion: ' + VENT_NAME[T.ventricle] + ', ' + T.region + ' region, ' + DEPTH_NAME[T.depth] + ', ' + SIZE_DETAIL[T.size] + ' (about ' + T.areaCm2 + ' cm² in the simulation).',
          data: 'FINAL: ' + T.ventricle + ' · ' + T.region + ' · ' + T.depth + ' · ' + T.size + ' · ' + T.areaCm2 + ' cm²',
          supports: { ventricle: [T.ventricle], region: [T.region], depth: [T.depth], size: [T.size] },
          related: ['recon_region', 'depth_confirm']
        });
      case 'evidence_hint_tree':
        // A short logical hint for the OR; does not itself solve the case.
        return make({
          category: 'math', room: opts.room || 'Operating Room', title: 'Reconstruction worksheet',
          description: 'Each verified clue only removes hypotheses. Intersect the remaining candidates across electrical, tissue and depth clues instead of trusting any single report.',
          data: 'Candidate sets live in the notebook clue text after each analysis.',
          supports: {}
        });
      default:
        break;
    }

    // Access audit & character evidence keys
    var m;
    if ((m = /^audit_strong_(\d)$/.exec(key))) {
      var lv = +m[1], a = c.audit[lv], s = metaOf(c, a.suspectId);
      return make({
        category: 'access', room: opts.room || a.room, title: 'Badge access: ' + s.short + ' — ' + a.room,
        description: s.name + '\'s badge opened the ' + a.room + ' at ' + a.timeSuspect + ', about 15 minutes before ' + a.incident + '. When asked about that period, ' + s.short + ' claimed to be in the ' + c.statements[a.suspectId].claim + ' and did not mention this visit.',
        data: 'Badge ' + s.id.toUpperCase() + '-07 · ' + a.room + ' · ' + a.timeSuspect + ' · Incident: ' + a.incident,
        supportsSuspect: a.suspectId, strength: 'strong', related: ['audit_weak_' + lv, 'contradiction_' + a.suspectId]
      });
    }
    if ((m = /^audit_weak_(\d)$/.exec(key))) {
      var lv2 = +m[1], a2 = c.audit[lv2], inn = metaOf(c, a2.innocentId);
      return make({
        category: 'access', room: opts.room || a2.room, title: 'Badge access: ' + inn.short + ' — explained',
        description: inn.name + '\'s badge also opened the ' + a2.room + ' door at ' + a2.timeInnocent + '. ' + a2.benignReason + ' On its own this is an innocent entry, not evidence of sabotage.',
        data: 'Badge ' + inn.id.toUpperCase() + '-07 · ' + a2.room + ' · ' + a2.timeInnocent + ' · Explained visit',
        supportsSuspect: null, explainsSuspect: a2.innocentId, strength: 'innocent', related: ['audit_strong_' + lv2]
      });
    }
    if ((m = /^statement_(.+)$/.exec(key))) {
      var cid = m[1], cm = metaOf(c, cid), st = c.statements[cid];
      return make({
        category: 'character', room: opts.room || 'Interview', title: 'Recorded statement: ' + cm.short,
        description: cm.name + ' (' + cm.profession + ') states: "' + st.text + '" A statement alone only becomes evidence when it is checked against badges, witnesses or documents.',
        data: 'Claimed location: ' + st.claim + ' · Status: unverified statement',
        supportsSuspect: null, aboutSuspect: cid, strength: 'neutral', related: ['contradiction_' + cid, 'alibi_' + cid]
      });
    }
    if ((m = /^contradiction_(.+)$/.exec(key))) {
      var ci = m[1], cim = metaOf(c, ci);
      var relatedAudit = null;
      for (var l = 1; l <= 5; l++) if (c.audit[l].suspectId === ci) relatedAudit = c.audit[l];
      var when = relatedAudit ? (' at ' + relatedAudit.timeSuspect + ' in the ' + relatedAudit.room) : '';
      return make({
        category: 'character', room: opts.room || 'Medical Archive', title: 'Alibi contradiction: ' + cim.short,
        description: cim.name + ' claimed to be in the ' + c.statements[ci].claim + ' during the incident window. Cross-checked badge records and a witnessed entry place ' + cim.short + when + ', just before ' + (relatedAudit ? relatedAudit.incident : 'the sabotage') + '. The alibi does not hold.',
        data: 'Claim: ' + c.statements[ci].claim + ' · Contradicted by badge + witness · Suspect: ' + cim.short,
        supportsSuspect: ci, strength: 'strong', related: ['statement_' + ci, 'audit_strong_5']
      });
    }
    if ((m = /^alibi_(.+)$/.exec(key))) {
      var ai = m[1], aim = metaOf(c, ai);
      var badFlag = null, badLv = null;
      for (var l2 = 1; l2 <= 5; l2++) if (c.audit[l2].innocentId === ai) { badFlag = c.audit[l2]; badLv = l2; }
      return make({
        category: 'character', room: opts.room || 'Medical Archive', title: 'Alibi verified: ' + aim.short,
        description: aim.name + '\'s account is consistent with badge records, a colleague\'s witness statement and the signed paperwork. ' + (badFlag ? 'The earlier access flag in the ' + badFlag.room + ' is explained: ' + badFlag.benignReason.toLowerCase() : 'No unexplained access remains for this person.'),
        data: 'Claim verified: ' + c.statements[ai].claim + ' · No unexplained access',
        supportsSuspect: null, exoneratesSuspect: ai, strength: 'innocent', related: badLv ? ['audit_weak_' + badLv] : []
      });
    }
    if (key === 'access_overview') {
      var lines = [1, 2, 3, 4].map(function (l3) {
        var a3 = c.audit[l3], sm = metaOf(c, a3.suspectId);
        return a3.room + ' @ ' + a3.timeSuspect + ' — ' + sm.short;
      });
      return make({
        category: 'access', room: opts.room || 'Medical Archive', title: 'Access timeline overview',
        description: 'Four access events line up with four incidents. Use the audit records from each room, then compare them with each character\'s statement. Two entries per room are listed: one suspicious, one innocent.',
        data: lines.join(' · '),
        supports: {}, related: ['audit_strong_1', 'audit_strong_2', 'audit_strong_3', 'audit_strong_4']
      });
    }
    return null;
  }

  /** Generate the planted false report (unverified until cross-checked). */
  function falseReportClue(c, opts) {
    opts = opts || {};
    var f = c.falseReport, wrongName;
    if (f.category === 'depth') wrongName = DEPTH_SHORT[f.value] + ' (substrate layer)';
    else if (f.category === 'region') wrongName = f.value + ' territory';
    else if (f.category === 'ventricle') wrongName = VENT_NAME[f.value];
    else wrongName = f.value + ' affected area';
    var id = 'false_report';
    return {
      id: id, category: f.category === 'ventricle' ? 'anatomy' : f.category, room: opts.room || 'Medical Laboratory',
      stage: c.caseCode, createdAt: Date.now(), mark: '',
      title: 'UNVERIFIED addendum: ' + wrongName,
      description: 'An unsigned addendum claims the abnormality is centred on the ' + wrongName + '. The signature block is blank and the stated values conflict with the primary source. Do not rely on it until it is cross-checked.',
      data: 'UNVERIFIED · Claim: ' + wrongName + ' · Missing countersignature',
      supports: f.category === 'ventricle' ? { ventricle: [f.value] } : f.category === 'size' ? { size: [f.value] } : (function () { var s = {}; s[f.category] = [f.value]; return s; })(),
      source: 'planted', isFalse: true, debunked: false, related: ['final_map'], strength: 'false'
    };
  }

  /** Turn a false report into a debunked clue, revealing the mismatch but no culprit. */
  function debunkFalseReport(clue, c) {
    var f = c.falseReport, actual;
    if (f.category === 'depth') actual = DEPTH_NAME[c.target.depth];
    else if (f.category === 'region') actual = c.target.region + ' territory';
    else if (f.category === 'ventricle') actual = VENT_NAME[c.target.ventricle];
    else actual = c.target.size + ' affected area';
    clue.debunked = true;
    clue.title = 'DEBUNKED false report: ' + clue.title.replace(/^UNVERIFIED addendum:\s*/, '');
    clue.description = 'The addendum failed cross-checking against the primary data. Its claim is false; the primary evidence indicates the ' + actual + '. Someone with laboratory access planted it, but the document itself does not name them.';
    clue.data = 'DEBUNKED · Ignore the planted claim';
    clue.supports = {};
    clue.related = ['audit_strong_2'];
    return clue;
  }

  /** Intersect all candidate sets from reliable clues. */
  function narrow(c, clues) {
    var cand = { ventricle: VENT.slice(), region: REGIONS.slice(), depth: DEPTHS.slice(), size: SIZES.slice() };
    (clues || []).forEach(function (cl) {
      if (!cl || cl.isFalse || cl.debunked || !cl.supports) return;
      Object.keys(cl.supports).forEach(function (dim) {
        var vals = cl.supports[dim];
        if (!vals || !vals.length || !cand[dim]) return;
        var next = cand[dim].filter(function (v) { return vals.indexOf(v) >= 0; });
        if (next.length) cand[dim] = next;
      });
    });
    return cand;
  }

  function scoreReconstruction(c, guess) {
    var T = c.target, w = { ventricle: 0.25, region: 0.30, depth: 0.30, size: 0.15 };
    var hit = {}, acc = 0;
    ['ventricle', 'region', 'depth', 'size'].forEach(function (k) {
      hit[k] = guess[k] === T[k];
      if (hit[k]) acc += w[k];
    });
    acc = Math.round(acc * 100) / 100;
    var sufficient = hit.ventricle && hit.region && hit.depth;
    return { hit: hit, accuracy: acc, percent: Math.round(acc * 100), sufficient: sufficient, perfect: acc >= 0.999 };
  }

  var CaseEngine = {
    generateCase: generateCase,
    generateClue: generateClue,
    falseReportClue: falseReportClue,
    debunkFalseReport: debunkFalseReport,
    narrow: narrow,
    scoreReconstruction: scoreReconstruction,
    metaOf: metaOf,
    isImposter: isImposter,
    defaultImposterCount: defaultImposterCount,
    maxImposterCount: maxImposterCount,
    castForPlayerCount: castForPlayerCount,
    castMetaFromRoster: castMetaFromRoster,
    depthName: DEPTH_NAME, depthShort: DEPTH_SHORT, sizeDetail: SIZE_DETAIL, ventName: VENT_NAME, sizeArea: SIZE_AREA,
    VENT: VENT, REGIONS: REGIONS, DEPTHS: DEPTHS, SIZES: SIZES,
    _prng: { xfnv1a: xfnv1a, mulberry32: mulberry32 }
  };
  HI.CaseEngine = CaseEngine;
  if (typeof module !== 'undefined' && module.exports) module.exports = CaseEngine;
})(typeof window !== 'undefined' ? window : globalThis);
