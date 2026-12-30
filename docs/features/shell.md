# The shell and terminal

[Documents](../README.md) · Log states: [machines/view.md](../machines/view.md)

The terminal is the primary UI, shared by the game, `/resume` and the landing page (whose few commands choose a card: [app](app.md)).

```mermaid
flowchart LR
  line["typed line"] --> mgr["TerminalManager<br/>kit/shell/session.ts"]
  mgr -->|"Confirm pending"| yn["y/N"]
  mgr --> cmds["createCommands<br/>kit/shell/commands/commands.ts"]
  cmds --> fs["content/fs.ts tree"]
  cmds -->|SystemHost| host["shell.viewed, shell.pinged,<br/>processes, drones (sudo ps, sudo kill)"]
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
- A command that takes the visitor elsewhere asks first (`kit/shell/commands/confirm.ts`; one `Confirm`
  shared with the manager). Any answer but `y`/`yes` drops it and runs as a command.
- A new command needs a `man` entry if non-obvious, and a place in the opening's `HARMLESS` or
  `BLOCKED` list.
- While the city's people are processes (`husk`), the opening takes `kill`, `pkill` and `killall`
  itself ([opening-street](opening-street.md)); `sudo ps aux` lists them through `SystemHost.processes`.

## sudo, and what the street teaches (owner, 2026-12-09)

- `sudo.ts` (pure, shared with the opening): `elevate` strips `sudo` and its flags; `denied`,
  `notInSudoers`, `reauth` are the words. `sudo <cmd>` re-runs a command of the shell as root. The commands are in `shell-fs.ts` (it puts them together), `shell-nav.ts` (pwd ls cd cat tree find grep), `shell-proc.ts` (ps pstree top kill pkill killall) and `shell-misc.ts` (sudo man close open history, `man` words in `shell-man.ts`); `ShellContext` (`shell-context.ts`) is what they share.
- `sudo pkill <name>` / `sudo killall <name>` take down every drone or service matching it.
- `ps` shows only your own (`bash`, `glove.sudo`); `sudo ps aux` shows everything. `kill` without
  sudo is `Operation not permitted`. `sudo kill watcher`: not in the sudoers file, and provokes.
- `SystemHost.sudoer`: false in the opening until FOUR NINES grants it. `SystemHost.knows`: `pstree`
  (the noodle stall) and `top` (the espresso bar) are `command not found` until learned. After the
  opening both are always true.
- `top` in the city is the city's own (`app/game/game-commands.ts`); during the opening
  `Terminal.svelte` routes it to the shell's process `top`.

## Offers

- Commands to be had now are lines over the prompt, lit up and glowing, never boxed buttons
  (owner, 2026-12-11). Tap or click runs one (phones have no Tab).
- Tab (`tabOffer` in `offers.ts`) completes the one that fits; if several, as far as they agree,
  then each in turn. Nothing fits: Tab is the shell's. The first is also the faint text.
- An offer takes a speaker's colour and name only when someone points you to it (the chase);
  else plain white. With a `countdown` the first pulses fast over a red draining bar.
- A tap counts as Tab did (the arcade's Tab lesson can be done by touch).

## Look and handling

- `TerminalView.svelte`: log, prompt, history, completion, inline suggestions (`hints.ts`), and
  top-bar `meta` facts, most important first (narrow screens keep one). The last is the fps
  (`fps.ts`).
- **The prompt is never hidden**; only the log folds (header, `` ` ``, `Esc`). It starts folded.
- `log-view.ts`: short answers and errors peek and fade; long ones open (at most 28% of the
  screen, 35% on phones). Acting in the world clears a peek. The visitor's choice wins.
- The dock publishes `--dock-height` so floating things sit above it.
- Themes: `themes.ts` (`theme`). The résumé's terminal has two sizes.
