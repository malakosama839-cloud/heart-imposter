/* HEART IMPOSTER - hospital room layout and the five story levels. */
(function (root) {
  'use strict';
  var HI = root.HI = root.HI || {};

  HI.ROOM_OBJECTS = {
    corridor: [
      { key: 'info', label: 'Information Kiosk', x: 520, y: 570, type: 'terminal', r: 78 },
      { key: 'badge', label: 'Badge & Access Terminal', x: 760, y: 570, type: 'terminal', r: 78 }
      // doors are added dynamically
    ],
    icu: [
      { key: 'idpanel', label: 'Patient ID Panel', x: 165, y: 440, type: 'terminal', r: 74 },
      { key: 'bed', label: 'Bed 3 · Patient', x: 425, y: 505, type: 'bed', r: 100 },
      { key: 'monitor', label: 'Cardiac Monitor', x: 735, y: 445, type: 'monitor', r: 82 },
      { key: 'chart', label: 'Medical Chart', x: 935, y: 475, type: 'chart', r: 76 },
      { key: 'workstation', label: 'Clinical Workstation', x: 1115, y: 565, type: 'terminal', r: 74 },
      { key: 'door', label: 'Main Corridor', x: 1192, y: 395, type: 'door', target: 'corridor' }
    ],
    or: [
      { key: 'table', label: 'Operating Table', x: 350, y: 535, type: 'table', r: 96 },
      { key: 'heart', label: 'Holographic Heart Model', x: 650, y: 495, type: 'heart', r: 118 },
      { key: 'recon', label: 'Reconstruction Console', x: 965, y: 465, type: 'terminal', r: 80 },
      { key: 'panel', label: 'Theatre Access Panel', x: 1095, y: 590, type: 'terminal', r: 72 },
      { key: 'door', label: 'Main Corridor', x: 1192, y: 395, type: 'door', target: 'corridor' }
    ],
    monitor: [
      { key: 'bigscreen', label: 'Waveform Wall', x: 330, y: 455, type: 'bigscreen', r: 104 },
      { key: 'workstation', label: 'Signal Workstation', x: 640, y: 500, type: 'terminal', r: 82 },
      { key: 'archive', label: 'Original Recording Vault', x: 900, y: 460, type: 'device', r: 82 },
      { key: 'console', label: 'Comparison Console', x: 1085, y: 585, type: 'terminal', r: 74 },
      { key: 'door', label: 'Main Corridor', x: 1192, y: 395, type: 'door', target: 'corridor' }
    ],
    lab: [
      { key: 'microscope', label: 'Microscope Station', x: 220, y: 480, type: 'microscope', r: 82 },
      { key: 'samples', label: 'Sample Storage', x: 455, y: 455, type: 'fridge', r: 80 },
      { key: 'labpc', label: 'Laboratory Computer', x: 705, y: 475, type: 'terminal', r: 82 },
      { key: 'bench', label: 'Tissue Analysis Bench', x: 950, y: 500, type: 'bench', r: 92 },
      { key: 'door', label: 'Main Corridor', x: 1192, y: 395, type: 'door', target: 'corridor' }
    ],
    bme: [
      { key: 'ws1', label: 'Reconstruction Workstation', x: 225, y: 470, type: 'terminal', r: 82 },
      { key: 'ws2', label: 'Signal Processing Rig', x: 490, y: 460, type: 'terminal', r: 82 },
      { key: 'model', label: '3D Tissue Simulation Tank', x: 790, y: 485, type: 'model', r: 98 },
      { key: 'racks', label: 'Compute Rack', x: 1060, y: 450, type: 'racks', r: 82 },
      { key: 'door', label: 'Main Corridor', x: 1192, y: 395, type: 'door', target: 'corridor' }
    ],
    archive: [
      { key: 'shelves', label: 'Records Shelves', x: 270, y: 465, type: 'shelves', r: 96 },
      { key: 'terminal', label: 'Archive Terminal', x: 560, y: 465, type: 'terminal', r: 82 },
      { key: 'boxes', label: 'Old Case Files', x: 770, y: 530, type: 'boxes', r: 82 },
      { key: 'archivepc', label: 'Access Log Console', x: 985, y: 575, type: 'terminal', r: 80 },
      { key: 'door', label: 'Main Corridor', x: 1192, y: 395, type: 'door', target: 'corridor' }
    ],
    staff: [
      { key: 'lockers', label: 'Staff Lockers', x: 250, y: 465, type: 'lockers', r: 88 },
      { key: 'schedule', label: 'Schedule Board', x: 495, y: 435, type: 'board', r: 78 },
      { key: 'table', label: 'Break Table', x: 735, y: 545, type: 'table', r: 86 },
      { key: 'coffee', label: 'Coffee Counter', x: 930, y: 465, type: 'bench', r: 78 },
      { key: 'pc', label: 'Staff Workstation', x: 1100, y: 585, type: 'terminal', r: 74 },
      { key: 'door', label: 'Main Corridor', x: 1192, y: 395, type: 'door', target: 'corridor' }
    ],
    control: [
      { key: 'master', label: 'Master Heart Display', x: 330, y: 475, type: 'heart', r: 108 },
      { key: 'console', label: 'Final Report Console', x: 650, y: 505, type: 'terminal', r: 86 },
      { key: 'feeds', label: 'Security Feed Wall', x: 930, y: 455, type: 'bigscreen', r: 102 },
      { key: 'uplink', label: 'Archive Uplink', x: 1090, y: 590, type: 'terminal', r: 74 },
      { key: 'door', label: 'Main Corridor', x: 1192, y: 395, type: 'door', target: 'corridor' }
    ]
  };

  HI.CORRIDOR_DOORS = [
    { key: 'door_icu', room: 'icu', x: 100, label: 'ICU' },
    { key: 'door_or', room: 'or', x: 255, label: 'Operating Room' },
    { key: 'door_monitor', room: 'monitor', x: 410, label: 'Monitoring' },
    { key: 'door_lab', room: 'lab', x: 565, label: 'Laboratory' },
    { key: 'door_bme', room: 'bme', x: 720, label: 'BME Lab' },
    { key: 'door_archive', room: 'archive', x: 875, label: 'Archive' },
    { key: 'door_staff', room: 'staff', x: 1030, label: 'Staff Room' },
    { key: 'door_control', room: 'control', x: 1175, label: 'Control Center' }
  ];

  // Inline clue factory: story clues that are not part of the generated medical matrix.
  function raw(id, category, title, room, description, data) {
    return { id: id, category: category, title: title, room: room, description: description, data: data || '', supports: {}, related: [], mark: '' };
  }

  var LEVEL_TASKS = {};

  // ======================================================================
  // LEVEL 1 — THE SUSPICIOUS PATIENT
  // ======================================================================
  LEVEL_TASKS[1] = [
    {
      id: 'l1_id', title: 'Check the patient\'s identification', room: 'icu', obj: 'idpanel', kind: 'brief', icon: '🪪',
      heading: 'Bed 3 · Patient identification',
      body: [
        'The ID panel confirms the patient: <b>Amara Okafor, 34</b>, admitted at 21:40 after a collapse during training. Bed 3, Intensive Care Unit.',
        'The night team has already started an arrhythmia work-up. The monitor is live and the paper chart has been flagged for review.',
        'A sticky note on the panel reads: “ECG-2 copied to archive 21:52 — before the on-call team was paged.”'
      ],
      clues: []
    },
    {
      id: 'l1_monitor', title: 'Open the cardiac monitoring screen', room: 'icu', obj: 'monitor', kind: 'choice', requires: ['l1_id'], icon: '∿',
      heading: 'Cardiac monitor · rhythm strip',
      context: 'The monitor is replaying the admission rhythm strip. Read the trace and the measured intervals, then choose the best technical description.',
      chart: { type: 'ecgCompare', label: 'Admission rhythm strip', variant: 'vt' },
      options: [
        'Normal sinus rhythm at 72 bpm — no further action needed.',
        'Monomorphic ventricular tachycardia at about 180 bpm with an abnormal breakout pattern.',
        'A flat line consistent with lead disconnection.',
        'Atrial flutter with a fixed 4:1 block and a normal QRS.'
      ],
      answer: 1, hint: 'Count how many broad complexes occur in ten seconds and look for P waves before each one.',
      explain: 'Broad, regular complexes at roughly 180 bpm without consistent P waves indicate monomorphic ventricular tachycardia. The breakout pattern is abnormal, but the surface trace does not show the scar itself.',
      clues: ['ecg_abnormal']
    },
    {
      id: 'l1_compare', title: 'Compare two ECG recordings', room: 'icu', obj: 'chart', kind: 'choice', requires: ['l1_monitor'], icon: '📈',
      heading: 'Differential ECG comparison',
      context: 'The chart contains two surface recordings: a baseline strip taken in the ambulance and the admission strip. Compare the first deflection of each complex.',
      chart: { type: 'ecgPair', label: 'Ambulance vs Admission' },
      options: [
        'Both recordings are identical, so the activation pattern gives no localising information.',
        'The earliest activation delay clusters in the {REGION} territory; the {DECOY} territory predicts a different initial vector and is rejected.',
        'The earliest activation delay clusters in the {DECOY} territory; the {REGION} territory is rejected.',
        'The recordings prove the scar is on the outer surface of the left ventricle.'
      ],
      answer: 1, hint: 'Compare the very first part of the QRS complex, not the peak of the R wave. One territory is ruled out; depth cannot be read from a surface trace.',
      explain: 'The initial vector differs from the baseline in a pattern localised to one territory. That narrows the region, but the ventricle and the depth are still open.',
      clues: ['ecg_compare']
    },
    {
      id: 'l1_history', title: 'Retrieve the patient\'s medical history', room: 'icu', obj: 'idpanel', kind: 'brief', requires: ['l1_id'], icon: '📋',
      heading: 'Medical history · A. Okafor',
      body: [
        'No prior documented myocardial infarction. Two remote episodes of palpitations, both self-limiting. No known structural heart disease.',
        'Medication on admission: none. Family history: father with atrial fibrillation. Training load: endurance athlete, resting heart rate 48 bpm.',
        'The admission note adds: “No obvious cause on echoing. Likely concealed substrate — imaging and modelling requested.”'
      ],
      clues: []
    },
    {
      id: 'l1_audit', title: 'Audit the ICU access record', room: 'corridor', obj: 'badge', kind: 'audit', auditLevel: 1, icon: '▤',
      heading: 'Badge & Access Terminal',
      context: 'The ICU report was opened before the on-call team was paged. Pull the badge log for the five minutes around 21:52, then compare it with the staff statements.'
    },
    {
      id: 'l1_math', title: 'Analyse the signal rate of change', room: 'corridor', obj: 'info', kind: 'math', mathKind: 'diff', qpool: 'l1', requires: ['l1_monitor'], icon: '∂',
      heading: 'Information Kiosk · Signal model',
      contextIntro: 'The kiosk has a modelling module. Differentiate the simplified voltage model to unlock the rate-of-change report attached to the ICU recording.',
      introClue: 'ecgDerivative'
    }
  ];

  // ======================================================================
  // LEVEL 2 — THE MISSING LABORATORY REPORT
  // ======================================================================
  LEVEL_TASKS[2] = [
    {
      id: 'l2_search', title: 'Search the laboratory for the missing report', room: 'lab', obj: 'bench', kind: 'brief', icon: '🔎',
      heading: 'Tissue Analysis Bench',
      body: [
        'The tissue bench is still powered on. A staining tray has been left out, and the report binder labelled <b>TISSUE-4471</b> is empty.',
        'A torn cover sheet in the recycling bin shows the report had three pages. Page 1 held the sample table, page 2 the diffusivity measurements and page 3 the accumulation calculation.',
        'In the margin someone wrote: “rack A, slot 4 — check the cryovial.”'
      ],
      clues: [raw('lab_search', 'tissue', 'Missing report: TISSUE-4471', 'Medical Laboratory', 'The TISSUE-4471 binder is empty. The report had three pages, including a diffusivity table and an accumulation calculation. A margin note points to rack A, slot 4.', 'Binder TISSUE-4471 · 3 pages missing · rack A, slot 4')]
    },
    {
      id: 'l2_sample', title: 'Find the missing sample identifier', room: 'lab', obj: 'samples', kind: 'choice', requires: ['l2_search'], icon: '🧪',
      heading: 'Sample Storage · Rack A',
      context: 'Rack A holds four cryovials. One slot is empty and its label has been peeled off. Match the rack manifest to the empty slot.',
      chart: { type: 'rack' },
      options: [
        'S-4471-A — the slot is empty, and the sample ID matches the missing TISSUE-4471 report.',
        'S-2209-B — a full vial from an unrelated 2024 audit.',
        'S-9001-C — a full vial labelled “calibration only”.',
        'There is not enough information to identify the missing sample.'
      ],
      answer: 0, hint: 'Compare the printed manifest with the four slots. The sample identifier must match the report number on the binder.',
      explain: 'Slot A4 is the empty position. The manifest assigns slot A4 to S-4471-A, the sample that belonged to the missing report.',
      clues: [raw('sample_id', 'tissue', 'Missing sample identifier: S-4471-A', 'Medical Laboratory', 'Rack A, slot 4 is empty. The manifest matches this slot to sample S-4471-A, the tissue sample analysed for report TISSUE-4471.', 'Sample S-4471-A · Rack A / slot 4 · cryovial missing')]
    },
    {
      id: 'l2_diff', title: 'Compare the simulated diffusivity measurements', room: 'lab', obj: 'microscope', kind: 'choice', requires: ['l2_sample'], icon: '⚗',
      heading: 'Diffusivity comparison',
      context: 'The microscope workstation shows the simulated tissue parameter table recovered from the lab server. These are fictional game simulation values.',
      chart: { type: 'diffusivity' },
      options: [
        'Scarred simulated tissue has higher diffusivity (0.04 vs 0.20 mm²/ms), confirming a purely outer-surface scar.',
        'Normal simulated tissue is 0.20 mm²/ms and the suspect scar zone is 0.04 mm²/ms. The low-diffusivity volume is abnormal, but depth and size each still have two candidates.',
        'The measurements are identical, so the tissue is normal.',
        'Diffusivity directly measures the exact depth of a scar and proves a mid-wall location.'
      ],
      answer: 1, hint: 'Read the direction of the change first. Then notice which columns are labelled “candidate A / candidate B”.',
      explain: 'The simulated scar zone is five times less diffusive than normal simulated myocardium. That confirms an abnormal substrate, but the volume estimate still fits two depth profiles and two size bands.',
      clues: ['lab_diffusivity']
    },
    {
      id: 'l2_audit', title: 'Access the laboratory computer audit log', room: 'lab', obj: 'labpc', kind: 'audit', auditLevel: 2, icon: '💻',
      heading: 'Laboratory Computer · Access Audit',
      context: 'Pull the badge and login trail around the time TISSUE-4471 disappeared. Cross-check every entry against the staff statements before drawing conclusions.'
    },
    {
      id: 'l2_report', title: 'Recover the missing laboratory report', room: 'staff', obj: 'lockers', kind: 'choice', requires: ['l2_audit'], icon: '📄',
      heading: 'Staff Lockers · Locker 12',
      context: 'One staff locker is slightly ajar. Inside, under a folded scarf, is page 2 of TISSUE-4471. The page has been creased and re-folded. What does this tell you?',
      options: [
        'The report was misfiled by accident and contains no usable measurements.',
        'Someone moved page 2 out of the laboratory before the audit. The page is intact, but its location means the original disappearance was deliberate.',
        'The locker belongs to the person who hid the report, so the locker owner is definitely an imposter.',
        'The report is a forgery and all its measurements should be discarded.'
      ],
      answer: 1, hint: 'An object can tell you that an act was deliberate without identifying who committed it. Be careful not to convict a locker owner from location alone.',
      explain: 'Page 2 was removed deliberately and hidden, but lockers are shared and access is not exclusive. The page itself is intact and its measurements can still be verified.',
      clues: [raw('recovered_report', 'tissue', 'Recovered report page 2 of 3', 'Staff Room', 'Page 2 of TISSUE-4471 was hidden in a staff locker. Its diffusivity table is intact. The hiding was deliberate, but the locker alone does not prove who hid it.', 'Page 2/3 · table: D_normal 0.20, D_scar 0.04 (simulated) · accumulation value partially legible')]
    },
    {
      id: 'l2_math', title: 'Verify the report\'s accumulated value', room: 'staff', obj: 'pc', kind: 'math', mathKind: 'integral', qpool: 'l2', requires: ['l2_report'], icon: '∫',
      heading: 'Staff Workstation · Verification Module',
      contextIntro: 'Page 2 refers to an accumulated signal value derived from a model function. Compute the integral to recover the numerical check needed to validate the report.',
      introClue: 'labIntegral'
    },
    {
      id: 'l2_verify', title: 'Verify the recovered tissue report', room: 'staff', obj: 'table', kind: 'choice', requires: ['l2_math', 'l2_diff'], icon: '✅',
      heading: 'Break Table · Cross-check page 2 against the integral',
      context: 'Your integral result and the diffusivity table are both on screen. Decide how the accumulated value constrains the substrate profile.',
      options: [
        'The accumulated value matches the low-diffusivity curve for the {DEPTH} substrate and rejects the {DEPTH_DECOY} alternative; its magnitude places the burden in the {SIZE} range. The layer is still not named histologically.',
        'The accumulated value proves the substrate is in the {DEPTH_DECOY} layer and has a {SIZE_DECOY} burden.',
        'The accumulated value has no relationship to the diffusivity table and cannot narrow anything.',
        'The report is verified, so the exact anatomical region and chamber are now known.'
      ],
      answer: 0, hint: 'Use the recovered report candidate sets: your integral should eliminate one depth candidate and one size candidate. It does not name the chamber or region.',
      explain: 'The numerical check eliminates one depth candidate and fixes the size band. The tissue layer now has a single candidate from the tissue evidence, ready to be confirmed against the depth model later.',
      clues: ['lab_integral']
    }
  ];

  // ======================================================================
  // LEVEL 3 — THE DISTORTED SIGNAL
  // ======================================================================
  LEVEL_TASKS[3] = [
    {
      id: 'l3_display', title: 'Inspect the displayed signal graph', room: 'monitor', obj: 'bigscreen', kind: 'choice', icon: '∿',
      heading: 'Waveform Wall · Displayed vs fiducial markers',
      context: 'The waveform wall is showing the stored monitoring file M-3. Faint timing markers along the top edge were recorded independently by the acquisition hardware.',
      chart: { type: 'signalDistortion' },
      options: [
        'The trace is completely normal; the timing markers are decorative.',
        'The QRS complexes drift later than the fiducial markers around the middle of the strip, and the baseline has been shifted upward. The displayed trace is inconsistent with the markers.',
        'The timing markers confirm the displayed trace exactly, so no alteration occurred.',
        'The trace is distorted only because the patient moved; there is nothing suspicious in the file.'
      ],
      answer: 1, hint: 'Look for where the sharp peaks stop lining up with the small tick marks along the top. Also compare the flat baseline before the first beat with the baseline later.',
      explain: 'Midsection QRS complexes are shifted relative to the hardware markers, and the baseline drifts upward after the midpoint. The displayed recording has been altered; the original is needed to trust the timing.',
      clues: [raw('display_anomaly', 'electrical', 'Displayed trace inconsistent with fiducial markers', 'Cardiac Monitoring Room', 'In displayed file M-3, QRS complexes drift later than the independent hardware markers after the midpoint, and the baseline shifts upward. The display cannot be trusted until compared with the original.', 'M-3 display · fiducial mismatch up to 28 ms · baseline drift +0.12 mV')]
    },
    {
      id: 'l3_original', title: 'Retrieve the original recording and compare', room: 'monitor', obj: 'archive', kind: 'choice', requires: ['l3_display'], icon: '💾',
      heading: 'Original Recording Vault · File M-3-original',
      context: 'The vault holds the raw acquisition file with a checksum matching the morning backup. Comparing it with the display reveals which parts of the signal were altered.',
      chart: { type: 'ecgPair', label: 'Original (raw) vs Displayed', variant: 'signal' },
      options: [
        'The original trace has earlier breakout in the {VENTRICLE_NAME}. The displayed trace was stretched at the critical interval; the corrected trace keeps the {REGION} territory as the focus.',
        'The original trace shows the breakout in the {OTHER_VENTRICLE_NAME}, completely changing the medical picture.',
        'The original and displayed traces are identical apart from random noise.',
        'The original trace was also altered, so no reliable electrical information remains.'
      ],
      answer: 0, hint: 'Use the checksum-verified original trace. Compare the first sharp deflection in both panels; the altered display delays one part of the complex.',
      explain: 'With the checksum-verified original, the chamber of earliest breakout is unambiguous and the regional focus is unchanged. Electrical evidence now gives both chamber and region.',
      clues: ['signal_original']
    },
    {
      id: 'l3_audit', title: 'Identify who accessed Monitoring during the interruption', room: 'monitor', obj: 'workstation', kind: 'audit', auditLevel: 3, icon: '🖥',
      heading: 'Signal Workstation · Monitoring Access Audit',
      context: 'The monitoring network logged a brief service interruption while M-3 was rewritten. Pull the badge and login events around that window and compare them with statements.'
    },
    {
      id: 'l3_math', title: 'Model the abnormal rate of change', room: 'bme', obj: 'ws1', kind: 'math', mathKind: 'diff', qpool: 'l3', requires: ['l3_original'], icon: '∂',
      heading: 'BME Lab · Reconstruction Workstation',
      contextIntro: 'The engineering model needs the derivative of a nonlinear signal function before the verification software will accept the corrected recording.',
      introClue: 'signalDerivative'
    },
    {
      id: 'l3_verify', title: 'Verify the suspicious signal-analysis report', room: 'bme', obj: 'model', kind: 'choice', requires: ['l3_math'], icon: '🔬',
      heading: '3D Tissue Simulation Tank',
      context: 'A draft report claims the altered segment “proves a purely surface scar in the right ventricle”. You have the corrected derivative, the original recording and the fiducial check. How should the claim be treated?',
      options: [
        'Accept it: the report is signed by the engineering team.',
        'Reject the claim as overstated: the corrected trace confirms the recorded region and chamber, but surface data alone cannot give depth or full internal structure. Mark it for verification against tissue evidence.',
        'Reject everything from the monitoring room, including the original recording.',
        'Accept the depth claim, but ignore the chamber claim.'
      ],
      answer: 1, hint: 'A surface recording can localise electrical behaviour, but the design brief stresses that surface data alone cannot show the full internal scar.',
      explain: 'The suspicious report overreaches. The corrected trace is trustworthy, yet depth requires tissue and depth evidence. You log the report as verified only after removing its unsupported claims.',
      clues: [raw('verified_signal_report', 'electrical', 'Verified signal-analysis report (claims corrected)', 'BME Lab', 'The corrected M-3 trace and derivative model are accepted. The draft claim of a “purely surface right-ventricular scar” was unsupported and is removed. Surface timing localises electrical behaviour but does not prove depth.', 'Verified: chamber + region from original M-3 · Unsupported: depth claim')]
    }
  ];

  // ======================================================================
  // LEVEL 4 — THE HIDDEN LAYER
  // ======================================================================
  LEVEL_TASKS[4] = [
    {
      id: 'l4_heart', title: 'Open the 3D heart model and inspect the anatomy', room: 'or', obj: 'heart', kind: 'anatomy', icon: '♥',
      heading: 'Holographic Heart Model · Anatomical survey',
      body: 'Drag to rotate the heart, switch between the external view and the short-axis section, and zoom in on the ventricular wall. Notice how the three depth layers relate to the cavity and the outer surface.',
      clues: [raw('anatomy_survey', 'anatomy', 'Anatomical survey of the ventricular wall', 'Operating Room', 'The holographic model displays three myocardial depth layers: outer (subepicardial), mid-wall (intramural) and inner (subendocardial). The section view shows the LV ring and RV crescent; the septum is shared between them.', 'Depth categories: outer · mid · inner · Regions: Anterior · Posterior · Septal · Lateral')]
    },
    {
      id: 'l4_audit', title: 'Check the operating-theatre access timeline', room: 'or', obj: 'panel', kind: 'audit', auditLevel: 4, icon: '🚪',
      heading: 'Theatre Access Panel · Lockout attempt',
      context: 'Someone tried to engage the operating-room lockout shortly before your arrival. Pull the nearby badge events and compare them with staff statements.'
    },
    {
      id: 'l4_depth', title: 'Select the most likely myocardial layer', room: 'or', obj: 'recon', kind: 'depth', requires: ['l4_heart'], icon: '↕',
      heading: 'Reconstruction Console · Myocardial depth',
      context: 'Combine the corrected activation timing with the recovered low-diffusivity volume. Choose the depth category best supported by the evidence.'
    },
    {
      id: 'l4_diff', title: 'Hard differentiation: combined signal model', room: 'bme', obj: 'ws1', kind: 'math', mathKind: 'diff', qpool: 'hardDiff', icon: '∂',
      heading: 'Reconstruction Workstation · Coupled rate model',
      contextIntro: 'The depth model couples a nonlinear tissue term with an exponential or trigonometric signal term. Compute the required derivative to advance the reconstruction.',
      introClue: 'depthDerivative'
    },
    {
      id: 'l4_int', title: 'Hard integration: accumulated tissue signal', room: 'bme', obj: 'ws2', kind: 'math', mathKind: 'integral', qpool: 'hardInt', icon: '∫',
      heading: 'Signal Processing Rig · Accumulated tissue signal',
      contextIntro: 'The depth model needs an accumulated quantity before it will render the wall cross-section. Evaluate the integral.',
      introClue: 'depthIntegral'
    },
    {
      id: 'l4_recon', title: 'Combine evidence into a reconstruction seed', room: 'bme', obj: 'model', kind: 'brief', requires: ['l4_depth', 'l4_diff', 'l4_int'], icon: '🧬',
      heading: '3D Tissue Simulation Tank · Reconstruction seed',
      body: [
        'The simulation tank fuses three inputs: corrected activation timing, the accumulated tissue signal and your selected myocardial layer.',
        'A soft, translucent lesion resolves in the tank. It is not the final diagnosis — the model still needs the archival evidence and your final reconstruction in the Operating Room — but the seed now points to one chamber, one territory and one confirmed layer.',
        'The model output has been logged to your notebook as the reconstruction seed.'
      ],
      clues: ['recon_region']
    }
  ];

  // ======================================================================
  // LEVEL 5 — THE FINAL VERDICT
  // ======================================================================
  LEVEL_TASKS[5] = [
    {
      id: 'l5_review', title: 'Review the archive case file', room: 'archive', obj: 'shelves', kind: 'choice', icon: '🗂',
      heading: 'Medical Archive · Case file HL review',
      context: 'Before the final verdict, the archive terminal offers a structured review of the four incident reports. Which reading of the case file is correct?',
      options: [
        'Every access record in the file is proof of guilt, so all flagged staff should be accused.',
        'The file links four access events to four incidents: each has one suspicious entry and one innocent entry with a countersigned explanation. Each entry must be checked against its owner\'s statement and the primary evidence.',
        'The archive file is irrelevant because only the mathematics matters.',
        'The file shows that nobody entered any clinical room during the incidents.'
      ],
      answer: 1, hint: 'Look for the innocent explanations attached to one entry per incident. A badge event without context is not proof.',
      explain: 'The archive overview confirms a consistent pattern: one suspicious badge event and one explained event per incident. You still need the detailed cross-check to link contradictions to individuals.',
      clues: ['access_overview']
    },
    {
      id: 'l5_math', title: 'Complete the final mathematical challenge', room: 'archive', obj: 'terminal', kind: 'math', mathKind: 'any', qpool: 'final', requires: ['l5_review'], icon: '∫',
      heading: 'Archive Terminal · Final verification challenge',
      contextIntro: 'The final report requires one last advanced result from the signal model. This unlocks the verification seal on the report console.',
      introClue: 'finalIntegral'
    },
    {
      id: 'l5_cross', title: 'Cross-check every alibi against the access records', room: 'archive', obj: 'archivepc', kind: 'audit', auditLevel: 5, icon: '🧾',
      heading: 'Access Log Console · Full alibi cross-check',
      context: 'This links every character\'s recorded statement to badge trails, witness entries and signed paperwork. Run the full cross-check and read the results carefully.'
    },
    {
      id: 'l5_recon', title: 'Reconstruct the hidden scar on the 3D heart', room: 'or', obj: 'recon', kind: 'recon', requires: ['l5_cross'], icon: '♥',
      heading: 'Reconstruction Console · Final scar reconstruction',
      context: 'Use everything in your Evidence Notebook: ventricle, anatomical region, depth layer and size category. Your submission is final and will be scored against the hidden simulated case.'
    },
    {
      id: 'l5_control', title: 'Confirm the reconstruction on the master heart display', room: 'control', obj: 'master', kind: 'anatomy', requires: ['l5_recon'], icon: '◉',
      heading: 'Control Center · Master Heart Display',
      body: 'The master display mirrors your submitted reconstruction. Rotate the model, inspect the section and check that the marked chamber, region, layer and size agree with your evidence before you file the verdict.',
      clues: []
    },
    {
      id: 'l5_verdict', title: 'File the final investigation report', room: 'control', obj: 'console', kind: 'final', requires: ['l5_control', 'l5_cross', 'l5_math', 'l5_recon'], icon: '⚖',
      heading: 'Final Report Console · Verdict',
      context: 'Name every imposter still at large, state your confidence, and submit the report to the hospital board.'
    }
  ];

  HI.LEVEL_TASKS = LEVEL_TASKS;

  HI.getTasksForLevel = function (level) {
    return (LEVEL_TASKS[level] || []).map(function (t) { return Object.assign({}, t); });
  };
})(window);
