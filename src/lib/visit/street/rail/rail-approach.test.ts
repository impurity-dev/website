import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BUILD } from '#lib/engine/effects/build';
import { fromSite, STREET_SITE } from '#lib/kit/atlas';
import { Material, packBlocks } from '#lib/engine/voxels/town';
import { AHEAD, approachBlocks, nearness, TOWN } from './rail-approach';
import { sinceLaid, townHolograms } from '#lib/visit/street/signage/street-holograms';
import { AXIS, FLOOR, LINE, RAIL, STREET_FRAME, streetPoint } from '#lib/visit/street/layout';
import { BEND, bendAt, onLine, turnedBy } from '#lib/visit/street/ways/line';
import { EYES, HANDS, RIDE_LOOKS, rideGaze, ridingAt, standAt, welcomeLook } from '#lib/visit/street/buildings/stands';
import {
    CARRIAGE,
    DOORS,
    RIDE,
    RIDE_SECONDS,
    SEAT_U,
    STOP,
    TRAIN,
    TRAIN_BUILD,
    TRAIN_DECK,
    TRAIN_LENGTH,
    trainBuiltAt,
    YOUR_DOOR,
    rideAt,
    ROCK,
    rockAt
} from '#lib/visit/street/ways/train';

const wgsl = (name: string) => readFileSync(`src/lib/engine/shaders/wgsl/chunks/${name}.wgsl`, 'utf8');
const blocks = approachBlocks();

describe('the bend in the line', () => {
    it('is nowhere near the station, never sharp, and swings away from the city and back', () => {
        for (let u = -200; u <= BEND.from; u += 5) expect(bendAt(u)).toEqual({ off: 0, heading: 0 });
        expect(BEND.from).toBeGreaterThan(LINE.tunnel + TRAIN_LENGTH);
        for (let u = BEND.from; u < LINE.start; u += 5) {
            const { off, heading } = bendAt(u);
            expect(off).toBeGreaterThanOrEqual(0);
            expect(Math.abs(heading)).toBeLessThan((18 * Math.PI) / 180);
            // it heads the way it goes
            expect(Math.tan(heading)).toBeCloseTo((bendAt(u + 0.1).off - off) / 0.1, 2);
        }
        const middle = BEND.from + BEND.long / 2;
        expect(bendAt(middle).off).toBeCloseTo(BEND.out);
        expect(bendAt(BEND.from + BEND.long).off).toBe(0);
    });

    it('carries a point beside it square to the way it heads', () => {
        const u = BEND.from + BEND.long / 4;
        const beside = onLine([u, 5, RAIL.s - 4]);
        const on = onLine([u, 5, RAIL.s]);
        expect(Math.hypot(beside[0] - on[0], beside[2] - on[2])).toBeCloseTo(4);
        const way = turnedBy([1, 0, 0], bendAt(u).heading);
        expect((beside[0] - on[0]) * way[0] + (beside[2] - on[2]) * way[2]).toBeCloseTo(0);
        expect(beside[2]).toBeLessThan(on[2]);
    });

    it('is the same curve the shader carries the train round, and the train is built as it says', () => {
        const chunk = wgsl('rail');
        const names = {
            BEND_FROM: BEND.from,
            BEND_LONG: BEND.long,
            BEND_OUT: BEND.out,
            TRAIN_HOLD: TRAIN_BUILD.hold,
            TRAIN_SPREAD: TRAIN_BUILD.spread,
            TRAIN_CLIMB: TRAIN_BUILD.climb,
            SEAT_U,
            TRAIN_DECK
        };
        for (const [name, value] of Object.entries(names)) expect(chunk, name).toMatch(new RegExp(`const ${name} = ${value}(\\.0)?;`));
        const vertex = readFileSync('src/lib/engine/shaders/wgsl/town.vertex.wgsl', 'utf8');
        expect(vertex).toContain('onLine(centre, u)');
        expect(vertex).toContain(`material > ${Material.TrainStripe - 0.5}`);
    });
});

describe('the train coming together round you', () => {
    it('starts at your feet, floor before roof, and is whole in a few seconds', () => {
        expect(trainBuiltAt(SEAT_U, TRAIN_DECK)).toBe(TRAIN_BUILD.hold);
        expect(trainBuiltAt(SEAT_U, TRAIN_DECK)).toBeLessThan(trainBuiltAt(SEAT_U, TRAIN_DECK + 12));
        expect(trainBuiltAt(SEAT_U, TRAIN_DECK)).toBeLessThan(trainBuiltAt(SEAT_U + 30, TRAIN_DECK));
        const last = Math.max(trainBuiltAt(-TRAIN_LENGTH / 2, TRAIN_DECK + TRAIN.high), trainBuiltAt(TRAIN_LENGTH / 2, TRAIN_DECK + TRAIN.high));
        expect(last + BUILD.pop).toBeLessThan(5);
        // you are in the second car, with the whole of the first ahead of you
        expect(YOUR_DOOR).toBe(DOORS[TRAIN.doors.length]);
    });
});

describe('the way in by rail', () => {
    it('keeps the city’s side under your eyes, so the city is seen over the roofs', () => {
        const eyes = CARRIAGE[1] + EYES;
        const theirs = blocks.filter((b) => {
            const straight = b.at[2] - RAIL.s - bendAt(b.at[0]).off;
            return straight < -12;
        });
        expect(theirs.length).toBeGreaterThan(5000);
        expect(Math.max(...theirs.map((b) => b.at[1] + b.size / 2))).toBeLessThan(eyes - 3);
        expect(TOWN.roof).toBeLessThan(eyes);
    });

    it('leaves the line clear the whole way, and lies under it all from the tunnel to past the start', () => {
        const inWay = blocks.filter((b) => {
            const d = b.at[2] - RAIL.s - bendAt(b.at[0]).off;
            return Math.abs(d) < TRAIN.half && b.at[1] > RAIL.y + 2 && b.at[1] < RAIL.y + TRAIN.high + 1.5;
        });
        expect(inWay).toEqual([]);
        const ground = blocks.filter((b) => b.at[1] < FLOOR);
        expect(Math.min(...ground.map((b) => b.at[0]))).toBeLessThan(LINE.tunnel + 10);
        expect(Math.max(...ground.map((b) => b.at[0]))).toBeGreaterThan(LINE.start);
    });

    it('turns its cubes with the curve, and stays on the ground the street has claimed', () => {
        const u = BEND.from + BEND.long / 4;
        const there = blocks.find((b) => Math.abs(b.at[0] - u) < 10)!;
        expect(there.turn).toBeLessThan(-0.1);
        const { matrices } = packBlocks([there], STREET_FRAME);
        const along = turnedBy([1, 0, 0], -there.turn!);
        const from = streetPoint(0, 0, 0);
        const to = streetPoint(along[2], along[0], 0);
        // the cube's own x runs back along the line where it stands
        const size = Math.hypot(matrices[0], matrices[2]);
        expect(matrices[0] / size).toBeCloseTo(-(to[0] - from[0]), 3);
        expect(matrices[2] / size).toBeCloseTo(-(to[2] - from[2]), 3);
        const out = blocks.filter((b) => {
            const [x, , z] = streetPoint(b.at[2], b.at[0], 0);
            return fromSite(STREET_SITE, x, z) > 0;
        });
        expect(out).toEqual([]);
    });
});

describe('the town along the way', () => {
    it('is built right out to its quay: houses and trees on every stretch, no bare fields', () => {
        const standing = blocks.filter((b) => b.at[1] > FLOOR + 1 && b.at[1] < TOWN.roof);
        // every square of the city's side, 36 along by 24 out, has something standing on it
        const filled = new Set(
            standing.map((b) => {
                const d = RAIL.s + bendAt(b.at[0]).off - b.at[2];
                return `${Math.floor(b.at[0] / 36)},${Math.floor(d / 24)}`;
            })
        );
        let bare = 0;
        let all = 0;
        for (let i = Math.ceil(BEND.from / 36); i < Math.floor(LINE.start / 36); i++)
            for (let j = 1; j < Math.floor((TOWN.coast - 16) / 24); j++) {
                all++;
                if (!filled.has(`${i},${j}`)) bare++;
            }
        expect(bare / all).toBeLessThan(0.02);
        expect(blocks.filter((b) => b.material === Material.Leaf).length).toBeGreaterThan(500);
        expect(blocks.filter((b) => b.material === Material.Billboard).length).toBeGreaterThan(300);
    });

    it('hangs its holograms under your eyes, so the city is seen over them', () => {
        for (const h of townHolograms()) expect(h.hologram.at[1] + h.hologram.high / 2).toBeLessThan(CARRIAGE[1] + EYES - 3);
    });
});

describe('what you look at on the way in', () => {
    it('carries your eyes round the bend with the car', () => {
        // the moment you pass the far point of the curve
        const out = (RIDE.from - STOP - (BEND.from + BEND.long / 2 - CARRIAGE[0])) / RIDE.pace;
        const { position } = ridingAt(out);
        const [x, , z] = streetPoint(0, 0, 0);
        const along = (position[0] - x) * AXIS[0] + (position[2] - z) * AXIS[1];
        expect(along).toBeGreaterThan(CARRIAGE[2] + BEND.out - 5);
    });

    it('goes down the train, to the window and the town, to the city, and ends where you stand', () => {
        const round = (t: number) => {
            const [u, , s] = rideGaze(t).look;
            return (Math.atan2(-u, -s) * 180) / Math.PI;
        };
        expect(round(1)).toBeCloseTo(RIDE_LOOKS[0].round);
        expect(rideGaze(1).lean).toBe(0);
        expect(round(7.1)).toBeLessThan(20);
        // then ahead, the head going to the top of the welcome tower as it comes up over the roofs
        // and following it up as the train runs by (owner, 2026-12-17: not before it is there)
        const up = (t: number) => {
            const [u, y, s] = rideGaze(t).look;
            return (Math.atan2(y, Math.hypot(u, s)) * 180) / Math.PI;
        };
        for (const t of [27.8, 28.8, 29.8, 30.3]) {
            expect(round(t), `round ${t}`).toBeCloseTo(welcomeLook(t).round, 0);
            expect(up(t), `up ${t}`).toBeCloseTo(welcomeLook(t).up, 0);
        }
        // held on the roofs until the tower shows, then tipping back the nearer it comes
        expect(up(26.2)).toBeLessThan(5);
        expect(up(27.8)).toBeGreaterThan(10);
        expect(up(30.3)).toBeGreaterThan(up(27.8));
        // your face to the glass, held toward the way you are going, where the city is
        for (const t of [14, 22, 28.9]) {
            expect(rideGaze(t).lean).toBe(1);
            expect(round(t)).toBeGreaterThan(38);
        }
        // and it does not stop and start at each key: the pace changes a little at a time
        const rate = (t: number) => (round(t + 0.1) - round(t)) / 0.1;
        for (let t = 6; t < 31; t += 0.1) expect(Math.abs(rate(t + 0.1) - rate(t)), `pace at ${t.toFixed(1)}`).toBeLessThan(8);
        const end = ridingAt(RIDE_SECONDS);
        const still = standAt('carriage');
        for (let i = 0; i < 3; i++) expect(end.target[i]).toBeCloseTo(still.target[i], 3);
        // no jumps: the head turns, it never snaps
        for (let t = 0; t < RIDE_SECONDS; t += 0.1) expect(Math.abs(round(t + 0.1) - round(t))).toBeLessThan(12);
    });
});

describe('the town built like a computer', () => {
    it('is circuit board underfoot, with chips and gold contacts all along it', () => {
        for (const material of [Material.Board, Material.Chip, Material.Gold]) expect(blocks.filter((b) => b.material === material).length).toBeGreaterThan(1000);
    });

    it('stands taller behind you the nearer the city you come', () => {
        const tallest = (from: number, to: number) =>
            Math.max(
                ...blocks
                    .filter((b) => b.at[0] > from && b.at[0] < to)
                    .filter((b) => b.at[2] - RAIL.s - bendAt(b.at[0]).off > 14)
                    .map((b) => b.at[1])
            );
        expect(nearness(LINE.tunnel)).toBe(1);
        expect(nearness(LINE.start)).toBe(0);
        expect(tallest(LINE.tunnel, 600)).toBeGreaterThan(2 * tallest(1900, LINE.start));
    });

    it('is laid ahead of the train as the shader has it, whole before you draw level', () => {
        const chunk = wgsl('ahead');
        for (const [name, value] of Object.entries(AHEAD)) expect(chunk, name).toMatch(new RegExp(`const AHEAD_${name.toUpperCase()} = ${value}(\\.0)?;`));
        expect(AHEAD.pace).toBe(RIDE.pace);
        const slowest = AHEAD.stagger + AHEAD.rise + BUILD.pop;
        expect(AHEAD.lead - slowest * AHEAD.pace).toBeGreaterThan(0);
        const vertex = readFileSync('src/lib/engine/shaders/wgsl/town.vertex.wgsl', 'utf8');
        expect(vertex).toContain('aheadBuiltOf(shaderUniforms.front - streetAt(centre).y');
    });
});

describe('your hands, as you find you have them', () => {
    it('looks down at them as the ride begins, and up again before the window', () => {
        const up = (t: number) => rideGaze(t).look[1];
        expect(up(HANDS.at + HANDS.held / 2)).toBeLessThan(up(1) - 15);
        expect(up(5)).toBeCloseTo(up(1));
    });
});

describe('the car rocking', () => {
    it('throws you about at speed, a little, and stands still once stopped', () => {
        const moved = Array.from({ length: 200 }, (_, i) => rockAt(i * 0.05));
        const side = Math.max(...moved.map((r) => Math.abs(r.side)));
        const up = Math.max(...moved.map((r) => Math.abs(r.up)));
        expect(side).toBeGreaterThan(ROCK.side * 0.5);
        expect(side).toBeLessThanOrEqual(ROCK.side);
        expect(up).toBeGreaterThan(ROCK.up * 0.2);
        expect(up).toBeLessThan(ROCK.up * 1.4);
        expect(rockAt(RIDE_SECONDS + 1).side).toBeCloseTo(0);
        expect(rockAt(RIDE_SECONDS + 1).up).toBeCloseTo(0);
    });

    it('moves your eyes with it', () => {
        const t = Array.from({ length: 100 }, (_, i) => 6 + i * 0.05).find((at) => Math.abs(rockAt(at).side) > ROCK.side * 0.6)!;
        const still = rockAt(t);
        const [u, y] = [CARRIAGE[0] + rideAt(t) - STOP, CARRIAGE[1] + EYES];
        expect(u).toBeGreaterThan(0);
        expect(ridingAt(t).position[1]).toBeCloseTo(streetPoint(0, u, y + still.up)[1]);
    });
});

describe('the town’s holograms coming on', () => {
    it('each stays dark until the town is laid there, and comes on while still well ahead', () => {
        for (const h of townHolograms()) {
            expect(sinceLaid(h, h.along + AHEAD.lead)).toBeLessThan(0);
            // how far ahead of the train it is as it comes on
            const ahead = Array.from({ length: AHEAD.lead }, (_, i) => AHEAD.lead - i).find((d) => sinceLaid(h, h.along + d) > 0)!;
            expect(ahead).toBeGreaterThan(90);
            expect(ahead).toBeLessThan(180);
        }
    });

    it('are simply on once no train is laying the town', () => {
        expect(sinceLaid(townHolograms()[0], undefined)).toBe(Infinity);
    });
});
