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
export { WaterTank, type WaterTankProps } from './base/props/water-tank';
export { Antenna, type AntennaProps } from './base/props/antenna';
export { Dish, type DishProps } from './base/props/dish';
export { Planter, type PlanterProps } from './base/props/planter';
export { AirConditioner, type AirConditionerProps } from './base/structure/air-conditioner';
export { Drainpipe, type DrainpipeProps } from './base/structure/drainpipe';
export { Wall, type WallProps } from './base/structure/wall';
export { WallLine, type WallLineProps } from './base/structure/wall-line';
export { WindowBays, type WindowBaysProps } from './base/structure/window-bays';
export { Balcony, type BalconyProps } from './base/structure/balcony';
export { FireEscape, type FireEscapeProps } from './base/structure/fire-escape';
export { Ledge, type LedgeProps } from './base/structure/ledge';
export { Parapet, type ParapetProps } from './base/structure/parapet';
export { SideWindows, type SideWindowsProps } from './base/structure/side-windows';
export { NeonTrim, type NeonTrimProps } from './base/structure/neon-trim';
export { Storefront, type StorefrontProps } from './compound/storefront/storefront';
export { Rooftop, type RooftopProps } from './compound/rooftop/rooftop';
export { LampPost, type LampPostProps } from './compound/lamp-post/lamp-post';
export { Row, type RowProps } from './complex/building/row';
export { Alley, type AlleyProps } from './complex/alley/alley';
export { Plaza, type PlazaProps } from './complex/plaza/plaza';
