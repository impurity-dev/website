# Hexfield

[Documents](../README.md) · [resume](resume.md)

The honeycomb behind the landing page and `/resume`: still hexes in CSS (grey on black; only a ripple is green), and over them a canvas
where cells flicker on at random and a raised ring of light spreads out and fades.

```mermaid
flowchart LR
  css["box background: still hexes (CSS)"] --> canvas["HexField canvas, z-index -1"]
  rules["HexRipples (pure, seeded)"] -->|"lit(now)"| canvas
```

| File                              | Holds                                          |
| --------------------------------- | ---------------------------------------------- |
| `kit/hexfield/ripples.ts`         | `HexRipples`, the cell geometry, `viewCells`   |
| `kit/hexfield/ui/HexField.svelte` | The canvas: loop, scroll offset, bevel drawing |
| `kit/hexfield/ui.ts`              | The export for pages                           |

- Put `<HexField />` first in a box with `isolation: isolate`; the canvas is fixed to the screen and
  drawn in the box's own pixels, so it follows the scroll.
- The hex geometry matches the SVG tile in the box's CSS (radius 16). Change both together.
- A lit cell rises (`LIFT` px), casts a shadow, takes a faint face and a bright upper edge.
- A click on the bare background (the box itself, not its content) ripples there, up to a cap.
- Without script, or with `prefers-reduced-motion`, only the still honeycomb shows.
- Cleanup is the `$effect` return (cancels the frame); `/resume` loads no engine code from it
  beyond `rng`.
- Not built: pausing while a modal covers the page; the 3D world does not use it.
- Colour: flickers pick at random from `colours` (a rainbow by default). A click on the bare page is an `rgb` ripple: one ring split into a red, a green and a blue band, drawn as their light (white where they overlap). A click on an element marked `data-hex-edge` makes none (it has its own animation); hovering one does nothing either. With `clickColours` (the résumé page passes its theme's accent, prompt, input and error) a bare-page click picks one of those instead.
- `HexWave`: while a positioned box is hovered or focused it draws the box's honeycomb itself (cells in from the middle, then fading out 0.3 s after the pointer leaves) and runs a top-down wave through those same cells, starting at once and following itself without a rest (1.7 s per wave): a lit, raised crest that then dips below flat and settles level again, like a ripple on water (no dark band). Same painter as the page (`draw.ts`); `grid` aligns its cells to the page's honeycomb. Used by the chooser's cards. Nothing under reduced motion.
- One wave, on the page and in the cards (`waveHeight` in `ripples.ts`): stepped, not smooth. A ring or crest jumps a whole cell or row at a time; each cell leads or lags it by a fixed amount (`cellLag`, so the front is ragged and hexes rise one by one); a cell is lifted up at the crest, dips below flat behind it, then is level again (thirds of the rise); the movement fades in `LEVELS` (4) steps and is never cut while it still shows, and the colour fades smoothly to nothing before the ripple ends, so it is gone before it stops. `Lit.height` carries the signed lift; light follows the lifted part.
