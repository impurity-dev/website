# The opening: after, push and pull

[Documents](../README.md) · [The opening](opening.md) · Beats: [machines/opening.md](../machines/opening.md)

```mermaid
flowchart LR
  told["told beats"] --> crew["crew (VESPER, ORIN) advise"] --> way["a way is pointed down"] --> run["you run"] --> clear["advice clears"]
```

## After (`visit/later/`)

**Kept as it was until redone.** The crew (VESPER, ORIN) rescue you to THE LEAK (not a `cd`
destination), drill you on evading the Watcher (practice costs nothing), then `valgrind` finds
you and you run the causeway (`shore.ts`) to the harbour. Outside the city you only ever stand
and walk on ground. The `round` drill's meter is in `Comms.svelte`, on `kit/stealth`'s sweep.

### Told beats drawn (`later/told.ts`, pure)

```mermaid
flowchart LR
  round["safehouse round"] -->|"story.beat"| sweep["searchlight sweep, 6 s"]
  drone["safehouse drone"] -->|"story.beat"| dive["drone dive, 3.5 s"]
  quick["flee quick opens"] -->|"opening.threatened"| causeway["wave / drones / beam, 4 s"]
```

- Each plays once as its beat (or quick-time event) begins, from phase 0 to 1, and is gone by its
  end; any other beat, a skip or `setActive(false)` clears it. Reduced motion holds one still frame.
- Safehouse: one `Beam` (`SafehouseRealm.lampTold`). Causeway: `CityRealm.threatened` draws the
  wave and drone bodies in the `city-told` skin and the drone lamps and the eye's beam as `Beam`s,
  placed from the eye (`seenFrom`) toward the harbour.
- The story emits the `threatened` fact when a quick-time event opens (any attack; realms draw
  those they know: `wave`, `drones`, `beam`).

## Push and pull (owner, 2026-12-09)

- A beat may carry `counter`s: other voices that cut in `at` seconds after it starts (the `Story`
  sets each as a new message; `Comms` queues it).
- In the run (`stir`, `chase1`-`5`, `cliff`, `fall`) VESPER and ORIN, shown as unmet (`???`, a hooded
  shape with a burning "?"), tell you the way, and the Watcher counters each time. They are
  `unmet` until `safe`, where VESPER introduces herself.

```mermaid
flowchart LR
  beat["Beat.way / Counter.way"] --> advice["Story.advice: way → speakers"]
  advice -->|"offered { tones }"| cross["Visor crosshair --tone"]
  advice --> btn["offer over the prompt, with who"]
  advice --> word["Call: way word underlined"]
  run["cd <way>"] -->|"Watcher advised it"| lure["strike(true)"]
  run -->|"Beat.replies[way]"| reply["the other voice answers"]
```

- **Colour = who points down it** (`designOf(who).accent`): VESPER amber, ORIN cyan, the Watcher
  red; two voices on one way split the ring. No one pointing: the old red.
- **The Watcher's way is a lure**: a real way of the leg that the crew did not name. Taking it is
  the strike (jolt, signal lost, thrown on): it costs, never locks.
- **chase3 is the split**: VESPER names `shotengai`, ORIN `arches`. Both run; the one you did not
  follow answers in a line (`Beat.replies`).
- `advice` clears when you run. Pointing down a way is only data: `Beat.way`, `Counter.way`.
