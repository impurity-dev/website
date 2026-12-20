import { logger } from '#lib/core/runtime/logging';

/** Anything that advances with the frame: `dt` is seconds. */
export interface Tickable {
    update(dt: number): void;
}

/** Times `work` under `name` (the frame profiler's `time`); the list works without one. */
export type TickTimer = <T>(name: string, work: () => T) => T;

export type SystemListProps = {
    /** Wraps each system, so a profiler can say what each costs. */
    time?: TickTimer;
};

type Entry = {
    name: string;
    system: Tickable;
    priority: number;
    /** Insertion order, so equal priorities keep the order they were added in. */
    seq: number;
    on: boolean;
    when: (() => boolean) | undefined;
};

/**
 * The systems of one part of the frame, run in priority order (lowest first; equal ones in the
 * order added). A system that throws is logged and the rest still run. Each can be switched off
 * to see what the frame costs without it.
 */
export class SystemList implements Tickable {
    private entries: Entry[] = [];
    private seq = 0;

    private timer: TickTimer | undefined;

    constructor(private readonly props: SystemListProps = {}) {
        this.timer = props.time;
    }

    /** Time each system from now on (a profiler built after the list). */
    timeWith = (time: TickTimer) => void (this.timer = time);

    /**
     * Add a system. `when` is asked every frame: a system whose answer is no is skipped. Returns
     * the way to take it out again.
     */
    add = (name: string, system: Tickable | ((dt: number) => void), priority = 0, when?: () => boolean): (() => void) => {
        if (this.entries.some((e) => e.name === name)) throw new Error(`SystemList: "${name}" is already a system`);
        const entry: Entry = {
            name,
            system: typeof system === 'function' ? { update: system } : system,
            priority,
            seq: this.seq++,
            on: true,
            when
        };
        this.entries = [...this.entries, entry].sort((a, b) => a.priority - b.priority || a.seq - b.seq);
        return () => void (this.entries = this.entries.filter((e) => e !== entry));
    };

    /** Switch one system on or off (it keeps its place). */
    enable = (name: string, on: boolean) => {
        const entry = this.entries.find((e) => e.name === name);
        if (!entry) throw new Error(`SystemList: no system "${name}"`);
        entry.on = on;
    };

    isEnabled = (name: string) => this.entries.find((e) => e.name === name)?.on ?? false;

    /** The names in the order they run. */
    names = (): string[] => this.entries.map((e) => e.name);

    update = (dt: number) => {
        // a system may add or remove systems while the frame runs: walk a copy
        for (const entry of [...this.entries]) {
            if (!entry.on || (entry.when && !entry.when())) continue;
            const run = () => entry.system.update(dt);
            try {
                if (this.timer) this.timer(entry.name, run);
                else run();
            } catch (error) {
                logger.error(`system "${entry.name}" failed`, error);
            }
        }
    };
}
