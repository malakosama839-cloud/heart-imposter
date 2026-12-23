/* HEART IMPOSTER - static game data: characters, rooms, palettes, achievements. */
(function (root) {
  'use strict';
  var HI = root.HI = root.HI || {};

  HI.CHARACTERS = [
    {
      id: 'elena', name: 'Dr. Elena Vasquez', short: 'Dr. Vasquez', profession: 'Doctor', job: 'Consultant Cardiologist',
      personality: 'confident', appearance: 'doctor', palette: 'teal', seed: 11,
      bio: 'Leads the cardiology consult team. Precise, direct and used to being the smartest person in the room.'
    },
    {
      id: 'marcus', name: 'Dr. Marcus Chen', short: 'Dr. Chen', profession: 'Doctor', job: 'Cardiac Surgeon',
      personality: 'quiet', appearance: 'doctor', palette: 'blue', seed: 23,
      bio: 'Senior surgeon booked for the patient\'s ablation. Speaks rarely and chooses every word carefully.'
    },
    {
      id: 'priya', name: 'Nurse Priya Nair', short: 'Nurse Nair', profession: 'Nurse', job: 'ICU Charge Nurse',
      personality: 'warm', appearance: 'nurse', palette: 'pink', seed: 31,
      bio: 'Charge nurse on the ICU night shift. Remembers every monitor alarm, visitor and handover.'
    },
    {
      id: 'jonah', name: 'Nurse Jonah Brooks', short: 'Nurse Brooks', profession: 'Nurse', job: 'Theatre Nurse',
      personality: 'nervous', appearance: 'nurse', palette: 'green', seed: 43,
      bio: 'Theatre nurse rotated to the ICU. Anxious under pressure, but meticulous with his paperwork.'
    },
    {
      id: 'amara', name: 'Amara Okafor', short: 'Amara', profession: 'Patient', job: 'ICU Patient (34)',
      personality: 'talkative', appearance: 'patient', palette: 'amber', seed: 53,
      bio: 'Athlete admitted after a collapse. Chatty and observant, with strong opinions about hospital coffee.'
    },
    {
      id: 'elias', name: 'Elias Ward', short: 'Elias', profession: 'Patient', job: 'Cardiology Outpatient (67)',
      personality: 'calm', appearance: 'patient', palette: 'violet', seed: 61,
      bio: 'Retired maths teacher waiting for a follow-up ECG. Notices patterns and numbers everywhere.'
    },
    {
      id: 'kai', name: 'Kai Nakamura', short: 'Kai', profession: 'Biomedical Engineer', job: 'Signal Processing Engineer',
      personality: 'analytical', appearance: 'engineer', palette: 'cyan', seed: 71,
      bio: 'Maintains the ECG filters and monitoring network. Prefers signals to small talk.'
    },
    {
      id: 'sofia', name: 'Sofia Reyes', short: 'Sofia', profession: 'Biomedical Engineer', job: 'Computational Modelling Engineer',
      personality: 'ambitious', appearance: 'engineer', palette: 'orange', seed: 83,
      bio: 'Runs the ventricular reconstruction software. Ambitious, competitive and always online at odd hours.'
    }
  ];

  HI.CHAR_BY_ID = {};
  HI.CHARACTERS.forEach(function (c) { HI.CHAR_BY_ID[c.id] = c; });

  HI.ROOMS = {
    corridor: { id: 'corridor', name: 'Main Hospital Corridor', short: 'Main Corridor', floor: '#0b1b31', accent: '#3db8ff', icon: '☰', desc: 'The spine of HeartLab Medical Center. Doors, badges and security cameras watch everyone who passes.' },
    icu: { id: 'icu', name: 'Intensive Care Unit', short: 'ICU', floor: '#0d2233', accent: '#38e1ff', icon: '♥', desc: 'Bed 3: Amara Okafor, continuous cardiac monitoring after an episode of ventricular tachycardia.' },
    or: { id: 'or', name: 'Operating Room', short: 'Operating Room', floor: '#0c2430', accent: '#6ee7f9', icon: '✚', desc: 'A sterile theatre dominated by a holographic anatomical heart used for reconstruction planning.' },
    monitor: { id: 'monitor', name: 'Cardiac Monitoring Room', short: 'Monitoring Room', floor: '#0b1d36', accent: '#54f0c4', icon: '∿', desc: 'A wall of live ECG traces, signal generators and the central recording archive.' },
    lab: { id: 'lab', name: 'Medical Laboratory', short: 'Laboratory', floor: '#102235', accent: '#9be564', icon: '⚗', desc: 'Tissue analysis benches, microscopes and simulated diffusivity reports.' },
    bme: { id: 'bme', name: 'Biomedical Engineering Lab', short: 'BME Lab', floor: '#0d1c2f', accent: '#8ab4ff', icon: '⌘', desc: 'Workstations running reconstruction models, signal processing and numerical simulation.' },
    archive: { id: 'archive', name: 'Medical Archive', short: 'Archive', floor: '#151b2e', accent: '#c4a7ff', icon: '▤', desc: 'Rows of old records, access logs and the paper trail of every prior cardiac event.' },
    staff: { id: 'staff', name: 'Staff Room', short: 'Staff Room', floor: '#152133', accent: '#ffcf6e', icon: '☕', desc: 'Lockers, lukewarm coffee and the schedule board. People talk more freely here.' },
    control: { id: 'control', name: 'Hospital Control Center', short: 'Control Center', floor: '#0a1830', accent: '#ff6b81', icon: '◉', desc: 'The command hub overlooking the cardiac unit: live feeds, the master heart model and the final report terminal.' }
  };

  HI.PALETTES = {
    teal:    { id: 'teal', name: 'Surgical Teal', color: '#22d3ee', dark: '#0e7490', unlocked: true },
    blue:    { id: 'blue', name: 'Code Blue', color: '#60a5fa', dark: '#1d4ed8', unlocked: true },
    pink:    { id: 'pink', name: 'Ward Rose', color: '#fb7185', dark: '#be123c', unlocked: true },
    green:   { id: 'green', name: 'Vital Green', color: '#4ade80', dark: '#15803d', unlocked: true },
    amber:   { id: 'amber', name: 'Amber Alert', color: '#fbbf24', dark: '#b45309', unlocked: true },
    violet:  { id: 'violet', name: 'Archive Violet', color: '#a78bfa', dark: '#6d28d9', unlocked: true },
    cyan:    { id: 'cyan', name: 'Monitor Cyan', color: '#67e8f9', dark: '#0e7490', unlocked: true },
    orange:  { id: 'orange', name: 'Signal Orange', color: '#fb923c', dark: '#c2410c', unlocked: true },
    gold:    { id: 'gold', name: 'Golden Stethoscope', color: '#ffd76a', dark: '#b8860b', unlocked: false, unlockAchievement: 'first_investigation' },
    crimson: { id: 'crimson', name: 'Crimson Pulse', color: '#ff5c7a', dark: '#9f1239', unlocked: false, unlockAchievement: 'signal_analyst' },
    emerald: { id: 'emerald', name: 'Emerald Lab', color: '#34d399', dark: '#047857', unlocked: false, unlockAchievement: 'lab_detective' },
    royal:   { id: 'royal', name: 'Master Investigator', color: '#f0abfc', dark: '#86198f', unlocked: false, unlockAchievement: 'master_investigator' }
  };

  HI.APPEARANCES = [
    { id: 'doctor', name: 'Doctor', desc: 'White coat, stethoscope, ID badge.' },
    { id: 'nurse', name: 'Nurse', desc: 'Scrubs and a theatre cap with a vital-sign cross.' },
    { id: 'patient', name: 'Patient', desc: 'Hospital gown and monitoring wristband.' },
    { id: 'engineer', name: 'Biomedical Engineer', desc: 'Lab coat, glasses and a signal badge.' }
  ];

  HI.ACHIEVEMENTS = [
    { id: 'first_investigation', name: 'First Investigation', icon: '🩺', desc: 'Complete your first investigation level.', reward: 'Palette: Golden Stethoscope' },
    { id: 'first_derivative', name: 'First Correct Derivative', icon: '∂', desc: 'Solve your first differentiation question.', reward: '+50 XP' },
    { id: 'first_integral', name: 'First Correct Integral', icon: '∫', desc: 'Solve your first integration question.', reward: '+50 XP' },
    { id: 'lab_detective', name: 'Laboratory Detective', icon: '⚗', desc: 'Complete Level 2 — The Missing Laboratory Report.', reward: 'Palette: Emerald Lab' },
    { id: 'signal_analyst', name: 'Signal Analyst', icon: '∿', desc: 'Complete Level 3 — The Distorted Signal.', reward: 'Palette: Crimson Pulse' },
    { id: 'imposter_hunter', name: 'Imposter Hunter', icon: '🎯', desc: 'Correctly identify an imposter by vote or final verdict.', reward: '+100 XP' },
    { id: 'master_investigator', name: 'Master Investigator', icon: '🏆', desc: 'Complete all five levels of a campaign.', reward: 'Palette: Master Investigator' },
    { id: 'perfect_reconstruction', name: 'Perfect Reconstruction', icon: '♥', desc: 'Reconstruct the scar with 100% accuracy.', reward: 'Profile title: Cartographer' },
    { id: 'multiple_imposters', name: 'Multiple Imposters Detected', icon: '👥', desc: 'Identify two or more imposters in a single case.', reward: '+150 XP' },
    { id: 'meeting_caller', name: 'Order in the Room', icon: '📢', desc: 'Call an emergency meeting and finish a vote.', reward: '+50 XP' },
    { id: 'sabotage_recoverer', name: 'Downtime Defender', icon: '🛠', desc: 'Recover from an imposter sabotage event.', reward: '+50 XP' },
    { id: 'survivor', name: 'Code Blue Survivor', icon: '⏱', desc: 'Win a Survival Investigation against the clock.', reward: '+150 XP' },
    { id: 'generous', name: 'Second Opinion', icon: '💡', desc: 'Use a hint and still solve the question correctly.', reward: '+25 XP' }
  ];

  HI.ACH_BY_ID = {};
  HI.ACHIEVEMENTS.forEach(function (a) { HI.ACH_BY_ID[a.id] = a; });

  HI.DEPTHS = [
    { id: 'outer', name: 'Outer layer', sub: 'Subepicardial — just beneath the outer surface' },
    { id: 'mid', name: 'Mid-wall', sub: 'Intramural — inside the thickness of the ventricular wall' },
    { id: 'inner', name: 'Inner layer', sub: 'Subendocardial — next to the ventricular cavity' }
  ];
  HI.DEPTH_LABEL = { outer: 'Outer layer (subepicardial)', mid: 'Mid-wall (intramural)', inner: 'Inner layer (subendocardial)' };

  HI.REGIONS = [
    { id: 'Anterior', name: 'Anterior' },
    { id: 'Posterior', name: 'Posterior' },
    { id: 'Septal', name: 'Septal' },
    { id: 'Lateral', name: 'Lateral' }
  ];
  HI.VENTRICLES = [
    { id: 'LV', name: 'Left ventricle' },
    { id: 'RV', name: 'Right ventricle' }
  ];
  HI.SIZES = [
    { id: 'small', name: 'Small', detail: 'under 1.5 cm²' },
    { id: 'medium', name: 'Medium', detail: '1.5 – 3.0 cm²' },
    { id: 'large', name: 'Large', detail: 'over 3.0 cm²' }
  ];

  HI.CLUE_CATEGORIES = [
    { id: 'electrical', name: 'Electrical Evidence', icon: '∿' },
    { id: 'tissue', name: 'Tissue Evidence', icon: '⚗' },
    { id: 'depth', name: 'Depth Evidence', icon: '↕' },
    { id: 'anatomy', name: 'Anatomical Evidence', icon: '♥' },
    { id: 'character', name: 'Character Evidence', icon: '👤' },
    { id: 'access', name: 'Timeline & Access Records', icon: '▤' },
    { id: 'math', name: 'Mathematical Results', icon: '∫' }
  ];

  // Level metadata. Task definitions live in levels.js.
  HI.LEVELS = [
    {
      n: 1, id: 'level1', title: 'The Suspicious Patient', subtitle: 'Introduction · ICU & Main Corridor',
      rooms: ['icu', 'corridor'], time: 720, meetings: 2, maxSabotages: 2, sabotageInterval: 95,
      theme: 'You arrive at HeartLab Medical Center after a patient experiences ventricular tachycardia. Retrieve the first ECG recording and find out why the night team\'s story does not add up.',
      mathPool: ['D1', 'D2'], mathLabel: 'Medium Differentiation',
      difficulty: 'intro'
    },
    {
      n: 2, id: 'level2', title: 'The Missing Laboratory Report', subtitle: 'Tissue & Diffusivity · Laboratory & Staff Room',
      rooms: ['lab', 'staff', 'corridor'], time: 840, meetings: 2, maxSabotages: 2, sabotageInterval: 95,
      theme: 'A laboratory report with tissue measurements has vanished. Recover it, check the simulated diffusivity values and test the recovered numbers with an integral.',
      mathPool: ['I1', 'I2', 'I3'], mathLabel: 'Medium Integration',
      difficulty: 'standard'
    },
    {
      n: 3, id: 'level3', title: 'The Distorted Signal', subtitle: 'Signal Sabotage · Monitoring Room & BME Lab',
      rooms: ['monitor', 'bme', 'corridor'], time: 960, meetings: 3, maxSabotages: 3, sabotageInterval: 85,
      theme: 'One electrical recording may have been altered after it was stored. Compare it with the original and find out who was in the monitoring room during the interruption.',
      mathPool: ['D3', 'D4', 'D5'], mathLabel: 'Medium–Hard Differentiation',
      difficulty: 'hard'
    },
    {
      n: 4, id: 'level4', title: 'The Hidden Layer', subtitle: 'Depth Reconstruction · Operating Room & BME Lab',
      rooms: ['or', 'bme', 'corridor'], time: 1080, meetings: 3, maxSabotages: 3, sabotageInterval: 80,
      theme: 'Surface recordings show where the signal misbehaves — not how deep the scar sits. Combine electrical, tissue and depth models to choose the most likely myocardial layer.',
      mathPool: ['D5', 'D6', 'A1', 'A2', 'A3', 'A4', 'I4', 'I5', 'I6', 'A5', 'A6', 'A7', 'A8', 'A14'], mathLabel: 'Hard Differentiation & Integration',
      difficulty: 'expert'
    },
    {
      n: 5, id: 'level5', title: 'The Final Verdict', subtitle: 'Reconstruction & Accusation · OR, Archive & Control Center',
      rooms: ['or', 'archive', 'control', 'corridor'], time: 1200, meetings: 3, maxSabotages: 3, sabotageInterval: 85,
      theme: 'The evidence is nearly complete. Finish the reconstruction, cross-check every alibi, expose every imposter and file the final investigation report.',
      mathPool: ['D6', 'A1', 'A2', 'A3', 'A4', 'A5', 'A8', 'A9', 'A10', 'A11', 'A14', 'I4', 'I5'], mathLabel: 'Advanced Final Challenge',
      difficulty: 'expert'
    }
  ];

  HI.HOW_TO = [
    { icon: '🎯', title: 'Two objectives, one case', text: 'Every case hides two truths: which hospital characters are secretly sabotaging the investigation, and where a simulated fibrotic scar sits inside the ventricular wall. Solving equations alone never reveals either truth — collect evidence, compare clues and interpret them together.' },
    { icon: '🕹', title: 'Move and investigate', text: 'Use the left joystick (or WASD / arrow keys) to move. Walk up to a glowing object and tap INTERACT. Use the MAP to travel between rooms, NOTEBOOK to review evidence, and SUSPECTS to keep private notes. The round timer only runs while you are exploring and investigating.' },
    { icon: '🧮', title: 'Mathematics unlocks data', text: 'Each level contains integration or differentiation challenges. Tap the on-screen keypad or type with a keyboard. Equivalent expressions are accepted: 2x·sin(x)+x²·cos(x) is the same as x(2sin x + x cos x), and indefinite integrals may differ by any additive constant. Hints and full worked solutions are always available.' },
    { icon: '📓', title: 'Evidence, not guesses', text: 'Clues are stored in seven notebook sections. Mark them Important, Suspicious or Verified, attach them to suspects and open Compare to study two clues side by side. A single access record proves nothing on its own: some innocent characters have innocent explanations, and imposters can plant false reports.' },
    { icon: '🩸', title: 'Imposters and sabotage', text: 'One to three characters may be imposters. They trigger signal distortion, lockdowns, evidence interference, false reports and alarms. Sabotage is temporary and recoverable. Recovering from an event often produces an access record that helps identify who caused it.' },
    { icon: '📢', title: 'Meetings and votes', text: 'Call an emergency meeting when you have something to compare. Ask for alibis, present evidence, accuse or defend. When voting finishes, the character with the most votes is removed and their role is revealed. A tie removes nobody. Choose your accusations carefully — innocent mistakes cost points.' },
    { icon: '♥', title: 'Reconstruct the scar', text: 'Anatomical, electrical, tissue and depth clues each narrow the possibilities. In the Operating Room you can rotate the heart, inspect layers and select a region. The final report compares your reconstruction with the hidden simulated case and gives an accuracy score. Full victory needs both an accurate reconstruction and all imposters identified.' },
    { icon: '⚠', title: 'A work of fiction', text: 'HeartLab Medical Center, its staff and its diffusivity values are fictional. All numbers are simulated game parameters, not clinical thresholds. Nothing in HEART IMPOSTER is medical advice or a validated diagnostic method.' }
  ];

  // Colours used by canvas renderer and DOM
  HI.COLORS = {
    bg: '#050b18', panel: '#0a1628', line: 'rgba(120,190,255,.18)',
    cyan: '#22d3ee', blue: '#3b82f6', red: '#ff3b5c', pink: '#fb7185',
    green: '#34d399', amber: '#fbbf24', violet: '#a78bfa', text: '#e8f2ff', dim: '#8aa4c4'
  };
})(typeof window !== 'undefined' ? window : globalThis);
