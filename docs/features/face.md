# Faces and incoming calls

[Documents](../README.md)

```mermaid
flowchart LR
  story["story.message + beat"] --> comms[Comms.svelte]
  comms -->|say| tx["CallStack of Call machines<br/>visit/story/script/transmission.ts"]
  tx -->|line, typed, state| comms
  comms --> avatar["Avatar.svelte<br/>them: kit/face"]
  emo["emotionOf(who, text, beat)<br/>visit/story/script/emotions.ts"] --> avatar
  hud["Hud: HudState → Emotion"] --> face["Face.svelte<br/>you: kit/face"]
  tx -->|"onsound"| bus["comms.sounded"] --> sound["directSound: msgIn / msgOut / blip"]
```

## Two kinds of face

|                     | Drawn as                                                                                | Why                         |
| ------------------- | --------------------------------------------------------------------------------------- | --------------------------- |
| **`Face`** (you)    | The scanned wireframe head: mesh, contour, pupils                                       | You are only a scanned link |
| **`Avatar`** (them) | Pixel art on a 64 × 64 grid (`pixels.ts`, `sprites.ts`) on a canvas, 12 frames a second | They are in the world       |

The `accent` of a character is also the colour of the chase way they point down (crosshair, button,
the word in their call): see `opening.md`.

Characters (`characters.ts` colours, `sprites.ts` drawing): VESPER (hood, undercut with a pink
streak, amber visor with a sweeping glint), ORIN (headphones, cyan glasses, blinking light,
stubble), WINSLOW (**top hat**, slicked silver hair, monocle, moustache that moves with his words,
bow tie), overrun WINSLOW (the same in red, eyes burning), the **conductor** (navy uniform, brass
buttons, a peaked cap whose badge is a ring round a dot, its dot now and then out of place), the
arcade attendant and the alarm
(screen-faced robots with a blinking bulb and a grille mouth), and **the Watcher** (`watcher`: a
mass of dark and writhing arms, one great bloodshot eye fixed on you that darts and snaps back,
six smaller eyes turned to you, a grin of too many teeth that opens as it speaks; it never
feels, so it is always `angry`).

- **Always square:** the grid is square, the canvas keeps `aspect-ratio: 1`, and the call's portrait
  box is a fixed square, so no layout stretches it.
- **Not met yet:** while `unmet(who, beat)` (VESPER and ORIN at any beat before `safe`, where VESPER
  introduces herself), the icon is a figure in a hoodie, drawn as Anonymous is: a round hood with
  drawstrings, lit along one edge in their colour, and a big burning question mark where the
  face would be. Embers rise, now and then the picture tears; the name reads `???`.
- **WINSLOW's corruption and death:** `Avatar` takes `corruption` (0 to 1: bands of picture slip,
  red runs across it) and `dying` (0 to 1: pixels drop and sink, then a flat line). The story ties
  them to the beats (`emotions.ts`).

## What it is

- **`Expression`** (machine, nine emotions) and **`LOOKS`** (brows, lids, mouth, pupils): shared.
  Extras per emotion: sweat when afraid, flushed when angry, blush when relieved, one brow up when
  curious, bands of picture slipping sideways when `glitch`.
- **`FaceActor`**: seeded blink, glance and mouth while talking, stepped at the sprite's 12 fps.
- **`CallStack` / `Call`** (machine per call): a stack of up to three calls. A new one rises in at
  the bottom and buzzes (static, rattle, ring); the speaker talks while the line types; the call is
  then **held on a timer** (`holdFor`: at least 3 s, longer for long lines), shown only as a bar
  draining along its foot, in a colour of its own (the call's colour lightened toward white, with a
  dark edge) so it shows over the call's frame; then it swipes away. A leaving call **closes up as
  it swipes** (its slot's height goes to 0 in the same 0.35 s), so the calls below slide up in the
  same motion, never after it. A fourth call sends the oldest away. Only the newest is heard
  typing. Under reduced motion lines show whole at once and the buzz, slide and swipe are off.
- **`Call.svelte`** is one framed call (portrait, name tag, lamp, scanlines, timer); `Comms.svelte`
  stacks them. The drill meter, quick-time bar and run buttons are a separate footer, so they
  stay when the calls go. A tip ending in the story does not end a call: each has its own timer.
- **A box never grows (owner, 2026-12-11):** four lines of words at most, then it scrolls itself
  after the typing (`following`); the stack likewise stops above the prompt, kept at the newest.
  Neither is scrolled by hand. Under reduced motion the words show whole, uncapped.
- **Hud**: your portrait is a `Face`: `secure` calm, `noticed` uneasy, `scanning` alarmed,
  `exposed` afraid, `traced` glitch, `ghost` determined.

## Rules

- Every `BeatId` has an emotion (tested); overrun is always `glitch`, the Watcher always `angry`;
  tips by their text.
- A call never blocks play: its buttons are not in it.
- `comms.sounded` carries only kind and pitch; the face never calls audio.

## Not built

- The recruiter has no portrait; the attendant is a robot.
- Faces glance at random, not at things in the world.
- Ambush lines (`ambush.said`) still print in the terminal, not as calls.

## The Watcher laughs (owner, 2026-12-09)

Every hit (`watcher.acted` `seen` or `scare`) makes the Watcher laugh or remark: `directStory`
calls `Story.taunt(jeer(n))` (`kit/watcher/body/voice.ts`, `JEERS`), a new call from it on the channel,
at most one every 3 s. The crew's tip for a first hit comes first, so the crew and the Watcher
answer each other.

## Calls never change size

The whole line is laid out from the first frame (the untyped rest hidden), the header and timer
have a fixed height, the caret takes no room, and the buzz only moves sideways, so the calls below
never jump as one types or counts down.
