/**
 * The back room's kart track: a small consensus cluster you can break from the gokarts spot. Five karts
 * are the nodes of one system; one is the leader. A lap only counts once a quorum of the leader's
 * side has crossed the line for it (`COMMIT`), so killing the leader stalls the pack until an
 * election, and a partition leaves the smaller side running laps that never commit. `heal`
 * rejoins the sides and replays what was lost.
 *
 * Optional: nothing here gates a lesson, a ticket or the grant. Pure and without randomness: each
 * kart's pace comes from its number, so a run repeats exactly. Time arrives as `tick`. The world
 * and the sound read `snapshot()`; they never change it.
 */
import { StateMachine } from '#lib/core/state-machine';

export const NODES = 5;
/** Karts that must be across the line, on the leader's side, for a lap to commit. */
export const COMMIT = 3;
/** Seconds for the lead kart to circle once. */
export const LAP_SECONDS = 5.5;
export const ELECTION_SECONDS = 3;
export const HEAL_SECONDS = 2;

export type TrackState = 'steady' | 'electing' | 'partitioned' | 'healing';
export type TrackEvent = { type: 'tick'; dt: number } | { type: 'kill'; node?: number } | { type: 'partition' } | { type: 'heal' } | { type: 'retry' };

export type Kart = {
    id: number;
    alive: boolean;
    /** Which side of a partition it is on: 0 is the larger side. */
    side: 0 | 1;
    /** Laps run, with the part of the lap in progress. */
    progress: number;
};

export type Snapshot = {
    state: TrackState;
    karts: readonly Kart[];
    leader: number | undefined;
    /** Laps that a quorum has agreed on. */
    committed: number;
    /** Laps the leader's side has run past what is committed. */
    uncommitted: number;
};

/** How quick a kart is, from its number alone: between 0.96 and 1.04 of the lap. */
const pace = (id: number) => 1 + (((id * 37) % 9) - 4) / 100;

export class Track {
    private karts: Kart[] = [];
    private leader: number | undefined = 0;
    private committed = 0;
    private clock = 0;
    readonly machine: StateMachine<TrackState, TrackEvent>;

    constructor() {
        this.reset();
        this.machine = new StateMachine<TrackState, TrackEvent>({
            id: 'track',
            initial: 'steady',
            states: {
                steady: {
                    to: ['electing', 'partitioned'],
                    on: {
                        tick: ({ dt }) => this.run(dt),
                        kill: ({ node }) => this.fell(node),
                        partition: () => this.split(),
                        retry: () => this.rerun()
                    }
                },
                electing: {
                    to: ['steady', 'electing', 'partitioned'],
                    enter: () => {
                        this.clock = 0;
                    },
                    on: {
                        tick: ({ dt }) => {
                            this.run(dt);
                            return this.vote(dt) ? 'steady' : undefined;
                        },
                        kill: ({ node }) => this.fell(node),
                        partition: () => this.split(),
                        retry: () => this.rerun()
                    }
                },
                partitioned: {
                    to: ['healing'],
                    on: {
                        tick: ({ dt }) => {
                            this.run(dt);
                            this.vote(dt);
                        },
                        kill: ({ node }) => {
                            this.fell(node);
                        },
                        heal: () => 'healing',
                        retry: () => {
                            this.rerun();
                        }
                    }
                },
                healing: {
                    to: ['steady', 'partitioned'],
                    enter: () => {
                        this.clock = 0;
                        this.join();
                    },
                    on: {
                        tick: ({ dt }) => {
                            this.clock += dt;
                            if (this.clock >= HEAL_SECONDS) return 'steady';
                        },
                        partition: () => this.split()
                    }
                }
            }
        });
        this.machine.start();
    }

    /** The karts run for `dt` seconds, and laps a quorum has crossed commit. */
    private run(dt: number): void {
        for (const k of this.karts) if (k.alive) k.progress += (dt / LAP_SECONDS) * pace(k.id);
        this.commit();
    }

    /** Commit every lap a quorum on the leader's side has crossed. */
    private commit(): void {
        if (this.leader === undefined) return;
        const side = this.karts[this.leader].side;
        const crew = this.karts.filter((k) => k.alive && k.side === side);
        if (crew.length < COMMIT) return;
        for (;;) {
            const next = this.committed + 1;
            if (crew.filter((k) => k.progress >= next).length < COMMIT) return;
            this.committed = next;
        }
    }

    /** An election runs for `ELECTION_SECONDS`; true once a side with a quorum has a leader. */
    private vote(dt: number): boolean {
        if (this.leader !== undefined) return true;
        this.clock += dt;
        if (this.clock < ELECTION_SECONDS) return false;
        for (const side of [0, 1] as const) {
            const crew = this.karts.filter((k) => k.alive && k.side === side);
            if (crew.length >= COMMIT) {
                this.leader = crew[0].id;
                return true;
            }
        }
        return false;
    }

    /** A kart dies (the leader's by default); a leader's death starts an election. */
    private fell(node = this.leader): TrackState | void {
        if (node === undefined || !this.karts[node]?.alive) return;
        this.karts[node].alive = false;
        if (node !== this.leader) return;
        this.leader = undefined;
        this.clock = 0;
        return this.machine.is('partitioned') ? undefined : 'electing';
    }

    /** Cut the pack into three and two; a leader left in the two is deposed. */
    private split(): TrackState {
        const alive = this.karts.filter((k) => k.alive);
        alive.forEach((k, i) => (k.side = i < Math.max(COMMIT, alive.length - 2) ? 0 : 1));
        if (this.leader !== undefined && this.karts[this.leader].side === 1) {
            this.leader = undefined;
            this.clock = 0;
        }
        return 'partitioned';
    }

    /** Rejoin the sides, raise the dead, and take everyone back to the committed lap. */
    private join(): void {
        for (const k of this.karts) {
            k.side = 0;
            k.alive = true;
            k.progress = Math.max(k.progress, this.committed);
        }
        this.karts.forEach((k) => (k.progress = Math.max(this.committed, Math.floor(k.progress))));
        this.leader ??= 0;
    }

    /** Run the lap that did not commit again: everyone on the leader's side drops back to the line. */
    private rerun(): void {
        if (this.leader === undefined) return;
        const side = this.karts[this.leader].side;
        for (const k of this.karts) if (k.side === side && k.alive) k.progress = this.committed;
    }

    private reset(): void {
        this.karts = Array.from({ length: NODES }, (_, id) => ({
            id,
            alive: true,
            side: 0,
            progress: 0
        }));
    }

    tick = (dt: number) => this.machine.send({ type: 'tick', dt });
    kill = (node?: number) => this.machine.send({ type: 'kill', node });
    partition = () => this.machine.send({ type: 'partition' });
    heal = () => this.machine.send({ type: 'heal' });
    retry = () => this.machine.send({ type: 'retry' });

    snapshot = (): Snapshot => ({
        state: this.machine.state,
        karts: this.karts.map((k) => ({ ...k })),
        leader: this.leader,
        committed: this.committed,
        uncommitted: this.leader === undefined ? 0 : Math.max(0, Math.floor(Math.max(...this.karts.filter((k) => k.alive).map((k) => k.progress))) - this.committed)
    });
}
