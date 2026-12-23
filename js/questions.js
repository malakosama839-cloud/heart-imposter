/* HEART IMPOSTER - integration & differentiation question bank.
 * Every expected answer is a plain expression accepted by MathEngine.
 * Core 12 questions (D1-D6, I1-I6) follow the design document; A* are the
 * advanced bank used progressively in later levels and practice.
 */
(function (root) {
  'use strict';
  var HI = root.HI = root.HI || {};

  var QUESTIONS = [
    // ------------------------- MEDIUM DIFFERENTIATION -------------------------
    {
      id: 'D1', type: 'diff', difficulty: 'medium', title: 'Polynomial Differentiation',
      context: 'A biomedical engineer is analyzing a simplified mathematical representation of an electrical signal.',
      instruction: 'Calculate the derivative with respect to x.',
      exprPretty: 'V(x) = 4x⁵ − 3x³ + 7x − 9', ask: 'dV/dx = ?',
      expected: '20x^4 - 9x^2 + 7',
      answerPretty: '20x⁴ − 9x² + 7',
      hint: 'Apply the power rule to each polynomial term: d/dx (a·xⁿ) = n·a·xⁿ⁻¹. The constant −9 differentiates to 0.',
      steps: [
        { t: 'Split the polynomial', d: 'Differentiate each term separately: 4x⁵, −3x³, 7x and −9.' },
        { t: 'Power rule', d: 'd/dx(4x⁵) = 5·4x⁴ = 20x⁴; &nbsp; d/dx(−3x³) = 3·(−3)x² = −9x²; &nbsp; d/dx(7x) = 7.' },
        { t: 'Constant term', d: 'The derivative of −9 is 0.' },
        { t: 'Combine', d: 'dV/dx = 20x⁴ − 9x² + 7.' }
      ],
      unlockTitle: 'Rate-of-change report', unlockText: 'The simulated signal derivative is 20x⁴ − 9x² + 7.'
    },
    {
      id: 'D2', type: 'diff', difficulty: 'medium', title: 'Product Rule',
      context: 'An electrical signal is represented by a function containing both a polynomial and a trigonometric component.',
      instruction: 'Differentiate the product.',
      exprPretty: 'f(x) = x² sin x', ask: 'f′(x) = ?',
      expected: '2x sin x + x^2 cos x',
      answerPretty: '2x sin x + x² cos x',
      hint: 'Use the product rule: (uv)′ = u′v + uv′ with u = x² and v = sin x.',
      steps: [
        { t: 'Choose u and v', d: 'u = x² so u′ = 2x; &nbsp; v = sin x so v′ = cos x.' },
        { t: 'Product rule', d: '(uv)′ = u′v + uv′.' },
        { t: 'Substitute', d: 'f′(x) = (2x)(sin x) + (x²)(cos x).' },
        { t: 'Result', d: 'f′(x) = 2x sin x + x² cos x.' }
      ],
      unlockTitle: 'Signal comparison report', unlockText: 'The product-rule analysis flags a change in waveform shape over the recorded interval.'
    },
    {
      id: 'D3', type: 'diff', difficulty: 'medium', title: 'Chain Rule',
      context: 'A mathematical model describes a nonlinear measurement associated with a cardiac signal.',
      instruction: 'Differentiate using the chain rule.',
      exprPretty: 'y = (3x² + 2x + 1)⁴', ask: 'dy/dx = ?',
      expected: '4(3x^2 + 2x + 1)^3(6x + 2)',
      answerPretty: '4(3x² + 2x + 1)³(6x + 2)',
      hint: 'Differentiate the outer fourth power first, then multiply by the derivative of the inner quadratic (3x² + 2x + 1).',
      steps: [
        { t: 'Outer function', d: 'The outer function is u⁴, whose derivative is 4u³.' },
        { t: 'Inner function', d: 'u = 3x² + 2x + 1, so u′ = 6x + 2.' },
        { t: 'Chain rule', d: 'dy/dx = 4u³ · u′.' },
        { t: 'Result', d: 'dy/dx = 4(3x² + 2x + 1)³(6x + 2). The factor (6x + 2) may equivalently be written 2(3x + 1).' }
      ],
      unlockTitle: 'Rapid-change region report', unlockText: 'The chain-rule model pinpoints a region where the simulated signal changes most rapidly.'
    },
    // ------------------------- HARD DIFFERENTIATION ---------------------------
    {
      id: 'D4', type: 'diff', difficulty: 'hard', title: 'Quotient Rule',
      context: 'A biomedical engineer compares two signal-related mathematical functions through a ratio.',
      instruction: 'Differentiate the quotient.',
      exprPretty: 'y = (x² + 1) / (x − 2)', ask: 'dy/dx = ?',
      expected: '(2x(x - 2) - (x^2 + 1))/(x - 2)^2',
      answerPretty: '[2x(x − 2) − (x² + 1)] / (x − 2)²',
      hint: 'Use the quotient rule: (u/v)′ = (v·u′ − u·v′)/v², with u = x² + 1 and v = x − 2.',
      steps: [
        { t: 'Identify u and v', d: 'u = x² + 1, u′ = 2x; &nbsp; v = x − 2, v′ = 1.' },
        { t: 'Quotient rule', d: 'y′ = (v·u′ − u·v′) / v².' },
        { t: 'Substitute', d: 'y′ = [(x − 2)(2x) − (x² + 1)(1)] / (x − 2)².' },
        { t: 'Result', d: 'y′ = [2x(x − 2) − (x² + 1)] / (x − 2)². Expanding the numerator gives (x² − 4x − 1)/(x − 2)².' }
      ],
      unlockTitle: 'Abnormal ratio report', unlockText: 'The quotient-rule check reveals an abnormal mathematical relationship in the selected signal data.'
    },
    {
      id: 'D5', type: 'diff', difficulty: 'hard', title: 'Product Rule and Chain Rule',
      context: 'A mathematical model combines an exponential component with a nonlinear function.',
      instruction: 'Calculate the derivative of the combined model.',
      exprPretty: 'y = (x² + 1)³ e²ˣ', ask: 'dy/dx = ?',
      expected: 'e^(2x)(x^2 + 1)^2(2x^2 + 6x + 2)',
      answerPretty: 'e²ˣ(x² + 1)²(2x² + 6x + 2)',
      hint: 'Use the product rule with u = (x² + 1)³ and v = e²ˣ; differentiate u by the chain rule. Then factor out e²ˣ(x² + 1)².',
      steps: [
        { t: 'Product rule', d: 'y′ = u′v + uv′ with u = (x² + 1)³ and v = e²ˣ.' },
        { t: 'Chain rule on u', d: 'u′ = 3(x² + 1)² · 2x = 6x(x² + 1)².' },
        { t: 'Derivative of v', d: 'v′ = 2e²ˣ.' },
        { t: 'Substitute', d: 'y′ = 6x(x² + 1)² e²ˣ + (x² + 1)³ · 2e²ˣ.' },
        { t: 'Factor', d: 'Factor out e²ˣ(x² + 1)²: e²ˣ(x² + 1)²[6x + 2(x² + 1)] = e²ˣ(x² + 1)²(2x² + 6x + 2).' }
      ],
      unlockTitle: 'Advanced signal-analysis report', unlockText: 'The combined model yields an advanced rate-of-change profile for the suspect signal.'
    },
    {
      id: 'D6', type: 'diff', difficulty: 'hard', title: 'Second Derivative',
      context: 'The engineering team needs to analyze how the rate of change of a signal-related function changes.',
      instruction: 'Calculate the second derivative.',
      exprPretty: 'f(x) = x⁴ − 4x³ + 2x²', ask: 'd²f/dx² = ?',
      expected: '12x^2 - 24x + 4',
      answerPretty: '12x² − 24x + 4',
      hint: 'Differentiate f once, then differentiate the result again. Constant terms disappear at each step.',
      steps: [
        { t: 'First derivative', d: 'f′(x) = 4x³ − 12x² + 4x.' },
        { t: 'Second derivative', d: 'f″(x) = 12x² − 24x + 4.' },
        { t: 'Result', d: 'd²f/dx² = 12x² − 24x + 4, which can also be written 4(3x² − 6x + 1).' }
      ],
      unlockTitle: 'Second-order signal report', unlockText: 'The second derivative narrows the region where the signal curvature is most abnormal.'
    },
    // -------------------------- MEDIUM INTEGRATION ---------------------------
    {
      id: 'I1', type: 'integral', difficulty: 'medium', title: 'Polynomial Integration',
      context: 'A laboratory report requires the accumulated value of a simplified mathematical function.',
      instruction: 'Find the indefinite integral. Remember the constant of integration.',
      exprPretty: '∫ (6x² − 4x + 5) dx', ask: '= ?',
      expected: '2x^3 - 2x^2 + 5x',
      answerPretty: '2x³ − 2x² + 5x + C',
      hint: 'Apply the reverse power rule term by term: ∫xⁿ dx = xⁿ⁺¹/(n + 1) + C. Add C at the end.',
      steps: [
        { t: 'Reverse power rule', d: '∫6x² dx = 6·x³/3 = 2x³; &nbsp; ∫−4x dx = −4·x²/2 = −2x²; &nbsp; ∫5 dx = 5x.' },
        { t: 'Add the constant', d: 'Combine the terms and add the arbitrary constant C.' },
        { t: 'Result', d: '2x³ − 2x² + 5x + C.' }
      ],
      unlockTitle: 'Accumulated measurement report', unlockText: 'The accumulated polynomial value is 2x³ − 2x² + 5x (+ C).'
    },
    {
      id: 'I2', type: 'integral', difficulty: 'medium', title: 'Exponential and Trigonometric Integration',
      context: 'The player must evaluate two mathematical components in a simulated signal model.',
      instruction: 'Find the indefinite integral.',
      exprPretty: '∫ (3e³ˣ + 2 cos 2x) dx', ask: '= ?',
      expected: 'e^(3x) + sin(2x)',
      answerPretty: 'e³ˣ + sin 2x + C',
      hint: 'Integrate each term separately. For e^(kx), the antiderivative is e^(kx)/k; for cos(kx), it is sin(kx)/k.',
      steps: [
        { t: 'Exponential term', d: '∫3e³ˣ dx = 3·e³ˣ/3 = e³ˣ.' },
        { t: 'Trigonometric term', d: '∫2 cos 2x dx = 2·sin(2x)/2 = sin 2x.' },
        { t: 'Add the constant', d: 'The general antiderivative is e³ˣ + sin 2x + C.' }
      ],
      unlockTitle: 'Signal accumulation report', unlockText: 'The signal accumulation model is e³ˣ + sin 2x (+ C).'
    },
    {
      id: 'I3', type: 'integral', difficulty: 'medium', title: 'Definite Integration', definite: true,
      context: 'The laboratory requires the total accumulated value of a mathematical function over a specified interval.',
      instruction: 'Evaluate the definite integral. Enter a number.',
      exprPretty: '∫₀² (3x² + 2x) dx', ask: '= ?',
      expected: '12', expectedValue: '12', tolerance: 1e-3,
      answerPretty: '12',
      hint: 'Find the antiderivative x³ + x² first, then substitute the upper limit 2 and subtract the value at the lower limit 0.',
      steps: [
        { t: 'Antiderivative', d: '∫(3x² + 2x) dx = x³ + x².' },
        { t: 'Evaluate at the limits', d: 'At x = 2: 2³ + 2² = 8 + 4 = 12. At x = 0: 0.' },
        { t: 'Subtract', d: '12 − 0 = 12.' }
      ],
      unlockTitle: 'Numerical accumulation report', unlockText: 'The accumulated value over [0, 2] is 12.0, a number that can be compared with the laboratory table.'
    },
    // --------------------------- HARD INTEGRATION ----------------------------
    {
      id: 'I4', type: 'integral', difficulty: 'hard', title: 'Integration by Parts',
      context: 'A biomedical engineer is analyzing an accumulated signal containing an exponential component.',
      instruction: 'Find the indefinite integral.',
      exprPretty: '∫ x e²ˣ dx', ask: '= ?',
      expected: '(x e^(2x))/2 - e^(2x)/4',
      answerPretty: '(x e²ˣ)/2 − e²ˣ/4 + C',
      hint: 'Use integration by parts: ∫u dv = uv − ∫v du. Choose u = x and dv = e²ˣ dx.',
      steps: [
        { t: 'Choose parts', d: 'u = x ⇒ du = dx; &nbsp; dv = e²ˣ dx ⇒ v = e²ˣ/2.' },
        { t: 'Apply the formula', d: '∫x e²ˣ dx = x·e²ˣ/2 − ∫(e²ˣ/2) dx.' },
        { t: 'Second integral', d: '∫(e²ˣ/2) dx = e²ˣ/4.' },
        { t: 'Result', d: '(x e²ˣ)/2 − e²ˣ/4 + C.' }
      ],
      unlockTitle: 'Advanced accumulated-signal report', unlockText: 'The weighted accumulated signal is (x e²ˣ)/2 − e²ˣ/4 (+ C).'
    },
    {
      id: 'I5', type: 'integral', difficulty: 'hard', title: 'Integration by Substitution',
      context: 'A nonlinear mathematical expression must be simplified to obtain an accumulated measurement.',
      instruction: 'Find the indefinite integral.',
      exprPretty: '∫ 2x(x² + 3)⁴ dx', ask: '= ?',
      expected: '(x^2 + 3)^5/5',
      answerPretty: '(x² + 3)⁵/5 + C',
      hint: 'Let u = x² + 3. Then du = 2x dx, so the integral becomes ∫u⁴ du.',
      steps: [
        { t: 'Substitute', d: 'Let u = x² + 3, so du = 2x dx.' },
        { t: 'Rewrite', d: '∫2x(x² + 3)⁴ dx = ∫u⁴ du = u⁵/5 + C.' },
        { t: 'Back-substitute', d: 'Replace u with x² + 3: (x² + 3)⁵/5 + C.' }
      ],
      unlockTitle: 'Nonlinear tissue-model report', unlockText: 'The nonlinear accumulated quantity is (x² + 3)⁵/5 (+ C).'
    },
    {
      id: 'I6', type: 'integral', difficulty: 'hard', title: 'Trigonometric Integration',
      context: 'The engineering team is analyzing a trigonometric component of a simulated electrical model.',
      instruction: 'Find the indefinite integral.',
      exprPretty: '∫ sin³x cos x dx', ask: '= ?',
      expected: 'sin(x)^4/4',
      answerPretty: 'sin⁴x/4 + C',
      hint: 'Use the substitution u = sin x. Then du = cos x dx and the integral becomes ∫u³ du.',
      steps: [
        { t: 'Substitute', d: 'Let u = sin x, so du = cos x dx.' },
        { t: 'Rewrite', d: '∫sin³x cos x dx = ∫u³ du = u⁴/4 + C.' },
        { t: 'Back-substitute', d: 'sin⁴x/4 + C.' }
      ],
      unlockTitle: 'Trigonometric signal report', unlockText: 'The trigonometric accumulation is sin⁴x/4 (+ C).'
    },

    // --------------------------- ADVANCED BANK -------------------------------
    {
      id: 'A1', type: 'diff', difficulty: 'hard', title: 'Logarithmic Differentiation',
      context: 'An engineer models a calibration factor as the natural logarithm of a quadratic expression.',
      instruction: 'Differentiate with respect to x.',
      exprPretty: 'y = ln(x² + 1)', ask: 'dy/dx = ?',
      expected: '2x/(x^2 + 1)',
      answerPretty: '2x / (x² + 1)',
      hint: 'Use d/dx ln(u) = u′/u with u = x² + 1.',
      steps: [
        { t: 'Outer derivative', d: 'd/dx ln(u) = 1/u.' },
        { t: 'Inner derivative', d: 'u = x² + 1 ⇒ u′ = 2x.' },
        { t: 'Chain rule', d: 'dy/dx = (1/(x² + 1))·2x = 2x/(x² + 1).' }
      ],
      unlockTitle: 'Logarithmic model report', unlockText: 'The calibration factor changes at the rate 2x/(x² + 1).'
    },
    {
      id: 'A2', type: 'diff', difficulty: 'hard', title: 'Exponential–Trigonometric Product',
      context: 'A signal-processing model multiplies a Gaussian exponential by a sinusoidal carrier.',
      instruction: 'Calculate the derivative.',
      exprPretty: 'y = e^(x²) sin x', ask: 'dy/dx = ?',
      expected: 'e^(x^2)(2x sin x + cos x)',
      answerPretty: 'e^(x²)(2x sin x + cos x)',
      hint: 'Apply the product rule with u = e^(x²) and v = sin x; differentiate u by the chain rule.',
      steps: [
        { t: 'Derivative of u', d: 'u = e^(x²) ⇒ u′ = 2x e^(x²).' },
        { t: 'Derivative of v', d: 'v = sin x ⇒ v′ = cos x.' },
        { t: 'Product rule', d: 'y′ = 2x e^(x²) sin x + e^(x²) cos x.' },
        { t: 'Factor', d: 'y′ = e^(x²)(2x sin x + cos x).' }
      ],
      unlockTitle: 'Exponential-carrier report', unlockText: 'The carrier envelope has derivative e^(x²)(2x sin x + cos x).'
    },
    {
      id: 'A3', type: 'diff', difficulty: 'hard', title: 'Second Derivative with Logarithm', samples: [0.31, 0.57, 0.89, 1.23, 1.71, 2.13, 2.57, 3.11, 3.73, 4.37, 5.21, 6.13],
      context: 'The engineering team studies a logarithmic growth term that appears in a simplified reconstruction model.',
      instruction: 'Calculate the second derivative.',
      exprPretty: 'f(x) = x³ ln x  (x > 0)', ask: 'f″(x) = ?',
      expected: '6x ln x + 5x',
      answerPretty: '6x ln x + 5x',
      hint: 'First differentiate x³ ln x with the product rule. Then differentiate each resulting term.',
      steps: [
        { t: 'First derivative', d: 'f′(x) = 3x² ln x + x³·(1/x) = 3x² ln x + x².' },
        { t: 'Second derivative', d: 'd/dx(3x² ln x) = 6x ln x + 3x²·(1/x) = 6x ln x + 3x; &nbsp; d/dx(x²) = 2x.' },
        { t: 'Combine', d: 'f″(x) = 6x ln x + 5x.' }
      ],
      unlockTitle: 'Log-growth curvature report', unlockText: 'The curvature of the log-growth model is 6x ln x + 5x for x > 0.'
    },
    {
      id: 'A4', type: 'diff', difficulty: 'hard', title: 'Linear-over-Quadratic Quotient',
      context: 'A ratio of two calibration polynomials appears in a simulated signal-correction filter.',
      instruction: 'Differentiate the quotient.',
      exprPretty: 'y = (2x + 3) / (x² + 1)', ask: 'dy/dx = ?',
      expected: '(2 - 6x - 2x^2)/(x^2 + 1)^2',
      answerPretty: '[2(x² + 1) − (2x + 3)(2x)] / (x² + 1)²',
      hint: 'Use the quotient rule with u = 2x + 3 and v = x² + 1.',
      steps: [
        { t: 'Identify parts', d: 'u = 2x + 3 ⇒ u′ = 2; &nbsp; v = x² + 1 ⇒ v′ = 2x.' },
        { t: 'Quotient rule', d: 'y′ = [v·u′ − u·v′]/v² = [2(x² + 1) − (2x + 3)(2x)]/(x² + 1)².' },
        { t: 'Simplify', d: 'Numerator: 2x² + 2 − 4x² − 6x = −2x² − 6x + 2.' },
        { t: 'Result', d: '(−2x² − 6x + 2)/(x² + 1)².' }
      ],
      unlockTitle: 'Filter-ratio report', unlockText: 'The correction filter response has derivative (−2x² − 6x + 2)/(x² + 1)².'
    },
    {
      id: 'A5', type: 'integral', difficulty: 'hard', title: 'Integration by Parts with a Logarithm', samples: [0.31, 0.57, 0.89, 1.23, 1.71, 2.13, 2.57, 3.11, 3.73, 4.37, 5.21, 6.13],
      context: 'A logarithmic weight function must be accumulated across a tissue-model interval.',
      instruction: 'Find the indefinite integral (x > 0).',
      exprPretty: '∫ x ln x dx', ask: '= ?',
      expected: '(x^2 ln x)/2 - x^2/4',
      answerPretty: '(x²/2) ln x − x²/4 + C',
      hint: 'Use integration by parts with u = ln x and dv = x dx.',
      steps: [
        { t: 'Choose parts', d: 'u = ln x ⇒ du = dx/x; &nbsp; dv = x dx ⇒ v = x²/2.' },
        { t: 'Apply formula', d: '∫x ln x dx = (x²/2) ln x − ∫(x²/2)(1/x) dx.' },
        { t: 'Simplify the remaining integral', d: '∫x/2 dx = x²/4.' },
        { t: 'Result', d: '(x²/2) ln x − x²/4 + C.' }
      ],
      unlockTitle: 'Log-weight accumulation report', unlockText: 'The accumulated log-weighted quantity is (x²/2) ln x − x²/4 (+ C).'
    },
    {
      id: 'A6', type: 'integral', difficulty: 'hard', title: 'Exponential Substitution',
      context: 'A nonlinear exponential term governs a simulated diffusion weighting in the engineering model.',
      instruction: 'Find the indefinite integral.',
      exprPretty: '∫ 2x e^(x² + 1) dx', ask: '= ?',
      expected: 'e^(x^2 + 1)',
      answerPretty: 'e^(x² + 1) + C',
      hint: 'Let u = x² + 1, so du = 2x dx and the integral becomes ∫eᵘ du.',
      steps: [
        { t: 'Substitute', d: 'u = x² + 1 ⇒ du = 2x dx.' },
        { t: 'Integrate', d: '∫eᵘ du = eᵘ + C.' },
        { t: 'Back-substitute', d: 'e^(x² + 1) + C.' }
      ],
      unlockTitle: 'Diffusion-weighting report', unlockText: 'The exponential weighting accumulates to e^(x² + 1) (+ C).'
    },
    {
      id: 'A7', type: 'integral', difficulty: 'hard', title: 'Integrating an Odd Power of Cosine',
      context: 'A trigonometric term in the simulated electrical model must be accumulated.',
      instruction: 'Find the indefinite integral.',
      exprPretty: '∫ cos³x dx', ask: '= ?',
      expected: 'sin x - sin(x)^3/3',
      answerPretty: 'sin x − sin³x/3 + C',
      hint: 'Write cos³x = cos x(1 − sin²x), then substitute u = sin x.',
      steps: [
        { t: 'Use the Pythagorean identity', d: 'cos³x = cos x · cos²x = cos x(1 − sin²x).' },
        { t: 'Substitute', d: 'u = sin x ⇒ du = cos x dx, so ∫(1 − u²) du.' },
        { t: 'Integrate', d: 'u − u³/3 + C.' },
        { t: 'Back-substitute', d: 'sin x − sin³x/3 + C.' }
      ],
      unlockTitle: 'Cosine-cubic report', unlockText: 'The trigonometric component accumulates to sin x − sin³x/3 (+ C).'
    },
    {
      id: 'A8', type: 'integral', difficulty: 'hard', title: 'Partial Fractions', samples: [1.23, 1.57, 1.89, 2.13, 2.57, 3.11, 3.73, 4.37, 5.21, 6.13, 7.41, 8.19],
      context: 'A rational response function is integrated over the positive domain (x > 1) in a stability model.',
      instruction: 'Find the indefinite integral for x > 1.',
      exprPretty: '∫ dx / (x² − 1)', ask: '= ?',
      expected: '0.5 ln((x - 1)/(x + 1))',
      answerPretty: '(1/2) ln((x − 1)/(x + 1)) + C',
      hint: 'Decompose 1/(x² − 1) = (1/2)·[1/(x − 1) − 1/(x + 1)], then integrate each term.',
      steps: [
        { t: 'Factor the denominator', d: 'x² − 1 = (x − 1)(x + 1).' },
        { t: 'Partial fractions', d: '1/[(x − 1)(x + 1)] = (1/2)·[1/(x − 1) − 1/(x + 1)].' },
        { t: 'Integrate', d: '(1/2)[ln(x − 1) − ln(x + 1)] + C.' },
        { t: 'Combine logarithms', d: '(1/2) ln((x − 1)/(x + 1)) + C, valid for x > 1.' }
      ],
      unlockTitle: 'Stability response report', unlockText: 'For x > 1, the rational response accumulates to ½ ln((x − 1)/(x + 1)) (+ C).'
    },
    {
      id: 'A9', type: 'integral', difficulty: 'hard', title: 'Definite Integration by Parts', definite: true,
      context: 'A normalized response energy is computed over the unit interval in a simulated filter test.',
      instruction: 'Evaluate the definite integral. Enter an exact number.',
      exprPretty: '∫₀¹ x eˣ dx', ask: '= ?',
      expected: '1', expectedValue: '1', tolerance: 1e-4,
      answerPretty: '1',
      hint: 'An antiderivative is (x − 1)eˣ. Evaluate it at x = 1 and x = 0, then subtract.',
      steps: [
        { t: 'Integration by parts', d: 'u = x, dv = eˣ dx ⇒ ∫x eˣ dx = x eˣ − eˣ = (x − 1)eˣ.' },
        { t: 'Upper limit', d: 'At x = 1: (1 − 1)e¹ = 0.' },
        { t: 'Lower limit', d: 'At x = 0: (0 − 1)e⁰ = −1.' },
        { t: 'Subtract', d: '0 − (−1) = 1.' }
      ],
      unlockTitle: 'Normalized energy report', unlockText: 'The unit-interval response energy is 1.'
    },
    {
      id: 'A10', type: 'diff', difficulty: 'hard', title: 'Logarithmic Differentiation of xˣ', samples: [0.31, 0.57, 0.89, 1.23, 1.71, 2.13, 2.57, 3.11, 3.73, 4.37],
      context: 'A variable-exponent growth law is used in a toy model of signal amplification.',
      instruction: 'Differentiate for x > 0.',
      exprPretty: 'y = xˣ  (x > 0)', ask: 'dy/dx = ?',
      expected: 'x^x(ln x + 1)',
      answerPretty: 'xˣ(ln x + 1)',
      hint: 'Take the natural logarithm of both sides: ln y = x ln x. Differentiate implicitly and solve for y′.',
      steps: [
        { t: 'Take logarithms', d: 'ln y = x ln x.' },
        { t: 'Differentiate implicitly', d: 'y′/y = ln x + x·(1/x) = ln x + 1.' },
        { t: 'Solve for y′', d: 'y′ = y(ln x + 1) = xˣ(ln x + 1).' }
      ],
      unlockTitle: 'Variable-growth report', unlockText: 'The growth law xˣ has derivative xˣ(ln x + 1) for x > 0.'
    },
    {
      id: 'A11', type: 'integral', difficulty: 'hard', title: 'Definite Integral of sin²x', definite: true,
      context: 'The average of a squared oscillatory drive over a quarter cycle is needed for a simulated power estimate.',
      instruction: 'Evaluate the definite integral. An exact value involving π is welcome.',
      exprPretty: '∫₀^(π/2) sin²x dx', ask: '= ?',
      expected: 'pi/4', expectedValue: 'pi/4', tolerance: 1e-4,
      answerPretty: 'π/4',
      hint: 'Use the half-angle identity sin²x = (1 − cos 2x)/2, then integrate term by term.',
      steps: [
        { t: 'Half-angle identity', d: 'sin²x = (1 − cos 2x)/2.' },
        { t: 'Antiderivative', d: '∫(1 − cos 2x)/2 dx = x/2 − sin(2x)/4.' },
        { t: 'Evaluate', d: 'At π/2: π/4 − sin(π)/4 = π/4. At 0: 0 − 0 = 0.' },
        { t: 'Result', d: 'π/4 ≈ 0.785398.' }
      ],
      unlockTitle: 'Oscillatory power report', unlockText: 'The quarter-cycle mean-square drive is π/4 ≈ 0.7854.'
    },
    {
      id: 'A12', type: 'diff', difficulty: 'medium', title: 'Damped Oscillator Derivative',
      context: 'A simplified damped-oscillator model multiplies a decaying exponential by a cosine carrier.',
      instruction: 'Differentiate with respect to x.',
      exprPretty: 'y = e^(3x) cos 2x', ask: 'dy/dx = ?',
      expected: 'e^(3x)(3 cos(2x) - 2 sin(2x))',
      answerPretty: 'e³ˣ(3 cos 2x − 2 sin 2x)',
      hint: 'Apply the product rule with u = e³ˣ and v = cos 2x. Differentiating cos 2x requires the chain rule.',
      steps: [
        { t: 'Derivatives of the factors', d: 'd/dx(e³ˣ) = 3e³ˣ; &nbsp; d/dx(cos 2x) = −2 sin 2x.' },
        { t: 'Product rule', d: 'y′ = 3e³ˣ cos 2x + e³ˣ(−2 sin 2x).' },
        { t: 'Factor', d: 'y′ = e³ˣ(3 cos 2x − 2 sin 2x).' }
      ],
      unlockTitle: 'Damped-carrier report', unlockText: 'The damped carrier changes at the rate e³ˣ(3 cos 2x − 2 sin 2x).'
    },
    {
      id: 'A13', type: 'integral', difficulty: 'medium', title: 'Reciprocal and Exponential Terms', samples: [0.31, 0.57, 0.89, 1.23, 1.71, 2.13, 2.57, 3.11, 3.73, 4.37, 5.21, 6.13],
      context: 'A sensor drift model combines a reciprocal term with an exponential recovery term (x > 0).',
      instruction: 'Find the indefinite integral for x > 0.',
      exprPretty: '∫ (1/x + eˣ) dx', ask: '= ?',
      expected: 'ln x + e^x',
      answerPretty: 'ln x + eˣ + C',
      hint: 'Integrate each term separately: ∫(1/x) dx = ln|x| for x > 0, and ∫eˣ dx = eˣ.',
      steps: [
        { t: 'Reciprocal term', d: 'For x > 0, ∫(1/x) dx = ln x.' },
        { t: 'Exponential term', d: '∫eˣ dx = eˣ.' },
        { t: 'Combine', d: 'ln x + eˣ + C.' }
      ],
      unlockTitle: 'Sensor-drift report', unlockText: 'For x > 0 the drift model accumulates to ln x + eˣ (+ C).'
    },
    {
      id: 'A14', type: 'integral', difficulty: 'hard', title: 'Integration by Parts with Cosine',
      context: 'A harmonic accumulation term with a linearly growing envelope appears in the signal model.',
      instruction: 'Find the indefinite integral.',
      exprPretty: '∫ x cos 2x dx', ask: '= ?',
      expected: 'x sin(2x)/2 + cos(2x)/4',
      answerPretty: '(x/2) sin 2x + (1/4) cos 2x + C',
      hint: 'Use integration by parts with u = x and dv = cos 2x dx. Then v = (1/2) sin 2x.',
      steps: [
        { t: 'Choose parts', d: 'u = x ⇒ du = dx; &nbsp; dv = cos 2x dx ⇒ v = (1/2) sin 2x.' },
        { t: 'Apply formula', d: '∫x cos 2x dx = (x/2) sin 2x − (1/2)∫sin 2x dx.' },
        { t: 'Second integral', d: '∫sin 2x dx = −(1/2) cos 2x, so −(1/2)∫sin 2x dx = +(1/4) cos 2x.' },
        { t: 'Result', d: '(x/2) sin 2x + (1/4) cos 2x + C.' }
      ],
      unlockTitle: 'Harmonic-envelope report', unlockText: 'The harmonic envelope accumulates to (x/2) sin 2x + (1/4) cos 2x (+ C).'
    }
  ];

  var BY_ID = {};
  QUESTIONS.forEach(function (q) { BY_ID[q.id] = q; });

  // Curated pools used by levels, custom games, survival and practice.
  HI.QBANK = {
    all: QUESTIONS,
    byId: BY_ID,
    pools: {
      l1: ['D1', 'D2'],
      l2: ['I1', 'I2', 'I3'],
      l3: ['D3', 'D4', 'D5'],
      hardDiff: ['D5', 'D6', 'A1', 'A2', 'A3', 'A4', 'A10', 'A12'],
      hardInt: ['I4', 'I5', 'I6', 'A5', 'A6', 'A7', 'A8', 'A9', 'A11', 'A14'],
      final: ['D6', 'A1', 'A2', 'A3', 'A4', 'A5', 'A8', 'A9', 'A10', 'A11', 'A14', 'I4', 'I5'],
      diffMedium: ['D1', 'D2', 'D3', 'A12'],
      diffHard: ['D4', 'D5', 'D6', 'A1', 'A2', 'A3', 'A4', 'A10'],
      intMedium: ['I1', 'I2', 'I3', 'A13'],
      intHard: ['I4', 'I5', 'I6', 'A5', 'A6', 'A7', 'A8', 'A9', 'A11', 'A14']
    }
  };

  // Node/CommonJS convenience
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = HI.QBANK;
  }
})(typeof window !== 'undefined' ? window : globalThis);
