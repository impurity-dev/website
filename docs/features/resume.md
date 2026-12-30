# The résumé page and its lab

[Documents](../README.md) · The engine: [city-system](city-system.md)

```mermaid
flowchart TD
  content["content/*.json"] --> page["ResumePage.svelte (/resume)"]
  content --> game["the game's realms"]
  page --> term["ResumeTerminal + resume-commands.ts"]
  page --> lab["lab.ts (one city, two views)"]
  lab --> session["resume/viz LabSession"]
  session --> city["sims/system City"]
  lab --> pipe["PipelineView"]
  lab --> plat["PlatformView"]
  pipe --> session
  plat --> session
  term -->|"drives, brings forward"| lab
```

## The page

- Prerendered, shareable, printable. Works in any browser and without JavaScript, so it never
  imports Babylon or `#lib/app`. Check the printout after layout changes.
- A hacker's dossier: monospace, square 1px borders, each block headed by the command that would
  print it. No gradients, glass or pill chips.
- Lead with distributed systems. `distributed.json` claims must trace to the jobs.
- `cd`/`cat` scroll to `data-path` elements (`navigate.ts`): mark every new block.
- Content rules: [`content/README.md`](../../src/lib/content/README.md).

## The lab (`resume/viz/`, `lab.ts`)

One `City` ([city-system](city-system.md)) runs under `/resume`; **two views** read it, so a fault
made in one is seen in the other. Nothing here has rules of its own: it asks the engine.

| File                                     | Holds                                                                                                                                                                                                           |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `session.ts`                             | `LabSession`: the city, warm-up, play/repair, incidents, messages being drawn                                                                                                                                   |
| `facts.ts`                               | Reading: machine facts, write journeys, the SLO, blast radius                                                                                                                                                   |
| `layout.ts`, `draw.ts`                   | Where each machine sits, and one frame of each view                                                                                                                                                             |
| `PipelineView`, `PlatformView`           | The panels (`viz/ui`); `GraphView` is the services' dependency picture; `PipelineView` is cut into `PipelineStage`, `-Controls`, `-Readout` and `-How`, reading one `readPipeline` object (`pipeline-state.ts`) |
| `runner.ts`, `wires.ts`, `chart.ts`      | Real-time pacing; a wire is defined once and carries its traffic                                                                                                                                                |
| `resume/rules/lab.ts`                    | Which view is in front; merges the two command sets by name                                                                                                                                                     |
| `resume/{pipeline,platform}-commands.ts` | The shell's verbs for each view; `lab-facts.ts` feeds the top bar                                                                                                                                               |

- **Pipeline view**: ledger, log, consumers, graph and search stores, the copy in the west. A
  write's **journey** (`env.journeys`) gives the SLO (visible in the graph within 1.5 s, 99%), the
  percentiles and the trace. Dials: loss, duplicates, latency, bridge latency, poison, rate.
  Switches: cut the bridge, safeguards off (`idempotency`, `ordering`), fix + replay, rebuild.
- **Platform view**: three control machines, the edge, six workers running `web`, `api`, `jobs`.
  Scale, deploy (good or broken), roll back, cordon, drain, hang an instance, cut a machine off.
- Scenarios live in the engine (`sims/system/scenarios.ts`), each tagged for its view; a scenario
  starts from a mended city (`LabSession.play`), and `repair` also rolls back a bad release,
  uncordons, mends the bridge and rebuilds stores damaged with a safeguard off.
- Capacity is the engine's: about 20 requests a second is healthy. The panel reads alerts
  (`city.alerts`), never a dial; don't hide them.
- **Never name the product the platform view is modelled on**, its tools or `etcd` in UI or output
  (tested in `platform-commands.test.ts`).
- Correctness is the point. After changing a rule, plant the bug (drop the fence, forget the vote,
  turn a safeguard off) and confirm a test goes red (Stryker mutates these rules in CI, `scripts/stryker.config.mjs`).

**Not built:** a graph of what the services _say_ about themselves (the dependency picture is the
topology's `LINKS` and live health); the old lab's per-region alert counts.

## Theme

- `ResumePage` is the frame (the theme, the hex field, the lab's state); each part of the page is a component in `ui/sections/` (`ui/lab/` holds `-Lab`, `ResumeTerminal` and its `ResumeHelp`; `ResumeNav` stays beside the page) (`ResumeNav`, `-Hero`, `-Lab`, `-Distributed`, `-Expertise`, `-Experience`, `-Projects`, `-Skills`, `-Credentials`, `-Contact`) and the whole look is `resume.css`, every rule under `.resume` (element rules skip `.sim-panel`, which has its own). It still renders without JavaScript.
- The terminal's theme colours the whole page: `ResumePage` owns it (`loadTheme`), binds it into
  `ResumeTerminal`, and sets `--bg`, `--text`, `--strong`, `--green` from `pagePalette(theme)`
  (`kit/shell/themes/palette.ts`); panel, line and dim colours are mixed from those in CSS. Print stays
  black on white.
- **Nexus is the default** (`DEFAULT_THEME`), here and in the game; it has no accent of its own, so
  the page takes the résumé green. A saved choice wins over the default.
