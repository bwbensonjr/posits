# format-anatomy Specification

## Purpose

Shows readers how a posit bit string and an IEEE float bit string are laid
out and how each field contributes to the value, so the structural
differences between the two formats are visible at a glance.

## Requirements

### Requirement: Color-coded posit bit fields
The page SHALL display a posit as a row of individual bits grouped and colored by field: sign, regime run, regime terminator, exponent, and fraction, using the same field color in every view of the page and a legend that names each field.

#### Scenario: Regime terminator distinguished
- **WHEN** a posit whose regime run ends before the last bit is shown
- **THEN** the terminating opposite bit has its own color distinct from the run bits

#### Scenario: Truncated fields
- **WHEN** the regime leaves too few bits for all `es` exponent bits
- **THEN** only the bits actually present are shown as exponent, and no fraction bits are shown

### Requirement: Posit value derivation
For the displayed posit, the page SHALL show each field's numeric meaning (`k`, `useed^k`, `e`, `2^e`, `1.f`) and the product that yields the value, as both an exact fraction or power of two and a decimal approximation.

#### Scenario: Derivation matches decoding
- **WHEN** the reader views the paper's 16-bit, `es = 3` example
- **THEN** the page shows `256^-3 * 2^5 * (1 + 221/256)` and a value of about `3.55393e-6`

### Requirement: Editable bit string
The reader SHALL be able to change the displayed value by toggling individual bits, by stepping to the next or previous pattern, or by typing a decimal number that is then rounded to the nearest posit.

#### Scenario: Toggle a bit
- **WHEN** the reader toggles one bit of the displayed posit
- **THEN** the fields, colors, derivation, and value update immediately

#### Scenario: Typed number rounded
- **WHEN** the reader types `3.14159` with `n = 8`, `es = 1`
- **THEN** the page shows the nearest posit pattern, its value, and the rounding error

### Requirement: Side-by-side IEEE float comparison
The page SHALL show the same input number encoded as an IEEE float of the same total width, with sign, biased exponent, and fraction fields colored and derived, including whether the float is normal, subnormal, zero, infinity, or NaN.

#### Scenario: Subnormal float labeled
- **WHEN** the input number falls in the float's subnormal range
- **THEN** the float view labels it subnormal and shows the hidden bit as 0

### Requirement: Structural differences summary
The page SHALL present the paper's qualitative differences between the formats: fixed versus variable field widths, bias versus no bias, subnormals versus tapered precision, negative zero, NaN patterns, and integer-like comparison of posits.

#### Scenario: Differences visible
- **WHEN** the reader opens the anatomy section
- **THEN** each listed difference is stated with a concrete bit-level example from the current widths
