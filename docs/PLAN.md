# Plan: the city is the system

A first-person adventure, played by typing, through a city that is also a distributed system.
The résumé is inside it and never locked.

[Documents](README.md) · [Design](DESIGN.md) · ◆ = stops for the owner's judgement

```mermaid
flowchart LR
  built["1, 1a: done<br/>1b, 1c, 3: awaiting judgement"] --> two["2: try it<br/>(next)"] --> four["4: Blackout"] --> five["5: signs"] --> six["6: lab"] --> seven["7: screens"] --> eight["8: release"]
```

## Do next (2026-12-11)

**Where we are:** more time to type in the chase, and no command buttons (they glow over the
prompt, with Tab), both accepted. Before that the owner's Watcher changes were built (a husk in the way in legs 2, 4 and 6; the
mouth under the street, over the arcade and in each leg), with the arcade renamed FOUR NINES and
the station ON-CALL.

**Claude, in order**

- [x] The train ride in: hands, rocking, passengers, thunder, passing trains, ads coming on, the
      bridge, tall towers, the circuit skyline and clearer computer parts (all to be judged).
- [ ] Next: the living street (darker, the scarier alley, the ads that look at you and better
      people built; a longer street left), first-person feel (visor, harder quick-time events, drum and bass),
      ward views, FOUR NINES' darker words and eating steam, more horrific drones, places
      redesign, sound pass.

**Owner** (all of it: [the owner's queue](plan/owner-queue.md))

- [ ] Judge the wards ([1b](plan/01b-voxel-wards.md)).
- [ ] Judge the living street ([1c](plan/01c-living-street.md)).
- [ ] Judge the train in ([2a](plan/02a-train-arrival.md)).
- [ ] Try what is built ([2](plan/02-try-what-is-built.md)).

## Goals, in order

✅ done · 👀 built, owner to judge · 🔨 in progress · ⬜ not started

| #    | Goal                                                                                 |     | Left                   |
| ---- | ------------------------------------------------------------------------------------ | --- | ---------------------- |
| 1 ◆  | [The tutorial](plan/01-tutorial.md)                                                  | ✅  | Nothing                |
| 1a ◆ | [Clean up the opening](plan/01a-opening-cleanup.md)                                  | ✅  | Nothing                |
| 1b ◆ | [The city in the new voxel look](plan/01b-voxel-wards.md)                            | 👀  | Judgement              |
| 1c ◆ | [A bigger, living street](plan/01c-living-street.md)                                 | 👀  | Judgement              |
| 2 ◆  | [Try what is built](plan/02-try-what-is-built.md)                                    | ⬜  | Owner tries it         |
| 2a ◆ | [The way in by train](plan/02a-train-arrival.md)                                     | 👀  | Judgement              |
| 3 ◆  | [Finish first person](plan/03-first-person-and-journey.md)                           | 👀  | Judgement              |
| 3a   | [The journey's content](plan/03-first-person-and-journey.md#3a-the-journeys-content) | ✅  | Nothing                |
| 3b   | [A new way in](plan/03-first-person-and-journey.md#3b-a-new-way-in)                  | 👀  | Judgement              |
| 4 ◆  | [The Blackout in the city](plan/04-blackout.md)                                      | ⬜  | All, with the reveal   |
| 5    | [The city's remaining signs](plan/05-city-signs.md)                                  | ⬜  | 4 signs                |
| 6    | [The résumé lab on the engine](plan/06-resume-lab.md)                                | ⬜  | All                    |
| 7    | [Every screen and sense](plan/07-screens-and-senses.md)                              | ⬜  | 6 checks               |
| 8 ◆  | [Release](plan/08-release.md)                                                        | ⬜  | Playtests, facts, host |

Also: [the story's end](plan/story-end.md) · [not scheduled](plan/unscheduled.md) · [arms and wrist deck (paused)](plan/wrist-deck.md)

## Rules

1. **Done** means shown: a test, and for anything visible, captures at 1600x900 and 390x780.
   Docs updated with it. Planted bugs run in GitHub
   Actions, not locally.
2. Nothing is dropped, replaced or postponed without asking the owner first.
3. Reports say done, not done or changed. Never claim heard or felt what was only measured or
   seen in a still.
4. Content is never locked: `skip`, `ghost`, `blackout`, `/resume`, and `cd` once the opening is
   over (during it `/home/tyler` is `Permission denied`; owner, 2026-12-05).
5. Claims about the owner come only from `src/lib/content/`.
