/* HEART IMPOSTER - mathematical expression engine.
 * A small, dependency-free parser + numeric equivalence checker.
 * Used by the browser game and by the Node multiplayer server.
 */
(function (root) {
  'use strict';
  var HI = root.HI = root.HI || {};

  var SUP = { '⁰': '^0', '¹': '^1', '²': '^2', '³': '^3', '⁴': '^4', '⁵': '^5', '⁶': '^6', '⁷': '^7', '⁸': '^8', '⁹': '^9' };

  function normalizeInput(raw) {
    var s = String(raw == null ? '' : raw).trim();
    s = s.replace(/[−–—]/g, '-').replace(/[×·∙]/g, '*').replace(/÷/g, '/');
    s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, function (ch) { return SUP[ch]; });
    s = s.replace(/[π]/g, 'pi').replace(/ˣ/g, '^x').replace(/√/g, 'sqrt');
    s = s.replace(/[{}[\]]/g, function (ch) { return ch === '{' || ch === '[' ? '(' : ')'; });
    // strip integration constants only at the very end (+ C, - K, + constant)
    for (var i = 0; i < 4; i++) {
      var next = s.replace(/\s*([+-])\s*(?:c|k|constant)\s*$/i, '');
      if (next === s) break;
      s = next.trim();
    }
    if (s === '') s = '';
    return s;
  }

  var NAMES = ['sqrt', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'log', 'exp', 'abs', 'ln', 'pi', 'e', 'x', 'c', 'k'];
  var FUNCTIONS = {
    sqrt: function (a) { return a < 0 ? NaN : Math.sqrt(a); },
    sin: Math.sin, cos: Math.cos, tan: Math.tan,
    cot: function (a) { var t = Math.tan(a); return t === 0 ? NaN : 1 / t; },
    sec: function (a) { var c = Math.cos(a); return c === 0 ? NaN : 1 / c; },
    csc: function (a) { var s = Math.sin(a); return s === 0 ? NaN : 1 / s; },
    ln: function (a) { return a <= 0 ? NaN : Math.log(a); },
    log: function (a) { return a <= 0 ? NaN : Math.log(a); },
    exp: Math.exp, abs: Math.abs, asin: Math.asin, acos: Math.acos, atan: Math.atan,
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh
  };

  function tokenize(src) {
    var s = normalizeInput(src).toLowerCase().replace(/\s+/g, '');
    var tokens = [], i = 0;
    if (!s) throw new Error('Empty expression.');
    while (i < s.length) {
      var ch = s[i];
      if (/[0-9.]/.test(ch)) {
        var j = i, dots = 0;
        while (j < s.length && /[0-9.]/.test(s[j])) { if (s[j] === '.') dots++; j++; }
        if (dots > 1 || s.slice(i, j) === '.') throw new Error('Malformed number near "' + s.slice(i, j + 1) + '".');
        tokens.push({ t: 'num', v: parseFloat(s.slice(i, j)) });
        i = j;
      } else if (/[a-z]/.test(ch)) {
        var matched = null;
        for (var n = 0; n < NAMES.length; n++) {
          if (s.substr(i, NAMES[n].length) === NAMES[n]) { matched = NAMES[n]; break; }
        }
        if (!matched) throw new Error('Unknown symbol "' + s[i] + '". Use x, numbers and the keypad functions.');
        tokens.push({ t: 'id', v: matched });
        i += matched.length;
      } else if ('+-*/^()'.indexOf(ch) >= 0) {
        tokens.push({ t: 'op', v: ch });
        i++;
      } else {
        throw new Error('Unexpected character "' + s[i] + '".');
      }
    }
    return tokens;
  }

  function parse(src) {
    var tokens = tokenize(src);
    var pos = 0;
    function peek() { return tokens[pos]; }
    function next() { return tokens[pos++]; }
    function isOp(v) { var t = peek(); return t && t.t === 'op' && t.v === v; }
    function expect(v) {
      if (!isOp(v)) throw new Error('Expected "' + v + '".');
      pos++;
    }
    function parseExpr() {
      var node = parseTerm();
      while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
        var op = next().v;
        node = { t: 'bin', op: op, a: node, b: parseTerm() };
      }
      return node;
    }
    function startsFactor(tok) {
      return tok && (tok.t === 'num' || tok.t === 'id' || (tok.t === 'op' && tok.v === '('));
    }
    function startsPlainFactor(tok) {
      return tok && (tok.t === 'num' || (tok.t === 'id' && !FUNCTIONS[tok.v]) || (tok.t === 'op' && tok.v === '('));
    }
    function parseTerm() {
      var node = parseUnary();
      for (;;) {
        var tok = peek();
        if (tok && tok.t === 'op' && (tok.v === '*' || tok.v === '/')) {
          var op = next().v;
          node = { t: 'bin', op: op, a: node, b: parseUnary() };
        } else if (startsFactor(tok)) {
          // implicit multiplication: 2x, 3(x+1), (x+1)(x-1), 2sin x
          node = { t: 'bin', op: '*', a: node, b: parseUnary() };
        } else break;
      }
      return node;
    }
    function parseUnary() {
      if (isOp('-')) { next(); return { t: 'neg', a: parseUnary() }; }
      if (isOp('+')) { next(); return parseUnary(); }
      return parsePower();
    }
    function parsePower() {
      var base = parsePrimary();
      if (isOp('^')) {
        next();
        var exp = parseUnary();
        return { t: 'bin', op: '^', a: base, b: exp };
      }
      return base;
    }
    function parsePrimary() {
      var tok = next();
      if (!tok) throw new Error('Expression ends unexpectedly.');
      if (tok.t === 'num') return { t: 'num', v: tok.v };
      if (tok.t === 'op' && tok.v === '(') {
        var e = parseExpr();
        expect(')');
        return e;
      }
      if (tok.t === 'id') {
        var id = tok.v;
        if (FUNCTIONS[id]) {
          var fnArg, fnPow = null, shorthand = false;
          if (isOp('^')) {
            // compact notation: sin^4 x  ==  (sin x)^4
            next();
            var expTok = next();
            if (!expTok || expTok.t !== 'num') throw new Error('Use parentheses after a function power, e.g. sin(x)^4.');
            fnPow = { t: 'num', v: expTok.v };
            shorthand = true;
          }
          if (isOp('(')) {
            next();
            fnArg = parseExpr();
            expect(')');
          } else {
            // sin x, ln x^2, cos 2x  (a bare function takes the following
            // implicit product of plain factors, stopping at the next function)
            fnArg = parsePower();
            while (startsPlainFactor(peek())) {
              fnArg = { t: 'bin', op: '*', a: fnArg, b: parsePower() };
            }
          }
          var call = { t: 'fn', name: id, a: fnArg };
          if (shorthand) return { t: 'bin', op: '^', a: call, b: fnPow };
          return call;
        }
        if (id === 'x') return { t: 'var' };
        if (id === 'pi') return { t: 'num', v: Math.PI };
        if (id === 'e') return { t: 'num', v: Math.E };
        if (id === 'c' || id === 'k') return { t: 'num', v: 0 }; // stray integration constant
      }
      throw new Error('Unexpected "' + tok.v + '".');
    }
    var ast = parseExpr();
    if (pos < tokens.length) throw new Error('Unexpected "' + tokens[pos].v + '" after the expression.');
    return ast;
  }

  function evalNode(node, x) {
    switch (node.t) {
      case 'num': return node.v;
      case 'var': return x;
      case 'neg': return -evalNode(node.a, x);
      case 'fn': return FUNCTIONS[node.name](evalNode(node.a, x));
      case 'bin': {
        var a = evalNode(node.a, x), b = evalNode(node.b, x);
        switch (node.op) {
          case '+': return a + b;
          case '-': return a - b;
          case '*': return a * b;
          case '/': return b === 0 ? NaN : a / b;
          case '^': return Math.pow(a, b);
        }
      }
    }
    return NaN;
  }

  function compile(src) {
    var ast = parse(src);
    return function (x) { return evalNode(ast, x); };
  }

  function isFiniteNum(v) { return typeof v === 'number' && isFinite(v); }

  function closeEnough(a, b, tol) {
    tol = tol == null ? 1e-5 : tol;
    return Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
  }

  var DEFAULT_SAMPLES = [0.37, 0.83, 1.17, 1.61, 2.29, 2.73, 3.19, 3.71, 4.13, 0.53, 1.41, 2.07, -0.41, -0.87, -1.29, -1.93];

  function sampleList(q) {
    if (q && Array.isArray(q.samples)) return q.samples;
    if (q && q.sampleMode === 'positive') return [0.31, 0.57, 0.89, 1.23, 1.71, 2.13, 2.57, 3.11, 3.73, 4.37, 5.21, 6.13, 7.41, 0.97];
    return DEFAULT_SAMPLES;
  }

  /**
   * Check whether 'input' is mathematically equivalent to question.expected.
   * Derivatives and indefinite integrals are compared by numerical sampling
   * (indefinite integrals up to an additive constant). Definite integrals are
   * compared numerically with a tolerance.
   */
  function checkAnswer(question, input) {
    var raw = String(input == null ? '' : input).trim();
    if (!raw) return { ok: false, message: 'Enter an answer with the keypad or keyboard.' };
    var cleaned = normalizeInput(raw);
    if (!cleaned) return { ok: false, message: 'Enter an expression, not just a constant of integration.' };
    var userFn;
    try { userFn = compile(raw); }
    catch (e) { return { ok: false, message: 'Syntax: ' + e.message, parseError: true }; }

    if (question.definite) {
      var target;
      try { target = compile(String(question.expectedValue != null ? question.expectedValue : question.expected))(0); }
      catch (e) { return { ok: false, message: 'Internal answer-key error.' }; }
      var val = userFn(0);
      if (!isFiniteNum(val)) return { ok: false, message: 'That expression cannot be evaluated as a single number.' };
      var tol = question.tolerance != null ? question.tolerance : 1e-3;
      if (Math.abs(val - target) <= tol * Math.max(1, Math.abs(target))) return { ok: true, value: val };
      return { ok: false, message: 'Not numerically equal yet.' };
    }

    var expectedFn;
    try { expectedFn = compile(String(question.expected)); }
    catch (e) { return { ok: false, message: 'Internal answer-key error.' }; }

    var pts = sampleList(question);
    var valid = 0;
    var diffs = [];
    var maxF = 0;

    if (question.type === 'integral' && !question.definite) {
      for (var i = 0; i < pts.length; i++) {
        var x = pts[i], f = expectedFn(x), g = userFn(x);
        if (!isFiniteNum(f) || !isFiniteNum(g)) continue;
        // skip points near a singularity of the user's expression
        var g1 = userFn(x + 1e-6), g0 = userFn(x - 1e-6);
        if (!isFiniteNum(g1) || !isFiniteNum(g0) || Math.abs(g1 - g0) > 1e6) continue;
        valid++;
        diffs.push(g - f);
        maxF = Math.max(maxF, Math.abs(f));
      }
      if (valid < 4) return { ok: false, message: 'That expression is undefined at most test points.' };
      var minD = Math.min.apply(null, diffs), maxD = Math.max.apply(null, diffs);
      var scale = Math.max(1, maxF, Math.abs(minD), Math.abs(maxD));
      if ((maxD - minD) <= 1e-4 * scale) return { ok: true, constantOffset: (minD + maxD) / 2 };
      return { ok: false, message: 'Not equivalent yet. Your antiderivative does not differ from the correct one by a constant.' };
    }

    // derivatives: require agreement at a majority of valid sample points, and
    // reject expressions that are undefined at most points.
    for (var k = 0; k < pts.length; k++) {
      var xx = pts[k], ff = expectedFn(xx), gg = userFn(xx);
      if (!isFiniteNum(ff)) continue;
      valid++;
      if (isFiniteNum(gg) && closeEnough(ff, gg, 1e-5)) {
        // extra local consistency check to defeat point coincidences
        if (closeEnough(expectedFn(xx + 0.031), userFn(xx + 0.031), 1e-5) &&
            closeEnough(expectedFn(xx - 0.017), userFn(xx - 0.017), 1e-5)) {
          diffs.push(1);
        }
      }
    }
    if (valid === 0) return { ok: false, message: 'Internal sampling error.' };
    if (diffs.length >= Math.max(4, Math.ceil(valid * 0.8))) return { ok: true };
    return { ok: false, message: 'Not equivalent yet.' };
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  /** Pretty-print a plain expression using HTML superscripts and math symbols. */
  function pretty(raw) {
    var s = String(raw == null ? '' : raw).trim();
    s = s.replace(/[−–]/g, '-').replace(/\*/g, '·').replace(/pi\b/g, 'π').replace(/sqrt/g, '√');
    // superscripts: ^(...) or ^token
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ch === '^') {
        var j = i + 1, exp = '', depth = 0;
        if (s[j] === '(') {
          depth = 1; j++;
          while (j < s.length && depth > 0) {
            if (s[j] === '(') depth++;
            if (s[j] === ')') { depth--; if (depth === 0) break; }
            exp += s[j++];
          }
          if (s[j] === ')') j++;
        } else {
          while (j < s.length && /[0-9a-zA-Zπ.]/.test(s[j])) exp += s[j++];
        }
        out += '<sup>' + escapeHtml(exp.replace(/·/g, '·')) + '</sup>';
        i = j - 1;
      } else out += escapeHtml(ch);
    }
    return out;
  }

  HI.MathEngine = {
    normalizeInput: normalizeInput,
    parse: parse,
    compile: compile,
    checkAnswer: checkAnswer,
    pretty: pretty,
    escapeHtml: escapeHtml,
    DEFAULT_SAMPLES: DEFAULT_SAMPLES
  };
})(typeof window !== 'undefined' ? window : globalThis);
