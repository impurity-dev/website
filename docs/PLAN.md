# Plan: the city is the system

A first-person adventure, played by typing, through a city that is also a distributed system.
The résumé is inside it and never locked.

[Documents](README.md) · [Design](DESIGN.md) · ◆ = stops for the owner's judgement

```mermaid
flowchart LR
  built["1, 1a, 3: built,<br/>awaiting judgement"] --> now["1b: voxel wards<br/>(now)"] --> two["2: try it"] --> four["4: Blackout"] --> five["5: signs"] --> six["6: lab"] --> seven["7: screens"] --> eight["8: release"]
```

## Do next (2026-12-07)

**Owner** (all of it: [the owner's queue](plan/owner-queue.md))

- [ ] Run `scripts/subset-jp.mjs` (one test fails until then).
- [ ] Judge the harbour's look: six more wards repeat it.
- [ ] Play the opening, with the new doorways, arcade and music.

**Build** ([1b](plan/01b-voxel-wards.md))

- [ ] Cache Market captures.
- [ ] Run `pnpm test:mutations` and take captures for the 2026-12-07 changes.
- [ ] Ledger Quarter.

## Goals, in order

✅ done · 👀 built, owner to judge · 🔨 in progress · ⬜ not started

| #    | Goal                                                                                 |     | Left                   |
| ---- | ------------------------------------------------------------------------------------ | --- | ---------------------- |
| 1 ◆  | [The tutorial](plan/01-tutorial.md)                                                  | 👀  | Judgement, font, `pwd` |
| 1a ◆ | [Clean up the opening](plan/01a-opening-cleanup.md)                                  | 👀  | Judgement              |
| 1b ◆ | [The city in the new voxel look](plan/01b-voxel-wards.md)                            | 🔨  | 6 of 10 wards          |
| 2 ◆  | [Try what is built](plan/02-try-what-is-built.md)                                    | ⬜  | Owner tries it         |
| 3 ◆  | [Finish first person](plan/03-first-person-and-journey.md)                           | 👀  | Judgement              |
| 3a   | [The journey's content](plan/03-first-person-and-journey.md#3a-the-journeys-content) | ✅  | Nothing                |
| 3b   | [A new way in](plan/03-first-person-and-journey.md#3b-a-new-way-in)                  | 👀  | Judgement              |
| 4 ◆  | [The Blackout in the city](plan/04-blackout.md)                                      | ⬜  | All, with the reveal   |
| 5    | [The city's remaining signs](plan/05-city-signs.md)                                  | ⬜  | 4 signs                |
| 6    | [The résumé lab on the engine](plan/06-resume-lab.md)                                | ⬜  | All                    |
| 7    | [Every screen and sense](plan/07-screens-and-senses.md)                              | ⬜  | 6 checks               |
| 8 ◆  | [Release](plan/08-release.md)                                                        | ⬜  | Playtests, facts, host |

Also: [the story's end](plan/story-end.md) · [not scheduled](plan/unscheduled.md)

## Rules

1. **Done** means shown: a test, a planted bug per new rule (`pnpm test:mutations`), and for
   anything visible, captures at 1600x900 and 390x780. Docs updated with it.
2. Nothing is dropped, replaced or postponed without asking the owner first.
3. Reports say done, not done or changed. Never claim heard or felt what was only measured or
   seen in a still.
4. Content is never locked: `skip`, `ghost`, `blackout`, `/resume`, and `cd` once the opening is
   over (during it `/home/tyler` is `Permission denied`; owner, 2026-12-05).
5. Claims about the owner come only from `src/lib/content/`.
