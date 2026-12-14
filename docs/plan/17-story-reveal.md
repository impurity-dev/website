---
status: todo
priority: 17
summary: The ending: the Watcher is Tyler, who hands the recruiter his résumé.
needs: [blackout]
feature: features/watcher.md
---

# The story's end

## Goal

Owner, 2026-12-05. The big bad is the Watcher in the Rain: Lovecraftian, vast and old, never fully
seen. The anonymous intruder is the recruiter. Once it is defeated, **it is the owner, Tyler,
behind the curtain all along**; he realises the intruder only wanted to hire him, the music turns
happy-go-lucky, and he steps out and hands the recruiter his résumé.

## Spec

- Runs at the end of the Blackout's last wave ([blackout](blackout.md)); first person: the visitor
  sees it, not a cutscene they cannot leave. `skip` and `/resume` always work.
- Beats, one state each in a `core/machine.ts` machine in `visit/blackout/` (`reveal.ts`):
  `defeated → curtain → recognition → music-turn → handover → résumé`. Transitions by bus events;
  the director starts it, nothing else.
- Words: first person, in the owner's voice; the career facts come only from `src/lib/content/`
  (never invent; never add a phone number, address or email). The handover opens `/resume`'s
  content (the same JSON), either in the terminal as the `cat` of the résumé or the plain page.
- Music: the end's own track (`sound-pass`, last row): from collapse to happy-go-lucky, major key,
  a lively tempo; sound is the owner's to judge.
- Redraw of how the Watcher is shown: the eye is drawn as before; **no goal assigned** (owner,
  2026-12-05). Do not build it unasked.
- The opening never names the Watcher before the safehouse; keep that.

## Tasks

- [ ] The reveal machine and its diagram in `docs/machines/watcher-and-fight.md`; a test for every move.
- [ ] The lines (owner reads them before they ship) and the handover in the terminal.
- [ ] The music turn wired through the mood machine; a test that mood changes on `music-turn`.
- [ ] `features/watcher.md` updated; the end appears in `docs/TUTORIAL.md` only if it touches the opening.

## Verify

- `pnpm vitest --run src/lib/visit/blackout`, `pnpm check`; a full run to the end in the browser at
  both sizes. The owner reads the lines and listens.

## Review

Filled in when the work reaches `reviewing`.
