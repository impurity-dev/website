---
status: done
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
- [x] Yards and Bridgehead: fix the views; test the containers/cranes/pylons are in frame.
- [x] Tower: fix stand and summit; keep the test that tower stone stays out of the eye's view.
- [x] Espresso bar on a phone: move or scale the sign; a layout test at 390x780 that it does not
      overlap the panel's box.
- [x] Captures: `node scripts/capture-wards.mjs <outdir> [go:|pass:|type:|shot:...]` for the five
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
accept.

Tower done: stand 12 back (`STAND_BACK`), look lowered to the bays (`TOWN_LOOKS`), bays in frame at
both sizes (test). The summit moved to the tower's city side: from the west ledge a quarter of the
tower's stone filled the view; now none does (test). Captured and judged by eye. Espresso bar done:
`FACES.cafe` raised to `FLOOR + 11.5`, so the name's top edge is under the crew channel at 390x780
(`stands.test.ts`); not captured, the script cannot reach the street's stands. **Left: Yards and
Bridgehead (owner's decision above), then the doc's captures of those two.**

Owner feedback 2026-12-13, done: (1) the ground in wards moved while the eye did not: deck cubes
carry `along = 1` at their top, so the town shader gave them the full building sway; sway now fades
in with height (`SWAY_FROM`), proved by a frame difference (only hands, deck and bays change).
(2) The white machine pods are now the Watcher's flesh (`watcher-skin.wgsl`), as are the key slots;
only the leader's crown and a moving slot stay warm white. Cream shapes still seen at Cache Market,
Ledger and Bridgehead are our own ways (warm white by design), awaiting the owner's word.

Owner feedback, later 2026-12-13, done (see `features/rendering.md`): bays held by a cindering wall
(`embedBays`, `Cinder`, still and washed by heat), the walkable deck in the old ground's look with the
old way tiles removed over decks (`onDeck`), and our structures rippling in size and colour
(`ripple.wgsl`) instead of the first burst, which flashed. Captured and judged by eye except the
ripple, a few seconds apart and proved by shader tests only.

## Review

**What changed, in plain words.** The five wards' stands now show what they exist to show, except
that the Yards and Bridgehead show their _subject_, not the bays (owner's pick, 2026-12-13: nearer
stand, new subject).

- **Yards:** you stand on the yard's own deck by the works' north corner and see the containers.
- **Bridgehead:** you stand on a new deck north of the relay house and see the north pylon's foot
  as a dark column with a red light, instead of fog. The bays are not in view from there.
- Edge, Cache Market, Canals, Tower and the espresso sign as in Progress above.

**Look at:** `jump:derived-yards`, `jump:bridgehead`, `jump:canals` (the Canals look was not yet
convincing by eye). Bridgehead's pylon is dim in the rain; thinner fog there is the next lever.
Tests: `pnpm vitest --run src/lib/visit/city/realm src/lib/visit/street`.

- [x] Sign-off
