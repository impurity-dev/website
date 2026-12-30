# Documents

| File                             | What it is for                                          |
| -------------------------------- | ------------------------------------------------------- |
| [PLAN.md](PLAN.md)               | **Start here.** The board: every plan by state.         |
| [plan/](plan/README.md)          | The open plans, one executable file each (board above). |
| [DESIGN.md](DESIGN.md)           | The design that binds whatever is built.                |
| [CODEQUALITY.md](CODEQUALITY.md) | How code is written: teardown, classes.                 |
| [QUALITY.md](QUALITY.md)         | The quality review: findings, diagrams, proposed plans. |
| [features/](features/)           | One doc for each feature: how it works, with diagrams.  |
| [TUTORIAL.md](TUTORIAL.md)       | The spec of the opening (plan item 1).                  |
| [machines/](machines/README.md)  | The state machines and their moves, drawn in Mermaid.   |
| [`../AGENTS.md`](../AGENTS.md)   | Commands, layout and the rules across features.         |

**Terms** (owner, 2026-12-15): a _scene_ is only the Babylon scene (`engine/scene/`). The app has
_stages_ (`app/stage/stages.ts`), the sound has _arrangements_, the break-in has _steps_. A state is
named by its **path**: machine and state, pair after pair, joined by `:`
(`app:world:stages:opening`). Two cities (owner, 2026-12-17): the **metropolis** is the nice one
(train, street), the **necropolis** the turned one rebuilt in the safehouse (`era`, `app/host/arrival/arrival-era.ts`).

**Game words** (owner, 2026-12-17: names follow game development): `Game` (`app/game/game.ts`)
is the root that owns the stage machines and the buses; `WorldHost` hosts the 3D world each frame;
`Player` (`player/`) is the visitor's body; `CharacterController` is its feet, `HeadLook` its look, `Warp` a trip between realms,
`BuildIn` the arrival's spawn-in, `Hud` what is laid over the world; `Renderer`, `ShaderLibrary`,
`VoxelFactory`; `RainEmitter`, `SprayEmitter` (particles); `Portal`, `Inventory` (what the visitor
holds), `AudioEngine` and `AudioDirector` (the adaptive mood); `CameraRig`, `NavMesh` and `NavAgent`, `HeadActor`, `ArmActor`, `LegActor`, `StateMachine`, `GameLoop`, `System`
(an `SystemList` entry), `Lifecycle` and `Scope` (`core/`). Two classes never share a name, and no
new class ends in `Manager`, `Helper`, `Util` or `Handler` (ESLint `naming-convention`; `DisposableManager`
stays, the owner's word for teardown). The classes of `sims/system` keep the names of the system
they simulate (`Router`, `Cache`, `Gateway`, …).

**Words in the code** (owner, 2026-12-17): a _scope_ (`core/lifecycle/scope.ts`) holds the services of the
app, a visit or the world, built once and dropped together. A _unit_ is a folder of `kit`, `sims`, `visit` or `player` (and `environment`, as one), seen
through its `index.ts`, `ui.ts` and `world.ts`; its sub-folders are _groups_, part of the unit. A
_realm_ is a Babylon scene a chapter hands the engine (`engine/scene/realm.ts`); a _set_ is the 3D
set of one place (`StreetSet`, `ArcadeSet`); `world.ts` is the only "world" file.
`create*` makes an object, `build*` returns data, `serve*` starts a unit for the game. A
plural file holds the table, the singular the one thing; a file name means one thing across `src/lib`
(`layout.test.ts`), so a clash takes its unit's noun (`arcade-lights.ts`).

## Features

| Doc                                                    | Covers                                     |
| ------------------------------------------------------ | ------------------------------------------ |
| [app](features/app.md)                                 | Ways in, game, machines, messages          |
| [messaging](features/messaging.md)                     | Buses, who sent what, the app bus          |
| [layout](features/layout.md)                           | `src/lib`: layers, groups, where files go  |
| [environment](features/environment.md)                 | Reusable objects: base, compound, complex  |
| [admin](features/admin.md)                             | The admin map: jump anywhere               |
| [architecture-review](features/architecture-review.md) | Quality review evidence, with line links   |
| [shell](features/shell.md)                             | Terminal and virtual file system           |
| [resume](features/resume.md)                           | `/resume` and its two sims                 |
| [hexfield](features/hexfield.md)                       | Honeycomb background and its ripples       |
| [landing](features/landing.md)                         | The chooser page: cards, terminal, leaving |
| [opening](features/opening.md)                         | Break-in to the harbour: the index         |
| [opening-street](features/opening-street.md)           | The street, the first walk, the processes  |
| [opening-chase](features/opening-chase.md)             | The shot, the visor, runs, hurls, the legs |
| [opening-fights](features/opening-fights.md)           | Fights, the alley, the moments             |
| [opening-ride](features/opening-ride.md)               | The ride in on the train                   |
| [opening-later](features/opening-later.md)             | After the chase: crew, push and pull       |
| [opening-fall](features/opening-fall.md)               | Behind the shutter, and the fall           |
| [cinema](features/cinema.md)                           | Moves as sequences; the crew above         |
| [arcade](features/arcade.md)                           | FOUR NINES: lessons, tells, secrets        |
| [city](features/city.md)                               | City realm, wards, journey, places         |
| [city-system](features/city-system.md)                 | The distributed system the city runs       |
| [watcher](features/watcher.md)                         | Watcher, identity, rewards, Blackout       |
| [movement](features/movement.md)                       | Waypoints and the first-person head        |
| [face](features/face.md)                               | Emotions, transmissions, voices            |
| [player](features/player.md)                           | The player: camera, head, feet, arms       |
| [wrist](features/wrist.md)                             | Your arms, the wrist deck and its screen   |
| [visor](features/visor.md)                             | Alerts, glitches and arrows on the visor   |
| [rendering](features/rendering.md)                     | Babylon Lite, realms, lattice, shaders     |
| [instancing](features/instancing.md)                   | One class per thing, a batch to draw them  |
| [sound-and-mood](features/sound-and-mood.md)           | Music, the visit's mood, the world's turn  |
| [storybook](features/storybook.md)                     | Every screen and one 3D part alone, live   |
| [testing](features/testing.md)                         | Unit vs integration tests, CI jobs         |
| [e2e](features/e2e.md)                                 | Playwright: jump specs and the playthrough |

Where each thing is written:

- **A feature's status, spec and what is left:** its file in `plan/` (front matter `status`).
  `PLAN.md` holds the generated board. What the owner must judge is its `## Review`.
- **A decision about how things must look or behave:** `DESIGN.md`.
- **How the code does it:** its doc in `features/`, updated with the code.
- **A state machine's moves:** `machines/`, updated with the code that changes them.

Every doc:

- leads with a diagram where there is a flow or structure to show;
- uses short bullets and tables, no narrative;
- aims under 100 lines (`machines/` may run longer: it is mostly diagrams);
- says each thing once: status in `plan/`, no build diaries.

Plans follow `plan/README.md`'s template instead (Goal, Spec, Tasks, Verify, Review).

Older plans and status reports are in git history.
