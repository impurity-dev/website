/** The shape of one wave of the last fight. All pure: time only passes through `tick`. */
import type { RewardId } from '#lib/kit/rewards';

export type Tone = 'good' | 'warn' | 'bad';
export type Gauge = { label: string; value: string; tone: Tone };
export type Node = {
    id: string;
    label: string;
    tone: Tone;
    /** The services this one calls. */
    calls?: readonly string[];
    /** Must stay up: shown only to someone who holds the Objective. */
    critical?: boolean;
    /** Where the trouble starts, once found. */
    culprit?: boolean;
};

export type Outcome = {
    /** What happened, in plain words. */
    say: string;
    /** Part of the city lost at once, for a mistake. */
    harm?: number;
};

export type Action<S> = {
    id: string;
    label: string;
    /** What it does, in words anyone can follow. */
    detail: string;
    /** Whether it can be chosen now. Absent: always. */
    when?: (state: S) => boolean;
    run: (state: S) => Outcome;
};

export type WaveSpec<S> = {
    id: string;
    title: string;
    /** What is going wrong, as first reported. */
    alarm: string;
    init: () => S;
    /** Advance by `dt` seconds. Returns anything that happened by itself. */
    tick: (state: S, dt: number) => string | undefined;
    /** Percent of the city going dark each second as things stand. */
    harm: (state: S) => number;
    actions: readonly Action<S>[];
    solved: (state: S) => boolean;
    gauges: (state: S) => Gauge[];
    nodes: (state: S) => Node[];
    /** The action to try next. */
    hint: (state: S) => string;
    /** Said once the wave is beaten: the idea that beat it. */
    lesson: string;
    /** The reward whose résumé lines relate most to this wave. */
    relates: RewardId;
};

/** A wave with its state forgotten: the game keeps the state and hands it back to the same wave. */
export type AnyWave = WaveSpec<unknown>;

/** Writes a wave over its own state type; what comes back is the wave with that type erased. */
export const defineWave = <S>(spec: WaveSpec<S>): AnyWave => spec as WaveSpec<unknown>;
