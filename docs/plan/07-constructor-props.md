---
status: todo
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
- Still to convert (about 80, found by scanning `constructor(`): `engine/` (`Stage`, `RenderingManager`,
  `Doorway`, `Wormhole`, `VoxelManager`, `FigureSwarm`, effects, cameras, `ViewBody`, `FramePerf`,
  `ShaderManager`), `kit/` (`Traveller`, `Puzzle`, `FaceLife`, `Sweep`, watcher parts), `visit/`
  (`AmbushDirector`, `Ambush`, city realm parts, arcade, street, `Intrusion`, `Blackout`), `sims/`
  (all services, `Cluster` (was `World`), `City`, `LabSession`), `app/world` (`Traveller`, `Overlays`), `Machine`.
- Still reading the environment directly: `localStorage` (themes, sound), `sessionStorage`
  (`kit/watcher/store.ts`), `document.fonts`; move behind `Settings` or a storage service.
- Not built: no change to behaviour.

## Tasks

- [ ] Convert the classes above, folder by folder (`engine`, `kit`, `visit`, `sims`, `app`).
- [ ] Storage and fonts behind a service passed in; tests hand in a fake.
- [ ] `architecture.test.ts` (or a lint rule) fails a constructor whose parameter is not `XProps`.

## Verify

- `pnpm vitest --run <folder>` per folder, `pnpm check`, `pnpm verify` once at the end.

## Review

Filled in when the work reaches `reviewing`.
