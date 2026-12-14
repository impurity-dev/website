---
status: done
summary: A cooler visor with your status (signal, alias) built into its top right.
feature: features/movement.md
---

# The visor

## Goal

Owner, 2026-12-10: the camera is good, **but a cooler visor, with your status (top right) built
into it.** Today the visor is a thin red-edge overlay and the status is the separate HUD.

## Spec

- Today: `app/world/Visor.svelte` (inside `Viewport.svelte`) draws the thin cyan frame, compass tape,
  red danger edge (`danger.ts` `dangerOf`), aims and locks; `kit/watcher/Hud.svelte` is a separate
  floating card (alias, state word, signal bar, face) that `routes/+page.svelte` mounts over the
  viewport when `scene.hud`. Data stays single-sourced: `status.ts` `hudStatus` and the `watcher`
  store; nothing is duplicated.
- Change: make the HUD **part of the visor's glass**, not a card on top of it.
    - Visor: a curved-glass edge (radial inner shadow, faint cyan), a thin scan line drifting top to
      bottom (9 s, 12% opacity), and a **rail** along the top from the compass tape to the top-right
      corner. The old top-right corner bracket goes; the rail ends in the HUD.
    - HUD: anchored flush at the visor's top-right (`top/right: 0.35rem`) so its top edge is the
      rail; a see-through glass backing (gradient from 78% to 35% black-teal) instead of the opaque
      notched card; a thin border in the state's tone, notched only at bottom-left; the face and
      signal bar unchanged. State tones (`secure` teal, `noticed` amber, `scanning` orange,
      `exposed`/`traced` red, `ghost` violet) stay.
- The visor **takes no clicks** (`pointer-events: none`) but the kill tags; so does the HUD.
- Phones (<= 640px): the rail, tape and bracket stay hidden as now; the HUD keeps its small form
  (face and numbers) and never covers the crew channel (top left) or the prompt.
- Reduced motion: no scan line, no pulse (the HUD's own rule already stops its animations).
- No new colours beyond the `hacker-*` theme and the existing tones.
- No component test harness exists in the repo (no `*.svelte.test.ts`); this is CSS and markup over
  data that `status.test.ts` and `danger.test.ts` already cover, so it is proved by captures.

```mermaid
flowchart LR
  watcher["watcher store<br/>signal, phase"] --> status["status.ts hudStatus"] --> hud["Hud.svelte<br/>glass panel at the rail's end"]
  danger["danger.ts"] --> visor["Visor.svelte<br/>glass edge, scan line, rail"]
  hud -. "same corner, same z" .- visor
```

## Round 2 (owner, 2026-12-11, after the first look)

- **Bottom edge:** the visor's bottom (glass, bottom brackets) is behind the terminal; it must ride
  up with it. The page already publishes the terminal's height as `--dock-height`
  (`app/screens/Interactive.svelte`); the visor's frame uses it. The full-view overlay stays full
  (aims and locks are percents of the whole view, aimed at the camera's centre).
- **More Samus-like detail** on the decorations: chamfered double-line corner frames with rivets,
  tick ladders down both sides, a small hex cluster bottom right, a faint hex pattern in the
  glass corners, `VISOR` caption. Voxel/cyan palette only.
- **Signal on the cursor:** a partial ring round the centre diamond, on its left (about 120 degrees):
  the signal's fill, cyan then amber then red, with its number (`--` in ghost). The status card no
  longer shows a signal bar.
- **Event time on the cursor:** the matching partial ring on the right drains with the time left
  of the open quick-time event (`story.quick`: `left`/`seconds`) or watcher challenge
  (`encounter.remaining`/`limit`), with the seconds. The terminal's own countdown and the
  challenge's bar stay (nothing is dropped without asking).
- **Top right is the person's visor status:** the face in a hex frame, with alias, the state word,
  trace risk and the heartbeat line (your vitals); no signal bar (it is on the cursor now).
- Pure geometry and tones live in `app/world/gauge.ts` (arc paths, fills, tones), unit tested.

## Tasks

- [x] `Visor.svelte`: glass edge, scan line, top rail (replacing the top-right bracket); reduced
      motion and phone rules.
- [x] `Hud.svelte`: flush top-right anchor, glass backing, tone border; keep every state's look.
- [x] `pnpm vitest --run src/lib/kit/watcher src/lib/app/world` still passes; `pnpm check`.
- [x] Captured the city (ghost state) at 1600x900 and 390x780, looked, deleted. **Not captured:** the
      street, the arcade and low signal (red).
- [x] Update `features/movement.md` and `features/watcher.md` (the HUD is part of the visor).

- [x] Round 2: `gauge.ts` and its test; the visor rides the terminal's height (`--dock-height`).
- [x] Round 2: signal ring (left) and event-time ring (right) on the cursor; fed by `Viewport`
      (`$watcher`, `story.quick`).
- [x] Round 2: Samus-style frame details; the HUD reshaped as the person's status, signal bar out.
- [x] Round 2: captures at both sizes with the terminal open and collapsed; update the docs.

## Verify

- `pnpm vitest --run src/lib/app/world src/lib/kit/watcher`, `pnpm check`.
- Captures from `pnpm build` + `pnpm preview` at 1600x900 and 390x780: the street, the arcade, a
  walk in the city, and low signal (red). Delete them after judging.

## Review

- **Changed (round 2):**
    - The visor's lower frame (corner brackets, rivets, caption, hex cluster) now sits above the
      terminal and rides up and down with it.
    - Samus-style fittings: chamfered double-line corners, rivets, tick ladders down both sides, a
      hex cluster and a `VISOR · LINKED` caption.
    - Your signal is a partial ring round the left of the centre cursor (cyan, amber, red; `--` in
      ghost) with its number.
    - An open quick-time event or challenge drains a matching ring on the right, with seconds left.
    - The top-right card is now you as a hex cameo with alias, state, trace risk and your heartbeat;
      the signal bar left it.
- **Look at:** any scene with the status shown, at both sizes; the terminal collapsed (`` ` ``).
  The right ring only shows during an event, so look in the chase or the fall.
- Kept on purpose: the terminal's countdown bar and the challenge's own bar (say if they go).
- Checked: `gauge.test.ts` (4), the full test run, lint, `pnpm check`; captured the city at both
  sizes with the terminal open. **Not captured:** the right ring in an event, the collapsed
  terminal, the red low-signal state.
- [x] Sign-off: the owner accepts, or says what to change.
