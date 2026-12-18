# Code quality

[Documents](README.md) · [`../AGENTS.md`](../AGENTS.md)

Rules for how code is written, across every folder. Each says what to do, and what not to.

## Teardown: `DisposableManager`, like `free` in C (owner, 2026-12-07)

```mermaid
flowchart LR
  made["made: a mesh, a skin, a listener,<br/>a timer, a child part"] -->|"at once"| registered["disposable.add / addSubscriber"]
  registered --> dispose["dispose(): disposable.dispose()"]
```

- Anything that holds something to let go of has
  `private readonly disposable = new DisposableManager()` (`engine/shared/disposable.ts`).
- Register each thing **where it is made**, on the next line: `add(part)` for what has a
  `dispose`, `addSubscriber(() => …)` for a listener, timer, subscription or scene addition,
  `addObserver(obs)` for an observer.
- `dispose = () => this.disposable.dispose();` and nothing else. No hand-written lists of what to
  undo: a thing made and not registered is a leak, a thing undone by hand is a list to keep in step.
- What is made and let go more than once (a camera attached to a canvas, a run of the sound) holds a
  manager per run and disposes it when the run ends (`CameraController.attached`,
  `SoundEngine.session`).
- A function that wires things up builds a manager and returns its `dispose`.
- Things are let go in the order they were registered: register what must go first (a synth)
  before what it needs (its audio context).
- Svelte components clean up by returning from `$effect`, as Svelte means them to.

```ts
// yes
class Beams {
	private readonly disposable = new DisposableManager();
	private readonly beam: Beam;
	constructor(props: BeamsProps) {
		this.beam = new Beam({ scene: props.scene });
		this.disposable.add(this.beam);
	}
	dispose = () => this.disposable.dispose();
}

// no
dispose = () => {
	this.beam.dispose();
	this.skin.dispose();
};
```

## A thing with ways to act on it is a class (owner, 2026-12-07)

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
export class Synth {
	private readonly disposable = new DisposableManager();
	private readonly level: GainNode;
	constructor(private readonly props: SynthProps) {
		this.level = props.context.createGain();
		this.disposable.addSubscriber(() => this.level.disconnect());
	}
	play = (note: number) => …;
	dispose = () => this.disposable.dispose();
}
```

- A function may still make and return an instance (`createAvatar` returns a `Traveller`, the
  places' `create…Realm` a `PlaceRealm`): that is a class, configured.
- A read-only live view of data (getters only, the arcade floor's `Notes`) is data.

## A constructor takes one `props` (owner, 2026-12-17)

- A class is built from nothing, or from one `props: <Class>Props` (the type named for the class,
  exported beside it). `architecture.test.ts` fails any other constructor.
- Everything the class reaches outside itself comes in through `props`: the browser's storage
  (`core/storage.ts` `KeyValueStore`), media queries (`Settings`), fonts, the audio context, a random
  source. Nothing inside a class reads `localStorage`, `document` or `window`; the root builds them
  (`browserStorage('local')`) and a test hands in a `MemoryStore` or a fake.
- Defaults live in one place: `DEFAULTS` and `withDefaults` (`core/props.ts`), or a destructure at
  the top of the constructor. `?` stays only where absence means something (no `storage`: keep nothing).
- What a class reads live from another thing (is the visitor a ghost?) is that thing, or a small
  `readonly` view of it, in `props`: not a `() => boolean` the caller wraps around it.
- A class made by a static `create` (it must load something first) has a public constructor that
  takes the loaded parts in its props, so a test builds one without the load.

## No lint disables (owner, 2026-12-17)

- No `eslint-disable`, `@ts-ignore`, `@ts-expect-error` or `@ts-nocheck`: fix what the rule found.
  `architecture.test.ts` fails one in `src/`, and ESLint reports one that hides nothing.
- A link out of the site spreads `external(href)` (`kit/link`) on its `<a>`; one to the site's own
  routes uses `resolve()`.
