# Code quality

[Documents](README.md) · [`../AGENTS.md`](../AGENTS.md)

Rules for how code is written, across every folder. Each says what to do, and what not to.

## Teardown: `DisposableManager`, like `free` in C (owner, 2026-12-07)

```mermaid
flowchart LR
  made["made: a mesh, a skin, a listener,<br/>a timer, a child part"] -->|"at once"| registered["disposable.add / addSubscriber"]
  registered --> dispose["dispose(): disposable.dispose()"]
```

- **First choice:** `extends Lifecycle` (`core/lifecycle/lifecycle.ts`) and register where made with
  `this.own(new Beam(...))`; `listen` / `handle` do the same for a bus subscription; `dispose` is
  inherited, runs once, in the order registered (`HuntRig`, `PlaceRealm`, `Beam`: every class that holds parts). Standard decorators
  (`@owned`, `@onEvent`) were tried and dropped: Vite 8's transformer leaves them unread.
- **No class or function makes its own `DisposableManager`** (ESLint fails on
  `new DisposableManager(`; only `core/` does). A function that wires things up is a small class
  that extends `Lifecycle` (`PointerWatch`, `WristServer`), and `serve*` returns its `dispose`.
- Services (story, watcher, hub, shader library, …) are built in `app/game/services.ts` and reach a
  class through its props; never `export const x = new X()`, and a class with a token is never
  `new`-ed inside another class (ESLint `no-restricted-syntax`, `eslint.config.js`, for the instance export). What is shared, could be shared or needs
  a mock in a test is injected through `props`, built by the composition root; parts one class builds for itself are made with `new` where used. There is no maker (`make(Class, props)`) passed around.
  Lifetimes, `override` and the roots are in `docs/features/app.md`.
- Register each thing **where it is made**, on the next line: `add(part)` for what has a
  `dispose`, `addSubscriber(() => …)` for a listener, timer, subscription or scene addition,
  `addObserver(obs)` for an observer.
- No hand-written `dispose` that lists parts. No hand-written lists of what to
  undo: a thing made and not registered is a leak, a thing undone by hand is a list to keep in step.
- What is made and let go more than once (a camera attached to a canvas, a run of the sound) is a
  `Lifecycle` of its own per run, disposed when the run ends (`CameraRig.attached`,
  `AudioEngine.session`, `Stage`'s `Session`).
- Things are let go in the order they were registered: register what must go first (a synth)
  before what it needs (its audio context).
- Svelte components clean up by returning from `$effect`, as Svelte means them to.

```ts
// yes
class Beams extends Lifecycle {
    private readonly beam: Beam;
    constructor(props: BeamsProps) {
        super();
        this.beam = this.own(new Beam({ scene: props.scene }));
    }
}

// no
dispose = () => {
    this.beam.dispose();
    this.skin.dispose();
};
```

## A thing with ways to act on it is a class (owner, 2026-12-07)

Linted: `oop/constructor-props`, `oop/no-object-of-functions`, `oop/no-closure-props` (`scripts/eslint-oop.mjs`). The baseline `eslint-suppressions.json` is empty and stays so (`pnpm suppressions:check`); a closure that returns a value is an object passed in (`PromptHelp`, `Draws`, `BrowserService`, `LoadWork`), or data, or a message on a bus.

- Don't write a function that returns an inline object of functions (`return { play, stop, dispose }`):
  write a class with those as methods. A class names the thing, shows its state as fields, can
  hold a `DisposableManager`, and its type is written once.
- Plain data is still an object literal (a pose, a table, a snapshot).
- A table of handlers keyed by a name (a shell's commands) is data, not this.

```ts
// no
export const createSynth = (context: AudioContext) => {
	const level = context.createGain();
	return { play: (note: number) => …, dispose: () => level.disconnect() };
};

// yes
export class Synth extends Lifecycle {
	private readonly level: GainNode;
	constructor(private readonly props: SynthProps) {
		super();
		this.level = props.context.createGain();
		this.ownSubscriber(() => this.level.disconnect());
	}
	play = (note: number) => …;
}
```

- A function may still make and return an instance (`createAvatar` returns a `Traveller`, the
  places' `create…Realm` a `PlaceRealm`): that is a class, configured.
- A read-only live view of data (getters only, the arcade floor's `Notes`) is data.

## A constructor takes one `props` (owner, 2026-12-17)

- A class is built from nothing, or from one `props: <Class>Props` (the type named for the class,
  exported beside it). ESLint fails a constructor with more than one parameter (the name `<Class>Props` is by review).
- Everything the class reaches outside itself comes in through `props`: the browser's storage
  (`core/data/storage.ts` `KeyValueStore`), media queries (`Settings`), fonts, the audio context, a random
  source. Nothing inside a class reads `localStorage`, `document` or `window`; the root builds them
  (`browserStorage('local')`) and a test hands in a `MemoryStore` or a fake.
- Defaults live in one place: `DEFAULTS` and `withDefaults` (`core/lifecycle/props.ts`), or a destructure at
  the top of the constructor. `?` stays only where absence means something (no `storage`: keep nothing).
- What a class reads live from another thing (is the visitor a ghost?) is that thing, or a small
  `readonly` view of it, in `props`: not a `() => boolean` the caller wraps around it.
- A class made by a static `create` (it must load something first) has a public constructor that
  takes the loaded parts in its props, so a test builds one without the load.

## No lint disables (owner, 2026-12-17)

- **One ESLint configuration, the same everywhere** (owner, 2026-12-18): `eslint.config.js` holds a
  set of rules for source (TypeScript and Svelte), one for tests and tooling, nothing per file. Fix
  what a rule finds. A line or block that truly must break one says so where it is, naming the rule
  and the reason: `// eslint-disable-next-line <rule> -- <why>` (or `/* eslint-disable <rule> -- <why> */`
  at the head of a file that is wholly that case). ESLint fails a disable with no reason, one that
  names no rule, and one that hides nothing. `@ts-ignore` and `@ts-nocheck` are banned;
  `@ts-expect-error` needs its reason.
- **A source file is at most 500 lines** (owner, 2026-12-19; `max-lines`, blank lines and comments not
  counted; tests, stories and exhibits are not held to it). A file past it is two: a class that grew
  hands a part of its work to a class beside it, which takes the first as `host` (`app/host/frame-systems.ts`,
  `visit/city/metropolis/build/city-systems.ts`, `visit/street/street-people.ts`), or its parts are built by a
  function (`street-parts.ts`, `city-parts.ts`, `world-build.ts`). Never lift the limit for a file.
- A link out of the site spreads `external(href)` (`kit/link`) on its `<a>`; one to the site's own
  routes uses `resolve()`.

## Name the table: no exposed raw map (owner, 2026-12-17)

- A table on an object is a class that says what it holds: `Registry<T>` (named things, each once,
  in the order added; `add` refuses a duplicate, `get` throws on a miss, `find` may miss), `Tally`
  (a number per name, 0 until set: `add`, `ease`, `decay`), `CellGrid` / `CellGrid3` (cells by whole
  numbers, no string built), `Memo` (made once per key). All in `core/`.
- No `Map<string, X>` outside them (by review; no count guards it now). A table
  that belongs to one concept with rules gets its own class, not a `Registry` a stranger edits.
- Keys are a closed union where the set is closed and its source has the same type (`BeatId`,
  `ChaseWay`, `AppName`); `tableOf` (`core/data/table.ts`) makes a complete table without a cast at a lookup;
  `Record<string, X>` stays where keys arrive as text (what is typed, content ids): see
  [architecture-review](features/architecture-review.md#loose-tables-plan-10).
