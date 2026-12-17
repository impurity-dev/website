# Plans

[Board](../PLAN.md) · One file per feature, named by what it is (`11-visor.md`). It is **executable**:
someone who has never seen the project can build it from the file, then prove it with its
`Verify`, then hand the owner its `Review`.

```mermaid
flowchart LR
  todo["todo<br/>spec + tasks written"] -->|"work starts"| inprogress["inprogress<br/>tasks ticked as done"]
  inprogress -->|"all ticked, Verify passes,<br/>Review written"| reviewing["reviewing<br/>owner reads Review"]
  reviewing -->|"owner is happy"| done["done"]
  reviewing -->|"owner asks for changes"| inprogress
```

## Rules

- **Every plan has a number.** `priority:` in the front matter holds it and the file is named by
  it: `NN-slug.md` (`06-city-signs.md`). `pnpm plans` renames the files and mends the links to
  them; a plan file with no number fails `pnpm plans:check` and `pnpm test`. `needs:` names the
  slug, no number; a need with no file is met.
- **Open plans: the queue.** 1 is next; no two open plans share a number; never ahead of a plan it
  `needs`. The board's **Queue** lists them in that order: what is next is the lowest number not
  blocked. Insert a plan by renumbering the open ones, then run `pnpm plans`; the owner sets the
  order. A new plan takes the next free number.
- **Finished plans are deleted** (owner, 2026-12-15): no `done/` folder. What outlives a plan goes
  in its `features/` doc, as details only.
- The state is `status:` in the front matter. After changing it run `pnpm plans`
  (rewrites the board in `PLAN.md`); `pnpm plans:check` and `pnpm test` fail on a broken file or a
  stale board.
- `todo` means the file is ready to implement, not that it is a wish: if the Spec cannot be
  followed, fix the Spec first.
- Moving to `reviewing` needs every task ticked, the Verify run, and the Review written. Moving to
  `done` needs the owner's word; no checkbox records it.
- **Never drop, swap or postpone a plan without asking the owner.** A change the owner asks for
  adds tasks and sets the status back to `inprogress`; it does not make a new file.
- The Review is a quick read: what changed in words a non-engineer reads, what to look at,
  and where. It does not retell the build.
- A plan may run to 500 lines (owner, 2026-12-17); say what the work needs, no more. How a built thing works belongs in `docs/features/`, updated in the same
  change; the plan links to it.

## The template

```markdown
---
status: todo
priority: 12 # where it sits in the queue
summary: One line for the board.
needs: [other-slug] # optional: plans that must be done first
feature: features/city.md # optional: the doc that explains it once built
---

# Title

## Goal

Why, in two or three sentences, with the owner's words and date where they gave them.

## Spec

Technical: files and the types or constants to add or change, the numbers, the rules, what must
never happen. A Mermaid diagram if there is a flow. Say what is not built.

## Tasks

- [ ] One step, naming the files it touches and the test that proves it.

## Verify

Commands (`pnpm vitest --run <path>`, `pnpm check`), captures (sizes, how), and by-ear or by-eye
checks only the owner can make.

## Review

- **Changed:** what is different for the visitor.
- **Look at:** where to see it, and how.
```

`Review` stays empty while the plan is `todo` or `inprogress`; reviewing and done plans need it.
