/**
 * What `environment` shows the rest of the app: reusable objects for the things a place is made of, in three
 * levels (`base`, `compound`, `complex`; each imports only below itself), and the generic contracts that
 * influence them (`control`). An object knows nothing of where it is used: it is put, switched, tinted and
 * tuned from outside (docs/features/environment.md).
 */
export type { Anchored, Channel, Colour, Placeable, Switchable, Tintable, Tunable } from './control/contracts';
export { Channels, Dial, tune, type DialProps } from './control/dials';
export { at, IDENTITY, type Transform } from './control/transform';
export { Lamp, type Breath, type LampProps } from './base/lights/lamp';
export { HologramSheet, type HologramSheetProps } from './base/signs/hologram-sheet';
export { NeonPanel, type NeonPanelProps } from './base/signs/neon-panel';
export { Stall, type StallProps } from './compound/stall/stall';
export { VendingMachine, type VendingMachineProps } from './compound/vending/vending-machine';
export { Surroundings, type SurroundingsProps } from './complex/district/surroundings';
export { Wire, type WireProps } from './base/props/wire';
export { PaperLantern, type PaperLanternProps } from './base/props/paper-lantern';
export { Bracket, type BracketProps } from './base/structure/bracket';
export { Road, type RoadProps } from './base/surface/road';
export { Pavement, type PavementProps } from './base/surface/pavement';
export { LanternString, type LanternStringProps } from './compound/furniture/lantern-string';
export { Frontage, type FrontageProps } from './complex/building/building';
