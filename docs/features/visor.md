# Visor

How things around you reach the eye (owner, 2026-12-23): the visor flashes, points an arrow at the edge toward danger, and glitches. **This is what we use going forward to show things happening around us.**

```mermaid
flowchart LR
  any["anything: walk, chase, a place"] -->|"alert.raised {kind, at?, seconds?}"| bus(("bus"))
  any -->|"alert.tracked {at}"| bus
  bus --> alerts["Alerts<br/>(visor-alerts.ts)"]
  alerts -->|"Visor.alerts, glitch, tracking"| hud["Hud.regard"]
  hud --> comp["VisorAlerts.svelte"]
  comp --> out["flash, arrow, tear, failed lock"]
```

## Files

| File                                       | Holds                                                                                     |
| ------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `kit/alert/`                               | The messages (`AlertEvents`) and how long each kind lasts (`ALERT_SECONDS`)               |
| `app/host/visor/alert/visor-alerts.ts`     | `Alerts`: pure, time passes in `step`; the glitch level is its fade in and out            |
| `app/host/visor/alert/VisorAlerts.svelte`  | What is drawn                                                                             |
| `app/host/visor/lockon/VisorLockOn.svelte` | The one lock-on (below)                                                                   |
| `app/host/visor/Visor.svelte`              | The frame: compass tape, tick ladders; `.haywire` jitters the readouts while `glitch > 0` |
| `app/host/walk/first-walk.ts`              | The alleys' alerts (below)                                                                |

## Kinds

| Kind      | Looks                                                                                         |
| --------- | --------------------------------------------------------------------------------------------- |
| `warning` | Amber-red frame flash, `WARNING`, a chevron at the edge toward `at` (a ring if it is in view) |
| `hit`     | The whole glass flashes red and fades (0.5 s). Raised on a `hit` or a grab (`Host.acted`)     |
| `glitch`  | Tearing bands, a split of colour, the readouts jump; cyan arrow if it has an `at`             |

- Chase: an attack coming raises a `warning` toward it (`Host.comes`).
- Tick ladders: the rungs slide with the head's pitch (like the compass tape) past an arrow fixed at the level, each side.

## The alleys

- First alley: the knock raises `warning` and `glitch` toward it (that is why the head turns); while the man looks round, the visor tries to lock on him (`StreetSet.manAt`) and goes haywire; the head scans on the alley a moment (`SCAN`, 0.7 s) and then comes onto the man himself, so the cursor rests on him (the first time in each alley; after that at once); the look back at him stays 3.4 s (`firstBack`); as the head is drawn off, WINSLOW says it is fixed, only a bug (`FIX_LINE`).
- Second alley: stopping at it raises `warning` and `glitch` toward it (`notice` cue); each step nearer glitches longer; WINSLOW's `DECOY_LINE` opens with the same excuse.

## Gotchas

- Reduced motion: no animation; the flash and the glitch stay as still marks, the label shows `LOCK`.
- Nothing here takes a click.

## Not built

- Alerts from the other chapters (the city, the blackout); a sound per kind.

## Colour, the corner panel, the instruments (owner, 2026-12-23)

- The visor's teal is `--visor` (a fixed colour; danger does not change it). Everything in `app/host/visor/` takes `var(--visor)`, never a literal teal. The **top right panel**'s frame and glass are the visor's own colour (`--frame`); only its **heartbeat line, status word and figure** wear `panelTone(hudStatus(...))` (`--tone`, `kit/watcher/ui/status.ts`): **green** at rest, amber stirring, orange watched, red seen or traced (or one miss from the end), violet in ghost mode. Startled turns both red.
- The panel (`kit/watcher/ui/Hud.svelte`) is set into the visor's top right corner: glass to the screen edges, framed on its other two sides, scanlines, a tick scale at its foot, a bolt.
- The visor does not name itself. `VisorInstruments.svelte` holds the suit's instruments, which mean nothing: REC lamp, battery, link, shield and sensor icons, ARM / O₂ / TEMP codes, a sweeping radar, a stack of readouts, a segment band, the `LINKED` cap and hexes. Hidden on a phone; still under reduced motion.

## The system log and the arm's band (owner, 2026-12-23)

- What the visor does is also printed on the wrist deck's feed as `system` lines (`terminal.printed`, `visor-log.ts`): its colour changing with the panel's state (`HUD TONE AMBER · SOMETHING STIRS`), each alert with its bearing, a lock tried and lost, each part of a shot (`TGT 4021 · LOCK · CHARGING`, `CHARGE FULL · READY`). They type out as they print.
- The deck's band down on the arm runs the newest system line along it (`ticker`), or `LINK OK · STANDING BY · SYNC` when there is none. The visor's own band and codes tick over too (`VisorInstruments`); still under reduced motion.

## One lock-on icon, a form per ability (owner, 2026-12-23)

- `VisorLockOn.svelte` is the one icon. Its base is the partial square of `cd <word>` (four corner brackets closing in as the typing grows sure). Each ability has its own form of it (`mode`): `look` (the plain square, `VisorLock`), `attack` (red; an inner bracket, vectors, a progress bar; the brackets lengthen and round until the square is a circle in 0.5 s; pulses once locked), `scan` (cyan, the visor's own; a sweeping line; it scans once, rounds to a circle in 1.4 s and is locked, then holds the lock as a turning crosshair (ticks breathing), glitching: colours split, flicker; it never resets). A new ability gets a new `mode`, not a new icon.
- The alleys: the warning is **why you stop**: the walk's stop raises it (`notice` cue, both alleys), and from that moment the head is on the man (`StreetPeople.manAt`: the leaning man; in the second alley the post he is under or was last under, the farthest before his first step) and the visor is locked on him, scanning and then glitching on the lock, while the frame flashes `DANGER` as if he were attacking. No scan delay, no sign, no drift back to the alley between his steps. A warning is only drawn as an edge arrow when it is off the view (no ring over what you are looking at).

## Outlines in the world (owner, 2026-12-23)

- What the visor has hold of is also picked out in the world: `TargetField` (`engine/effects/surface/target-field.ts`, shader `target`) draws a volume of light round it, outlined along its edges, added over the scene. **Scanned** (the alleys' man, cyan): two bands of light run up and down it, a fine grid, now and then a row flickers. **Attacked** (red, every target of the shot, held through the dissolve): the outline is hard and pulses, ticks climb its sides. `FrameSystems.mark` sets them each frame (`StreetSet.parts.marks`); the scanned man only while he can be seen (`manAt(true)`).
- The visor's own flat outline round an attacked body (`VisorLock`) stays as well.

## The frame and the menu (owner, 2026-12-23)

- `frame/VisorFrame.svelte`: no studs on the edges; the corner brackets are cut across with the cut drawn and a shorter line inside; the rail; and **the menu button**, a tab cut into the top left corner (it takes the corner bracket's place), the only part of the visor that takes a click.
- Before the hack (`boot`, `loadingScan`) the page's own `☰ menu` button stays. Once in the world the visor's button replaces it: it **pulls up the arm to the menu page** of the wrist deck (a second press lowers it), and **the game is paused behind it while the menu is up** (`Game.tick` stops; `FrameSystems.paused` holds the world's pace at 0 while the arms and head still move). The talk page does not pause. `wrist.changed` carries the page.

## Radar, panel colours, scans (owner, 2026-12-23)

- **The radar** (`VisorInstruments`, bottom left, 7.2 rem) shows what is near: the pack (amber), the other processes, what is coming at you (red, blinking), the man the visor scans, and the ways on offer, each by its place from you (ahead is up; `blipOf`, reach 80, those beyond held at the edge and dimmed). `FrameSystems.blips` gathers them.
- The top right panel's heartbeat is a thicker, glowing line over a wash of the state's tone (see the panel above).
- **The scan is on the man himself**: `TargetField` lays a puffed-out copy of his own cubes over him (`StreetPeople.manBody`, shader `target`), each cube edged, a pulse of light running up and down the figure from his feet. A shot's targets keep the box outline while it locks (blue) and is charged (amber); none once it fires.
- **One blue**: the visor's targeting is the visor's own colour throughout, with no red/blue split. It changes by state only: a shot's lock goes amber as it is charged and red as it fires; a scan that finds nothing goes amber.
- **The end of the second alley**: after the last step the visor scans the empty place for `SCAN_FOR` (4 s), says `NULL TARGET` after 2.4 s (brackets fall open, the bar empties, the crosshair dims), and only then does WINSLOW's line draw the head away.

## The cursor travels; the alert is a mech's (owner, 2026-12-23)

- **The cursor goes to what is aimed at** (`Hud.cursorOf`, `Visor.cursor`): we play by typing, so the cursor does the looking. It eases (an exponential, `CURSOR_RATE`) across the glass to the visor's lock on the man, to a shot's lone target, or to a `cd` look, with its charge and readout riding on it, and eases back to the middle; for a sweep it stays in the middle; under reduced motion it lands at once. The head still turns toward the target as well, so the cursor ends up in the middle.
- **Danger no longer recolours the visor**: it stays its own teal. (`panelTone` colours the top right panel only.) Danger draws its own colours over the glass.
- **The alert is a mech's** (`alert/VisorWarning.svelte`): hazard-striped bars top and bottom (running), a chamfered plate slammed in at once with `WARNING · INCOMING`, `DANGER · HOSTILE CONTACT` (a lock on you) or `IMPACT`, chevrons chasing down both sides, the frame flashing; a hit also knocks the whole visor (`.jolt`).
- The scan laid over the man is light (a third of the box's strength): he is seen through it.

## Radar entities and the visor's morph (owner, 2026-12-23)

- The radar shows **people about their business in white** (`StreetPeople.npcs`, the nearest 60 inside the reach), **enemies in red** (the processes after you; one coming for you is bigger and blinks), **what the visor scans in orange** (a diamond), and the ways on offer in the visor's own blue.
- **The whole visor morphs to its state** (`Visor` `data-mode`): `calm`; `wary` (watched, `watched >= 2` from the panel's state); `scan` (the visor has hold of someone); `combat` (a shot, something coming, an alert). Each sets `--m-corner`, `--m-inset`, `--m-radar`, `--m-sweep` and `--m-glass`, and the frame's corners, ladders, radar (its size and sweep speed) and the glass's closing edge follow, easing over 0.35 s. It is the shape and speed that change, not the colour.

## The chase's lock is the alleys' (owner, 2026-12-23)

- One coming at you alone: `FrameSystems.trackIncoming` tells `Host.tracked(at, undefined, pid)` each frame, so the chase gets the alleys' scan, banner, cursor travel, radar and log. With a pid the lock is `hostile`: it rounds and holds steady, no `glitch-hold`, no scramble label, and `Alerts.glitch` stays 0.
- `VisorLock` draws the scanned process and the shot's locks in one list keyed by pid, so a kill at a scanned one turns the same icon into `attack`. The alleys' man (no pid) stays in `VisorAlerts`.
- The lock, the head and the cursor's goal end together (`FrameSystems.onTarget`). The outlines (the 3D box, the visor's flat outline) show only while it charges and holds: once it fires the dissolve is the erasing, nothing round it.
- A mouth breaking out (`StreetSet.sight` with `maw`) is scanned with no pid, as the man is: it never locks, it glitches.
- The mouth that pursues (plan 06) is scanned the same way while it gains on you or you look back at it (`Pursuer.tracked`): `glitch` alerts come every `MAW_GLITCH.far` s, faster to `.near` s as it closes, and the radar shows it as a red ring (`BlipKind` `maw`).

## The crew in the world (owner, 2026-12-26)

In the chase VESPER and ORIN hover above (`visit/street/crew/`, `docs/features/cinema.md`). The visor still calls them unmet. Whoever advises a way (`Beat.way`, the crosshair's tones)
points down it in the world too: a faint line in their colour from the hand to the way's aim (`crewPoints`, `POINTER`). Their lasers at a thing thrown at you are not a visor alert;
the visor's own warning, arrow and lock for it are unchanged. A hit or a miss is still yours.

## Red through the chase (owner, 2026-12-28)

- While a beat `chase1` to `chase7` is on (`WorldHost.chasing` → `Visor.chased`) the whole visor is red (`data-alarm='danger'`, `combat` mode) and `VisorAlerts` shows a plate that never rests: `⚠ DANGER` / `PURSUIT · RUN`, then `⚠ WARNING` / `IT IS CLOSING · BRACE`, flashing in turn every `FLASH` 0.7 s. A hit, a lock or an incoming warning still take the plate first. Reduced motion: red and still on danger.
