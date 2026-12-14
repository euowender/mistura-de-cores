# mistura-de-cores

A paint mixing game. The game shows a target color with its name and hex,
and you mix pigments on a palette to get as close as you can. Submitting
scores the match by color distance and keeps your best result per color.

Play: https://euowender.github.io/mistura-de-cores/

## How it works

- 8 base pigments: red, blue, yellow, green, magenta, cyan, white, black.
- 40 named target colors in a swatch book, filterable by category.
- Endless rounds, undo and clear while mixing, best score saved locally.
- Mixing model: a subtractive average blended with a spectral
  Kubelka-Munk mix, so blue + yellow reflects green like real paint
  instead of turning into mud, while pastels stay reachable with white.
- Scoring: CIE76 Delta E over CIELAB, mapped generously to 0 to 100
  points, with a hint after each submission.

Plain HTML, CSS and JavaScript, no build step. Logic lives in
`js/color.js` and `js/catalog.js`, shared between the browser and tests.

## Tests

```bash
node --test
```

12 tests cover mixing, scoring and catalog reachability: every catalog
color must be mixable to a strong score with the base pigments.

## Run locally

```bash
python3 -m http.server 8000
```
