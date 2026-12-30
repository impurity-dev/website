/**
 * One hologram: a sheet of moving light, placed by a transform (position, a turn about the vertical,
 * scale `[wide, high]`) and drawn with others by a `HologramBatch`. It knows its colour and how far it
 * has come on (`ignite.ts`), nothing of the GPU.
 */
import type { Rgb } from '#lib/content/locations';
import { ignite, type Lit } from '#lib/engine/effects/light/ignite';
import type { Instanced } from '#lib/engine/instancing/batch';
import type { Transform } from '#lib/engine/math/placement';
import type { Vec3Tuple } from '#lib/engine/math/math';

/** How thin the sheet is, out of its face. */
const THICKNESS = 0.05;
const ON: Lit = { wide: 1, high: 1, glow: 1 };

export type HologramProps = {
    transform: Transform;
    tint: Rgb;
};

/** The turn about the vertical that looks along `facing` (a step on the ground). */
export const yawOf = (facing: readonly [number, number]) => Math.atan2(facing[0], facing[1]);

export class Hologram implements Instanced {
    private placed: Transform;
    private colour: Rgb;
    private on = ON;
    private dirty = true;

    constructor(props: HologramProps) {
        this.placed = props.transform;
        this.colour = props.tint;
    }

    get transform() {
        return this.placed;
    }

    /** Where its middle is. */
    get at(): Vec3Tuple {
        return [...this.placed.position];
    }

    get wide() {
        return this.placed.scale[0];
    }

    get high() {
        return this.placed.scale[1];
    }

    get tint() {
        return this.colour;
    }

    get changed() {
        return this.dirty;
    }

    place = (transform: Transform) => {
        this.placed = transform;
        this.dirty = true;
    };

    paint = (colour: Rgb) => {
        this.colour = colour;
        this.dirty = true;
    };

    /** `since` its moment, in seconds (before it: dark); `still`: simply on, for less motion. */
    ignite = (since: number, still = false) => {
        const next = ignite(since, still);
        const { wide, high, glow } = this.on;
        if (next.wide === wide && next.high === high && next.glow === glow) return;
        this.on = next;
        this.dirty = true;
    };

    /** Out of it, up it and across it as columns, its colour in each column's spare row. */
    writeMatrix = (out: Float32Array, offset: number) => {
        const { position, rotation, scale } = this.placed;
        const [fx, fz] = [Math.sin(rotation[1]), Math.cos(rotation[1])];
        const [w, h] = [scale[0] * this.on.wide, scale[1] * this.on.high];
        const [r, g, b] = this.colour;
        out.set([fx * THICKNESS, 0, fz * THICKNESS, r * this.on.glow], offset);
        out.set([0, h, 0, g * this.on.glow], offset + 4);
        out.set([-fz * w, 0, fx * w, b * this.on.glow], offset + 8);
        out.set([position[0], position[1], position[2], 1], offset + 12);
    };

    settle = () => {
        this.dirty = false;
    };
}
