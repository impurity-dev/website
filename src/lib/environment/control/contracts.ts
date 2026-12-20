import type { Transform } from './transform';

/** A colour as red, green and blue, each 0 to 1. */
export type Colour = [number, number, number];

/** Something that can be put somewhere. */
export interface Placeable {
    readonly transform: Transform;
    place(transform: Transform): void;
}

/** Something that is on or off: a lamp, a neon sign, a door light. */
export interface Switchable {
    readonly on: boolean;
    set(on: boolean): void;
}

/** Something that can be given another colour. */
export interface Tintable {
    tint(colour: Colour): void;
}

/** A number the outside can write to, held between `min` and `max`. */
export interface Channel {
    readonly min: number;
    readonly max: number;
    readonly value: number;
    set(value: number): void;
}

/**
 * Any influence is a number written to a named channel (`intensity`, `open`, `damage`, `flicker`), so there is
 * no new method per behaviour. The names are plain strings an object declares in its own file.
 */
export interface Tunable {
    readonly channels: ReadonlyMap<string, Channel>;
}

/** Something that has named places on it to attach other things to (`door`, `sign`, `roof`). */
export interface Anchored {
    anchor(name: string): Transform;
}
