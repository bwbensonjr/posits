# Design

## Context

The repository currently contains only `README.md`, the paper
(`docs/BeatingFloatingPoint.pdf` and its Markdown conversion with
figures), and an empty OpenSpec setup. There is no existing code, build
system, or language toolchain to fit into. See `proposal.md` for
motivation and the specs under `specs/` for required behavior.

Constraints that shape the approach:

- The deliverable is a claude.ai Artifact: a hosted, private-by-default web
  page. It may consist of an HTML page plus supporting script files, may
  load scripts only from a few approved CDNs with pinned versions, and
  must define light and dark color tokens and work at phone width.
- The README requires the `ui-design-principles` skill to guide interface
  design.
- Posit values for `n` up to 32 and `es` up to 4 span scales from
  `2^-480` to `2^480` (`useed^(n-2)` with `useed = 2^16`), far outside
  IEEE double range, so values cannot be held in JavaScript numbers.

## Goals / Non-Goals

**Goals:**

- One exact numeric core shared by every view, so the anatomy, ring,
  walkthroughs, and closure plots can never disagree.
- No build step: the page is edited and published as plain files.
- Numeric correctness checked by automated tests against values the paper
  states.

**Non-Goals:**

- A general-purpose posit library or npm package.
- Matching the 2022 Posit Standard's fixed `es = 2`; the explainer follows
  the paper's variable `es`, and only notes the standard's terminology
  (NaR) where infinity appears.
- Support for browsers without `BigInt` and ES modules.

## Decisions

### File layout: `explainer/` with a separate core module

```
explainer/
  index.html          page markup, styles, and view code
  posit-core.js       ES module: posit + minifloat numerics, no DOM access
  test/
    posit-core.test.mjs   Node built-in test runner tests
```

`index.html` imports `./posit-core.js` as a module, and the Artifact
publishes both files (the core via the Artifact `files` map). Keeping the
core DOM-free lets Node test it directly.

Alternative considered: a single HTML file with inline script. It is
simpler to publish but the core could not be tested without a browser.

### Exact arithmetic with BigInt rationals

Every value is represented as a sign, a `BigInt` integer significand, and
an integer power-of-two scale (`m * 2^s`), which is exact for all posit
and minifloat values and for exact sums and products of two of them.
Rounding to a posit works on the bit pattern level: compute the exact
result's scale and significand bits, build the unrounded bit string
(regime, exponent, fraction, then guard and sticky bits), and round to
nearest even on the integer pattern, then clamp to `minpos`/`maxpos`.
This mirrors how hardware does it and makes the rounding step in the
walkthrough a direct readout of the core's intermediate state.

Rounding picks the posit nearest in value, as the spec requires. The 2022
Posit Standard instead rounds the unbounded bit string, which differs only
where exponent bits are truncated near `minpos` and `maxpos`; the page
notes this.

Decoding returns a structured record (sign, regime bits, run length, `k`,
exponent bits, `e`, fraction bits, value) that views use for coloring and
derivations, so no view re-parses bits.

Alternatives considered: JavaScript doubles (lose precision and range
beyond small `n`); an external arbitrary-precision library such as
`decimal.js` (an extra pinned CDN dependency, and still decimal rather
than binary).

Decimal display uses a conversion from `m * 2^s` to a scientific string
computed with `BigInt` scaling, so values beyond double range still show
a correct mantissa and exponent.

### Minifloat model in the same core

The IEEE comparison uses the same `m * 2^s` representation with a
parameterized `(expBits, fracBits)` format, so the same exact sum and
product feed both the float and posit rounding paths. The anatomy view
pairs an `n`-bit posit with an `n`-bit float using the IEEE field split
for 16, 32 bits, and the paper's 4/3 split for 8 bits; other widths use
a documented heuristic split.

### Rendering: hand-written SVG and Canvas, no framework

- Bit rows, the ring, number lines, and walkthrough steps are SVG, so
  they scale, stay crisp, and carry accessible labels and focus.
- The two 256 by 256 closure grids are `<canvas>` elements (65536 cells
  each would be too many DOM nodes); keyboard and hover inspection maps
  pointer or arrow-key position to a cell index.
- Line plots (accuracy taper, sigmoid) are small hand-built SVG charts
  following the `dataviz` skill guidance.

A small observable store (`n`, `es`, selected pattern, active section)
drives re-rendering of the views that subscribe to it, which satisfies
the shared-configuration requirement without a framework.

Alternative considered: React or Preact from a CDN. It adds a pinned
dependency and JSX-free boilerplate for a page whose views are mostly
pure functions of a few parameters.

### Closure computation off the main thread budget

The closure plots need `2 formats x 2 operations x 65536` exact results.
They are computed in chunks of a few thousand cells scheduled with
`requestAnimationFrame` (or a Web Worker created from a Blob of the core
module, if chunking proves too slow), with a progress indicator, and
cached per operation once computed.

### Ring layout and labeling

Pattern `p` (as a signed `n`-bit integer) maps to angle
`theta = pi * p / 2^(n-1)` measured from the bottom, which places 0 at
the bottom, infinity at the top, and 1 and -1 at the sides for every `es`.
Labels are drawn for all points when `2^n <= 32`; above that only the
anchor set from the spec is labeled, and each point remains focusable
with its label in a tooltip. The construction stepper renders the `n`
and `n+1` rings with the same mapping, so retained points do not move.

### Theming and design

Field colors follow the paper's convention (sign red, regime amber,
terminator brown, exponent blue, fraction black/neutral) adjusted to pass
contrast in both themes, defined as CSS custom properties under `:root`
with dark overrides per the Artifact contract. Each field also gets a
label row and a distinct underline pattern so color is not the only cue.
The `ui-design-principles` skill is loaded before page implementation and
its guidance applied to layout, typography, and interaction.

### Testing

`node --test explainer/test/*.test.mjs` runs unit tests of the core, using Node
installed through `mise`. Tests cover every numeric scenario in the
`posit-numerics` spec plus property checks over all 8-bit and 12-bit
patterns: decode then encode is the identity, ordering of patterns as
signed integers matches ordering of values, and negation is two's
complement. View behavior is verified manually in the browser pane
against the spec scenarios.

## Risks / Trade-offs

- [BigInt arithmetic is slower than doubles, and closure plots need
  262144 exact operations] → Use fast paths for 8-bit formats (values fit
  in a small exact table of `m * 2^s` with small integers) and measure
  early; move to a Worker if chunked rendering misses the 500 ms budget.
- [Classifying posit saturation at `maxpos`/`minpos` as overflow or
  underflow is a definitional choice; the paper calls `maxpos * maxpos`
  a rounding loss] → State the definitions on the page and show
  saturation as a distinct shade within overflow/underflow so readers can
  see both readings.
- [Float field split for widths other than 8, 16, 32 is not standardized]
  → Label the split shown and let the reader see the exponent and
  fraction widths used.
- [Hand-written charts can drift from accessible practice] → Every plot
  gets a text summary and the accessibility scenarios are checked during
  verification.

## Migration Plan

Not applicable: this is new, standalone content. Publishing creates a
new private Artifact; rollback is republishing an earlier version or
deleting the Artifact at the user's request.

## Open Questions

- Whether to also expose the page as a GitHub Pages site later. This does
  not affect the specs, since the page is already static files.
