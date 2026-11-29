// posit-core.js
// Exact posit and IEEE minifloat numerics for the posit explainer.
// No DOM access: this module is imported by index.html and by the Node tests.
//
// Exact values are plain objects:
//   { kind: "zero", neg: bool }        zero (neg only meaningful for floats)
//   { kind: "inf",  neg: bool|null }   infinity (null = unsigned posit infinity)
//   { kind: "nan" }                    float NaN
//   { kind: "num",  neg: bool, m: BigInt (odd, > 0), s: Number }  value = (+/-) m * 2^s
//
// Bit patterns are BigInt values in [0, 2^n).

// ---------------------------------------------------------------------------
// Exact dyadic values
// ---------------------------------------------------------------------------

export const LOG10_2 = Math.log10(2);

export const ZERO = Object.freeze({ kind: "zero", neg: false });
export const NEG_ZERO = Object.freeze({ kind: "zero", neg: true });
export const NAN = Object.freeze({ kind: "nan" });
export const UINF = Object.freeze({ kind: "inf", neg: null });

export function bitLength(m) {
  // m is a positive BigInt
  return m.toString(2).length;
}

export function num(neg, m, s) {
  m = BigInt(m);
  if (m === 0n) return neg ? NEG_ZERO : ZERO;
  if (m < 0n) {
    neg = !neg;
    m = -m;
  }
  // normalize to odd m
  while ((m & 1n) === 0n) {
    m >>= 1n;
    s += 1;
  }
  return { kind: "num", neg: !!neg, m, s };
}

export function isFiniteNonZero(v) {
  return v.kind === "num";
}

export function negate(v) {
  if (v.kind === "num") return { kind: "num", neg: !v.neg, m: v.m, s: v.s };
  if (v.kind === "zero") return v.neg ? ZERO : NEG_ZERO;
  if (v.kind === "inf") return v.neg === null ? v : { kind: "inf", neg: !v.neg };
  return v;
}

/** floor(log2(|v|)) for a finite nonzero value. */
export function scaleOf(v) {
  return bitLength(v.m) - 1 + v.s;
}

/** Exact sum of two finite values (num or zero). */
export function addExact(a, b) {
  if (a.kind === "zero" && b.kind === "zero") return a.neg && b.neg ? NEG_ZERO : ZERO;
  if (a.kind === "zero") return b;
  if (b.kind === "zero") return a;
  const s = Math.min(a.s, b.s);
  const ma = (a.neg ? -a.m : a.m) << BigInt(a.s - s);
  const mb = (b.neg ? -b.m : b.m) << BigInt(b.s - s);
  const sum = ma + mb;
  if (sum === 0n) return ZERO;
  return num(sum < 0n, sum < 0n ? -sum : sum, s);
}

/** Exact product of two finite values (num or zero). */
export function mulExact(a, b) {
  if (a.kind === "zero" || b.kind === "zero") return a.neg !== b.neg ? NEG_ZERO : ZERO;
  return num(a.neg !== b.neg, a.m * b.m, a.s + b.s);
}

/** Compare two finite values. Returns -1, 0, 1. Zeros compare equal. */
export function cmp(a, b) {
  const d = addExact(a, negate(b));
  if (d.kind === "zero") return 0;
  return d.neg ? -1 : 1;
}

export function eq(a, b) {
  if (a.kind !== b.kind) {
    return false;
  }
  if (a.kind === "num") return a.neg === b.neg && a.m === b.m && a.s === b.s;
  if (a.kind === "inf") return a.neg === b.neg;
  if (a.kind === "zero") return true;
  return false;
}

export function absVal(v) {
  if (v.kind === "num") return { kind: "num", neg: false, m: v.m, s: v.s };
  if (v.kind === "zero") return ZERO;
  return v;
}

/** Convert a JS number to an exact value. */
export function fromNumber(x) {
  if (Number.isNaN(x)) return NAN;
  if (x === 0) return Object.is(x, -0) ? NEG_ZERO : ZERO;
  if (!Number.isFinite(x)) return { kind: "inf", neg: x < 0 };
  const neg = x < 0;
  let a = Math.abs(x);
  let s = 0;
  // scale into integer range exactly using powers of two
  while (a !== Math.floor(a)) {
    a *= 2;
    s -= 1;
  }
  while (a > Number.MAX_SAFE_INTEGER) {
    a /= 2;
    s += 1;
  }
  return num(neg, BigInt(a), s);
}

/** Approximate a value as a JS number (may overflow to Infinity or underflow to 0). */
export function toNumber(v) {
  if (v.kind === "zero") return v.neg ? -0 : 0;
  if (v.kind === "nan") return NaN;
  if (v.kind === "inf") return v.neg ? -Infinity : Infinity;
  const bl = bitLength(v.m);
  let m = v.m;
  let s = v.s;
  if (bl > 53) {
    m >>= BigInt(bl - 53);
    s += bl - 53;
  }
  const r = Number(m) * Math.pow(2, s);
  return v.neg ? -r : r;
}

/** log2(|v|) as a float, valid far beyond double range. */
export function log2Abs(v) {
  const bl = bitLength(v.m);
  const take = Math.min(bl, 53);
  const top = Number(v.m >> BigInt(bl - take));
  return Math.log2(top) + (bl - take) + v.s;
}

// Rational inputs (for typed decimals such as 3.14159 or 1/3) -------------

/**
 * Parse user text into an exact or high-precision value.
 * Accepts decimals, scientific notation, fractions a/b, 2^k, and "inf".
 * Non-dyadic rationals become a dyadic with PREC bits plus a sticky bit, which
 * rounds identically to the true rational in every format here.
 */
const PREC = 600;

export function parseValue(text) {
  const t = String(text).trim().replace(/\s+/g, "").replace(/[−]/g, "-");
  if (t === "") return null;
  if (/^[+-]?(inf|infinity|∞)$/i.test(t)) return { kind: "inf", neg: t.startsWith("-") };
  if (/^nan$/i.test(t)) return NAN;
  let m;
  if ((m = /^([+-]?)2\^([+-]?\d+)$/.exec(t))) {
    return num(m[1] === "-", 1n, parseInt(m[2], 10));
  }
  if ((m = /^([+-]?\d+)\/(\d+)$/.exec(t))) {
    return fromRational(BigInt(m[1]), BigInt(m[2]));
  }
  if ((m = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(t))) {
    const intPart = m[2] || "";
    const fracPart = m[3] || "";
    if (intPart === "" && fracPart === "") return null;
    let numer = BigInt((intPart + fracPart) || "0");
    let exp10 = (m[4] ? parseInt(m[4], 10) : 0) - fracPart.length;
    if (Math.abs(exp10) > 100000) return null;
    let denom = 1n;
    if (exp10 >= 0) numer *= 10n ** BigInt(exp10);
    else denom = 10n ** BigInt(-exp10);
    if (m[1] === "-") numer = -numer;
    return fromRational(numer, denom);
  }
  return null;
}

export function fromRational(numer, denom) {
  if (denom === 0n) return null;
  if (numer === 0n) return ZERO;
  const neg = (numer < 0n) !== (denom < 0n);
  let a = numer < 0n ? -numer : numer;
  let b = denom < 0n ? -denom : denom;
  let g = a;
  let h = b;
  while (h !== 0n) [g, h] = [h, g % h];
  a /= g;
  b /= g;
  // strip powers of two from the denominator: those are exact
  let s = 0;
  while ((b & 1n) === 0n) {
    b >>= 1n;
    s -= 1;
  }
  if (b === 1n) return num(neg, a, s);
  // a/b with odd b > 1 is not dyadic: take PREC bits and a sticky 1
  const shift = PREC + bitLength(b) - bitLength(a);
  const scaled = shift >= 0 ? (a << BigInt(shift)) / b : a / b;
  const sticky = 1n; // remainder is never zero because b is odd > 1 and a/b reduced or not
  return num(neg, (scaled << 1n) | sticky, s - Math.max(shift, 0) - 1);
}

// Formatting --------------------------------------------------------------

/** Decimal string with `digits` significant digits, e.g. "3.55393e-6". */
export function toDecimal(v, digits = 6) {
  if (v.kind === "zero") return v.neg ? "-0" : "0";
  if (v.kind === "nan") return "NaN";
  if (v.kind === "inf") return v.neg === null ? "±∞" : v.neg ? "-∞" : "∞";
  const l2 = log2Abs(v);
  const e10est = Math.floor(l2 * LOG10_2);
  const t = digits + 2 - e10est; // scale by 10^t so the integer has about digits+3 digits
  let numer = v.m;
  let denom = 1n;
  if (t >= 0) numer *= 10n ** BigInt(t);
  else denom *= 10n ** BigInt(-t);
  if (v.s >= 0) numer <<= BigInt(v.s);
  else denom <<= BigInt(-v.s);
  let q = numer / denom;
  let str = q.toString();
  let exp10 = str.length - 1 - t;
  // round half up to `digits`
  if (str.length > digits) {
    const head = BigInt(str.slice(0, digits));
    const next = parseInt(str[digits], 10);
    let rounded = next >= 5 ? head + 1n : head;
    let rs = rounded.toString();
    if (rs.length > digits) {
      exp10 += 1;
      rs = rs.slice(0, digits);
    }
    str = rs;
  }
  str = str.replace(/0+$/, "") || "0";
  const sign = v.neg ? "-" : "";
  if (exp10 >= -4 && exp10 < digits) {
    // plain notation
    if (exp10 >= 0) {
      const intDigits = str.slice(0, exp10 + 1).padEnd(exp10 + 1, "0");
      const frac = str.slice(exp10 + 1);
      return sign + intDigits + (frac ? "." + frac : "");
    }
    return sign + "0." + "0".repeat(-exp10 - 1) + str;
  }
  const mant = str.length > 1 ? str[0] + "." + str.slice(1) : str;
  return sign + mant + "e" + exp10;
}

/** Exact representation as text: integer, fraction p/2^k, or m x 2^s. */
export function toExact(v) {
  if (v.kind !== "num") return toDecimal(v);
  const sign = v.neg ? "-" : "";
  if (v.s >= 0) {
    if (v.s + bitLength(v.m) <= 64) return sign + (v.m << BigInt(v.s)).toString();
    return sign + (v.m === 1n ? "" : v.m.toString() + "×") + "2^" + v.s;
  }
  if (-v.s <= 64) return sign + v.m.toString() + "/" + (1n << BigInt(-v.s)).toString();
  return sign + (v.m === 1n ? "" : v.m.toString() + "×") + "2^" + v.s;
}

// ---------------------------------------------------------------------------
// Posits
// ---------------------------------------------------------------------------

export function positConfig(n, es) {
  if (!Number.isInteger(n) || n < 2 || n > 32) {
    throw new RangeError("posit bit width n must be an integer from 2 to 32, got " + n);
  }
  if (!Number.isInteger(es) || es < 0 || es > 4) {
    throw new RangeError("posit exponent size es must be an integer from 0 to 4, got " + es);
  }
  const twoPowEs = 1 << es;
  return Object.freeze({
    n,
    es,
    twoPowEs, // 2^es: scale contributed by one regime step
    useedLog2: twoPowEs, // useed = 2^(2^es)
    maxScale: (n - 2) * twoPowEs,
    minScale: -(n - 2) * twoPowEs,
    mask: (1n << BigInt(n)) - 1n,
    signBit: 1n << BigInt(n - 1),
  });
}

export function useed(cfg) {
  return num(false, 1n, cfg.useedLog2);
}
export function maxpos(cfg) {
  return num(false, 1n, cfg.maxScale);
}
export function minpos(cfg) {
  return num(false, 1n, cfg.minScale);
}
/** Dynamic range in decades: log10(maxpos / minpos). */
export function dynamicRange(cfg) {
  return (cfg.maxScale - cfg.minScale) * LOG10_2;
}

export function maxposPattern(cfg) {
  return cfg.signBit - 1n;
}
export function minposPattern() {
  return 1n;
}
export function infPattern(cfg) {
  return cfg.signBit;
}

/** Interpret an n-bit pattern as a signed integer (Number, exact for n <= 32). */
export function toSigned(p, cfg) {
  p = BigInt(p) & cfg.mask;
  return Number(p >= cfg.signBit ? p - (1n << BigInt(cfg.n)) : p);
}
export function fromSigned(i, cfg) {
  return BigInt(i) & cfg.mask;
}

/**
 * Decode an n-bit posit pattern.
 * Returns a record with the fields used for display:
 *   kind: "zero" | "inf" | "num"
 *   pattern, magnitude (two's complement of pattern when negative)
 *   neg, regimeBit, runLength m, hasTerminator, k,
 *   expBits (present count), eRaw (value of present bits), e (after zero-padding),
 *   fracBits fs, f (integer), scale = k * 2^es + e, value
 *   roles: array of n role names for the magnitude bits, MSB first
 */
export function decodePosit(pattern, cfg) {
  const n = cfg.n;
  const p = BigInt(pattern) & cfg.mask;
  if (p === 0n) {
    return { kind: "zero", pattern: p, magnitude: p, value: ZERO, roles: Array(n).fill("zero") };
  }
  if (p === cfg.signBit) {
    return { kind: "inf", pattern: p, magnitude: p, value: UINF, roles: Array(n).fill("inf") };
  }
  const neg = (p & cfg.signBit) !== 0n;
  const mag = neg ? (-p) & cfg.mask : p;
  const bit = (i) => Number((mag >> BigInt(i)) & 1n); // i = bit index from LSB
  const roles = ["sign"];
  const regimeBit = bit(n - 2);
  let i = n - 2;
  let run = 0;
  while (i >= 0 && bit(i) === regimeBit) {
    roles.push("regime");
    run++;
    i--;
  }
  let hasTerminator = false;
  if (i >= 0) {
    roles.push("terminator");
    hasTerminator = true;
    i--;
  }
  const k = regimeBit === 1 ? run - 1 : -run;
  const remaining = i + 1;
  const expBits = Math.min(cfg.es, remaining);
  let eRaw = 0;
  for (let j = 0; j < expBits; j++) {
    eRaw = eRaw * 2 + bit(i);
    roles.push("exponent");
    i--;
  }
  const e = eRaw * (1 << (cfg.es - expBits));
  const fs = i + 1;
  const f = fs > 0 ? mag & ((1n << BigInt(fs)) - 1n) : 0n;
  for (let j = 0; j < fs; j++) roles.push("fraction");
  const scale = k * cfg.twoPowEs + e;
  const value = num(neg, (1n << BigInt(fs)) + f, scale - fs);
  return {
    kind: "num",
    pattern: p,
    magnitude: mag,
    neg,
    regimeBit,
    runLength: run,
    hasTerminator,
    k,
    expBits,
    eRaw,
    e,
    fracBits: fs,
    f,
    scale,
    value,
    roles,
  };
}

export function positValue(pattern, cfg) {
  return decodePosit(pattern, cfg).value;
}

/**
 * Pattern of the largest positive posit <= x, for minpos <= x <= maxpos.
 * Also returns whether x is exactly representable, and the unrounded bit string.
 */
function positFloorPositive(x, cfg) {
  const scale = scaleOf(x);
  const k = Math.floor(scale / cfg.twoPowEs);
  const e = scale - k * cfg.twoPowEs;
  const fl = bitLength(x.m) - 1; // fraction bits after the hidden 1
  const frac = x.m - (1n << BigInt(fl));
  // fraction bits may sit above the binary point when s > 0; they are still
  // the bits of m after its leading one, so this is the same for any s.
  let regime, rl;
  if (k >= 0) {
    rl = k + 2;
    regime = ((1n << BigInt(k + 1)) - 1n) << 1n; // k+1 ones then a zero
  } else {
    rl = -k + 1;
    regime = 1n; // -k zeros then a one
  }
  const es = cfg.es;
  const body = (((regime << BigInt(es)) | BigInt(e)) << BigInt(fl)) | frac;
  const L = rl + es + fl;
  const avail = cfg.n - 1;
  let floorPat, exact;
  if (L <= avail) {
    floorPat = body << BigInt(avail - L);
    exact = true;
  } else {
    const shift = BigInt(L - avail);
    floorPat = body >> shift;
    exact = (body & ((1n << shift) - 1n)) === 0n;
  }
  const unrounded = body.toString(2).padStart(L, "0");
  return { floorPat, exact, unrounded, k, e, scale };
}

/**
 * Round an exact value to the nearest posit.
 * Ties go to the pattern ending in 0. Nonzero finite values never round to
 * 0 or infinity: they saturate at minpos or maxpos.
 * Returns { pattern, value, decision, lo, hi, unrounded, exact }.
 *   decision: "exact" | "nearest" | "tie-even" | "saturate-max" | "saturate-min"
 *             | "zero" | "inf" | "nan"
 */
export function roundToPosit(x, cfg) {
  if (x.kind === "zero") return { pattern: 0n, value: ZERO, decision: "zero" };
  if (x.kind === "inf") return { pattern: cfg.signBit, value: UINF, decision: "inf" };
  if (x.kind === "nan") return { pattern: cfg.signBit, value: UINF, decision: "nan" };
  const ax = absVal(x);
  const scale = scaleOf(ax);
  let mag;
  let info = { decision: "nearest" };
  if (scale >= cfg.maxScale && !(scale === cfg.maxScale && ax.m === 1n)) {
    // strictly above maxpos (maxpos itself is 2^maxScale)
    mag = maxposPattern(cfg);
    info = { decision: "saturate-max" };
  } else if (scale < cfg.minScale) {
    mag = 1n;
    info = { decision: "saturate-min" };
  } else {
    const fl = positFloorPositive(ax, cfg);
    info.unrounded = fl.unrounded;
    if (fl.exact) {
      mag = fl.floorPat;
      info.decision = "exact";
    } else {
      const lo = fl.floorPat;
      const hi = lo + 1n;
      const loV = positValue(lo, cfg);
      const hiV = positValue(hi, cfg);
      const c = cmp(addExact(ax, negate(loV)), addExact(hiV, negate(ax)));
      if (c < 0) mag = lo;
      else if (c > 0) mag = hi;
      else {
        mag = (lo & 1n) === 0n ? lo : hi;
        info.decision = "tie-even";
      }
      info.loMag = lo;
      info.hiMag = hi;
    }
  }
  const pattern = x.neg ? (-mag) & cfg.mask : mag;
  const toSignedPat = (m) => (x.neg ? (-m) & cfg.mask : m);
  const out = {
    pattern,
    value: positValue(pattern, cfg),
    decision: info.decision,
    unrounded: info.unrounded,
  };
  if (info.loMag !== undefined) {
    out.lo = toSignedPat(info.loMag);
    out.hi = toSignedPat(info.hiMag);
  }
  return out;
}

export function encodePosit(x, cfg) {
  return roundToPosit(x, cfg).pattern;
}

/** Relative error |r - x| / |x| as a JS number, or 0 if exact. */
export function relError(x, r) {
  if (x.kind !== "num" || r.kind !== "num") return x.kind === r.kind ? 0 : Infinity;
  const d = addExact(r, negate(x));
  if (d.kind === "zero") return 0;
  return Math.pow(2, log2Abs(d) - log2Abs(x));
}

// Posit arithmetic with intermediate steps --------------------------------

function sigOf(d) {
  // integer significand (hidden bit included) and its fraction-bit count
  return { sig: (1n << BigInt(d.fracBits)) + d.f, fs: d.fracBits };
}

/**
 * Add, subtract, or multiply two posit patterns.
 * Returns { pattern, value, exact, rounding, special, steps }.
 *   special: null, or a string naming the infinity/zero rule that applied
 *   steps: structured data for the walkthrough (operand decodes, alignment or
 *          product, normalization)
 */
export function positOp(op, pa, pb, cfg) {
  if (op === "sub") {
    const r = positOp("add", pa, (-BigInt(pb)) & cfg.mask, cfg);
    return { ...r, op: "sub" };
  }
  const A = decodePosit(pa, cfg);
  const B = decodePosit(pb, cfg);
  const base = { op, a: A, b: B };
  const ret = (exact, special, steps) => {
    const rounding = roundToPosit(exact, cfg);
    return { ...base, exact, special, steps, rounding, pattern: rounding.pattern, value: rounding.value };
  };
  if (op === "mul") {
    if ((A.kind === "inf" && B.kind === "zero") || (A.kind === "zero" && B.kind === "inf")) {
      return { ...base, exact: NAN, special: "inf-times-zero", rounding: { decision: "nan" }, pattern: cfg.signBit, value: UINF, steps: null };
    }
    if (A.kind === "inf" || B.kind === "inf") {
      return { ...base, exact: UINF, special: "inf", rounding: { decision: "inf" }, pattern: cfg.signBit, value: UINF, steps: null };
    }
    if (A.kind === "zero" || B.kind === "zero") return ret(ZERO, "zero", null);
    const sa = sigOf(A);
    const sb = sigOf(B);
    const product = sa.sig * sb.sig;
    const pfs = sa.fs + sb.fs;
    const scaleSum = A.scale + B.scale;
    const carry = product >= 2n << BigInt(pfs);
    const exact = num(A.neg !== B.neg, product, scaleSum - pfs);
    return ret(exact, null, {
      kind: "mul",
      neg: A.neg !== B.neg,
      sigA: sa,
      sigB: sb,
      product,
      productFs: pfs,
      scaleSum,
      carry,
      scale: scaleSum + (carry ? 1 : 0),
    });
  }
  if (op === "add") {
    if (A.kind === "inf" && B.kind === "inf") {
      return { ...base, exact: NAN, special: "inf-plus-inf", rounding: { decision: "nan" }, pattern: cfg.signBit, value: UINF, steps: null };
    }
    if (A.kind === "inf" || B.kind === "inf") {
      return { ...base, exact: UINF, special: "inf", rounding: { decision: "inf" }, pattern: cfg.signBit, value: UINF, steps: null };
    }
    if (A.kind === "zero" || B.kind === "zero") {
      return ret(A.kind === "zero" ? B.value : A.value, "zero", null);
    }
    // order so that big has the larger magnitude
    const swap = cmp(absVal(A.value), absVal(B.value)) < 0;
    const big = swap ? B : A;
    const small = swap ? A : B;
    const sbig = sigOf(big);
    const ssmall = sigOf(small);
    const shift = big.scale - small.scale;
    // put both on a common fraction scale: F = max(fs_big, fs_small + shift)
    const F = Math.max(sbig.fs, ssmall.fs + shift);
    const bigAligned = sbig.sig << BigInt(F - sbig.fs);
    const smallAligned = ssmall.sig << BigInt(F - ssmall.fs - shift);
    const subtract = big.neg !== small.neg;
    const sumMag = subtract ? bigAligned - smallAligned : bigAligned + smallAligned;
    const exact = sumMag === 0n ? ZERO : num(big.neg, sumMag, big.scale - F);
    let newScale = null;
    if (sumMag !== 0n) newScale = bitLength(sumMag) - 1 - F + big.scale;
    return ret(exact, null, {
      kind: "add",
      big,
      small,
      swapped: swap,
      shift,
      F,
      bigAligned,
      smallAligned,
      subtract,
      sumMag,
      scale: newScale,
    });
  }
  throw new Error("unknown op " + op);
}

/** The paper's fast sigmoid for es = 0: flip the sign bit, shift right two. */
export function fastSigmoidPattern(pattern, cfg) {
  const p = BigInt(pattern) & cfg.mask;
  const flipped = p ^ cfg.signBit;
  return { flipped, shifted: flipped >> 2n };
}

/** For an (n+1)-bit posit, which rule created it relative to the n-bit ring. */
export function constructionRule(pattern, cfgNext) {
  const p = BigInt(pattern) & cfgNext.mask;
  if ((p & 1n) === 0n) return "kept";
  const d = decodePosit(p, cfgNext);
  if (d.kind !== "num") return "kept";
  const role = d.roles[d.roles.length - 1];
  if (role === "regime" || role === "terminator") return "regime";
  if (role === "exponent") return "exponent";
  return "fraction";
}

// ---------------------------------------------------------------------------
// IEEE-754-style minifloats
// ---------------------------------------------------------------------------

export function floatConfig(we, wf) {
  if (!Number.isInteger(we) || we < 1 || we > 11 || !Number.isInteger(wf) || wf < 0 || wf > 52) {
    throw new RangeError("float needs 1-11 exponent bits and 0-52 fraction bits");
  }
  const n = 1 + we + wf;
  const bias = (1 << (we - 1)) - 1;
  return Object.freeze({
    we,
    wf,
    n,
    bias,
    emin: 1 - bias,
    emax: (1 << we) - 2 - bias,
    mask: (1n << BigInt(n)) - 1n,
    signBit: 1n << BigInt(n - 1),
  });
}

/** Float layout paired with an n-bit posit in the anatomy view. */
export function floatConfigForWidth(n) {
  const table = { 4: [2, 1], 5: [2, 2], 6: [3, 2], 7: [3, 3], 8: [4, 3], 16: [5, 10], 32: [8, 23] };
  if (table[n]) return floatConfig(...table[n]);
  if (n < 4) return null;
  let we;
  if (n <= 11) we = 4;
  else if (n <= 16) we = 5;
  else if (n <= 24) we = 6;
  else we = 8;
  return floatConfig(we, n - 1 - we);
}

export function floatMaxFinite(fc) {
  return num(false, (1n << BigInt(fc.wf + 1)) - 1n, fc.emax - fc.wf);
}
export function floatMinSubnormal(fc) {
  return num(false, 1n, fc.emin - fc.wf);
}
export function floatMinNormal(fc) {
  return num(false, 1n, fc.emin);
}

/**
 * Decode a float pattern. Returns
 *   { kind: "zero"|"subnormal"|"normal"|"inf"|"nan", neg, E, F, value,
 *     unbiased (exponent used), hidden (0 or 1) }
 */
export function decodeFloat(pattern, fc) {
  const p = BigInt(pattern) & fc.mask;
  const neg = (p & fc.signBit) !== 0n;
  const E = Number((p >> BigInt(fc.wf)) & ((1n << BigInt(fc.we)) - 1n));
  const F = p & ((1n << BigInt(fc.wf)) - 1n);
  const Emax = (1 << fc.we) - 1;
  const base = { pattern: p, neg, E, F };
  if (E === Emax) {
    if (F === 0n) return { ...base, kind: "inf", value: { kind: "inf", neg } };
    return { ...base, kind: "nan", value: NAN };
  }
  if (E === 0) {
    if (F === 0n) return { ...base, kind: "zero", value: neg ? NEG_ZERO : ZERO, hidden: 0, unbiased: fc.emin };
    return { ...base, kind: "subnormal", hidden: 0, unbiased: fc.emin, value: num(neg, F, fc.emin - fc.wf) };
  }
  const unbiased = E - fc.bias;
  return { ...base, kind: "normal", hidden: 1, unbiased, value: num(neg, (1n << BigInt(fc.wf)) + F, unbiased - fc.wf) };
}

export function floatValue(pattern, fc) {
  return decodeFloat(pattern, fc).value;
}

/** Round-to-nearest-even of m*2^s to an integer multiple of 2^q. */
function rneAt(m, s, q) {
  const shift = q - s;
  if (shift <= 0) return m << BigInt(-shift);
  const sh = BigInt(shift);
  const fl = m >> sh;
  const rem = m & ((1n << sh) - 1n);
  const half = 1n << (sh - 1n);
  if (rem > half || (rem === half && (fl & 1n) === 1n)) return fl + 1n;
  return fl;
}

/**
 * Round an exact value to a float with round-to-nearest-even.
 * Overflows to infinity and underflows to signed zero.
 * Returns { pattern, value, decision } with decision one of
 *   "exact" | "nearest" | "overflow" | "underflow" | "zero" | "inf" | "nan"
 */
export function roundToFloat(x, fc) {
  const signBits = (neg) => (neg ? fc.signBit : 0n);
  const infPat = (neg) => signBits(neg) | (((1n << BigInt(fc.we)) - 1n) << BigInt(fc.wf));
  if (x.kind === "nan") {
    const p = infPat(false) | (1n << BigInt(Math.max(fc.wf - 1, 0)));
    return { pattern: p, value: NAN, decision: "nan" };
  }
  if (x.kind === "zero") return { pattern: signBits(x.neg), value: x, decision: "zero" };
  if (x.kind === "inf") return { pattern: infPat(!!x.neg), value: x, decision: "inf" };
  const scale = scaleOf(x);
  const q = Math.max(scale, fc.emin) - fc.wf;
  const qm = rneAt(x.m, x.s, q);
  if (qm === 0n) return { pattern: signBits(x.neg), value: x.neg ? NEG_ZERO : ZERO, decision: "underflow" };
  const v = num(x.neg, qm, q);
  if (cmp(absVal(v), floatMaxFinite(fc)) > 0) return { pattern: infPat(x.neg), value: { kind: "inf", neg: x.neg }, decision: "overflow" };
  // encode v
  const vs = scaleOf(v);
  let E, F;
  if (vs < fc.emin) {
    E = 0;
    F = v.m << BigInt(v.s - (fc.emin - fc.wf));
  } else {
    E = vs + fc.bias;
    const sig = v.m << BigInt(v.s - (vs - fc.wf)); // integer with wf+1 bits
    F = sig - (1n << BigInt(fc.wf));
  }
  const pattern = signBits(x.neg) | (BigInt(E) << BigInt(fc.wf)) | F;
  return { pattern, value: v, decision: eq(v, x) ? "exact" : "nearest" };
}

export function encodeFloat(x, fc) {
  return roundToFloat(x, fc).pattern;
}

/** Float add or multiply following IEEE special-value rules. */
export function floatOp(op, pa, pb, fc) {
  const A = decodeFloat(pa, fc);
  const B = decodeFloat(pb, fc);
  const a = A.value;
  const b = B.value;
  let exact;
  if (op === "sub") return floatOp("add", pa, BigInt(pb) ^ fc.signBit, fc);
  if (a.kind === "nan" || b.kind === "nan") exact = NAN;
  else if (op === "mul") {
    if ((a.kind === "inf" && b.kind === "zero") || (a.kind === "zero" && b.kind === "inf")) exact = NAN;
    else if (a.kind === "inf" || b.kind === "inf") exact = { kind: "inf", neg: a.neg !== b.neg };
    else exact = mulExact(a, b);
  } else if (op === "add") {
    if (a.kind === "inf" && b.kind === "inf") exact = a.neg === b.neg ? a : NAN;
    else if (a.kind === "inf") exact = a;
    else if (b.kind === "inf") exact = b;
    else exact = addExact(a, b);
  } else throw new Error("unknown op " + op);
  const r = roundToFloat(exact, fc);
  return { a: A, b: B, exact, rounding: r, pattern: r.pattern, value: r.value };
}

// ---------------------------------------------------------------------------
// Closure classification (exhaustive 8-bit tables)
// ---------------------------------------------------------------------------

export const OUTCOMES = ["exact", "rounded", "overflow", "underflow", "nan"];

/**
 * Classify one result.
 *   exact:     returned value equals the exact result
 *   rounded:   a nonzero finite result differs from the exact one
 *   overflow:  a finite exact result became infinity or was clamped to maxpos
 *   underflow: a nonzero exact result became zero or was clamped to minpos
 *   nan:       the operation is undefined (float NaN, posit infinity times zero)
 * Returns { outcome, saturated } where saturated marks posit clamping.
 */
export function classifyResult(exact, returned, decision) {
  if (exact.kind === "nan" || returned.kind === "nan") return { outcome: "nan", saturated: false };
  if (exact.kind === "inf") return { outcome: returned.kind === "inf" ? "exact" : "rounded", saturated: false };
  if (exact.kind === "zero") return { outcome: returned.kind === "zero" ? "exact" : "rounded", saturated: false };
  if (returned.kind === "inf") return { outcome: "overflow", saturated: false };
  if (returned.kind === "zero") return { outcome: "underflow", saturated: false };
  if (decision === "saturate-max") return { outcome: "overflow", saturated: true };
  if (decision === "saturate-min") return { outcome: "underflow", saturated: true };
  return { outcome: eq(exact, returned) ? "exact" : "rounded", saturated: false };
}

export const CLOSURE_POSIT = positConfig(8, 1);
export const CLOSURE_FLOAT = floatConfig(4, 3);

const OUTCOME_CODE = { exact: 0, rounded: 1, overflow: 2, underflow: 3, nan: 4 };

/**
 * Pattern shown at row or column `r` (0..255) of a closure plot.
 * Both axes run from most negative to most positive value.
 *   posit: signed-integer order, so r = 0 is the infinity pattern 10000000
 *   float: r = 0..127 are the negative patterns from 11111111 (NaN, -inf)
 *          down to 10000000 (-0); r = 128..255 are 00000000 (+0) up to
 *          01111111 (+inf, NaN)
 */
export function closureAxisPattern(format, r) {
  if (format === "posit") return BigInt((r - 128) & 255);
  return BigInt(r < 128 ? 255 - r : r - 128);
}

export function closureCellPatterns(idx, format = "posit") {
  return { pa: closureAxisPattern(format, idx >> 8), pb: closureAxisPattern(format, idx & 255) };
}

/**
 * Compute closure cells [start, end) of the 256x256 table for one format.
 * cells is a Uint8Array(65536); code = outcome index, +8 if saturated.
 * Cell index = row * 256 + col; the row holds the first operand and the
 * column the second, both in value order (see closureAxisPattern).
 */
export function closureChunk(format, op, cells, start, end) {
  for (let idx = start; idx < end; idx++) {
    const { pa, pb } = closureCellPatterns(idx, format);
    let cls;
    if (format === "posit") {
      const res = positOp(op, pa, pb, CLOSURE_POSIT);
      cls = classifyResult(res.exact, res.value, res.rounding.decision);
    } else {
      const res = floatOp(op, pa, pb, CLOSURE_FLOAT);
      cls = classifyResult(res.exact, res.value, res.rounding.decision);
    }
    cells[idx] = OUTCOME_CODE[cls.outcome] + (cls.saturated ? 8 : 0);
  }
}

export function closureCounts(cells) {
  const counts = { exact: 0, rounded: 0, overflow: 0, underflow: 0, nan: 0, saturated: 0 };
  for (let i = 0; i < cells.length; i++) {
    const code = cells[i];
    counts[OUTCOMES[code & 7]]++;
    if (code & 8) counts.saturated++;
  }
  return counts;
}

// ---------------------------------------------------------------------------
// Helpers for display
// ---------------------------------------------------------------------------

export function patternBits(p, n) {
  return (BigInt(p) & ((1n << BigInt(n)) - 1n)).toString(2).padStart(n, "0");
}

/** Decimal accuracy per the paper: -log10(|log10(x / y)|). */
export function decimalAccuracy(log2x, log2y) {
  const d = Math.abs((log2x - log2y) * LOG10_2);
  return d === 0 ? Infinity : -Math.log10(d);
}
