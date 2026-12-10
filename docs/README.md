# Documents

| File                             | What it is for                                         |
| -------------------------------- | ------------------------------------------------------ |
| [PLAN.md](PLAN.md)               | **Start here.** The rules, where we are, what is next. |
| [plan/](plan/)                   | One file for each goal: what is built, what is left.   |
| [DESIGN.md](DESIGN.md)           | The design that binds whatever is built.               |
| [CODEQUALITY.md](CODEQUALITY.md) | How code is written: teardown, classes.                |
| [features/](features/)           | One doc for each feature: how it works, with diagrams. |
| [TUTORIAL.md](TUTORIAL.md)       | The spec of the opening (plan item 1).                 |
| [machines/](machines/README.md)  | The state machines and their moves, drawn in Mermaid.  |
| [`../AGENTS.md`](../AGENTS.md)   | Commands, layout and the rules across features.        |

## Features

| Doc                                          | Covers                                    |
| -------------------------------------------- | ----------------------------------------- |
| [app](features/app.md)                       | Ways in, director, machines, messages     |
| [admin](features/admin.md)                   | The admin map: jump anywhere              |
| [shell](features/shell.md)                   | Terminal and virtual file system          |
| [resume](features/resume.md)                 | `/resume` and its two sims                |
| [hexfield](features/hexfield.md)             | Honeycomb background and its ripples      |
| [opening](features/opening.md)               | Break-in to the harbour                   |
| [arcade](features/arcade.md)                 | FOUR NINES: lessons, tells, secrets       |
| [city](features/city.md)                     | City realm, wards, journey, places        |
| [city-system](features/city-system.md)       | The distributed system the city runs      |
| [watcher](features/watcher.md)               | Watcher, identity, rewards, Blackout      |
| [movement](features/movement.md)             | Waypoints and the first-person head       |
| [face](features/face.md)                     | Emotions, transmissions, voices           |
| [wrist](features/wrist.md)                   | Your arms, the wrist deck and its screen  |
| [rendering](features/rendering.md)           | Babylon Lite, realms, lattice, shaders    |
| [sound-and-mood](features/sound-and-mood.md) | Music, the visit's mood, the world's turn |

Where each thing is written:

- **A goal's status and what is left of it:** its file in `plan/`. `PLAN.md` holds one line and what is next.
  Tasks are checkboxes, open ones first. What the owner must judge is listed only in
  `plan/owner-queue.md`.
- **A decision about how things must look or behave:** `DESIGN.md`.
- **How the code does it:** its doc in `features/`, updated with the code.
- **A state machine's moves:** `machines/`, updated with the code that changes them.

Every doc:

- leads with a diagram where there is a flow or structure to show;
- uses short bullets and tables, no narrative;
- aims under 100 lines (`machines/` may run longer: it is mostly diagrams);
- says each thing once: status in `plan/`, no build diaries.

Older plans and status reports are in git history.
