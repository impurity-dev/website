# Your arms and the wrist deck

[Documents](../README.md) · Design: [first person](../DESIGN.md#first-person-played-by-typing) ·
States: [machines/view.md](../machines/view.md#wrist-the-deck-on-your-arm-kitwristdeckts)

```mermaid
flowchart LR
  typed["lookat / lookaway, Esc, click"] -->|"wrist.look, wrist.away"| deck["WristDeck<br/>kit/wrist"]
  story["channel messages"] -->|hear| deck
  deck -->|wrist.changed| arms["ViewArms<br/>engine/viewmodel"]
  arms -->|"a CSS matrix3d per frame"| screen["WristScreen (HTML)"]
  deck --> screen
```

## Files

| File                         | Holds                                                    |
| ---------------------------- | -------------------------------------------------------- |
| `engine/viewmodel/model.ts`  | The voxels of each arm and the deck (`DETAIL`, `SCREEN`) |
| `engine/viewmodel/pose.ts`   | Rest, swing, breath, trail, held up; screen to page      |
| `engine/viewmodel/arms.ts`   | The two meshes, and the walk worked out per frame        |
| `engine/shaders/wgsl/arms.*` | View-space placement and their own light                 |
| `kit/wrist/`                 | The deck's machine, messages and screen                  |
| `kit/menu/`                  | The menu's items, shared with the `☰ menu` button       |

## Rules

- The screen is real HTML laid onto the glass (`DECK_SIZE` in `entry.ts` and the CSS must agree),
  so its text stays sharp and its controls work.
- Lowered, it shows who spoke last; a click or `lookat` brings it up. `lookat menu` opens the menu.
- The `☰ menu` button and the crew channel at the top left stay: the deck repeats them.
- The swing comes from distance walked on foot (`Walker.walked` + `avatar.walked`), so a ride, a
  jump or being put somewhere swings nothing.
- Hidden on trips, the warp in and the arrival cinematic. With no 3D world, `lookat` shows the
  screen as a panel.
- Less motion: no swing, breath or trail, and the deck is simply there.

## Gotchas

- The arms are drawn in view space into the nearest sliver of a **reversed** depth buffer
  (1 is nearest), so no wall cuts them.
- The left arm is the right mirrored in its data, never in its matrix (that would flip the faces).
- They sit low: an open log covers them, and opening it moves nothing.

## Not built

- The hands don't act out commands (reach, type, take): the head's gestures still do that.
