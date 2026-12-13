# Plans

[Board](../PLAN.md) · One file per feature, named by what it is (`visor.md`). It is **executable**:
someone who has never seen the project can build it from the file, then prove it with its
`Verify`, then hand the owner its `Review`.

```mermaid
flowchart LR
  todo["todo<br/>spec + tasks written"] -->|"work starts"| inprogress["inprogress<br/>tasks ticked as done"]
  inprogress -->|"all ticked, Verify passes,<br/>Review written"| reviewing["reviewing<br/>owner reads Review"]
  reviewing -->|"owner signs off"| done["done"]
  reviewing -->|"owner asks for changes"| inprogress
```

## Rules

- Every plan not yet done has a `priority:` (1 is next; no two share a number; never ahead of a plan
  it `needs`). The board's **Queue** lists them in that order: what is next is the lowest number
  not blocked. Insert a plan by renumbering, then run `pnpm plans`; the owner sets the order.
- An open plan's file is `NN-slug.md` (`03-ward-views.md`), NN its priority; `pnpm plans` renames
  the files and the links to them. `needs:` names the slug without the number. Done plans lose it.
- The state is `status:` in the front matter. After changing it run `pnpm plans`
  (rewrites the board in `PLAN.md`); `pnpm plans:check` and `pnpm test` fail on a broken file or a
  stale board.
- `todo` means the file is ready to implement, not that it is a wish: if the Spec cannot be
  followed, fix the Spec first.
- Moving to `reviewing` needs every task ticked, the Verify run, and the Review written. Moving to
  `done` needs the owner's word, recorded as `- [x] Sign-off`.
- **Never drop, swap or postpone a plan without asking the owner.** A change the owner asks for
  adds tasks and sets the status back to `inprogress`; it does not make a new file.
- The Review is for a quick sign-off: what changed in words a non-engineer reads, what to look at,
  and where. It does not retell the build.
- Aim under 100 lines. How a built thing works belongs in `docs/features/`, updated in the same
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
- [ ] Sign-off: the owner accepts, or says what to change.
```

`Review` stays empty while the plan is `todo` or `inprogress`; reviewing and done plans need it.
