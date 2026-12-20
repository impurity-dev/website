import { logger } from '#lib/core/runtime/logging';
import type { Channel, Tunable } from './contracts';

export type DialProps = {
    min?: number;
    max?: number;
    /** Where it starts; `min` by default. */
    value?: number;
};

/** One channel: a number kept between its ends. */
export class Dial implements Channel {
    readonly min: number;
    readonly max: number;
    private current: number;

    constructor(props: DialProps = {}) {
        this.min = props.min ?? 0;
        this.max = props.max ?? 1;
        this.current = Math.min(this.max, Math.max(this.min, props.value ?? this.min));
    }

    get value() {
        return this.current;
    }

    set = (value: number) => {
        this.current = Math.min(this.max, Math.max(this.min, value));
    };
}

/** The channels of one object: declared by it, written to by whoever drives it. */
export class Channels implements Tunable {
    readonly channels = new Map<string, Dial>();

    declare(name: string, props: DialProps = {}): Dial {
        const dial = new Dial(props);
        this.channels.set(name, dial);
        return dial;
    }

    value(name: string): number {
        const dial = this.channels.get(name);
        if (!dial) throw new Error(`no channel '${name}'`);
        return dial.value;
    }
}

/**
 * Write `value` to `name` on anything tunable. A channel that is not there throws while testing and is
 * logged in the game: a misspelt name is a bug, never a crash for the visitor.
 */
export const tune = (target: Tunable, name: string, value: number): void => {
    const dial = target.channels.get(name);
    if (dial) return dial.set(value);
    if (import.meta.env.MODE === 'test') throw new Error(`no channel '${name}'`);
    logger.warn(`no channel '${name}'`);
};
