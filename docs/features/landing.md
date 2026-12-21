# The landing page

[Documents](../README.md) · How it sits in the app: [app](app.md) · The ripples behind it: [hexfield](hexfield.md)

The page at `/` where the visitor chooses how to look around: three cards and a terminal. `Chooser.svelte`
only wires it together; each part below is a class or a component with one job.

```mermaid
flowchart LR
  page["Chooser.svelte<br/>wiring only"] --> arrival["Arrival<br/>store: what is lit"]
  page --> check["GpuCheck<br/>store: can it draw 3D"]
  page --> choice["Choice<br/>the one way to choose"]
  term["ChooserTerminal<br/>chooser-commands"] --> choice
  cards["ChooserCard x3<br/>+ art, warnings"] --> choice
  choice --> departure["Departure<br/>machine: idle, leaving"]
  choice --> registry["CardRegistry<br/>where the cards are"]
  choice --> plan["DissolvePlan<br/>who goes when"]
  departure --> dissolve["Dissolve canvas<br/>DissolvePainter"]
  page --> neon["NeonText x3<br/>name, headline, question"]
```

## Files (`app/screens/chooser/`)

| File                                            | Holds                                                                                      |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `cards.ts`                                      | The three cards as data (words, colours, the terminal word): the one table                 |
| `arrival.ts` `Arrival`                          | Timeline of what flickers on, once the state's needs are in (a store; reduced motion: all) |
| `gpu-check.ts` `GpuCheck`, `gpu.ts`             | The machine check: a store of the GPU answer the chooser state's needs load                |
| `departure.ts` `Departure`                      | Leaving: a two-state machine, plans the dissolve, does the choice after `LEAVE_MS`         |
| `choice.ts` `Choice`                            | Choosing a card by click or word: the same path, the same sequence                         |
| `dissolve.ts` `DissolvePlan`                    | Pure plan: each card's wipe (side, wait, span) and the cells on it                         |
| `dissolve-painter.ts`, `Dissolve.svelte`        | Draws the plan on one canvas: wave outlines, cells that cover then fizzle                  |
| `registry.ts` `CardRegistry`                    | The cards' elements: their boxes, and the wipe each is told                                |
| `ChooserCard.svelte`                            | The shell all three wear; `ResumeArt`, `HackArt`, `SoonArt` are the art inside             |
| `CardWarnings.svelte`, `NeonText.svelte`        | The flashing/sound/GPU/screen rows; a heading line as a neon tube                          |
| `ChooserTerminal.svelte`, `chooser-commands.ts` | The docked terminal and its words                                                          |
| `motion.css`                                    | The CRT look as custom properties, and every animation more than one part plays            |

## Rules

- **One way to choose.** A click and a terminal word both call `Choice.choose`, so every card leaves
  with the same sequence. The résumé is always open; the 3D version waits for `GpuCheck` (a click then
  does nothing, a word says so); the third card is never chosen.
- **At rest the three cards are the same colours:** one neutral background, border and text, grey and
  dimmed (`brightness(.6)`), the art brought to one brightness (`restBrightness`; red is far less
  luminous). Only hover or focus gives a card its colour. On touch: dimmed, in colour.
- **Arriving:** the heading text and the cards stand in place pulsing like a skeleton (the text as a
  dim neon tube); each flickers on in its turn (`ARRIVAL_DELAYS_MS`), counted from when the chooser state's needs are in or patience (600 ms) is out ([app](app.md#loading)).
  Without script they show at once (noscript style in the head). Fonts are preloaded (`?url`).
- **Hover:** the card's own honeycomb is drawn by `HexWave` and a stepped wave runs through it; the
  hexes behind the page do not react. The hack icon's `>_` and its grid are still until hovered.
- **A click:** no ripple in the page's hexes. The chosen card sends five outlines out at 1500 px/s;
  each other card is wiped behind the front (CSS mask, `--cut`) while dim cells cover it and flicker
  off; the chosen card dives; the choice is made at 0.8 s. Reduced motion: at once, no sequence.
- **CRT look** over cards and heading text: scanlines, grain, edge, colour fringing (`motion.css`).
- **Nothing heavy runs before the chooser lights** (2026-12-21): the world's `warm` loads start once
  the loading state is over (`LoadableState.exit`), and the city's route legs (`nav.ts` `link`, `NavMesh`
  reverse hops) and the plazas' `at` are worked out on first use, not at import. Building them at load
  cost about 1.5 s of the 3 s to the first lit line. Still at load: the town voxel build (~0.4 s).
- A card is described once (`cards.ts`); a new one is a new entry and an art component.

## Not built

- The Recruiters & Résumés card does nothing: it is a card to look at, with a "Coming soon" tooltip.
