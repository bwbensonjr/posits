# posit-numerics Specification

## Purpose

Provides exact posit and small IEEE float number handling that every
explainer view relies on, so that all displayed values, roundings, and
arithmetic results agree with the definitions in the reference paper.

## Requirements

### Requirement: Supported posit configurations
The numeric core SHALL support posits with bit width `n` from 2 to 32 inclusive and exponent size `es` from 0 to 4 inclusive, and SHALL reject configurations outside those ranges with a descriptive error.

#### Scenario: Valid configuration accepted
- **WHEN** a posit configuration with `n = 16` and `es = 1` is requested
- **THEN** the core provides decoding, encoding, and arithmetic for that configuration

#### Scenario: Invalid configuration rejected
- **WHEN** a posit configuration with `n = 40` or `es = 5` is requested
- **THEN** the core reports an error naming the out-of-range parameter

### Requirement: Posit decoding
The core SHALL decode any `n`-bit pattern into its sign, regime run length and `k`, exponent `e`, fraction bits, and exact value equal to `sign * useed^k * 2^e * (1.f)`, where `useed = 2^(2^es)`; negative patterns SHALL be decoded via two's complement.

#### Scenario: Paper's worked example
- **WHEN** the 16-bit, `es = 3` pattern `0 0001 101 11011101` is decoded
- **THEN** the result has `k = -3`, `e = 5`, fraction `1 + 221/256`, and exact value `477/134217728`

#### Scenario: Negative pattern
- **WHEN** the two's complement of a positive pattern `p` is decoded
- **THEN** the decoded value is exactly the negation of the value of `p`

### Requirement: Posit exception values
The core SHALL decode the all-zeros pattern as exactly 0 and the pattern `1` followed by all zeros as the single unsigned infinity value (called NaR in the 2022 Posit Standard); no other pattern SHALL be an exception value.

#### Scenario: Zero and infinity
- **WHEN** the patterns `0000 0000` and `1000 0000` are decoded with `n = 8`
- **THEN** they decode to 0 and to unsigned infinity respectively

### Requirement: Posit range limits
The core SHALL report `maxpos = useed^(n-2)` and `minpos = useed^(2-n)` for each configuration, and the dynamic range in decades as `log10(maxpos / minpos)`.

#### Scenario: 8-bit, es = 1 range
- **WHEN** the range of an 8-bit posit with `es = 1` is requested
- **THEN** `minpos` is `1/4096`, `maxpos` is `4096`, and the dynamic range is about 7.2 decades

### Requirement: Correctly rounded posit encoding
The core SHALL convert any exact rational or finite real input to the nearest posit, breaking ties to the pattern whose last bit is 0, and SHALL never round a nonzero finite value to 0 or to infinity, saturating at `minpos` or `maxpos` instead.

#### Scenario: Rounding a value between two posits
- **WHEN** a value lies strictly between two adjacent posits and is closer to one of them
- **THEN** the encoding is the closer posit

#### Scenario: No overflow to infinity
- **WHEN** a finite value larger than `maxpos` is encoded
- **THEN** the encoding is `maxpos`, not infinity

#### Scenario: No underflow to zero
- **WHEN** a positive value smaller than `minpos` is encoded
- **THEN** the encoding is `minpos`, not zero

### Requirement: Posit arithmetic
The core SHALL compute addition, subtraction, and multiplication of two posits by forming the exact result and then applying correctly rounded encoding, and SHALL return infinity for `infinity * 0`, `infinity + x`, and `infinity * x`.

#### Scenario: Exact sum
- **WHEN** two posits whose exact sum is representable are added
- **THEN** the result is that exact sum

#### Scenario: Product above maxpos
- **WHEN** `maxpos` is multiplied by `maxpos`
- **THEN** the result is `maxpos`

### Requirement: IEEE minifloat model
The core SHALL decode and round to IEEE-754-style floats with a configurable exponent width and fraction width, including subnormals, signed zero, signed infinities, and NaN patterns, using round-to-nearest-even with overflow to infinity and underflow to zero.

#### Scenario: Paper's quarter-precision float
- **WHEN** an 8-bit float with 4 exponent bits and 3 fraction bits is examined
- **THEN** its smallest positive value is `1/512`, its largest finite value is `240`, its dynamic range is about 5.1 decades, and exactly 14 of its patterns are NaN (the paper's text says `1/1024`, but IEEE rules with bias 7 and the paper's own 5.1-decade figure give `1/512`)

#### Scenario: Float overflow
- **WHEN** a product exceeds the largest finite float value by more than half a unit in the last place
- **THEN** the float result is infinity of the appropriate sign

### Requirement: Fast sigmoid transform
The core SHALL compute the paper's fast sigmoid for `es = 0` posits by flipping the sign bit and shifting the pattern right by two bits, filling with zeros.

#### Scenario: Sigmoid of zero
- **WHEN** the fast sigmoid is applied to the 8-bit, `es = 0` posit for 0
- **THEN** the result is the posit for exactly `1/2`
