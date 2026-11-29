# posit-ring Specification

## Purpose

Gives a single dynamic picture of every posit value for a chosen `n` and
`es` arranged on the projective-real circle, so readers can see sign
symmetry, reciprocal symmetry, tapered spacing, and how adding bits fills
in the circle.

## Requirements

### Requirement: Projective ring layout
The page SHALL draw all `2^n` posit patterns for the current `n` and `es` as points on a circle in signed-integer order, with 0 at the bottom, unsigned infinity at the top, positive values on the right, negative values on the left, and 1 and -1 at the horizontal extremes.

#### Scenario: 3-bit ring
- **WHEN** `n = 3` and `es = 0` are selected
- **THEN** the ring shows 8 points labeled 0, 1/2, 1, 2, infinity, -2, -1, -1/2

### Requirement: Parameter controls
The reader SHALL be able to change `n` from 2 to 12 and `es` from 0 to 4 on the ring, and the ring, labels, `useed`, `minpos`, `maxpos`, and dynamic range SHALL update immediately.

#### Scenario: Changing es
- **WHEN** the reader changes `es` from 0 to 2 at `n = 5`
- **THEN** `useed` changes from 2 to 16 and point labels update to match

### Requirement: Readable labels at higher widths
When the ring has too many points to label legibly, the page SHALL label only a representative subset (including 0, infinity, plus and minus 1, `minpos`, and `maxpos`) and SHALL reveal any point's full label on hover or keyboard focus.

#### Scenario: 10-bit ring
- **WHEN** `n = 10` is selected
- **THEN** key values are labeled and every other point shows its pattern and value when focused

### Requirement: Ring linked to bit string
Selecting a point on the ring SHALL show its color-coded bit string and value derivation, and changing the bit string in the anatomy view SHALL highlight the matching point on the ring.

#### Scenario: Select a point
- **WHEN** the reader selects a point on the ring
- **THEN** that point is highlighted and its bit fields and value are displayed

### Requirement: Bit-appending construction
The page SHALL let the reader step from an `n`-bit ring to an `(n+1)`-bit ring, showing that appending a 0 keeps existing values in place and that each new value is labeled with the rule that produced it: new regime (`maxpos * useed` or `minpos / useed`), new exponent (geometric mean), or new fraction (arithmetic mean).

#### Scenario: Paper's 3-to-5-bit build-up
- **WHEN** the reader steps from `n = 3` to `n = 5` with `es = 2`
- **THEN** new points appear between existing ones, each tagged with the rule that produced it, matching figure 4 of the paper

### Requirement: Accuracy taper view
The page SHALL plot decimal accuracy (as defined in the paper) against value magnitude for the current posit configuration and an IEEE float of equal width, showing that posit accuracy tapers symmetrically.

#### Scenario: 8-bit comparison
- **WHEN** `n = 8`, `es = 1` is selected
- **THEN** the plot shows the posit spanning about 7.2 decades and the 4-exponent-bit float spanning about 5.1 decades
