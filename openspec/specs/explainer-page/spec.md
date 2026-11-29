# explainer-page Specification

## Purpose

Defines the shell of the posit explainer: how its sections are organized
and navigated, how shared settings flow between them, and how the page is
themed, made accessible, and published as a self-contained Artifact.

## Requirements

### Requirement: Section structure
The page SHALL present, in order, an introduction, format anatomy, the posit ring, arithmetic walkthroughs, the sigmoid demo, the exception comparison, and a references section that cites the paper by section and figure number.

#### Scenario: Navigate to a section
- **WHEN** the reader selects a section in the page navigation
- **THEN** that section is shown and the navigation marks it as current

### Requirement: Shared configuration
The current posit configuration (`n`, `es`) and selected value SHALL be shared across the anatomy, ring, and arithmetic sections, so that changing them in one section is reflected in the others.

#### Scenario: Change n in the ring
- **WHEN** the reader changes `n` in the ring section and then opens the anatomy section
- **THEN** the anatomy section uses the same `n`

### Requirement: Self-contained publication
The page SHALL run entirely in the browser with no server, load no third-party scripts at runtime, and be publishable as a claude.ai Artifact whose only files are the page and its own scripts.

#### Scenario: Offline load
- **WHEN** the published page is opened with only the Artifact host reachable
- **THEN** every section renders and is interactive

### Requirement: Light and dark themes
The page SHALL follow the viewer's light or dark color-scheme preference, and every field color and plot color SHALL remain distinguishable and meet WCAG AA contrast against the background in both themes.

#### Scenario: Dark mode
- **WHEN** the viewer's system is in dark mode
- **THEN** the page renders with a dark background and all bit-field colors remain distinct

### Requirement: Accessibility
All interactive controls SHALL be operable by keyboard with visible focus, bit fields SHALL be distinguished by label or pattern as well as color, and plots SHALL provide a text summary of what they show.

#### Scenario: Keyboard-only use
- **WHEN** the reader uses only the keyboard
- **THEN** they can change `n` and `es`, toggle bits, select ring points, and step through walkthroughs

### Requirement: Responsive layout
The page SHALL be usable from phone width (360 px) to desktop, with no horizontal page scrolling; wide visuals SHALL scale or scroll within their own container.

#### Scenario: Phone width
- **WHEN** the page is viewed at 360 px wide
- **THEN** all sections stack vertically and the ring and closure plots scale to fit

### Requirement: Responsiveness of interactions
Parameter changes SHALL update visible views within 100 ms for `n` up to 12, and the 65536-cell closure computation SHALL not freeze the page for more than 500 ms at a time.

#### Scenario: Closure computation
- **WHEN** the reader opens the exception comparison section
- **THEN** a progress indicator is shown until the grids are complete and the rest of the page stays responsive
