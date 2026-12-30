import { entriesOf } from '#lib/core/data/table';
import { describe, expect, it } from 'vitest';
import { Material } from '#lib/engine/voxels/town';
import { type ChaseWay, LEGS, onWreckRoof, RUN_PACE, RUNS, wordsOf } from './street-chase';
import { STREET_FEET, streetPoint } from '#lib/visit/street/layout';
import {
    BLOCK_LEAD,
    blockOf,
    BLOCKS,
    LEAD,
    leadOf,
    LEAP_DOWN,
    LOOK_AHEAD,
    LOOK_PAST,
    liftIn,
    lengthsOf,
    moveOn,
    movesOf,
    parkourAt,
    PARKOUR,
    pointsOf,
    runSeconds,
    SIGHT_WEIGHT,
    SIGHTS,
    stretchAt,
    stretchRates,
    stretchSeconds
} from './moves';
import { streetBlocks } from '#lib/visit/street/street';
import { TREADMILL } from './train';
import { inPit } from '#lib/visit/street/town/alive';
import { FLOOR } from '#lib/visit/street/layout';

/** What stands in the street, `[u, y, s]`, the train aside (it is carried by its shader). */
const CARRIED = new Set<number>(
    Object.entries(Material)
        .filter(([name]) => name.startsWith('Train') || name === 'TailLight' || name === 'Portal')
        .map(([, id]) => id)
);
const solids = streetBlocks().filter((b) => !CARRIED.has(b.material));
const at = (word: ChaseWay, i: number) => {
    const [u, s, lift = 0] = RUNS[word][i];
    return { u, s, feet: STREET_FEET + lift };
};
/** Solids whose top is just under the feet at a point (within `near` across). */
const under = (word: ChaseWay, i: number, near = 0.6) => {
    const { u, s, feet } = at(word, i);
    return solids.filter(
        (b) =>
            Math.abs(b.at[0] - u) <= near + b.size / 2 &&
            Math.abs(b.at[2] - s) <= near + b.size / 2 &&
            // (the ground's cubes stand a little proud of the feet laid on it)
            Math.abs(b.at[1] + b.size / 2 - (feet - 0.35)) <= 0.8
    );
};

describe('the moves of the chase', () => {
    it('stands one in every way of legs 2, 4 and 6 that can be blocked, where you are running', () => {
        const ways = LEGS.filter((l) => ['chase2', 'chase4', 'chase6'].includes(l.id)).flatMap((l) => [...Object.keys(l.ways), ...Object.keys(l.tools ?? {})]);
        // the swing goes over their heads
        expect(Object.keys(BLOCKS).sort()).toEqual(ways.filter((w) => w !== 'swing').sort());
        for (const [word, { at: stretch, share }] of entriesOf(BLOCKS)) {
            expect(movesOf(word)[stretch], word).toBe('run');
            const { comes, spot } = blockOf(word)!;
            expect(comes, word).toBeGreaterThan(0);
            expect(comes, word).toBeLessThan(runSeconds(word) - BLOCK_LEAD);
            const [a, b] = pointsOf(word).slice(stretch, stretch + 2);
            spot.forEach((v, i) => expect(v).toBeCloseTo(a[i] + (b[i] - a[i]) * share));
        }
        // never on the car while it falls: only once you are off its back end
        const off = PARKOUR.train!.at(-1)!;
        expect(BLOCKS.train!.at).toBeGreaterThanOrEqual(off.at + (off.span ?? 1));
        expect(blockOf('swing')).toBeUndefined();
    });

    it('puts each move on a way of the chase, over a thing it names', () => {
        const words = LEGS.flatMap((leg) => [...Object.keys(leg.ways), ...Object.keys(leg.tools ?? {})]);
        for (const [word, moves] of entriesOf(PARKOUR)) {
            expect(words).toContain(word);
            for (const move of moves) {
                expect(move.over.length).toBeGreaterThan(4);
                expect(move.at + (move.span ?? 1)).toBeLessThan(RUNS[word].length);
            }
        }
    });

    it('vaults onto something solid, from right in front of it', () => {
        for (const [word, moves] of entriesOf(PARKOUR))
            for (const move of moves.filter((m) => m.kind === 'vault')) {
                const top = at(word, move.at + 1);
                const start = at(word, move.at);
                // what is vaulted: solid under the top of the vault, standing over the ground
                const thing = solids.filter(
                    (b) =>
                        Math.abs(b.at[0] - top.u) <= 1 &&
                        Math.abs(b.at[2] - top.s) <= 1 &&
                        b.at[1] + b.size / 2 <= top.feet &&
                        b.at[1] + b.size / 2 >= top.feet - 0.9 &&
                        b.at[1] > start.feet - 0.35
                );
                expect(thing.length, `${word}: nothing to vault`).toBeGreaterThan(0);
                // set off close to it, not metres short
                const near = Math.min(...thing.map((b) => Math.hypot(b.at[0] - start.u, b.at[2] - start.s) - b.size / 2));
                expect(near, `${word}: vaulted from ${near} away`).toBeLessThan(1.7);
            }
    });

    it('comes down from a drop on the ground', () => {
        for (const [word, moves] of entriesOf(PARKOUR))
            for (const move of moves.filter((m) => m.kind === 'drop' && !m.breaks)) expect(under(word, move.at + 1).length, `${word}: lands on nothing`).toBeGreaterThan(0);
    });

    it('leaps onto the nose of the falling car, and swings over the stall', () => {
        expect(moveOn('train', 1)?.kind).toBe('leap');
        expect(RUNS.train[2]).toEqual(onWreckRoof(42));
        // its roof gives way under you, you run up the aisle, and leap off its back end
        // but only after a run along the roof, while the one that follows leaps on
        expect(movesOf('train')[2]).toBe('run');
        expect(moveOn('train', 3)?.kind).toBe('drop');
        expect(moveOn('train', 3)?.breaks).toBe(true);
        expect(PARKOUR.train!.filter((m) => m.breaks)).toHaveLength(1);
        expect(movesOf('train')[4]).toBe('run');
        expect(moveOn('train', 5)?.kind).toBe('leap');
        const swing = PARKOUR.swing![0];
        const arc = RUNS.swing.slice(swing.at, swing.at + (swing.span ?? 1) + 1);
        const high = arc.reduce((a, b) => ((b[2] ?? 0) > (a[2] ?? 0) ? b : a));
        // the stall's awning is under the top of the arc
        const below = solids.filter(
            (b) => Math.abs(b.at[0] - high[0]) < 3 && Math.abs(b.at[2] - high[1]) < 3 && b.at[1] > STREET_FEET + 1 && b.at[1] < STREET_FEET + (high[2] ?? 0)
        );
        expect(below.length).toBeGreaterThan(0);
    });

    it('runs stairs and the street, and leaves nothing unnamed', () => {
        expect(movesOf('gantry')).not.toContain('climb');
        expect(movesOf('door')).not.toContain('climb');
        expect(movesOf('gantry')).toContain('slide');
        expect(new Set(movesOf('awnings'))).toEqual(new Set(['run']));
        expect(movesOf('stairs')).toEqual(['run', 'vault', 'drop', 'run', 'run', 'run']);
        expect(movesOf('swing')).toEqual(['swing', 'swing', 'swing', 'swing', 'swing', 'drop']);
        for (const leg of LEGS) for (const word of wordsOf(leg)) expect(movesOf(word)).toHaveLength(RUNS[word].length - 1);
    });

    it('gives a move its own time, the feet slowing to it, and counts it in the run', () => {
        for (const [word, moves] of entriesOf(PARKOUR)) {
            const seconds = stretchSeconds(word);
            const rates = stretchRates(word);
            for (const move of moves) {
                const span = seconds.slice(move.at, move.at + (move.span ?? 1));
                expect(span.reduce((a, b) => a + b, 0)).toBeCloseTo(move.seconds, 6);
                for (let i = move.at; i < move.at + (move.span ?? 1); i++) expect(rates[i]).toBeLessThan(1);
            }
            expect(runSeconds(word)).toBeCloseTo(
                seconds.reduce((a, b) => a + b, 0),
                6
            );
        }
        // a way with no moves runs at the chase's pace all along
        const plain = lengthsOf('awnings').reduce((a, b) => a + b, 0) / RUN_PACE;
        expect(runSeconds('awnings')).toBeCloseTo(plain, 6);
        expect(new Set(stretchRates('awnings'))).toEqual(new Set([1]));
    });

    it('carries the eyes over a move on its own path', () => {
        // a vault is up early, then on
        expect(liftIn('vault', 0.3, 2.25, 2)).toBeGreaterThan(1);
        // a leap arcs over the line, highest in the middle
        expect(liftIn('leap', 0.5, 0, 7)).toBeGreaterThan(liftIn('leap', 0.2, 0, 7));
        expect(liftIn('leap', 0, 0, 7)).toBe(0);
        // a drop stays up, then falls fast: over the line all the way
        expect(liftIn('drop', 0.5, -18, 6)).toBeGreaterThan(4);
        expect(liftIn('drop', 1, -18, 6)).toBeCloseTo(0);
        // a slide goes low
        expect(liftIn('slide', 0.5, 0, 6)).toBeLessThan(-3);
    });

    it('looks at what is coming before it gets there, and where it lands as it goes', () => {
        const points = pointsOf('fence');
        const vault = PARKOUR.fence![0];
        const start = points[vault.at];
        const from = points[vault.at - 1];
        const k = 2 / Math.hypot(start[0] - from[0], start[2] - from[2]);
        const close: [number, number, number] = [start[0] + (from[0] - start[0]) * k, start[1], start[2] + (from[2] - start[2]) * k];
        // the nearer the fence, the more it holds the eyes; within the look-ahead, from the start
        const ahead = lengthsOf('fence')
            .slice(0, vault.at)
            .reduce((a, b) => a + b, 0);
        expect(ahead).toBeLessThan(LOOK_AHEAD);
        const far = parkourAt('fence', points[0], 0);
        const near = parkourAt('fence', close, vault.at - 1);
        expect(far.weight).toBeGreaterThan(0);
        expect(near.weight).toBeGreaterThan(far.weight);
        // with nothing left to go over, nothing draws them
        const last = RUNS.fence.length - 2;
        expect(parkourAt('fence', points[last], last).weight).toBe(0);
        expect(near.look).toEqual(points[vault.at + 1]);
        // over the fence: on its path, looking where it lands
        const over = parkourAt('fence', points[vault.at], vault.at);
        expect(over.move?.kind).toBe('vault');
        const top = points[vault.at + 1];
        expect(over.look![1]).toBe(top[1]);
        // a little past where it comes down, not straight down at the feet
        const beyond = Math.hypot(over.look![0] - top[0], over.look![2] - top[2]);
        expect(beyond).toBeCloseTo(LOOK_PAST);
        const drop = parkourAt('fence', points[vault.at + 1], vault.at + 1);
        expect(Math.hypot(drop.look![0] - points[vault.at + 2][0], drop.look![2] - points[vault.at + 2][2])).toBeCloseTo(LOOK_PAST);
        // a leap down onto the falling car's roof: at the roof, where it lands
        const car = pointsOf('train');
        const onto = parkourAt('train', car[1], 1);
        expect(onto.move?.kind).toBe('leap');
        // across to a roof that lies level with the one you leave: flat, it does not tip down to meet you
        expect(Math.abs(car[1][1] - car[2][1])).toBeLessThan(LEAP_DOWN);
        // looking where it lands, a little past, on the same level
        expect(onto.look![1]).toBeCloseTo(car[2][1]);
        expect(Math.hypot(onto.look![0] - car[2][0], onto.look![2] - car[2][2])).toBeCloseTo(LOOK_PAST);
        // and straight down through its roof: on up the aisle, where it runs next
        const through = parkourAt('train', car[3], 3);
        expect(through.move?.breaks).toBe(true);
        const [ax, az] = [car[5][0] - car[4][0], car[5][2] - car[4][2]];
        const [lx, lz] = [through.look![0] - car[4][0], through.look![2] - car[4][2]];
        expect((ax * lx + az * lz) / Math.hypot(ax, az) / Math.hypot(lx, lz)).toBeGreaterThan(0.99);
    });

    it('knows which stretch the feet are on, and never goes back', () => {
        const marks = RUNS.fence;
        const on = (i: number, t: number) => {
            const [a, b] = [marks[i], marks[i + 1]];
            const lerp = (k: number) => (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * t;
            return streetPoint(lerp(1), lerp(0), STREET_FEET + lerp(2));
        };
        expect(stretchAt('fence', on(0, 0.5))).toBe(0);
        expect(stretchAt('fence', on(2, 0.5))).toBe(2);
        expect(stretchAt('fence', on(0, 0.5), 3)).toBe(3);
    });

    it('glances down over the edge at the pit, on a long enough stretch, more in its middle', () => {
        expect(Object.keys(SIGHTS).length).toBeGreaterThanOrEqual(3);
        // the pit is the second roof's: none on the climb or the first roof
        expect(Object.keys(SIGHTS)).not.toEqual(expect.arrayContaining(['pipe']));
        expect(SIGHTS.escape).toBeUndefined();
        for (const [word, sights] of entriesOf(SIGHTS))
            for (const sight of sights) {
                const [u, s, lift = 0] = sight.look;
                // down there, where the quarter is going into its pit
                expect(inPit(u, FLOOR - 0.5, s), `${word}: ${sight.what}`).toBe(true);
                const points = pointsOf(word);
                const [a, b] = [points[sight.at], points[sight.at + 1]];
                expect(STREET_FEET + lift).toBeLessThan(Math.min(a[1], b[1]) - 10);
                expect(lengthsOf(word)[sight.at]).toBeGreaterThan(8);
                const mid = a.map((v, i) => (v + b[i]) / 2) as [number, number, number];
                const half = parkourAt(word, mid, sight.at);
                expect(half.look).toEqual(streetPoint(s, u, STREET_FEET + lift));
                expect(half.weight).toBeCloseTo(SIGHT_WEIGHT, 1);
                expect(parkourAt(word, a, sight.at).weight).toBeLessThan(half.weight);
            }
    });

    it('leads the eyes on along the way, round a corner before it comes', () => {
        const points = pointsOf('arches');
        const flat = (a: number[], b: number[]) => Math.hypot(b[0] - a[0], b[2] - a[2]);
        // from the start, LEAD on across the ground along the first stretch
        const first = leadOf('arches', points[0], 0, 1);
        expect(flat(points[0], first)).toBeCloseTo(1, 6);
        // short of a corner, the lead is already round it, on the next stretch
        const lengths = lengthsOf('arches');
        const i = lengths.findIndex((l, j) => j > 0 && l > LEAD && lengths[j - 1] > 6);
        const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
        const k = 1 - 5 / flat(a, b);
        const near = a.map((v, j) => v + (b[j] - v) * k) as [number, number, number];
        const lead = leadOf('arches', near, i - 1);
        const along = [(c[0] - b[0]) / flat(b, c), (c[2] - b[2]) / flat(b, c)];
        const round = [lead[0] - b[0], lead[2] - b[2]];
        expect(round[0] * along[0] + round[1] * along[1]).toBeCloseTo(LEAD - 5, 4);
        // at the end, the end
        expect(leadOf('arches', points.at(-1)!, points.length - 2)).toEqual(points.at(-1));
    });
});

describe('the treadmill on the car', () => {
    it('slows the run up the aisle to a share of a run, and takes the last leap long and slow', () => {
        const [seconds, lengths] = [stretchSeconds('train'), lengthsOf('train')];
        // the aisle: the one plain run on the car
        expect(lengths[4] / RUN_PACE / seconds[4]).toBeCloseTo(TREADMILL.share);
        // every other plain stretch of it runs at a full run
        expect(lengths[2] / RUN_PACE / seconds[2]).toBeCloseTo(1);
        expect(PARKOUR.train!.find((m) => m.kind === 'leap' && m.at === 5)!.seconds).toBeGreaterThan(1);
        // and no other way is slowed
        expect(
            lengthsOf('fence')
                .map((l, i) => l / RUN_PACE / stretchSeconds('fence')[i])
                .every((rate) => rate <= 1.0001)
        ).toBe(true);
    });
});

describe('the eyes across the wreck’s roof (plan 08, WRECK-ONTO and WRECK-GLASS)', () => {
    /** The eyes at feet carried `along` units along the way's first three stretches (the leap onto the roof, the glass run), and what they look at. */
    const eyesAlong = (step: number) => {
        const points = pointsOf('train');
        const lengths = lengthsOf('train');
        const seen: { y: number; lift: number; weight: number }[] = [];
        for (let stretch = 0; stretch < 3; stretch++) {
            for (let d = 0; d < lengths[stretch]; d += step) {
                const k = d / lengths[stretch];
                const at = points[stretch].map((v, i) => v + (points[stretch + 1][i] - v) * k) as [number, number, number];
                const p = parkourAt('train', at, stretch);
                seen.push({ y: at[1] + p.lift, lift: p.lift, weight: p.weight });
            }
        }
        return seen;
    };

    it('never snap: from one step of the feet to the next the eyes, and how far they are drawn to what is ahead, move a little', () => {
        const seen = eyesAlong(0.1);
        expect(seen.length).toBeGreaterThan(50);
        for (let i = 1; i < seen.length; i++) {
            expect(Math.abs(seen[i].y - seen[i - 1].y), `eyes at ${i}`).toBeLessThan(0.35);
            expect(Math.abs(seen[i].weight - seen[i - 1].weight), `look at ${i}`).toBeLessThan(0.2);
        }
    });

    it('are carried over the roof, not dropped to it: the lift stays within what the leap gives', () => {
        for (const { lift } of eyesAlong(0.25)) expect(Math.abs(lift)).toBeLessThan(6);
    });
});
