/**
 * The rats of the two long alleys (owner, 2026-12-22): they scurry to and fro down them, and one runs the first's
 * wall and knocks a bin over; the walk (`folk/walk.ts`) says when. Movers of the street's life swarm. Pure and seeded.
 */
import { rng } from '#lib/core/data/rng';
import type { Mover, Part } from '#lib/engine/voxels/figures/movers';
import { Material } from '#lib/engine/voxels/town';
import { HALF, PAVED, streetPoint } from '#lib/visit/street/layout';
import { BIN, FIRST_LANE, KNOCK_AFTER, RATS } from '#lib/visit/street/buildings/lanes';

/** A rat: a low body, a head with a red point for its eye, a tail, two pairs of legs going. */
const RAT: readonly Part[] = [
    { at: [0, 0.22, 0], size: [0.9, 0.36, 0.42], material: Material.Metal },
    { at: [0.58, 0.2, 0], size: [0.4, 0.28, 0.3], material: Material.Concrete },
    { at: [0.8, 0.24, 0], size: [0.1, 0.1, 0.1], material: Material.TailLight },
    { at: [-0.8, 0.18, 0], size: [0.7, 0.08, 0.08], material: Material.Metal, swing: { axis: 'right', reach: 0.14, phase: 0 } },
    ...[-0.2, 0.2].flatMap((right): Part[] => [
        { at: [0.25, 0.06, right], size: [0.2, 0.14, 0.1], material: Material.Metal, swing: { axis: 'ahead', reach: 0.14, phase: right > 0 ? 0 : Math.PI } },
        { at: [-0.25, 0.06, right], size: [0.2, 0.14, 0.1], material: Material.Metal, swing: { axis: 'ahead', reach: 0.14, phase: right > 0 ? Math.PI : 0 } }
    ])
];

/** How far a rat goes to and fro, and how fast its feet go (radians a second). */
const RUN = 7;
const GAIT = 22;

/** The bin's own parts: upright, with a lid; and knocked over, lying out along the way the rat ran, its lid off, a little of what was in it spilt. */
const STANDING: readonly Part[] = [
    { at: [0, 1.125, 0], size: [1.5, 2.25, 1.5], material: Material.Metal },
    { at: [0, 2.625, 0], size: [1.7, 0.75, 1.7], material: Material.Trim }
];
const FALLEN: readonly Part[] = [
    { at: [0, 0.75, 0], size: [2.25, 1.5, 1.5], material: Material.Metal },
    { at: [1.5, 0.45, 0.5], size: [0.8, 0.9, 1.7], material: Material.Trim },
    { at: [2.5, 0.2, 0.2], size: [0.9, 0.4, 0.9], material: Material.Concrete },
    { at: [3.3, 0.15, -0.5], size: [0.6, 0.3, 0.6], material: Material.Wood },
    { at: [1.2, 0.12, -1.1], size: [0.5, 0.24, 0.5], material: Material.Concrete }
];

const spot = (d: number, along: number, side: 1 | -1, s: number) => streetPoint(s + along, side * (HALF + d), PAVED);

/** The rats of both alleys, and the bin: the same each time. */
export class AlleyRats {
    /** Every mover here, for the street's life swarm. */
    readonly movers: Mover[];
    /** The rat that runs to the bin, from far down the first alley: it begins when its `from` is set so. */
    private readonly knock: Mover;
    /** The bin standing, and the same bin knocked over: one drawn at a time. */
    private readonly standing: Mover;
    private readonly fallen: Mover;
    /** How fast the rat that knocks it runs (units a second). */
    private readonly speed: number;
    private running = false;

    constructor() {
        const random = rng(307);
        const scurry = RATS.map(({ alley: a, d, along, nose }): Mover => {
            const [from, to] = [spot(d, along, a.side, a.s), spot(d + nose * RUN, along, a.side, a.s)];
            return { way: [from, to, from], speed: 2.2 + random() * 3, from: random() * RUN * 2, seed: random(), gait: GAIT, parts: RAT };
        });
        // the one that knocks the bin over: down the wall from far back, through the bin's place, and on to the street
        const wall = FIRST_LANE;
        const run = { start: 60, hit: BIN.d + 1.5, end: 2 };
        const along = 1.5;
        this.speed = (run.start - run.hit) / KNOCK_AFTER;
        this.knock = {
            way: [spot(run.start, along, wall.side, wall.s), spot(run.end, along, wall.side, wall.s)],
            speed: this.speed,
            from: 0,
            seed: 0.37,
            gait: GAIT,
            parts: RAT
        };
        // a bin stays where it is: a way of a hair's length, along the street's across so the fallen one lies out toward the street
        const there = spot(BIN.d + 0.75, along, wall.side, wall.s);
        const stay = [there, streetPoint(wall.s + along, wall.side * (HALF + BIN.d + 0.75 - 0.01), PAVED)];
        const bin = (parts: readonly Part[]): Mover => ({ way: stay, speed: 0, from: 0, seed: 0.5, parts });
        [this.standing, this.fallen] = [bin(STANDING), bin(FALLEN)];
        this.movers = [...scurry, this.knock, this.standing, this.fallen];
    }

    /**
     * Whether `mover` is not drawn, as the walk has it (`rat`: the one that knocks is running; `knocked`: the bin is down),
     * given the swarm's `clock`: the rat begins its run, at the far end of its way, when the walk says it runs.
     */
    hidden = (mover: Mover, walk: { rat: boolean; knocked: boolean }, clock: number) => {
        if (walk.rat && !this.running) this.knock.from = -this.speed * clock;
        this.running = walk.rat;
        if (mover === this.knock) return !walk.rat;
        if (mover === this.standing) return walk.knocked;
        return mover === this.fallen && !walk.knocked;
    };
}
