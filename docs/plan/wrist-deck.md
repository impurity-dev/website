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

- [ ] Phase 2: legs and parkour; the arms in leaps and falls.
- [ ] Phase 3: two more chase legs, a fight in every leg (shoot, strike, ambush, swarm).
- [ ] Phase 4: a refined, gloomier alley and an amped chase.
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
