# Plan: the city is the system

A first-person adventure, played by typing, through a city that is also a distributed system.
The résumé is inside it and never locked.

[Documents](README.md) · [Design](DESIGN.md) · ◆ = stops for the owner's judgement

```mermaid
flowchart LR
  built["1, 1a, 3: built,<br/>awaiting judgement"] --> now["1b: voxel wards<br/>(now)"] --> two["2: try it"] --> four["4: Blackout"] --> five["5: signs"] --> six["6: lab"] --> seven["7: screens"] --> eight["8: release"]
```

## Rules

1. **Done** means shown: a test, a planted bug per new rule (`pnpm test:mutations`), and for
   anything visible, captures at 1600x900 and 390x780. Docs updated with it.
2. Nothing is dropped, replaced or postponed without asking the owner first.
3. Reports say done, not done or changed. Never claim heard or felt what was only measured or
   seen in a still.
4. Content is never locked: `skip`, `ghost`, `blackout`, `/resume`, and `cd` once the opening is
   over (during it `/home/tyler` is `Permission denied`; owner, 2026-12-05).
5. Claims about the owner come only from `src/lib/content/`.

## Now (2026-12-05, `main`)

- [1b](plan/01b-voxel-wards.md): harbour, Edge, Service Row and Cache Market built, **not
  committed**. Next: Ledger Quarter.
- The rewritten history is **not force-pushed** ([owner's queue](plan/owner-queue.md)).

## Goals, in order

| #    | Goal                                                                                 | State                     |
| ---- | ------------------------------------------------------------------------------------ | ------------------------- |
| 1 ◆  | [The tutorial](plan/01-tutorial.md)                                                  | Built, awaiting judgement |
| 1a ◆ | [Clean up the opening](plan/01a-opening-cleanup.md)                                  | Built, awaiting judgement |
| 1b ◆ | [The city in the new voxel look](plan/01b-voxel-wards.md)                            | **In progress:** 4 of 10  |
| 2 ◆  | [Try what is built](plan/02-try-what-is-built.md)                                    | Waiting on the owner      |
| 3 ◆  | [Finish first person](plan/03-first-person-and-journey.md)                           | Built, awaiting judgement |
| 3a   | [The journey's content](plan/03-first-person-and-journey.md#3a-the-journeys-content) | Done 2026-12-03           |
| 3b   | [A new way in](plan/03-first-person-and-journey.md#3b-a-new-way-in)                  | Done, awaiting judgement  |
| 4 ◆  | [The Blackout in the city](plan/04-blackout.md)                                      | Not started               |
| 5    | [The city's remaining signs](plan/05-city-signs.md)                                  | Not started               |
| 6    | [The résumé lab on the engine](plan/06-resume-lab.md)                                | Not started               |
| 7    | [Every screen and sense](plan/07-screens-and-senses.md)                              | Not started               |
| 8 ◆  | [Release](plan/08-release.md)                                                        | Not started               |

Each goal's file says when it is done.

## Also

- [The story's end](plan/story-end.md): reveal built with item 4.
- [The owner's queue](plan/owner-queue.md).
- [Not scheduled](plan/unscheduled.md): keep or drop?
