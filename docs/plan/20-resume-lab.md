---
status: todo
priority: 20
summary: Move the résumé lab's two simulations onto the city's engine and delete the old ones.
feature: features/resume.md
---

# The résumé lab on the engine

## Goal

`/resume` has a lab with two simulations (`sims/pipeline`, `sims/platform`) that run on their own,
sharing only `raft.ts`, `random.ts` and `clock.ts` with the engine (`sims/system`). Make both panels
views of the one engine.

## Spec

```mermaid
flowchart LR
  engine["sims/system (city engine)"] --> services["rollout, drain, autoscaler, coordinators as services"]
  services --> pipeline["resume: pipeline panel (view)"]
  services --> platform["resume: platform panel (view)"]
  old["sims/pipeline, sims/platform"] -. deleted .-> x[" "]
```

- Move rollout, drain, autoscaler and the coordinators into the engine as services
  (`sims/system/services/`), keeping their behaviours, seeds and numbers.
- `resume/lab.ts`, `lab-facts.ts`, `pipeline-commands.ts`, `platform-commands.ts` and the two
  `viz` panels read engine state instead of their own sims. Layers: `resume` may import `sims`, never
  `engine` or `visit`; nothing imports `app`; `architecture.test.ts` must pass.
- **`/resume` works without JavaScript and never loads the game.** The lab is an enhancement;
  the printed résumé stays whole.
- The old lab's tests pass, or each has an equivalent against the engine (list the map from old
  test to new in the Review).
- Not in this plan: new lab features.

## Tasks

- [ ] List every old behaviour and test in `sims/pipeline` and `sims/platform` (a table in the
      Review as "was").
- [ ] Add the services to the engine, one at a time, each with its ported tests.
- [ ] Rebuild both panels as views; command files read engine state.
- [ ] Delete `sims/pipeline` and `sims/platform`; update `architecture.test.ts` and its CROSSINGS if
      any imports changed (ask the owner before adding a crossing).
- [ ] Check `/resume` loads no 3D (network trace has no game chunk) and prints.
- [ ] Update `features/resume.md`, `features/city-system.md`, `docs/machines/README.md`.

## Verify

- `pnpm vitest --run src/lib/sims src/lib/resume`, `pnpm check`, `pnpm build` and `/resume` with
  JavaScript off, and a print preview.

## Review

Filled in when the work reaches `reviewing`.
