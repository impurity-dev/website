---
status: todo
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

- [ ] Edge and Cache Market: move each stand back along its approach until the bays fit the
      lens; a `towns.test.ts` row asserting the bays' box lies inside the view at both aspect ratios.
- [ ] Canals: re-aim the stand at the channels; re-lay the ways in `nav.ts`; tests for every way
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

## Review

Filled in when the work reaches `reviewing`.
