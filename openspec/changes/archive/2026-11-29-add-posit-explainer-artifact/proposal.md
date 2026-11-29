# Proposal

## Why

The project's goal (see `README.md`) is to explain posits as an alternative
to IEEE floating point, using *Beating Floating Point at its Own Game:
Posit Arithmetic* (`docs/BeatingFloatingPoint.md`) as the reference. Today
the repository holds only the paper; there is nothing a reader can
interact with. Posit concepts such as the run-length regime, `useed`,
tapered accuracy, and the projective ring are much easier to grasp when a
reader can change `n` and `es` and watch the bits and values respond, so
an interactive web page is the most direct way to meet the README goals.

## What Changes

- Add a single interactive explainer page, published as a claude.ai
  Artifact (a private, shareable web page), that covers every goal listed
  in `README.md`:
  - The structure of posits and IEEE floats, shown as color-coded bit
    fields with worked examples, and how the two formats differ.
  - A unified, dynamic posit "ring" (projective reals) for a user-chosen
    bit width `n` and exponent size `es`, linked to the bit string,
    decoded value, and the 3-bit to 5-bit construction rules from the paper.
  - Step-by-step graphic walkthroughs of posit addition and
    multiplication, plus the fast-sigmoid bit trick.
  - Exhaustive 8-bit closure plots and counts that show posits produce
    fewer overflow, underflow, and `NaN` results than an 8-bit IEEE float.
- Add an exact, dependency-free posit and minifloat numeric core that the
  page uses for all decoding, encoding, rounding, and arithmetic, with
  automated tests that check it against values stated in the paper.
- Follow the `ui-design-principles` skill for the page's visual and
  interaction design, as the README requires.
- Out of scope: valids, quire/fused-operation hardware simulation,
  division and elementary functions beyond what the sigmoid demo needs,
  posit widths above 32 bits, and any server-side component.

## Capabilities

### New Capabilities

- `posit-numerics`: Exact decoding, encoding, correctly rounded
  conversion, and basic arithmetic for posits of configurable `n` and
  `es`, and for small IEEE-754-style floats used for comparison.
- `format-anatomy`: Color-coded bit-field breakdown and value derivation
  for a posit and an IEEE float, side by side, including special values.
- `posit-ring`: The interactive projective-real circle for chosen `n` and
  `es`, its link to the bit string, and the bit-appending construction.
- `posit-arithmetic-walkthrough`: Step-by-step visual explanation of posit
  addition and multiplication with rounding, and the fast-sigmoid trick.
- `exception-comparison`: Exhaustive 8-bit closure plots and summary
  counts comparing exceptional results of posits and IEEE floats.
- `explainer-page`: The page shell: section navigation, shared parameter
  state, theming, accessibility, and publication as a self-contained
  Artifact.

### Modified Capabilities

None. The project has no existing specs.

## Impact

- New directory `explainer/` holding the page, its numeric core module,
  and the core's tests. No existing files change apart from a short
  README pointer to the explainer.
- New tooling dependency: Node.js (installed via `mise`) to run the
  numeric core's tests with Node's built-in test runner. The page itself
  has no build step and no runtime package dependencies.
- Publication through the Artifact tool, which creates a private
  claude.ai page that the user can choose to share.
