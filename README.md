# Posits

Explain and understand the posits alternative to standard floating
point numeric representation using the paper [Beating Floating Point
at its Own Game: Posit Arithmetic](docs/BeatingFloatingPoint.pdf) as
the primary reference.

## Goals 

- Explain the structure of posits and IEEE floating point numbers with
  diagrams and examples and show how they differ. 
- Show a unified, dynamic graphical representation of posits
  for varying numbers of bits, the circle of positive, negative,
  fractional values, the actual bit-string, and whatever else will
  help explain the concepts and capabilities.
- Give graphic explanations of how arithmetic is done for posits,
  covering the basic cases and the sigmoid special case.
- Demonstrate how posit arithmetic results in fewer cases of overflow
  and `NaN`.

## Explainer

The interactive explainer lives in [`explainer/`](explainer/):

- `index.html` is the page: bit anatomy, the posit ring, arithmetic
  walkthroughs, the fast sigmoid, and 8-bit closure plots.
- `posit-core.js` holds the exact posit and IEEE minifloat numerics the
  page uses. It has no DOM access.
- `test/posit-core.test.mjs` checks the core against values from the
  paper.

Run the tests with Node (installed via `mise`):

```bash
node --test explainer/test/*.test.mjs
```

The page loads `posit-core.js` as an ES module, so preview it over HTTP
rather than from a `file://` URL:

```bash
python3 -m http.server 8765 --directory explainer
```

It is published as a claude.ai Artifact from `explainer/index.html`
with `posit-core.js` alongside it.

## Guidelines 

- Use the `ui-design-principles` skill to guide user interface design.
