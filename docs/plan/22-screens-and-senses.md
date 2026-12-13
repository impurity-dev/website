---
status: todo
priority: 22
summary: Check every scene on phones, a weak GPU, reduced motion, keyboard only, sound, and speed.
needs: [blackout]
feature: features/rendering.md
---

# Every screen and sense

## Goal

A checklist of every scene on every setting, filled in with captures. **Done when** each cell is
ticked with a capture, or a task is written for what failed.

## Spec

Scenes: break-in, scan, dive, train, street, arcade, chase, fall, portal, safehouse, causeway,
harbour, each ward, each place, the Blackout, the end, `/resume`.

| Setting                   | How                                                               | Passes when                                                                                           |
| ------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Phone 390x780 and 375x667 | `chrome-headless-shell`, `--mute-audio`                           | Doors not cropped; corner buttons not over text; the prompt reachable; the crew channel and HUD clear |
| Weaker GPU                | Throttled GPU or software rendering; and a browser without WebGPU | Still playable at a lower frame rate; without WebGPU a clear message and `/resume` link               |
| Reduced motion            | `prefers-reduced-motion`                                          | No shake, no drift, no timers that punish; every beat still passes                                    |
| Keyboard only             | No mouse                                                          | Everything reachable by typing; Tab reaches the offers over the prompt                                |
| Sound                     | By ear (owner)                                                    | Each part per [sound-pass](sound-pass.md); muted play is complete                                     |
| Speed and load            | Long-task trace                                                   | Load tasks under 0.4 s but the one known build; about 60 fps in the street                            |

- The grid itself lives in the Review as the table: scenes down, settings across.
- Fix failures at the plan that owns the scene, not here: each failure becomes a task there.

## Tasks

- [ ] Phones: capture every scene at 390x780 and 375x667; tick or file tasks.
- [ ] Weaker GPU and no WebGPU message.
- [ ] Reduced motion pass.
- [ ] Keyboard-only pass.
- [ ] Sound pass by the owner's ear.
- [ ] Speed and load time trace of the opening and the city.
- [ ] Update `features/rendering.md` with the supported matrix.

## Verify

- Captures only from `pnpm build` + `pnpm preview` (restart after builds). Delete them after
  judging; never leave them in the repo or the scratchpad.

## Review

Filled in when the work reaches `reviewing`.
