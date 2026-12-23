/* HEART IMPOSTER - dynamically assembled Custom Room and Survival investigations. */
(function (root) {
  'use strict';
  var HI = root.HI = root.HI || {};
  var X = {};

  function raw(id, category, title, room, description, data) {
    return { id: id, category: category, title: title, room: room, description: description, data: data || '', supports: {}, related: [], mark: '' };
  }

  X.sabotageProfile = function (key) {
    return ({
      off: { interval: 9999, max: 0, firstDelay: 9999 },
      rare: { interval: 130, max: 2, firstDelay: 55 },
      normal: { interval: 88, max: 3, firstDelay: 38 },
      frequent: { interval: 55, max: 5, firstDelay: 25 }
    })[key] || { interval: 88, max: 3, firstDelay: 38 };
  };

  X.buildCustom = function (cfg) {
    cfg = Object.assign({ players: 8, imposters: 2, difficulty: 'normal', minutes: 15, meetings: 3, mathDifficulty: 'mixed', clueGuidance: 'guided', sabotage: 'normal' }, cfg || {});
    var sab = X.sabotageProfile(cfg.sabotage);
    var hardMath = cfg.mathDifficulty === 'hard' || cfg.mathDifficulty === 'mixed';
    var tasks = [
      { id: 'c_brief', title: 'Read the custom case briefing', room: 'corridor', obj: 'info', kind: 'brief', icon: '📁',
        heading: 'Custom investigation · Case briefing',
        body: [
          'A patient at HeartLab Medical Center has recurrent ventricular tachycardia. A fibrotic scar is suspected inside the ventricular wall, but its location is hidden.',
          'One or more people inside the hospital are interfering with the investigation. Complete the medical reconstruction and identify every imposter before the round timer expires.',
          'Custom settings: ' + cfg.players + ' characters · ' + cfg.imposters + ' imposter(s) · ' + cfg.difficulty + ' difficulty · ' + cfg.minutes + ' minutes · ' + cfg.meetings + ' meetings · sabotage ' + cfg.sabotage + '.'
        ], clues: [] },
      { id: 'c_ecg', title: 'Read the admission ECG', room: 'icu', obj: 'monitor', kind: 'choice', icon: '∿',
        heading: 'Cardiac monitor · admission strip', context: 'The ICU monitor replays the admission rhythm strip. Identify the rhythm and what the surface trace can — and cannot — show.',
        chart: { type: 'ecgCompare', label: 'Admission lead II', variant: 'vt' },
        options: ['Normal sinus rhythm at 72 bpm.', 'Monomorphic ventricular tachycardia at about 180 bpm with an abnormal breakout pattern.', 'A flat line from a disconnected lead.', 'Atrial flutter with a normal QRS.'],
        answer: 1, hint: 'Count the broad complexes and look for consistent P waves.', explain: 'Broad regular complexes at ~180 bpm without consistent P waves indicate monomorphic VT. The scar itself is not visible on the surface recording.',
        clues: ['ecg_abnormal'] },
      { id: 'c_compare', title: 'Compare the paired ECG recordings', room: 'icu', obj: 'chart', kind: 'choice', requires: ['c_ecg'], icon: '📈',
        heading: 'Differential ECG comparison', context: 'Compare the initial deflection of both recordings to reject one breakout territory.',
        chart: { type: 'ecgPair', label: 'Ambulance vs Admission' },
        options: ['Both recordings are identical and give no localising information.', 'The earliest activation delay clusters in the {REGION} territory; {DECOY} is rejected by the initial vector.', 'The earliest activation delay clusters in the {DECOY} territory; {REGION} is rejected.', 'The recordings prove an outer-surface left-ventricular scar.'],
        answer: 1, hint: 'Compare the first part of the QRS, not the peak. Depth cannot come from a surface recording alone.', explain: 'The initial vector localises the delay to the {REGION} territory and rejects {DECOY}. Chamber and depth are still open.',
        clues: ['ecg_compare'] },
      { id: 'c_lab', title: 'Read the simulated diffusivity table', room: 'lab', obj: 'microscope', kind: 'choice', icon: '⚗',
        heading: 'Diffusivity comparison', context: 'The laboratory server shows fictional simulated tissue parameters. Interpret the table.',
        chart: { type: 'diffusivity' },
        options: ['Scarred simulated tissue is more diffusive than normal simulated tissue.', 'Normal simulated tissue is 0.20 mm²/ms and the suspect zone is 0.04 mm²/ms; the low-diffusivity volume is abnormal, with two depth and two size candidates.', 'The two measurements are identical.', 'Diffusivity alone directly proves an exact depth in the mid-wall.'],
        answer: 1, hint: 'Check which bar is taller, then read the candidate labels rather than assuming a single answer.', explain: 'Simulated scar diffusivity is 0.04 vs 0.20 mm²/ms in normal simulated tissue. The candidate sets for depth and size each contain two options.',
        clues: ['lab_diffusivity'] },
      { id: 'c_math1', title: 'Integral check of the tissue report', room: 'lab', obj: 'labpc', kind: 'math', mathKind: 'integral', qpool: hardMath ? 'intHard' : 'intMedium', icon: '∫',
        heading: 'Laboratory Computer · Integral verification', contextIntro: 'The tissue modelling software requires an accumulated value before it will release the verification check.', introClue: 'labIntegral' },
      { id: 'c_verify', title: 'Verify the recovered tissue report', room: 'lab', obj: 'bench', kind: 'choice', requires: ['c_math1', 'c_lab'], icon: '✅',
        heading: 'Tissue Analysis Bench · Cross-check', context: 'Use the integral result and the diffusivity candidates to decide how the report constrains the substrate.',
        options: ['The accumulated value matches the {DEPTH} substrate and rejects {DEPTH_DECOY}; the burden falls in the {SIZE} range.', 'The accumulated value proves the {DEPTH_DECOY} layer with a {SIZE_DECOY} burden.', 'The integral result has no relationship to the diffusivity data.', 'The report proves the exact chamber and anatomical region.'],
        answer: 0, hint: 'The integral eliminates one depth candidate and one size candidate. It does not name a chamber or region.', explain: 'The integral check leaves the {DEPTH} layer and the {SIZE} burden as the surviving tissue candidates.',
        clues: ['lab_integral'] },
      { id: 'c_signal', title: 'Recover the original monitoring recording', room: 'monitor', obj: 'archive', kind: 'choice', requires: ['c_ecg'], icon: '💾',
        heading: 'Original Recording Vault · M-3', context: 'The displayed trace was altered mid-strip. The checksum-verified original resolves the chamber of earliest breakout.',
        chart: { type: 'ecgPair', label: 'Original vs Displayed', variant: 'signal' },
        options: ['The original trace shows earliest breakout in the {VENTRICLE_NAME}; the corrected focus remains {REGION}.', 'The original trace shows the {OTHER_VENTRICLE_NAME}, overturning the medical picture.', 'The original and displayed traces are identical.', 'Both traces are unreliable.'],
        answer: 0, hint: 'Compare the first sharp deflection in both panels.', explain: 'The raw trace localises earliest breakout to the {VENTRICLE_NAME}; the displayed trace was stretched at the critical interval.',
        clues: ['signal_original'] },
      { id: 'c_math2', title: 'Differentiate the coupled signal model', room: 'bme', obj: 'ws1', kind: 'math', mathKind: 'diff', qpool: hardMath ? 'diffHard' : 'diffMedium', icon: '∂',
        heading: 'BME Reconstruction Workstation · Rate model', contextIntro: 'The reconstruction model needs the rate of change of the coupled signal expression before it will render the depth map.', introClue: 'depthDerivative' },
      { id: 'c_audit', title: 'Cross-check all alibis and access records', room: 'archive', obj: 'archivepc', kind: 'audit', auditLevel: 5, icon: '🧾',
        heading: 'Access Log Console · Full cross-check', context: 'Compare every character\'s recorded statement with badge trails, witnesses and signed paperwork.' },
      { id: 'c_heart', title: 'Inspect the holographic heart', room: 'or', obj: 'heart', kind: 'anatomy', icon: '♥',
        heading: 'Holographic Heart Model · Anatomical survey', body: 'Rotate the heart, switch to the short-axis section and inspect the three depth layers and four anatomical regions.', clues: [] },
      { id: 'c_depth', title: 'Select the supported myocardial layer', room: 'or', obj: 'recon', kind: 'depth', requires: ['c_heart', 'c_verify'], icon: '↕',
        heading: 'Reconstruction Console · Myocardial depth', context: 'Combine the electrical, tissue and depth evidence to choose the supported layer.' },
      { id: 'c_recon', title: 'Reconstruct the hidden scar', room: 'or', obj: 'recon', kind: 'recon', requires: ['c_depth', 'c_signal', 'c_verify'], icon: '♥',
        heading: 'Reconstruction Console · Final scar reconstruction', context: 'Choose ventricle, region, depth and size. Your submission is final and scored against the hidden simulated case.' },
      { id: 'c_verdict', title: 'File the final investigation report', room: 'control', obj: 'console', kind: 'final', requires: ['c_recon', 'c_audit', 'c_math2'], icon: '⚖',
        heading: 'Final Report Console · Verdict', context: 'Select every imposter still at large and state your confidence, then submit the report.' }
    ];
    return {
      n: 5, id: 'custom', title: 'Custom Investigation', subtitle: 'Full Case · ' + cfg.players + ' characters · ' + cfg.imposters + ' imposter(s)',
      rooms: ['corridor', 'icu', 'lab', 'monitor', 'bme', 'archive', 'or', 'control'],
      time: Math.round(cfg.minutes * 60), meetings: cfg.meetings, maxSabotages: sab.max, sabotageInterval: sab.interval, firstDelay: sab.firstDelay,
      mathLabel: 'Custom (' + cfg.mathDifficulty + ')', difficulty: cfg.difficulty, custom: true, config: cfg,
      theme: 'A custom full-length case with your own balance of players, imposters, time, mathematics and sabotage.',
      tasks: tasks
    };
  };

  X.buildSurvival = function (cfg) {
    cfg = Object.assign({ minutes: 3.5, sabotage: 'frequent' }, cfg || {});
    var tasks = [
      { id: 's_ecg', title: 'Read the crashing rhythm strip', room: 'icu', obj: 'monitor', kind: 'choice', icon: '∿',
        heading: 'ICU Monitor · Stat rhythm strip', context: 'The patient is unstable. Identify the rhythm before moving on.',
        chart: { type: 'ecgCompare', label: 'STAT lead II', variant: 'vt' },
        options: ['Normal sinus rhythm.', 'Monomorphic ventricular tachycardia at about 180 bpm with an abnormal breakout.', 'Flat line from lead disconnection.', 'Atrial flutter with normal QRS.'],
        answer: 1, hint: 'Broad, regular, fast complexes without consistent P waves.', explain: 'Monomorphic VT. The surface breakout pattern needs more analysis.',
        clues: ['ecg_abnormal'] },
      { id: 's_compare', title: 'Compare the two surface recordings', room: 'icu', obj: 'chart', kind: 'choice', requires: ['s_ecg'], icon: '📈',
        heading: 'Rapid ECG comparison', context: 'Compare the initial vectors to localise the territory.',
        chart: { type: 'ecgPair', label: 'Ambulance vs Admission' },
        options: ['No localising information.', 'Earliest delay clusters in the {REGION} territory; {DECOY} is rejected by the initial vector.', 'The delay clusters in the {DECOY} territory; {REGION} is rejected.', 'This proves an outer-layer scar.'],
        answer: 1, hint: 'First deflection of the QRS.', explain: 'The territory is {REGION}; depth is still unknown.',
        clues: ['ecg_compare'] },
      { id: 's_math', title: 'Differentiate the monitor model', room: 'icu', obj: 'workstation', kind: 'math', mathKind: 'diff', qpool: 'diffMedium', icon: '∂',
        heading: 'ICU Workstation · Quick derivative', contextIntro: 'The monitor model needs a derivative before it will export the corrected activation timing.', introClue: 'signalDerivative' },
      { id: 's_signal', title: 'Retrieve the checksum-verified recording', room: 'monitor', obj: 'archive', kind: 'choice', requires: ['s_ecg'], icon: '💾',
        heading: 'Original Recording Vault · M-3', context: 'The displayed trace was stretched. Which chamber does the raw recording confirm?',
        chart: { type: 'ecgPair', label: 'Original vs Displayed', variant: 'signal' },
        options: ['Earliest breakout is in the {VENTRICLE_NAME}; focus remains {REGION}.', 'Earliest breakout is in the {OTHER_VENTRICLE_NAME}.', 'The traces match exactly.', 'Neither trace can be used.'],
        answer: 0, hint: 'Look at the earliest sharp deflection in the top raw panel.', explain: 'Raw data places earliest breakout in the {VENTRICLE_NAME}.',
        clues: ['signal_original'] },
      { id: 's_tissue', title: 'Interpret the rapid tissue feed', room: 'monitor', obj: 'workstation', kind: 'choice', requires: ['s_signal'], icon: '⚗',
        heading: 'Signal Workstation · Emergency tissue feed', context: 'The laboratory uplink was cut, but a cached diffusivity table and accumulation value are still available. Interpret them together.',
        chart: { type: 'diffusivity' },
        options: ['D_scar 0.04 vs D_normal 0.20 mm²/ms; the accumulated value eliminates {DEPTH_DECOY} and fixes the burden as {SIZE}.', 'D_scar 0.20 vs D_normal 0.04 mm²/ms; burden is {SIZE_DECOY}.', 'The table proves {DEPTH_DECOY} depth with {SIZE_DECOY} burden.', 'Tissue data cannot eliminate any candidate.'],
        answer: 0, hint: 'Normal simulated tissue is 0.20; the suspect zone is 0.04. The integral check rejects one layer candidate and one size candidate.', explain: 'The suspected substrate is the {DEPTH} layer with a {SIZE} burden, and the depth candidate is now unique.',
        clues: ['lab_diffusivity', 'lab_integral'] },
      { id: 's_depth', title: 'Choose the depth layer and stabilise', room: 'or', obj: 'heart', kind: 'depth', requires: ['s_tissue'], icon: '↕',
        heading: 'Holographic Heart · Depth selection', context: 'Use the tissue feed and the anatomical layer model to pick the supported layer.' },
      { id: 's_recon', title: 'Lock the final reconstruction', room: 'or', obj: 'recon', kind: 'recon', requires: ['s_depth', 's_compare', 's_signal'], canRetry: true, icon: '♥',
        heading: 'Reconstruction Console · Emergency reconstruction', context: 'Complete ventricle, region, depth and size. You may revise if the model rejects the reconstruction as insufficiently accurate — but the clock keeps running.' }
    ];
    return {
      n: 0, id: 'survival', title: 'Code Blue Countdown', subtitle: 'Survival Investigation · ' + Math.round(cfg.minutes * 60) + ' seconds',
      rooms: ['corridor', 'icu', 'monitor', 'or'], time: Math.round(cfg.minutes * 60), meetings: 1, maxSabotages: 10, sabotageInterval: 18, firstDelay: 5,
      mathLabel: 'Rapid medium differentiation', difficulty: 'survival', survival: true, config: cfg,
      theme: 'Stabilise the case before the clock runs out. Sabotage strikes roughly every twenty seconds; prioritise the evidence that fixes the reconstruction.',
      tasks: tasks
    };
  };

  HI.ExtraLevels = X;
})(window);
