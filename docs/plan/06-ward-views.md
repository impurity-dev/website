---
status: inprogress
priority: 6
summary: Fix the stands and views in five wards, and frame the espresso bar's sign on a phone.
feature: features/city.md
---

# Ward views

## Goal

Owner's answers on the wards, 2026-12-10: the look is accepted; the **places you stand and what you
see from them** need fixing. Each item below was asked and is not yet built.

## Spec

Where a stand lives: `visit/city/realm/nav.ts` (landmarks, links, stands and views); the buildings
are the `*-town.ts` files and `towns.ts`; `towns.test.ts` proves stands and views are clear, doors
seen whole, bays never covered, every walk and ride clear.

| Ward                      | Change                                                                            | Where                                      |
| ------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------ |
| Edge, Cache Market        | **Step the stands back** so the bays sit in view                                  | `nav.ts`; `edge-town.ts`, `market-town.ts` |
| Canals                    | **Move the stand** to face the channels; re-lay the ways                          | `nav.ts`, `canal-town.ts`                  |
| Derived Yards, Bridgehead | **Fix the views** of containers, cranes and pylons                                | `nav.ts`, `yard-town.ts`, `bridge-town.ts` |
| Tower                     | **Fix the stand and the summit's view** (low, looking up; the city well under it) | `nav.ts`, `tower-town.ts`                  |
| Espresso bar              | On a phone, frame its sign clear of WINSLOW's panel                               | street: `cafe.ts`, `signs.ts`              |

- Rules that must still hold: the outer wall (`rampart.ts`) `RAMPART.line` holds each ward; labels
  clear of the crew channel, HUD and terminal; far gate names stay larger (`labelScale`); the east
  region stays walkable.
- Each moved stand is judged from its **view**, not its position: the thing it exists to show is
  fully on screen at 1600x900 and 390x780.

## Tasks

- [x] Edge and Cache Market: move each stand back along its approach until the bays fit the
      lens; a `towns.test.ts` row asserting the bays' box lies inside the view at both aspect ratios.
- [x] Canals: re-aim the stand at the channels; re-lay the ways in `nav.ts`; tests for every way
      clear (existing walk tests) and the stand facing the channel.
- [ ] Yards and Bridgehead: fix the views; test the containers/cranes/pylons are in frame.
- [ ] Tower: fix stand and summit; keep the test that tower stone stays out of the eye's view.
- [ ] Espresso bar on a phone: move or scale the sign; a layout test at 390x780 that it does not
      overlap the panel's box.
- [ ] Captures: `node scripts/capture-wards.mjs <outdir> [go:|pass:|type:|shot:...]` for the five
      wards at both sizes. Update `features/city.md`.

## Verify

- `pnpm vitest --run src/lib/visit/city/realm src/lib/visit/street`, `pnpm check`.
- Captures at 1600x900 and 390x780 from `pnpm build` + `pnpm preview`; delete after judging.

## Progress

Edge and Cache Market done: stands stepped back (`STAND_BACK` 40 and 36 in `edge-town.ts` and
`market-town.ts`, decks extended with them) and looks re-aimed at the middle of the bays
(`TOWN_LOOKS`); `inFrame` in `engine/cameras/head.ts` and a `towns.test.ts` row prove every bay is
in frame at 1600x900 and 390x780. The causeway is 40 shorter for it. Left: canals, yards and
bridgehead, tower, espresso bar, captures and the doc.

Canals done in code: stand 40 back at `s=-33` with a longer deck, `CANAL_LOOK` at the footbridges,
`channelCorners` in frame at both sizes (test). The outer wall's west run moved out (x 120 to 76 in
`rampart.ts`) to hold the stand. **Not yet convincing by eye:** the capture at the stand shows a
house front and sign in fog, with the channels hard to read; the owner should look (`jump:canals`).
Yards and Bridgehead **tried and reverted** (owner to decide): a stand far enough back to hold the
yard, or the 125-high pylons, in the lens (Yards 45 back at the yard's near end; Bridgehead 70
back, because the head tips only 0.24 rad up) passed a frame test but the capture showed rain, fog
and sky, no containers, no pylons. Distance loses to fog. Before: at the shed stand the yard is
behind the works and giant pod cubes (the bays) fill the near view. Options: a stand nearer the
subject with a different subject (the cranes' feet, one pylon), thinner fog at those stands, or
accept. Tower and the espresso bar sign not started.

Cost: the city's route finding went 0.8 s to 2.7 s with the three step-backs kept (longer decks),
so `vite.config.ts` gives the server tests 20 s.

## Review

Filled in when the work reaches `reviewing`.
