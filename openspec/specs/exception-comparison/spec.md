# exception-comparison Specification

## Purpose

Demonstrates with exhaustive 8-bit tables that posit arithmetic produces
far fewer overflow, underflow, and NaN results than IEEE float arithmetic
of the same width, as argued in the reference paper.

## Requirements

### Requirement: Exhaustive 8-bit closure plots
The page SHALL compute every one of the 65536 results of an operation for an 8-bit IEEE float (4 exponent bits, 3 fraction bits) and an 8-bit posit (`es = 1`), and SHALL draw each as a 256 by 256 grid whose cells are colored by outcome: exact, rounded, overflow, underflow, or NaN.

#### Scenario: Multiplication plots
- **WHEN** the reader selects multiplication
- **THEN** two 256 by 256 grids are shown side by side, one for floats and one for posits, with a shared color legend

### Requirement: Selectable operations
The reader SHALL be able to switch the closure plots between addition and multiplication.

#### Scenario: Switch to addition
- **WHEN** the reader selects addition
- **THEN** both grids and all summary counts are recomputed for addition

### Requirement: Outcome definitions
The page SHALL classify each result by comparing the exact result with the format's returned value: exact if equal; rounded if a nonzero finite value differs; overflow if a finite exact result becomes infinity or is clamped to `maxpos`; underflow if a nonzero exact result becomes zero or is clamped to `minpos`; NaN if the format returns NaN. The definitions SHALL be stated on the page.

#### Scenario: Posit infinity times zero
- **WHEN** the posit grid is computed for multiplication
- **THEN** only the cells for infinity times zero are classified as NaN

### Requirement: Summary counts
The page SHALL show, for each format and operation, the count and percentage of results in each outcome class, so the difference in overflow, underflow, and NaN results is readable without interpreting the grids.

#### Scenario: Float products overflow or underflow
- **WHEN** multiplication is selected
- **THEN** the float summary matches figure 16 of the paper (about 22.3% exact, 10.7% NaN, 12.5% overflow, 3.3% underflow), and the posit summary shows about 18.0% exact, only 2 NaN cells, and no result that becomes infinity or zero

### Requirement: Cell inspection
Hovering over or focusing a grid cell SHALL show the two operands, the exact result, each format's returned value, and the outcome class.

#### Scenario: Inspect an overflow cell
- **WHEN** the reader hovers a float overflow cell
- **THEN** the page shows that the exact product is finite but the float returned infinity, and what the posit returned for the same operand values
