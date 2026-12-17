---
status: inprogress
priority: 7
summary: Every constructor takes one `private readonly props: ClassProps`; ambient reads come in through services.
feature: features/architecture-review.md
---

# Constructor props

## Goal

Owner, 2026-12-17: every constructor's input is one type named `<Class>Props`, held as
`private readonly props`. Anything read from the environment (reduced motion, pointer, storage)
comes in through a service passed in (`core/settings.ts` `Settings`), never an imported reader or a
`() => boolean` closure prop. Already done for `Settings`, `Departure`, `Arrival`, `Head`, `Walker`,
`Watcher`, `StreetSet`, `ArcadeSet`, `CityRealm`, `SafehouseRealm`, `EntryController`, `Controller`.

## Spec

- `export type XProps = {...}` beside class `X`; `constructor(private readonly props: XProps)`; read
  `this.props.field`. Optional fields get their default where they are read or in one destructure.
- Defaults: one `const DEFAULTS = {...} satisfies Partial<XProps>` per class, merged with
  `withDefaults(props, DEFAULTS)` (`core/props.ts`); `private readonly props: Resolved<XProps, typeof
DEFAULTS>`. `?` stays only where absent means something (`storage`, `onLap`). Done for `Arrival`,
  `Ambushes`, `EntryController`, `Watcher`, `Settings`, `CityRealm`, `SafehouseRealm`.
- Several positional inputs become fields of the one `XProps`. A static `create` takes `XProps` too.
- A callback that only reads a value becomes that value's owner (an object with the property), not a
  `() => T` field. Event callbacks (`onLap`) stay functions.
- Converted (2026-12-17): every constructor that took anything now takes `props: <Class>Props`, or
  nothing (109 classes across `engine`, `kit`, `sims`, `visit`, `app`, `core`, `resume`, `content`).
  A class with a static `create` has a public constructor taking the loaded parts (`StreetSetProps.cubes`,
  `CityRealmProps.stone`), so a test builds one without the load.
- Storage and fonts: `core/storage.ts` (`KeyValueStore`, `browserStorage`, `MemoryStore`);
  `SoundEngine`, `Collection` and `Watcher` take `storage`, `NeonSigns` takes `loadFace`, `Arrival` takes
  `fontsReady`. The roots (`sound`, `collection`, `watcher`) pass the browser's.
- Read-closures turned into owners: `Hub` and `Ambushes` take `watcher` (a `ghost`/`sheltered` view).
  Still `() => T` fields, for a later pass: `Experience.scanning`, `Agent.slow`, `Serving`
  (`fleet`, `edge`, `loss`), `Fight`'s world, `TravelHost`, `Walker`, `Head.dragging`, `shell-fs`.
- Not built: no change to behaviour.

## Tasks

- [x] Convert the classes above, folder by folder (`engine`, `kit`, `visit`, `sims`, `app`).
- [x] Storage and fonts behind a service passed in; tests hand in a fake.
- [x] `architecture.test.ts` (or a lint rule) fails a constructor whose parameter is not `XProps`.
- [ ] Turn the remaining `() => T` read-closures listed above into owners (a later pass; not blocking).

## Verify

- `pnpm vitest --run <folder>` per folder, `pnpm check`, `pnpm verify` once at the end.

## Review

Every class is now built from nothing or one `<Class>Props`, and `architecture.test.ts` enforces it. The
browser's storage and fonts are handed in, so tests use `MemoryStore` or a fake. Look at
`src/lib/architecture.test.ts` (the `constructors` block), `src/lib/core/storage.ts`, and
`docs/CODEQUALITY.md` (last section). Verified 2026-12-17: format, lint, check, plans, 2,698 unit
tests and 33 e2e pass. `scenery.integration.test.ts` times out (10 s) when all integration tests run in
parallel, on the unchanged code too; it passes alone. Left open (unticked task): the remaining `() => T`
read-closures.
