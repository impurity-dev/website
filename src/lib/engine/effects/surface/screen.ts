/**
 * One lit screen on a wall with someone on it: a presenter talking, until every screen goes wrong at
 * once. A flat sheet (the `screen` shader draws what is on it, in coarse square pixels). A screen of an
 * `eye` shows nothing until it looks, and then one great eye. It knows its place and how it is
 * (`on`, `look`, `anger`), nothing of the GPU; a `ScreenBatch` draws it with the others.
 */
import type { Instanced } from '#lib/engine/instancing/batch';
import { writeSheet } from '#lib/engine/instancing/sheet';
import type { Vec3Tuple } from '#lib/engine/math/math';

export type ScreenProps = {
    /** Its middle. */
    at: Vec3Tuple;
    /** The way it looks (a step on the ground). */
    facing: readonly [number, number];
    wide: number;
    high: number;
    shows: 'talker' | 'eye';
    /** Its own: who is on it, and when they speak. 0 to 1. */
    seed: number;
};

export type ScreenState = {
    /** How far it has come on: 0 dark to 1 whole. */
    on: number;
    /** How far it has gone wrong, all together: 0 to 1. */
    look: number;
    /** How far it has gone red: 0 to 1. */
    anger: number;
};

const CALM: ScreenState = { on: 1, look: 0, anger: 0 };
const THICK = 0.05;

export class Screen implements Instanced {
    private state: ScreenState = CALM;
    private dirty = true;

    constructor(private readonly props: ScreenProps) {}

    get at() {
        return this.props.at;
    }

    get shows() {
        return this.props.shows;
    }

    get changed() {
        return this.dirty;
    }

    /** How it is now. */
    set = (state: ScreenState) => {
        const { on, look, anger } = this.state;
        if (state.on === on && state.look === look && state.anger === anger) return;
        this.state = state;
        this.dirty = true;
    };

    /**
     * Out of it, up it and across it; in the spare row who it is (an eye's screen past 1), how far it
     * looks and how red. One that is off, or an eye's not yet looking, is nothing.
     */
    writeMatrix = (out: Float32Array, offset: number) => {
        const { at, facing, wide, high, shows, seed } = this.props;
        const { on, look, anger } = this.state;
        const open = shows === 'eye' ? on * Math.min(1, look * 2) : on;
        if (open <= 0) return void out.fill(0, offset, offset + 16);
        const n = Math.hypot(facing[0], facing[1]);
        writeSheet(out, offset, { at, facing: [facing[0] / n, facing[1] / n], wide, high: high * open, thick: THICK }, [seed + (shows === 'eye' ? 1 : 0), look, anger]);
    };

    settle = () => {
        this.dirty = false;
    };
}
