---
status: todo
priority: 13
summary: FOUR NINES' words turn darker, toward the chase's horror.
feature: features/arcade.md
---

# FOUR NINES' darker words

## Goal

Owner, 2026-12-10: the arcade's words (all of the lessons, the ticket line, the grant, the lens,
the handover, the refusals) should be **darker, toward the chase's horror.** Kept as is: which
résumé fact is on which ticket, the notices, the menus.

## Spec

- Words live in `visit/arcade/lessons.ts` (six lessons plus QUORUM's vote), `facts.ts` (ticket
  line `FOUR NINES · TICKET #n · <fact>`; facts are read from `content/`, tested), `acts.ts`
  (grant text, `[NINES-PAM] access request #11408`, refusals), `tells.ts`, `hidden.ts`, the
  attendant's hints, and the street's menus (`visit/street/menu.ts`).
- Tone: the machines are patient and the building is listening; the cabinets know you are not
  staff. Dread by understatement (a reading that is slightly wrong, a count that stops short),
  never gore, never a joke that breaks it. The Watcher is **never named** in the arcade (the
  opening names it only at the safehouse).
- **Do not change** what a line teaches (the verb, the concept), the commands, the ticket's fact
  text, or what `hidden.ts` decodes to: tests prove the decodings and that nothing says them
  plainly; rerun them.
- First person throughout; no invented résumé details; no phone, address or email.
- Hints stay readable: a hint line never goes dark enough to hide what to type.

## Tasks

- [ ] List every line the arcade prints (grep `lessons.ts`, `acts.ts`, `floor.ts`, `tells.ts`);
      rewrite each. Keep a line's length within 10% so panels and the 390x780 layout hold.
- [ ] Update tests that match wording only if they assert wording; prefer asserting events.
- [ ] `facts.test.ts` and `hidden.test.ts` still pass unchanged.
- [ ] Playing only the glowing lines still finishes all six lessons (existing test).
- [ ] Update `features/arcade.md` only if mechanics changed (they should not).

## Verify

- `pnpm vitest --run src/lib/visit/arcade`, `pnpm check`.
- A walk through the arcade at 1600x900 and 390x780 to read each screen once.

## Review

Filled in when the work reaches `reviewing`.
