# Tasks

## 1. Setup

- [x] 1.1 Create `explainer/` with empty `index.html`, `posit-core.js`, and `test/posit-core.test.mjs`, and verify `node --test explainer/test/*.test.mjs` runs (Node via `mise`) and reports zero tests
- [x] 1.2 Load the `ui-design-principles`, `artifact-design`, and `dataviz` skills and record the chosen layout, type scale, and field color tokens (light and dark) as a comment block at the top of `index.html`; verify each field color pair meets WCAG AA against both backgrounds

## 2. Numeric core (`posit-numerics`)

- [x] 2.1 Implement the exact `m * 2^s` value type with add, multiply, compare, and decimal formatting, and verify tests for values beyond double range (for example `2^480`) format correctly
- [x] 2.2 Implement configuration validation and posit decoding to the structured field record, and verify tests for the paper's 16-bit `es = 3` example, zero, infinity, negative patterns, and invalid `n`/`es`
- [x] 2.3 Implement `maxpos`, `minpos`, and dynamic range, and verify the `n = 8`, `es = 1` test (1/4096, 4096, about 7.2 decades)
- [x] 2.4 Implement correctly rounded posit encoding with ties to even and saturation, and verify tests for nearest, tie, above-`maxpos`, and below-`minpos` cases plus the exhaustive round-trip and ordering property tests for `n = 8` and `n = 12`
- [x] 2.5 Implement posit add, subtract, and multiply including infinity and zero rules, exposing the intermediate steps (aligned or multiplied significands, normalized scale, unrounded bits, rounding decision), and verify tests for an exact sum and `maxpos * maxpos = maxpos`
- [x] 2.6 Implement the IEEE minifloat format (decode, encode, add, multiply, NaN, signed zero, infinities, subnormals), and verify tests for the 8-bit 4/3 float (min 1/1024, max 240, 14 NaN patterns) and overflow to infinity
- [x] 2.7 Implement the fast sigmoid transform and verify the test that sigmoid of 0 is exactly 1/2 for `n = 8`, `es = 0`

## 3. Page shell (`explainer-page`)

- [x] 3.1 Build the page skeleton with section navigation in spec order, the shared store for `n`, `es`, and selected pattern, and theme tokens; verify in the browser pane that navigation marks the current section and that light and dark modes both render
- [x] 3.2 Add the introduction and references sections citing the paper by section and figure, and verify each citation matches `docs/BeatingFloatingPoint.md`

## 4. Format anatomy (`format-anatomy`)

- [x] 4.1 Build the reusable color-coded bit-row SVG component with legend, field labels, and non-color cues, and verify it renders truncated-exponent and no-fraction cases correctly
- [x] 4.2 Add the posit value derivation panel and editing (bit toggles, next/previous, typed number with rounding error), and verify the paper's 16-bit example shows `256^-3 * 2^5 * (1 + 221/256)` and about `3.55393e-6`
- [x] 4.3 Add the side-by-side IEEE float view and the structural differences summary with live examples, and verify a subnormal input is labeled subnormal with hidden bit 0

## 5. Posit ring (`posit-ring`)

- [x] 5.1 Render the ring for `n` 2 to 12 and `es` 0 to 4 with `useed`, `minpos`, `maxpos`, and dynamic range readouts, and verify the 3-bit `es = 0` ring labels match the spec
- [x] 5.2 Add anchor-only labeling, focusable points with tooltips, and two-way linking to the anatomy bit row, and verify keyboard selection of a point at `n = 10` updates the anatomy view
- [x] 5.3 Add the bit-appending construction stepper with rule tags, and verify the `es = 2`, 3-to-5-bit build-up matches figure 4 of the paper
- [x] 5.4 Add the decimal accuracy taper plot for posit versus equal-width float with a text summary, and verify the 8-bit case shows about 7.2 versus 5.1 decades

## 6. Arithmetic walkthrough (`posit-arithmetic-walkthrough`)

- [x] 6.1 Add operand and operation selection with presets (exact, rounding, `maxpos * maxpos`, zero, infinity), and verify each preset loads the intended operands for the current configuration
- [x] 6.2 Render the multiplication and addition step sequences from the core's intermediate steps with step navigation, and verify the cancellation preset shows leading bits cancelling
- [x] 6.3 Render the rounding number-line step with nearest, tie, and saturation explanations and relative error, and verify the `maxpos * maxpos` preset states that posits do not overflow
- [x] 6.4 Add the fast sigmoid demo with bit-flip and shift animation and the curve comparison plot against `1/(1 + e^-x)`, and verify input 0 shows output 1/2 and the plot has a legend and text summary

## 7. Exception comparison (`exception-comparison`)

- [x] 7.1 Implement chunked computation and outcome classification for 8-bit float and posit addition and multiplication with a progress indicator and caching, and verify with a core-level test that posit multiplication has NaN only for infinity times zero
- [x] 7.2 Draw the two canvas closure grids with a shared legend, saturation shading, and the operation switch, and verify switching to addition recomputes both grids and counts
- [x] 7.3 Add the summary count tables, stated outcome definitions, and hover/keyboard cell inspection, and verify float multiplication shows roughly one quarter overflow or underflow and an inspected float overflow cell shows the posit result alongside

## 8. Integration and publication

- [x] 8.1 Check every spec scenario in the browser pane at desktop width and at 360 px, in light and dark modes, keyboard only, and record any failures fixed; verify no horizontal page scroll and updates under 100 ms at `n = 12`
- [x] 8.2 Publish `explainer/index.html` with `posit-core.js` as an Artifact, open it, and verify all sections work from the published URL
- [x] 8.3 Add a short README section linking to the explainer files and describing how to run the tests, and verify the documented test command runs as written

## Workflow follow-up

- Archive the change after the published explainer has been reviewed.
