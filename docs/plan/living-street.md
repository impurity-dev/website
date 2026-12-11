---
status: done
summary: A longer, darker, living street: people, dogs, ads that watch you, a scary alley.
feature: features/opening.md
---

# A bigger, living street

## Goal

Owner, 2026-12-08, with answers 2026-12-10 and 2026-12-11: a longer street (which also lengthens the
chase), darker, with better-made people, more ads that look at you, and a scarier dark alley.

## Spec

- `visit/street/` (`layout.ts`, `alive.ts`, `people.ts`, `crowd.ts`, `folk.ts`, `critters.ts`,
  `ads.ts`, `neon.ts`, `lights.ts`, `alleys.ts`, `alley.ts`, `train.ts`, `traffic.ts`). Length now
  300 (was 150, 210); width 31.5; four side alleys, two walkable (`cd alley`, `cd backalley`).
- People are jointed and simulated, no clipping, no snapping turns; some with dogs; loose dogs, two
  robot dogs. Trains every 14 to 22 s; hover cars, drones, birds, a bike, cats, paper, steam.
- Ads: more of them, some with people talking; once the street stares they all look at you.
- The dark alley: no light, bigger eyes that open more, a sound as you pass, more arms out of it in
  the chase.

## Tasks

- [x] Longer (150 to 210 to 300); more people and ads; the quarter behind moved out with it.
- [x] Better people: faces, outfits, gestures; jointed and simulated.
- [x] Darker, lit by its own moving lamps; the dark alley scarier.
- [x] More ads that look at you; trains every 14 to 22 s.
- [x] Captures at both sizes.

## Verify

- `pnpm vitest --run src/lib/visit/street`, `pnpm check`.

## Review

- **Changed:** the street is 300 long and dark, full of moving people and screens that watch you;
  the dark alley stares.
- **Look at:** the whole street, the alley's eyes, an ad when the horror starts.
- Open: the board said "a longer street left"; no target length is recorded. 300 stands unless the
  owner names one.
- [x] Sign-off: accepted "fine for now" by the owner 2026-12-11.
