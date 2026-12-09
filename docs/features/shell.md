# The shell and terminal

[Documents](../README.md) · Log states: [machines/view.md](../machines/view.md)

The terminal is the primary UI, shared by the game and `/resume`.

```mermaid
flowchart LR
  line["typed line"] --> mgr["TerminalManager<br/>kit/shell/terminal.ts"]
  mgr -->|"Confirm pending"| yn["y/N"]
  mgr --> cmds["createCommands<br/>kit/shell/commands.ts"]
  cmds --> fs["content/fs.ts tree"]
  cmds -->|SystemHost| host["shell.viewed, shell.pinged,<br/>processes, drones (ps, kill)"]
  cmds -->|navigate| world["world.travel"]
```

## The file system

- A plain Linux tree (`/bin /dev /etc /home /mnt /tmp /usr /var`).
- The résumé is in `/home/tyler`, a directory per section (`OWNER_HOME`, `sectionPath`).
- The visitor's home is `/home/<alias>`, which `~` means (`setUser`); `~tyler` works.
- `realmOf` maps a path to its section; anything else is the hub.
- `state.cwd` is the place, `state.dir` the directory. `cd` navigates only if the place changes.
- Full paths only: there is no bare `cd skills` from anywhere.
- During the opening `/home/tyler` is `Permission denied` (`SystemHost.denied`; owner,
  2026-12-05).

## Rules

- Never put résumé words in a command; read the file system.
- Exploring is never required: arrival text says what is there, `cat */highlights.log` reads it
  all, labels are clickable.
- Hidden files hold only the crew's game notes (tested), never claims about the owner.
- A command that takes the visitor elsewhere asks first (`kit/shell/confirm.ts`; one `Confirm`
  shared with the manager). Any answer but `y`/`yes` drops it and runs as a command.
- A new command needs a `man` entry if non-obvious, and a place in the opening's `HARMLESS` or
  `BLOCKED` list.
- While the city's people are processes (`husk`), the opening takes `kill` and `killall` itself
  ([opening](opening.md)); `ps` lists them through `SystemHost.processes`.

## Look and handling

- `TerminalView.svelte`: log, prompt, history, completion, inline suggestions (`hints.ts`), and
  top-bar `meta` facts, most important first (narrow screens keep one). The last is the fps
  (`fps.ts`).
- **The prompt is never hidden**; only the log folds (header, `` ` ``, `Esc`). It starts folded.
- `log-view.ts`: short answers and errors peek and fade; long ones open (at most 28% of the
  screen, 35% on phones). Acting in the world clears a peek. The visitor's choice wins.
- The dock publishes `--dock-height` so floating things sit above it.
- Themes: `themes.ts` (`theme`). The résumé's terminal has two sizes.
