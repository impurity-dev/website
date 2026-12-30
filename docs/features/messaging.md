# Messaging: two visit buses, an app bus, and who sent what

[Docs](../README.md) · `core/messaging/`, `app/stage/messages.ts`, `app/game/loading.ts`, `app/admin/AdminMessages.svelte`

```mermaid
flowchart LR
  part["a part"] -->|"messages.as('street')"| view["CommandSender / EventSender"]
  view --> cb["CommandBus / EventBus (visit scope)"]
  cb --> log["MessageLog (app scope)"]
  log --> admin["☰ menu → Messages"]
  world["world, sound, chooser"] -->|"app bus .as('world')"| ab["AppBus (app scope)"]
  ab --> loader["AssetLoader: load.*"]
  ab --> log
```

## Which to use

|          | State params                                                                           | Visit buses                           | App bus                                                                 |
| -------- | -------------------------------------------------------------------------------------- | ------------------------------------- | ----------------------------------------------------------------------- |
| For      | What the next state cannot start without (the gpu answer, the viewport code, an alias) | Facts and instructions within a visit | What outlives a visit, or has no state to carry it: assets, the browser |
| Typed by | The machine's `AppParams`                                                              | `Commands`/`Events`/`Replies`         | `AppCommands`/`AppReplies`                                              |
| Reach    | The next state                                                                         | Anyone with the bus                   | Anyone with the bus                                                     |

## Who sent it

- **Name** `area.verb` / `area.happened`; an area is declared in one `messages.ts` only, in the folder `OWNERS` names (`core/messaging/names.test.ts`).
- **Sender:** `bus.as('<unit>')` gives a `CommandSender`/`EventSender` with the same calls; each message is logged `street → command x {…}`. The bare bus logs `?`. `Messages.as(name)` gives both (`app/stage/messages.ts`); the game hands each part its own view (`game.ts`, `+page.svelte`, `host.ts` for player, walk, frames, arrival, visor, build, warp; a sender's own `as()` renames it), and `game-senders.test.ts` and `host.test.ts` fail a message with no sender.
- **Parts get views, not buses:** `EventChannel`, `CommandChannel`, `Announces` and `Sends` need a `sender`, so the compiler refuses a bare bus; only the game, `Messages` and tests hold one.
- **Who heard it:** `on` / `handle` carry the listener's name (a sender's name, or the class name through `Lifecycle.listen` / `handle`); the log keeps it as `heardBy` and the panel shows `→ who`.
- **Delivery:** a listener that throws is logged and the rest still hear the event; an event sent from a listener waits until the one in flight has reached everyone, then goes in the order sent. Commands are immediate.
- **Traces:** every message is a span in `MessageLog`: an `id`, a `parent` (the message whose delivery or handling sent it), a `trace` (the root's id) and a `depth`, and it ends `ok`, `refused` (a handler said no), `nobody` (no handler, or no listener) or `failed` (a handler or listener threw), with how long it took. The parent is whatever was being delivered or handled when it was sent, across both buses: a visitor's one input, a command, and the events it sets off share one trace. A message sent from outside any delivery (an input, a timer, after an `await`) is a new root. Ids are the page's, not persisted.
- **Log:** `MessageLog` (`core/messaging/message-log.ts`, token `MESSAGE_LOG`, 200 newest). ☰ menu → Messages (admin only) lists the spans, indented by depth with `#id ← #parent`, filters by sender, name, listener, `#id` or `t<root>` (a whole trace), strikes what did not end `ok`, marks `?`.
- **Stack:** `?stack=street.` (admin only) or the panel's stack box keeps `new Error().stack` for messages whose name starts so.

## The app bus

| Command                                                 | Reply                        | Answered by                          |
| ------------------------------------------------------- | ---------------------------- | ------------------------------------ |
| `load.cubes`, `load.scenery`, `load.stone`, `load.face` | the loaded value (`Promise`) | `AssetLoader` (`APP_LOADS` machines) |

- Ask through `APP_MESSAGES` (it makes sure the answerers exist); they register on `APP_BUS`. The world asks `load.*` before it builds.
- **Browser events:** `BrowserService.start()` (called once by `+layout.svelte`; stories call it too) announces `browser.resized`, `browser.hidden`/`shown`, `browser.key`, `browser.pointer` and `browser.loaded` on `browserService.events` (`core/runtime/messages.ts`, area `browser`). `Viewport`, `StageCanvas` and `SoundDirector` listen there; nothing listens to `window` itself. They are not on the message log (a key per row would flood it). `browser.loaded` is heard only by what listens before it comes; `start` says it at once if the page is already in.
- **Bus or DI (owner, 2026-12-30):** what you get _raw from the browser_ (the audio context, the next frame, size, storage, location) is `BrowserService`'s, and a part that needs one is handed the service (DI). The bus is for _event-like_ things: something happened (a load finished, the page resized or went hidden, a key), or someone is asked to do something. Never a command whose answer is a browser object.

## Gotchas

- Commands have one handler (`handle` throws on a second); events any number. A command with no handler returns `false`/`undefined` and logs.
- `CommandChannel`/`EventChannel` (`core/messaging/channels.ts`) are what parts are typed as, so a bus or a sender both fit.
- Not built: events on the app bus; the loader retrying a failed load; a test for the terminal's, the page's and the runner's senders.
