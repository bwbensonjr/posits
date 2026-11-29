# posit-arithmetic-walkthrough Specification

## Purpose

Explains how posit arithmetic works step by step, from decoding operands
through exact computation to rounding back to a posit, and shows the
sigmoid special case where a bit manipulation replaces a costly function.

## Requirements

### Requirement: Operand selection
The reader SHALL be able to choose an operation (addition or multiplication), the posit configuration, and two operands, either by typing numbers that are rounded to posits or by picking patterns, and the page SHALL offer preset examples covering exact results, rounding, saturation at `maxpos`, and operations involving 0 and infinity.

#### Scenario: Load a preset
- **WHEN** the reader picks the `maxpos * maxpos` preset
- **THEN** both operands are set to `maxpos` for the current configuration

### Requirement: Step-by-step multiplication
For multiplication the page SHALL show, as separate steps the reader can move through: decoding each operand into sign, combined scale `2^(k*2^es + e)`, and significand; combining signs; adding scales; multiplying significands exactly; normalizing; and re-encoding the scale into regime and exponent bits.

#### Scenario: Step navigation
- **WHEN** the reader advances one step
- **THEN** the next stage is shown with the bits and values it produced, and earlier stages remain visible

### Requirement: Step-by-step addition
For addition the page SHALL show decoding both operands, aligning significands to the larger scale, adding or subtracting the aligned significands exactly, normalizing, and re-encoding.

#### Scenario: Cancellation
- **WHEN** two nearly equal posits of opposite sign are added
- **THEN** the normalization step shows the leading bits cancelling and the scale decreasing

### Requirement: Rounding step visualization
Every walkthrough SHALL end with a rounding step that shows the exact result on a number line between its two neighboring posits, which neighbor was chosen and why (nearest, tie to even, or saturation), and the resulting relative error.

#### Scenario: Saturation explained
- **WHEN** the exact product exceeds `maxpos`
- **THEN** the rounding step shows the result clamped to `maxpos` and states that posits do not overflow to infinity

### Requirement: Fast sigmoid demonstration
The page SHALL demonstrate the fast sigmoid for `es = 0` posits by animating the sign-bit flip and two-bit right shift on a chosen input, and SHALL plot the resulting function against `1/(1 + e^-x)` across all 8-bit inputs.

#### Scenario: Bit trick shown
- **WHEN** the reader selects an input value in the sigmoid demo
- **THEN** the page shows the input bits, the flipped bits, the shifted bits, the output value, and the exact logistic value for comparison

#### Scenario: Curve comparison
- **WHEN** the sigmoid demo is displayed
- **THEN** the plot shows the posit approximation and the logistic curve together with a legend identifying each
