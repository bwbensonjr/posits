import { test } from "node:test";
import assert from "node:assert/strict";
import * as P from "../posit-core.js";
const LOG10_2 = Math.log10(2);

const bits = (s) => BigInt("0b" + s.replace(/\s+/g, ""));

// --- exact values ---------------------------------------------------------

test("formats values beyond double range", () => {
  const big = P.num(false, 1n, 480);
  assert.equal(P.toDecimal(big, 6), "3.12175e144");
  const tiny = P.num(false, 1n, -1100);
  assert.equal(P.toDecimal(tiny, 4), "7.362e-332");
  assert.equal(P.toDecimal(P.num(false, 3n, -1), 6), "1.5");
  assert.equal(P.toDecimal(P.num(true, 1n, 10), 6), "-1024");
});

test("parses decimals, fractions, and powers of two", () => {
  assert.ok(P.eq(P.parseValue("0.375"), P.num(false, 3n, -3)));
  assert.ok(P.eq(P.parseValue("2^-10"), P.num(false, 1n, -10)));
  assert.ok(P.eq(P.parseValue("-12"), P.num(true, 3n, 2)));
  assert.equal(P.parseValue("abc"), null);
  const third = P.parseValue("1/3");
  assert.equal(third.kind, "num");
  assert.ok(Math.abs(P.toNumber(third) - 1 / 3) < 1e-15);
});

// --- configuration --------------------------------------------------------

test("accepts valid and rejects invalid configurations", () => {
  assert.doesNotThrow(() => P.positConfig(16, 1));
  assert.throws(() => P.positConfig(40, 1), /bit width n/);
  assert.throws(() => P.positConfig(8, 5), /exponent size es/);
});

// --- decoding -------------------------------------------------------------

test("decodes the paper's worked example (figure 5)", () => {
  const cfg = P.positConfig(16, 3);
  const d = P.decodePosit(bits("0 0001 101 11011101"), cfg);
  assert.equal(d.k, -3);
  assert.equal(d.e, 5);
  assert.equal(d.f, 221n);
  assert.equal(d.fracBits, 8);
  assert.ok(P.eq(d.value, P.num(false, 477n, -27)));
  assert.equal(P.toExact(d.value), "477/134217728");
  assert.equal(P.toDecimal(d.value, 6), "3.55393e-6");
  assert.deepEqual(d.roles, [
    "sign", "regime", "regime", "regime", "terminator",
    "exponent", "exponent", "exponent",
    "fraction", "fraction", "fraction", "fraction", "fraction", "fraction", "fraction", "fraction",
  ]);
});

test("negative patterns decode via two's complement", () => {
  for (const [n, es] of [[8, 0], [8, 1], [12, 2], [16, 3]]) {
    const cfg = P.positConfig(n, es);
    for (let i = 1; i < 2 ** (n - 1); i += n > 8 ? 37 : 1) {
      const p = BigInt(i);
      const neg = (-p) & cfg.mask;
      assert.ok(P.eq(P.positValue(neg, cfg), P.negate(P.positValue(p, cfg))));
    }
  }
});

test("zero and infinity patterns", () => {
  const cfg = P.positConfig(8, 0);
  assert.equal(P.decodePosit(bits("00000000"), cfg).kind, "zero");
  assert.equal(P.decodePosit(bits("10000000"), cfg).kind, "inf");
  let special = 0;
  for (let i = 0; i < 256; i++) if (P.decodePosit(BigInt(i), cfg).kind !== "num") special++;
  assert.equal(special, 2);
});

test("truncated exponent bits are zero-padded", () => {
  const cfg = P.positConfig(5, 2);
  // 0 1110: regime 111 then terminator 0, no room for exponent
  const d = P.decodePosit(bits("01110"), cfg);
  assert.equal(d.k, 2);
  assert.equal(d.expBits, 0);
  assert.ok(P.eq(d.value, P.num(false, 1n, 8)));
  // 0 110 1: one of two exponent bits present, so e = 2
  const d2 = P.decodePosit(bits("01101"), cfg);
  assert.equal(d2.expBits, 1);
  assert.equal(d2.e, 2);
  assert.ok(P.eq(d2.value, P.num(false, 1n, 6)));
});

// --- range ----------------------------------------------------------------

test("8-bit es=1 range matches the paper", () => {
  const cfg = P.positConfig(8, 1);
  assert.ok(P.eq(P.minpos(cfg), P.num(false, 1n, -12)));
  assert.ok(P.eq(P.maxpos(cfg), P.num(false, 1n, 12)));
  assert.ok(Math.abs(P.dynamicRange(cfg) - 7.22) < 0.01);
  assert.ok(P.eq(P.positValue(P.maxposPattern(cfg), cfg), P.maxpos(cfg)));
  assert.ok(P.eq(P.positValue(1n, cfg), P.minpos(cfg)));
});

// --- rounding -------------------------------------------------------------

test("rounds to the nearer neighbor", () => {
  const cfg = P.positConfig(8, 0);
  // 8-bit es=0 posits near 1 are spaced 1/32 apart
  const r = P.roundToPosit(P.parseValue("1.04"), cfg);
  assert.ok(P.eq(r.value, P.num(false, 33n, -5)));
  assert.equal(r.decision, "nearest");
  const r2 = P.roundToPosit(P.parseValue("1.05"), cfg);
  assert.ok(P.eq(r2.value, P.num(false, 17n, -4)));
});

test("ties go to the even pattern", () => {
  const cfg = P.positConfig(8, 0);
  // midway between 1 (01000000) and 1+1/32 (01000001) -> 1
  const r = P.roundToPosit(P.num(false, 65n, -6), cfg);
  assert.equal(r.decision, "tie-even");
  assert.equal(r.pattern, bits("01000000"));
  // midway between 1+1/32 and 1+2/32 -> 01000010
  const r2 = P.roundToPosit(P.num(false, 67n, -6), cfg);
  assert.equal(r2.pattern, bits("01000010"));
});

test("saturates instead of overflowing or underflowing", () => {
  const cfg = P.positConfig(8, 1);
  const big = P.roundToPosit(P.parseValue("1e9"), cfg);
  assert.equal(big.decision, "saturate-max");
  assert.equal(big.pattern, P.maxposPattern(cfg));
  const small = P.roundToPosit(P.parseValue("1e-9"), cfg);
  assert.equal(small.decision, "saturate-min");
  assert.equal(small.pattern, 1n);
  const negBig = P.roundToPosit(P.parseValue("-1e9"), cfg);
  assert.ok(P.eq(negBig.value, P.negate(P.maxpos(cfg))));
});

test("rounded result is never farther than the other neighbor", () => {
  const cfg = P.positConfig(6, 2);
  for (const t of ["0.3", "0.7", "3.3", "100", "200", "777", "1/3", "5000"]) {
    const x = P.parseValue(t);
    const r = P.roundToPosit(x, cfg);
    if (!r.lo) continue;
    const dChosen = P.absVal(P.addExact(r.value, P.negate(x)));
    for (const other of [r.lo, r.hi]) {
      const dOther = P.absVal(P.addExact(P.positValue(other, cfg), P.negate(x)));
      assert.ok(P.cmp(dChosen, dOther) <= 0, t);
    }
  }
});

for (const [n, es] of [[8, 0], [8, 1], [8, 2], [12, 1], [12, 3]]) {
  test(`exhaustive round trip and ordering, n=${n} es=${es}`, () => {
    const cfg = P.positConfig(n, es);
    let prev = null;
    for (let i = -(2 ** (n - 1)) + 1; i < 2 ** (n - 1); i++) {
      const p = P.fromSigned(i, cfg);
      const v = P.positValue(p, cfg);
      assert.equal(P.encodePosit(v, cfg), p);
      if (prev) assert.equal(P.cmp(prev, v), -1, `order at ${i}`);
      prev = v;
    }
  });
}

// --- arithmetic -----------------------------------------------------------

test("exact sum is returned exactly", () => {
  const cfg = P.positConfig(8, 0);
  const a = P.encodePosit(P.parseValue("1.5"), cfg);
  const b = P.encodePosit(P.parseValue("0.25"), cfg);
  const r = P.positOp("add", a, b, cfg);
  assert.equal(r.rounding.decision, "exact");
  assert.ok(P.eq(r.value, P.parseValue("1.75")));
});

test("maxpos times maxpos is maxpos", () => {
  for (const [n, es] of [[8, 0], [8, 1], [16, 1], [32, 3]]) {
    const cfg = P.positConfig(n, es);
    const m = P.maxposPattern(cfg);
    const r = P.positOp("mul", m, m, cfg);
    assert.equal(r.pattern, m);
    assert.equal(r.rounding.decision, "saturate-max");
  }
});

test("posit infinity and zero rules", () => {
  const cfg = P.positConfig(8, 1);
  const inf = P.infPattern(cfg);
  const one = P.encodePosit(P.parseValue("1"), cfg);
  assert.equal(P.positOp("mul", inf, 0n, cfg).special, "inf-times-zero");
  assert.equal(P.positOp("mul", inf, 0n, cfg).pattern, inf);
  assert.equal(P.positOp("mul", inf, one, cfg).pattern, inf);
  assert.equal(P.positOp("add", inf, one, cfg).pattern, inf);
  assert.equal(P.positOp("mul", 0n, one, cfg).pattern, 0n);
});

test("multiplication steps show significands and scales", () => {
  const cfg = P.positConfig(8, 1);
  const a = P.encodePosit(P.parseValue("3"), cfg);
  const b = P.encodePosit(P.parseValue("1.5"), cfg);
  const r = P.positOp("mul", a, b, cfg);
  assert.equal(r.steps.kind, "mul");
  assert.equal(r.steps.scaleSum, 1);
  assert.equal(r.steps.carry, true);
  assert.equal(r.steps.scale, 2);
  assert.ok(P.eq(r.exact, P.parseValue("4.5")));
});

test("addition of opposite signs cancels leading bits", () => {
  const cfg = P.positConfig(8, 0);
  const a = P.encodePosit(P.parseValue("1.25"), cfg);
  const b = P.encodePosit(P.parseValue("-1.1875"), cfg);
  const r = P.positOp("add", a, b, cfg);
  assert.equal(r.steps.subtract, true);
  assert.ok(r.steps.scale < 0);
  assert.ok(P.eq(r.exact, P.parseValue("0.0625")));
});

// --- floats ---------------------------------------------------------------

test("8-bit quarter-precision float range", () => {
  const fc = P.floatConfig(4, 3);
  assert.ok(P.eq(P.floatMinSubnormal(fc), P.num(false, 1n, -9))); // 1/512
  assert.ok(P.eq(P.floatMaxFinite(fc), P.parseValue("240")));
  let nans = 0;
  for (let i = 0; i < 256; i++) if (P.decodeFloat(BigInt(i), fc).kind === "nan") nans++;
  assert.equal(nans, 14);
  // about 5.1 decades of dynamic range
  const dr = (P.log2Abs(P.floatMaxFinite(fc)) - P.log2Abs(P.floatMinSubnormal(fc))) * LOG10_2;
  assert.ok(Math.abs(dr - 5.09) < 0.01);
});

test("float round trip for every finite pattern", () => {
  const fc = P.floatConfig(4, 3);
  for (let i = 0; i < 256; i++) {
    const d = P.decodeFloat(BigInt(i), fc);
    if (d.kind === "nan") continue;
    assert.equal(P.encodeFloat(d.value, fc), BigInt(i), `pattern ${i}`);
  }
});

test("float overflow and underflow", () => {
  const fc = P.floatConfig(4, 3);
  const max = P.encodeFloat(P.parseValue("240"), fc);
  const r = P.floatOp("mul", max, max, fc);
  assert.equal(r.rounding.decision, "overflow");
  assert.equal(r.value.kind, "inf");
  // 248 is exactly halfway between 240 and the next step: ties to even -> infinity
  assert.equal(P.roundToFloat(P.parseValue("248"), fc).value.kind, "inf");
  assert.equal(P.roundToFloat(P.parseValue("247"), fc).value.kind, "num");
  const tiny = P.encodeFloat(P.parseValue("2^-9"), fc);
  const u = P.floatOp("mul", tiny, tiny, fc);
  assert.equal(u.rounding.decision, "underflow");
});

test("float special values", () => {
  const fc = P.floatConfig(4, 3);
  const inf = P.encodeFloat({ kind: "inf", neg: false }, fc);
  const ninf = P.encodeFloat({ kind: "inf", neg: true }, fc);
  assert.equal(P.floatOp("add", inf, ninf, fc).value.kind, "nan");
  assert.equal(P.floatOp("mul", inf, 0n, fc).value.kind, "nan");
  const negZero = P.decodeFloat(fc.signBit, fc);
  assert.equal(negZero.kind, "zero");
  assert.equal(negZero.neg, true);
});

test("subnormal decoding", () => {
  const fc = P.floatConfig(4, 3);
  const d = P.decodeFloat(bits("0 0000 011"), fc);
  assert.equal(d.kind, "subnormal");
  assert.equal(d.hidden, 0);
  assert.ok(P.eq(d.value, P.num(false, 3n, -9)));
});

// --- sigmoid and construction ---------------------------------------------

test("fast sigmoid of zero is one half", () => {
  const cfg = P.positConfig(8, 0);
  const { shifted } = P.fastSigmoidPattern(0n, cfg);
  assert.ok(P.eq(P.positValue(shifted, cfg), P.num(false, 1n, -1)));
});

test("fast sigmoid is close to the logistic function", () => {
  const cfg = P.positConfig(8, 0);
  for (let i = -127; i < 128; i++) {
    const p = P.fromSigned(i, cfg);
    const x = P.toNumber(P.positValue(p, cfg));
    const y = P.toNumber(P.positValue(P.fastSigmoidPattern(p, cfg).shifted, cfg));
    assert.ok(Math.abs(y - 1 / (1 + Math.exp(-x))) < 0.08, `x=${x}`);
  }
});

test("construction rules match figure 4 (es = 2, 3 to 5 bits)", () => {
  const c4 = P.positConfig(4, 2);
  const rules4 = [1, 3, 5, 7].map((i) => P.constructionRule(BigInt(i), c4));
  // 0001 -> 1/256 (regime), 0011 -> 1/16..1 gap (exponent: 1/4), 0101 -> 4 (exponent), 0111 -> 256 (regime)
  assert.deepEqual(rules4, ["regime", "exponent", "exponent", "regime"]);
  assert.ok(P.eq(P.positValue(3n, c4), P.num(false, 1n, -2)));
  const c5 = P.positConfig(5, 2);
  const rules5 = [1, 3, 5, 7, 9, 11, 13, 15].map((i) => P.constructionRule(BigInt(i), c5));
  assert.deepEqual(rules5, ["regime", "exponent", "exponent", "exponent", "exponent", "exponent", "exponent", "regime"]);
});

// --- closure ----------------------------------------------------------------

test("posit multiplication is NaN only for infinity times zero", () => {
  const cells = new Uint8Array(65536);
  P.closureChunk("posit", "mul", cells, 0, 65536);
  const counts = P.closureCounts(cells);
  assert.equal(counts.nan, 2);
  for (let i = 0; i < 65536; i++) {
    if ((cells[i] & 7) === 4) {
      const { pa, pb } = P.closureCellPatterns(i, "posit");
      const pair = [pa, pb].sort().join(",");
      assert.equal(pair, "0,128");
    }
  }
});

test("float closure axis runs in value order", () => {
  const fc = P.CLOSURE_FLOAT;
  let prev = null;
  for (let r = 0; r < 256; r++) {
    const v = P.floatValue(P.closureAxisPattern("float", r), fc);
    if (v.kind === "nan") continue;
    const x = P.toNumber(v);
    if (prev !== null) assert.ok(x >= prev, `row ${r}`);
    prev = x;
  }
});

test("multiplication closure matches figure 16 of the paper", () => {
  const pct = (x) => Math.round((1000 * x) / 65536) / 10;
  const cells = new Uint8Array(65536);
  P.closureChunk("float", "mul", cells, 0, 65536);
  const c = P.closureCounts(cells);
  assert.equal(pct(c.exact), 22.3);
  assert.equal(pct(c.nan), 10.7);
  assert.equal(pct(c.overflow), 12.6); // paper: 12.5%
  assert.equal(pct(c.underflow), 3.3); // paper: 3.34%
  const pc = new Uint8Array(65536);
  P.closureChunk("posit", "mul", pc, 0, 65536);
  const p = P.closureCounts(pc);
  assert.equal(pct(p.exact), 18.0);
  // every posit overflow or underflow is a saturation, never infinity or zero
  assert.equal(p.saturated, p.overflow + p.underflow);
  assert.ok(p.overflow + p.underflow < c.overflow + c.underflow);
});
