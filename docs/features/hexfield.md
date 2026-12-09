# Hexfield

[Documents](../README.md) · [resume](resume.md)

The honeycomb behind the landing page and `/resume`: still hexes in CSS (grey on black; only a ripple is green), and over them a canvas
where cells flicker on at random and a raised ring of light spreads out and fades.

```mermaid
flowchart LR
  css["box background: still hexes (CSS)"] --> canvas["HexField canvas, z-index -1"]
  rules["HexRipples (pure, seeded)"] -->|"lit(now)"| canvas
```

| File                           | Holds                                          |
| ------------------------------ | ---------------------------------------------- |
| `kit/hexfield/ripples.ts`      | `HexRipples`, the cell geometry, `viewCells`   |
| `kit/hexfield/HexField.svelte` | The canvas: loop, scroll offset, bevel drawing |
| `kit/hexfield/ui.ts`           | The export for pages                           |

- Put `<HexField />` first in a box with `isolation: isolate`; the canvas is fixed to the screen and
  drawn in the box's own pixels, so it follows the scroll.
- The hex geometry matches the SVG tile in the box's CSS (radius 16). Change both together.
- A lit cell rises (`LIFT` px), casts a shadow, takes a faint face and a bright upper edge.
- A click on the bare background (the box itself, not its content) ripples there, up to a cap.
- Without script, or with `prefers-reduced-motion`, only the still honeycomb shows.
- Cleanup is the `$effect` return (cancels the frame); `/resume` loads no engine code from it
  beyond `rng`.
- Not built: pausing while a modal covers the page; the 3D world does not use it.
