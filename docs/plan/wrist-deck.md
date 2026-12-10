# Arms and the wrist deck: where it was left

[Plan](../PLAN.md) · How it works: [features/wrist.md](../features/wrist.md)

**Paused 2026-12-08 at the owner's word. Built, nothing committed, owner to judge.**

Asked for: a wrist device with a screen (Fallout style, not named after it), voxel, for the AI
assistant to talk through, with the menu on it; commands to look at it and away; detailed voxel
FPS arms that move as you walk.

## Left to do

- [ ] Run `pnpm test` over the whole tree: the last run was stopped part way.
- [ ] Owner judges the look and feel (add to [the owner's queue](owner-queue.md) if kept waiting).
- [ ] Capture `lookat` at 390x780 again: the held-up size changed after the last phone shot of it.
- [ ] Look at the arms in the arcade, the safehouse, the fall and a section's realm (only the
      train and the harbour were captured).
- [ ] Watch the walk in motion: only stills were taken.

- [x] Phase 2: legs and parkour; the arms in leaps and falls.
  - Built: `visit/street/moves.ts` (each stretch of a way: run, vault, climb, leap, drop,
    slide; `MARKED` for the car's leap and the slide under it), the walker telling each move
    once (`move` in its world) and `fall`; voxel legs (`legVoxels`, thigh/shin/boot, slimmed);
    `engine/viewmodel/legs.ts` (stances, two-bone knee, `LegActor`); arm acts `vault`, `leap`,
    `drop`, `slide`, `climb`; `aloft` (arms out wide falling); `ViewArms` is now `ViewBody`
    (`body.ts`). Tests for each; `pnpm check` clean.
  - Done 2026-12-10: a move waits until the one under way is `LEG_HOLD` (40%) in, the latest
    asked going next, `fall` at once; the arms' act starts when the legs' move begins
    (`LegActor.began`); the drop's arms lifted less. Planted bugs (5), a walker test on `swing`
    (a drop over several stretches told once), docs (`features/wrist.md`, `movement.md`,
    `machines/view.md`, `DESIGN.md`). `pnpm format`, `lint`, `check`, `test` clean.
  - Captured (screencast, 1600x900 and 390x780): `train` (leap), `stairs` (vault then drop: the
    vault now shows), `jump`, and the fall off the edge. Not captured: `gates` (needs the token).
  - Seen: the legs show only as knee tops at the bottom edge in a leap, vault or drop; on a
    phone they are bigger and sit over the arms. For the owner to judge.
  - Owner (2026-12-10): arms great; the camera to be more cinematic and true in parkour; legs
    only over something seen ahead. Done: moves placed by hand over real things (`PARKOUR`),
    each with its own time (the feet slow to it), the eyes on the move's path, looking at the
    thing ahead and where it lands, a dip on landing; `swing` its own move; stairs are run.
  - The gantry's slide is gone: nothing low stands on that way (the car hangs 7 m to the side,
    high at that end). Ask the owner whether to put something there to slide under.
  - **Checkpoint 2 passed (owner, 2026-12-10: "looks good for now").**
- [x] Phase 3: two more chase legs, a fight in every leg (shoot, strike, ambush, swarm).
      Plan approved 2026-12-10 (roofs, the train from the roof, fights). **In progress:**
  - Done: phases 1–2 committed; `jump` vaults, then the lure flings you as you drop; the chase is
    seven legs: leg 3 ends in the canyon by the city's wall; leg 4 climbs the tallest roof (fire
    escape or drainpipe); leg 5 crosses the roofs toward the quarter (gap, ledge, the keychain
    on a cable); leg 6 starts on the edge roof (owner, 2026-12-10: leap onto the car's roof, it
    gives way, run up the aisle as the car slides back into the pit, leap off before its end;
    gantry down the shed and under a fallen girder; door through a roof hatch). Once on the
    roofs the quarter below is sucked into a pit. New scenery in `visit/street/roofs.ts`; lines are drafts. Camera numbers retuned to
    the world's scale (a unit is about a quarter metre).
  - Glances down at the pit on the longer roof stretches (`SIGHTS`).
  - Fights: pounce, strike, ambush, swarm; one in every leg (placement a draft).
  - Captured at 1600x900 and 390x780; the chase replayed in the browser from leg 1 to leg 7.
  - **Checkpoint 3 passed (owner, 2026-12-10: "looks fine").**
- [x] Phase 4: a gloomier alley, a dangerous chase, a Mirror's Edge camera. Plan approved
      2026-12-10. **In progress:**
  - Done: the camera leads into a run's corners and turns hard (`leadOf`, `RUNNING`, `FACE_LAG`
    0.25); the lens kicks, landings shake, the visor bleeds red as signal falls; the music builds
    and hushes over the train leap; the pack presses harder each leg; the alley; the moments.
  - Owner, 2026-12-10, after the first pass: all built: a lean into a run's turns (the camera's
    roll), more tearing as signal falls, a heartbeat, a husk dropping off a ledge in the alley,
    quicker fights late in the chase; and the alley made properly dark.
  - Captured at 1600x900 and 390x780 (the alley, leg 1 with its fight, hit and moment).
  - **Checkpoint 4 passed (owner, 2026-12-10: "looking much better").**
- [ ] Owner judges each phase from its captures before the next.

## Done

- [x] Phase 1 (owner, 2026-12-09): no peek; a small bracer deck mirroring the terminal and the
      channel in colour; Mirror's Edge rest; arm acts; `kill`/`pkill` fire from the deck.

- [x] Second pass (owner, 2026-12-09): arms built in green, deck boots, messages peek; hands
      bigger, curled, bent at the wrist, drifting; own lens; forearms rise from below.

- [x] Voxel arms, the deck, its HTML screen (talk and menu), `lookat [menu]` and `lookaway`.
- [x] `pnpm check` and `pnpm lint` clean; tests and two planted bugs added.
- [x] Captured at 1600x900 and 390x780 (rest, train), and 1600x900 walking.
- [x] Docs: feature doc, DESIGN, AGENTS, the wrist machine.

## Choices made without asking: change if wrong

- The assistant is WINSLOW. The crew channel at the top left stays; the deck repeats it.
- The `☰ menu` button stays as well as the menu on the deck.
- The deck is called the "wrist deck".
- The hands do not act out commands (reach, type, take).

## Also uncommitted

The identity scanner now sounds on every pass of its line
(`kit/identity/IdentityScan.svelte`, [features/watcher.md](../features/watcher.md)). Not listened
to in a browser.
