import { figureMatrices } from '#lib/engine/voxels/figures/jointed-figures';
import { posedFigure, posedStances } from '#lib/engine/voxels/figures/person';
import { existsSync, readFileSync } from 'node:fs';
import { LAMPS_BEFORE } from '#lib/visit/street/folk/walk';
import { ALLEY_DOOR } from '#lib/visit/street/buildings/chase-alley';
import { describe, expect, it } from 'vitest';
import { ATLAS, cellOf, packCells } from '#lib/engine/effects/light/neon';
import { BLOCK_FILL, Material, type Block } from '#lib/engine/voxels/town';
import { fromSite, STREET_SITE } from '#lib/kit/atlas';
import { groundCells, STATIONS, wreckCells } from '#lib/visit/later/approach';
import { EYES, standAt, STREET_WAY } from '#lib/visit/street/buildings/stands';
import {
    ARCADE,
    BUILDINGS,
    FINE,
    FLOOR,
    GATE,
    HALF,
    LENGTH,
    MOUTH,
    PEOPLE,
    RAIL,
    ROAD,
    STALL_STEAM,
    TRAIN,
    trainAt,
    SIGNS,
    signCharacters,
    STOREY,
    streetBlocks,
    streetPoint,
    STREET_FEET,
    inBore,
    inPassage,
    inCafe,
    inAlley,
    DARK,
    ALLEYS,
    FIRST_LANE,
    SECOND_LANE,
    CAFE,
    CAFE_STEAM,
    CUP_STEAM,
    PAVED,
    STREET_FRAME
} from './street';
import { ARCADE_ROOM, STANDS } from './layout';
import { inWay } from '#lib/visit/street/town/clearance';
import { moverAt } from '#lib/engine/voxels/figures/movers';
import { critters } from '#lib/visit/street/folk/critters';
import { birds, drones, flyingLights, hoverCars } from '#lib/visit/street/town/sky';
import { BILLBOARDS, SCREENS_TURN, screenState, streetHolograms, streetScreens } from '#lib/visit/street/signage/ads';
import { EYES_IN_THE_DARK, LURK, lurks } from '#lib/visit/street/buildings/side-alleys';
import { gridOf } from './layout';
import { LAMP_COUNT } from '#lib/engine/effects/light/lamps';
import { FIXED_LIGHTS, lightsAt, strengthAt, trainLights } from '#lib/visit/street/signage/street-lights';
import { TRAIN_FLOOR } from '#lib/visit/street/ways/train';
import { neonState } from '#lib/visit/street/signage/street-neon';
import { seededRandom } from '#lib/_test/random';
import { integration } from '#lib/_test/integration';

const blocks = streetBlocks();
/** A cube's place in the world. */
const world = (b: Block) => STREET_FRAME.at(b.at);
const made = (material: number) => blocks.filter((b) => b.material === material);

describe('the street’s grid', () => {
    it('turns cubes into the world keeping its handedness, so their faces stay outward', () => {
        const [x, z] = [STREET_FRAME.x, STREET_FRAME.z];
        const y = [0, 1, 0];
        const det = x[0] * (y[1] * z[2] - y[2] * z[1]) - x[1] * (y[0] * z[2] - y[2] * z[0]) + x[2] * (y[0] * z[1] - y[1] * z[0]);
        expect(det).toBeCloseTo(1);
        expect(Math.hypot(...x)).toBeCloseTo(1);
        expect(Math.hypot(...z)).toBeCloseTo(1);
    });

    it('names the materials as the shader does', () => {
        const wgsl = readFileSync('src/lib/engine/shaders/wgsl/town.fragment.wgsl', 'utf8');
        for (const [name, id] of Object.entries(Material)) {
            const found = new RegExp(`const ${name.toUpperCase()}: f32 = (\\d+)\\.0;`).exec(wgsl);
            expect(found?.[1], name).toBe(String(id));
        }
    });
});

describe('the street', () => {
    it('runs from the landing straight away from the city, and stands clear of the water’s wrecks', () => {
        const [mx, , mz] = STREET_FRAME.at([0, 0, 0]);
        const [ex, , ez] = STREET_FRAME.at([0, 0, LENGTH]);
        expect(Math.hypot(ex + 624, ez + 8)).toBeGreaterThan(Math.hypot(mx + 624, mz + 8) + LENGTH - 1);
        const near = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[2] - b[2]) < 12;
        // (the great mouth gapes far below, under the street's end: not standing anywhere)
        const sample = blocks
            .filter((b) => b.material < Material.Gum)
            .filter((_, i) => i % 40 === 0)
            .map(world);
        for (const station of STATIONS.slice(1)) expect(sample.some((at) => near(at, station.position))).toBe(false);
        const wrecks = [...wreckCells(seededRandom(1)), ...groundCells()].filter((c) => c.at[1] > 6);
        expect(sample.some((at) => wrecks.some((w) => near(at, w.at)))).toBe(false);
    });

    it('has two rows of buildings of six to twelve storeys, no two neighbours alike', () => {
        for (const side of [1, -1]) {
            const row = BUILDINGS.filter((b) => b.side === side);
            expect(row.length).toBeGreaterThan(4);
            row.forEach((b, i) => {
                expect(b.storeys).toBeGreaterThanOrEqual(6);
                expect(b.storeys).toBeLessThanOrEqual(12);
                if (i) expect(b.storeys, `${side}:${i}`).not.toBe(row[i - 1].storeys);
            });
        }
        // dressed differently: balconies, fire escapes, setbacks, shutters and glass all appear
        const styles = BUILDINGS.map((b) => b.style);
        expect(styles.some((s) => s.balconies)).toBe(true);
        expect(styles.some((s) => s.fireEscape)).toBe(true);
        expect(styles.some((s) => s.setback !== undefined)).toBe(true);
        expect(new Set(styles.map((s) => s.shop)).size).toBe(2);
        expect(new Set(styles.map((s) => s.window)).size).toBeGreaterThan(1);
    });

    integration('has solid fronts: every slot of every building’s front is filled, windows and all', () => {
        const key = (side: number, y: number, s: number) => `${side}:${Math.round(y / FINE)}:${Math.round(s / FINE)}`;
        const filled = new Set(blocks.filter((b) => Math.abs(b.at[0]) > HALF - 0.1 && Math.abs(b.at[0]) < HALF + 4).map((b) => key(Math.sign(b.at[0]), b.at[1], b.at[2])));
        for (const b of BUILDINGS) {
            const top = FLOOR + b.storeys * STOREY;
            for (let s = b.s0 + FINE / 2; s < b.s1 - FINE; s += FINE)
                for (let y = FLOOR + FINE / 2; y < top - FINE; y += FINE)
                    // but where the line runs through them in its tunnel, the ways through to the quarter,
                    // the doors a way of the chase runs through, and the espresso bar's open front
                    if (
                        !inBore(b.side * HALF, y, s) &&
                        !inPassage(b.side * HALF, y, s) &&
                        !inCafe(b.side * HALF, y, s) &&
                        !inAlley(b.side * HALF, y, s) &&
                        !inWay(b.side * HALF, y, s)
                    )
                        expect(filled.has(key(b.side, y, s)), `${b.side} ${s} ${y}`).toBe(true);
        }
    });

    integration('has windows, most dark and some lit warm or cool, and things on the walls and roofs', () => {
        const lit = made(Material.Warm).length + made(Material.Cool).length;
        expect(lit).toBeGreaterThan(2000);
        expect(made(Material.Glass).length).toBeGreaterThan(lit / 2);
        expect(made(Material.Cool).length).toBeGreaterThan(500);
        for (const m of [Material.Trim, Material.Metal, Material.Awning, Material.Roof, Material.Stone]) expect(made(m).length, String(m)).toBeGreaterThan(500);
        // on the roofs: something stands over the parapet of most buildings
        const crowned = BUILDINGS.filter((b) => {
            const top = FLOOR + b.storeys * STOREY;
            return blocks.some((c) => c.at[1] > top + 2.5 && c.at[2] > b.s0 && c.at[2] < b.s1 && Math.sign(c.at[0]) === b.side && Math.abs(c.at[0]) < HALF + b.depth);
        });
        expect(crowned.length).toBeGreaterThan(BUILDINGS.length / 2);
    });

    it('has more city behind it, taller, so the view never ends in nothing', () => {
        for (const side of [1, -1]) {
            const far = blocks.filter((b) => b.at[0] * side > HALF + 20);
            expect(far.length).toBeGreaterThan(5000);
            expect(far.reduce((high, b) => Math.max(high, b.at[1]), 0)).toBeGreaterThan(150);
        }
        expect(blocks.some((b) => b.at[2] > LENGTH + 33 && b.at[1] > 100)).toBe(true);
    });

    integration('leaves the way clear: nothing in the eyes from the door to the shut end, and the door open', () => {
        // tentacles, the portal and the lash are hidden until the turn and the fall
        const hidden: number[] = [Material.Tendril, Material.Gloom, Material.Portal, Material.Veil, Material.Lash, Material.Grasp, Material.Gum, Material.Tooth, Material.Feeler];
        const solid = blocks.filter((b) => !hidden.includes(b.material)).map(world);
        // down in the street: from where the station's stairs come down to the arcade's door
        for (let s = STREET_WAY.distanceTo('mouth'); s <= STREET_WAY.length; s += 1) {
            const { at } = STREET_WAY.pointOn(s);
            const inTheWay = solid.filter((c) => Math.hypot(c[0] - at[0], c[2] - at[2]) < 2.5 && c[1] > at[1] - 0.5 && c[1] < at[1] + 9);
            expect(inTheWay, `at ${s}`).toEqual([]);
        }
        // its doors are glass the page slides (`glass.ts`), never cubes
        const doorway = blocks.filter(
            (b) => b.at[2] > ARCADE.s - 0.5 && b.at[2] < ARCADE.s + 1.5 && Math.abs(b.at[0]) < ARCADE.door.half - 1 && b.at[1] > FLOOR + 1 && b.at[1] < FLOOR + ARCADE.door.high - 1
        );
        expect(doorway).toEqual([]);
        // the room inside is the arcade's to build: nothing of the street's stands in it
        expect(
            blocks.filter(
                (b) =>
                    Math.abs(b.at[0]) < ARCADE_ROOM.half &&
                    b.at[1] > FLOOR + 0.5 &&
                    b.at[1] < FLOOR + ARCADE_ROOM.high &&
                    b.at[2] > ARCADE_ROOM.s &&
                    b.at[2] < ARCADE_ROOM.s + ARCADE_ROOM.deep
            )
        ).toEqual([]);
        // lit neon round it
        expect(made(Material.Neon).some((b) => Math.abs(b.at[0]) < ARCADE.door.half + 1 && b.at[2] < ARCADE.s + 1)).toBe(true);
    });

    it('has a road under every step, gate to arcade, its top just under the feet', () => {
        const road = new Set(
            [...made(Material.Asphalt), ...made(Material.Paint), ...made(Material.Trim), ...made(Material.Ours)]
                .filter((b) => b.at[1] < ROAD)
                .map((b) => `${Math.floor(b.at[0] / FINE)},${Math.floor(b.at[2] / FINE)}`)
        );
        for (let s = GATE.s + 1; s < ARCADE.s; s += FINE)
            for (const u of [-6, -2, 0.4, 3, 6]) expect(road.has(`${Math.floor(u / FINE)},${Math.floor(s / FINE)}`), `${u}, ${s}`).toBe(true);
        // over the sea's floor, so the floor never shows through it
        expect(Math.min(...made(Material.Asphalt).map((b) => b.at[1] - FINE / 2))).toBe(FLOOR);
        for (const id of ['door', 'stall', 'mouth'] as const) {
            expect(STREET_WAY.feet[id][1]).toBe(STREET_FEET);
            expect(standAt(id).position[1]).toBe(STREET_FEET + EYES);
        }
        expect(STREET_FEET).toBeGreaterThan(ROAD);
        // the road's slabs are drawn to meet (the shader undoes the gap every cube has)
        const vertex = readFileSync('src/lib/engine/shaders/wgsl/town.vertex.wgsl', 'utf8');
        expect(vertex).toContain(`1.0 / ${BLOCK_FILL}`);
    });

    integration('is closed in: from every stand, wherever you look level or a little up, a wall is near', () => {
        // what stands where, in cells of the coarse grid of the street's own frame
        const key = (u: number, y: number, s: number) => `${Math.floor(u / 1.5)},${Math.floor(y / 1.5)},${Math.floor(s / 1.5)}`;
        const filled = new Set<string>();
        for (const b of blocks) {
            if (b.material === Material.Tendril || b.material === Material.Gloom || b.material === Material.Grasp || b.material >= Material.Gum) continue;
            const half = b.size / 2;
            for (let u = b.at[0] - half + 0.1; u < b.at[0] + half; u += 0.75)
                for (let y = b.at[1] - half + 0.1; y < b.at[1] + half; y += 0.75) for (let s = b.at[2] - half + 0.1; s < b.at[2] + half; s += 0.75) filled.add(key(u, y, s));
        }
        // the arcade's way in is no hole: its glass doors, and its room behind them
        for (let u = -ARCADE.door.half; u <= ARCADE.door.half; u += 0.75) for (let y = FLOOR; y < FLOOR + ARCADE.door.high; y += 0.75) filled.add(key(u, y, ARCADE.s + FINE / 2));
        const [ox, , oz] = STREET_FRAME.at([0, 0, 0]);
        const local = ([x, , z]: number[]) => {
            const [dx, dz] = [x - ox, z - oz];
            return {
                u: dx * STREET_FRAME.x[0] + dz * STREET_FRAME.x[2],
                s: dx * STREET_FRAME.z[0] + dz * STREET_FRAME.z[2]
            };
        };
        for (const id of ['mouth', 'stall', 'alley', 'backalley', 'door'] as const) {
            const { u, s } = local(STREET_WAY.feet[id]);
            const eyes = standAt(id).position[1];
            for (const up of [0, 0.08, 0.16])
                for (let turn = 0; turn < 360; turn += 3) {
                    const a = (turn * Math.PI) / 180;
                    let hit = false;
                    for (let d = 1; d < LENGTH + 230 && !hit; d += 0.75) hit = filled.has(key(u + Math.sin(a) * d, eyes + d * up, s + Math.cos(a) * d));
                    expect(hit, `${id}, ${turn}°, ${up} up`).toBe(true);
                }
        }
        // and turned round at the start, the street is shut a few strides behind you
        const { u, s } = local(STREET_WAY.feet.mouth);
        const back = Array.from({ length: 40 }, (_, d) => key(u, STREET_FEET + 4, s - d));
        expect(back.some((k) => filled.has(k))).toBe(true);
    });

    it('grows tentacles into the street, to be shown only once the world has turned', () => {
        const tentacles = made(Material.Tendril);
        expect(tentacles.length).toBeGreaterThan(100);
        expect(tentacles.some((b) => Math.abs(b.at[0]) < HALF - 4)).toBe(true);
        const roots = tentacles.filter((b) => b.along === 0);
        expect(roots.every((b) => Math.abs(Math.abs(b.at[0]) - HALF) < 3.6)).toBe(true);
    });

    it('has lanterns of their own seeds, strung across the street over the eyes', () => {
        const lanterns = made(Material.Lantern);
        expect(lanterns.length).toBeGreaterThan(40);
        // each its own seed: they go out one by one
        expect(new Set(lanterns.map((b) => b.seed)).size).toBeGreaterThan(20);
        for (const b of lanterns) if (Math.abs(b.at[0]) < HALF - 7.5) expect(b.at[1]).toBeGreaterThan(STREET_FEET + 6.4);
    });
});

describe('the street’s signs', () => {
    it('are Japanese and English together, each hung in the street', () => {
        const japanese = SIGNS.filter((s) => new RegExp('[\\u3000-\\u9fff]').test(s.text));
        expect(japanese.length).toBeGreaterThan(4);
        expect(SIGNS.length - japanese.length).toBeGreaterThan(2);
        const [ox, , oz] = STREET_FRAME.at([0, 0, 0]);
        // (the welcome tower's are out on the line, for the train)
        for (const sign of SIGNS.filter((s) => s.on !== 'ride')) {
            const s = (sign.at[0] - ox) * STREET_FRAME.z[0] + (sign.at[2] - oz) * STREET_FRAME.z[2];
            expect(s, sign.id).toBeGreaterThan(GATE.s);
            expect(s, sign.id).toBeLessThanOrEqual(ARCADE.s);
        }
        expect(SIGNS.map((s) => s.text)).toEqual(expect.arrayContaining(['FOUR NINES', 'フォーナインズ']));
        expect(SIGNS.filter((s) => s.flicker === 'odd').map((s) => s.text)).toEqual(['クラブ', '見']);
    });

    it('use only characters the Japanese font was cut down to', () => {
        const list = 'static/fonts/noto-sans-jp-subset.txt';
        expect(existsSync(list), `${list} is made by scripts/subset-jp.mjs`).toBe(true);
        const kept = new Set(readFileSync(list, 'utf8').trim());
        const missing = [...signCharacters()].filter((c) => /[^\x20-\x7e]/.test(c) && !kept.has(c));
        expect(missing).toEqual([]);
    });
});

describe('the train over the rail', () => {
    const passes = () => {
        const out: { from: number; to: number; first: number; last: number }[] = [];
        let open: (typeof out)[number] | undefined;
        for (let t = 0; t < 400; t += 0.05) {
            const at = trainAt(t);
            if (at === undefined) {
                if (open) out.push(open);
                open = undefined;
            } else if (!open) open = { from: t, to: t, first: at, last: at };
            else Object.assign(open, { to: t, last: at });
        }
        return out;
    };

    it('comes by now and then, 40 to 60 seconds apart, never the same gap twice', () => {
        expect(trainAt(0)).toBeUndefined();
        const all = passes();
        expect(all.length).toBeGreaterThan(4);
        expect(all[0].from).toBeCloseTo(TRAIN.first, 0);
        const gaps = all.slice(1).map((p, i) => p.from - all[i].to);
        for (const gap of gaps) {
            expect(gap).toBeGreaterThanOrEqual(TRAIN.every[0] - 0.1);
            expect(gap).toBeLessThanOrEqual(TRAIN.every[1] + 0.1);
        }
        expect(new Set(gaps.map((g) => g.toFixed(1))).size).toBeGreaterThan(1);
    });

    it('crosses the whole street each time, one way then the other, at its speed', () => {
        const all = passes();
        for (const p of all) {
            // from out of sight on one side to out of sight on the other
            expect(Math.min(Math.abs(p.first), Math.abs(p.last))).toBeGreaterThan(HALF + 30);
            expect(Math.sign(p.first)).not.toBe(Math.sign(p.last));
            expect(Math.abs(p.last - p.first) / (p.to - p.from)).toBeCloseTo(TRAIN.speed, -1);
        }
        expect(Math.sign(all[0].first)).not.toBe(Math.sign(all[1].first));
    });

    it('is built over the rail, its windows lit, and moved by the shader alone', () => {
        const body = made(Material.Train);
        const lit = made(Material.TrainLit);
        expect(body.length).toBeGreaterThan(300);
        expect(lit.length).toBeGreaterThan(40);
        for (const b of [...body, ...lit]) {
            expect(b.at[1]).toBeGreaterThan(RAIL.y + 1.5);
            expect(Math.abs(b.at[2] - RAIL.s)).toBeLessThanOrEqual(TRAIN.half);
        }
        const vertex = readFileSync('src/lib/engine/shaders/wgsl/town.vertex.wgsl', 'utf8');
        expect(vertex).toContain(`material > ${Material.Train - 0.5} && material < ${Material.TrainLit + 0.5}`);
    });
});

describe('the stall’s steam', () => {
    it('rises off the pot under the awning, and drifts out into the street', () => {
        const [ox, , oz] = STREET_FRAME.at([0, 0, 0]);
        const u = (x: number, z: number) => -((x - ox) * STREET_FRAME.x[0] + (z - oz) * STREET_FRAME.x[2]);
        const at = STALL_STEAM.at;
        expect(Math.abs(u(at[0], at[2]))).toBeGreaterThan(HALF - 3);
        const drifted = u(at[0] + STALL_STEAM.drift[0], at[2] + STALL_STEAM.drift[1]);
        expect(Math.abs(drifted)).toBeLessThan(Math.abs(u(at[0], at[2])));
    });
});

describe('the espresso bar', () => {
    const [s0, s1] = [CAFE.s, CAFE.s + CAFE.long];
    const building = BUILDINGS.find((b) => b.side === CAFE.side && b.s0 <= s0 && b.s1 >= s1)!;

    it('takes its building’s seed, so it meets the same end as the floors over it', () => {
        const brass = made(Material.Brass);
        expect(brass.length).toBeGreaterThan(40);
        expect(brass.every((b) => b.seed === building.seed)).toBe(true);
    });

    it('has its building’s shopfront taken out, so nothing of it stands in the room', () => {
        const strays = blocks.filter((b) => b.seed === building.seed && [Material.Warm, Material.Cool, Material.Awning].includes(b.material as never) && inCafe(...b.at));
        expect(strays).toEqual([]);
    });

    integration('is closed at the back, the sides and overhead: no way to see into the building', () => {
        const filled = new Set(blocks.map((b) => b.at.join()));
        const there = (d: number, y: number, s: number) => filled.has([CAFE.side * (HALF + d), y, s].join());
        const half = FINE / 2;
        for (let y = PAVED + half; y < FLOOR + CAFE.high; y += FINE) {
            for (let s = s0 + half; s < s1; s += FINE) expect(there(CAFE.deep - half, y, s), `back ${y} ${s}`).toBe(true);
            for (let d = half; d < CAFE.deep; d += FINE) for (const s of [s0 + half, s1 - half]) expect(there(d, y, s), `side ${d} ${y} ${s}`).toBe(true);
        }
        for (let d = half; d < CAFE.deep; d += FINE) for (let s = s0 + half; s < s1; s += FINE) expect(there(d, FLOOR + CAFE.high - half, s), `ceiling ${d} ${s}`).toBe(true);
    });

    it('has its name flat on the front, facing across to whoever stands before it', () => {
        const sign = SIGNS.find((s) => s.id === 'caffe')!;
        expect(sign.faces).toBe('across');
        const { out } = neonState({ ...sign, anger: 0 }, -Math.PI / 2);
        const [at, middle] = [sign.at, STREET_FRAME.at([0, 0, CAFE.s + CAFE.long / 2])];
        // `out` is behind its face: away from the road, into the wall
        expect(out[0] * (middle[0] - at[0]) + out[1] * (middle[2] - at[2])).toBeLessThan(-5);
    });

    it('steams off its machine, out toward the street', () => {
        const [ox, , oz] = STREET_FRAME.at([0, 0, 0]);
        const across = (x: number, z: number) => Math.abs((x - ox) * STREET_FRAME.x[0] + (z - oz) * STREET_FRAME.x[2]);
        const { at, drift } = CAFE_STEAM;
        expect(across(at[0], at[2])).toBeGreaterThan(HALF);
        expect(across(at[0] + drift[0], at[2] + drift[1])).toBeLessThan(across(at[0], at[2]));
    });

    it('steams off a cup on each of its tables, out on the pavement', () => {
        const [ox, , oz] = STREET_FRAME.at([0, 0, 0]);
        expect(CUP_STEAM).toHaveLength(2);
        for (const { at } of CUP_STEAM) expect(Math.abs((at[0] - ox) * STREET_FRAME.x[0] + (at[2] - oz) * STREET_FRAME.x[2])).toBeLessThan(HALF);
    });
});

describe('the side alleys', () => {
    const filled = new Set(blocks.map((b) => b.at.join()));
    const half = FINE / 2;

    it('are two either side and two more, apart from one another, in the long stretch past the espresso bar', () => {
        expect(ALLEYS.map((a) => a.side).sort()).toEqual([-1, -1, -1, 1, 1, 1]);
        for (const a of ALLEYS) {
            expect(a.s).toBeGreaterThan(CAFE.s + CAFE.long);
            expect(a.s + a.wide).toBeLessThan(ARCADE.s);
            // a gap between neighbours on one side, wide enough to walk
            for (const b of ALLEYS.filter((o) => o !== a && o.side === a.side && o.s > a.s)) expect(b.s - (a.s + a.wide)).toBeGreaterThan(4);
        }
    });

    it('keeps the old four where they were, and the two of the first walk after them in the list', () => {
        expect(ALLEYS.slice(0, 4).map((a) => [a.s, a.side])).toEqual([
            [108, -1],
            [133.5, 1],
            [162, -1],
            [186, 1]
        ]);
        expect(ALLEYS.slice(4)).toEqual([FIRST_LANE, SECOND_LANE]);
        expect(FIRST_LANE.s).toBeLessThan(SECOND_LANE.s);
        expect(FIRST_LANE.s).toBeGreaterThan(STANDS.alley);
        expect(FIRST_LANE.s - (CAFE.s + CAFE.long)).toBeGreaterThan(20);
        // the first on the right, the second on the left, well on, and both much longer than the rest
        expect([FIRST_LANE.side, SECOND_LANE.side]).toEqual([1, -1]);
        expect(SECOND_LANE.s).toBeGreaterThan(STANDS.backalley);
        expect(SECOND_LANE.s - FIRST_LANE.s).toBeGreaterThan(40);
        for (const lane of [FIRST_LANE, SECOND_LANE]) for (const a of ALLEYS.slice(0, 4)) expect(lane.deep).toBeGreaterThan(a.deep * 1.5);
    });

    it('lets the eye run the whole length of the two long ones, with no wall of the city across them', () => {
        const eye = STREET_FEET + EYES - 1;
        for (const a of [FIRST_LANE, SECOND_LANE]) {
            const mid = a.s + a.wide / 2;
            // (the cubes on the eye's line down the middle, once; then each step along it)
            const line = blocks.filter((b) => Math.abs(b.at[1] - eye) <= b.size / 2 && Math.abs(b.at[2] - mid) <= b.size / 2 && b.at[0] * a.side - HALF > 0);
            for (let d = 2; d < a.deep - 1; d += 1.5) {
                const u = a.side * (HALF + d);
                const across = line.filter((b) => Math.abs(b.at[0] - u) <= b.size / 2);
                expect(across, `${a.s} ${d}`).toEqual([]);
            }
        }
    });

    it('are dead ends: walled at the back and sides and roofed, no way through for the eye', () => {
        for (const a of ALLEYS) {
            const there = (d: number, y: number, s: number) => filled.has([a.side * (HALF + d), y, s].join());
            for (let y = PAVED + half; y < FLOOR + a.high; y += FINE) {
                for (let s = a.s + half; s < a.s + a.wide; s += FINE) expect(there(a.deep - half, y, s), `back ${a.s} ${y} ${s}`).toBe(true);
                for (let d = half; d < a.deep; d += FINE) for (const s of [a.s + half, a.s + a.wide - half]) expect(there(d, y, s), `side ${a.s} ${d} ${y}`).toBe(true);
            }
        }
    });

    it('has one with no light at all: black inside, unlit round its mouth, no lamp or advert', () => {
        const inside = (b: Block) => {
            const d = b.at[0] * DARK.side - HALF;
            return d > 3 && d < DARK.deep && b.at[2] > DARK.s && b.at[2] < DARK.s + DARK.wide;
        };
        const lit = [Material.Warm, Material.Cool, Material.Screen, Material.Neon, Material.Lantern];
        expect(made(Material.Void).length).toBeGreaterThan(500);
        expect(blocks.filter((b) => inside(b) && lit.includes(b.material as never))).toEqual([]);
        // (and the chase's alley has eyes of its own, in its doorway)
        const doorway = (b: Block) => Math.abs(b.at[0] - ALLEY_DOOR.u) < 2 && Math.abs(b.at[1] - ALLEY_DOOR.y) < 1.5;
        expect(made(Material.Watching).every((b) => inside(b) || doorway(b))).toBe(true);
        expect(made(Material.Watching).filter(doorway).length).toBeGreaterThan(0);
        const middle = streetPoint(DARK.s + DARK.wide / 2, DARK.side * HALF, FLOOR + 6);
        for (const light of FIXED_LIGHTS) {
            const far = Math.hypot(light.at[0] - middle[0], light.at[2] - middle[2]);
            expect(far).toBeGreaterThan(light.radius - 2);
        }
        for (const h of streetHolograms()) expect(Math.hypot(h.at[0] - middle[0], h.at[2] - middle[2])).toBeGreaterThan(8);
    });

    it('is heard as you come by its mouth, and not again for a while', () => {
        const mouth = DARK.s + DARK.wide / 2;
        expect(lurks(mouth, LURK.again)).toBe(true);
        expect(lurks(mouth, LURK.again - 1)).toBe(false);
        expect(lurks(mouth + LURK.within + 1, LURK.again)).toBe(false);
    });

    it('has eyes in it of more than one size, all within it', () => {
        const sizes = new Set(EYES_IN_THE_DARK.map(([, , , size]) => size));
        expect(sizes.size).toBeGreaterThan(1);
        for (const [d, along, y, size] of EYES_IN_THE_DARK) {
            expect(d).toBeLessThan(DARK.deep - 1);
            expect(along + size * 3).toBeLessThan(DARK.wide);
            expect(y + size).toBeLessThan(DARK.high);
        }
    });

    it('has something in the dark that reaches out over the street once the world turns', () => {
        const arms = made(Material.Gloom).filter((b) => Math.abs(b.at[2] - (DARK.s + DARK.wide / 2)) < 30);
        expect(arms.some((b) => b.at[0] * DARK.side > HALF + 12)).toBe(true);
        // and right across to the far side of the road, all of it over your head
        expect(arms.some((b) => b.at[0] * DARK.side < -5)).toBe(true);
        const over = arms.filter((b) => Math.abs(b.at[0]) < 4);
        expect(over.every((b) => b.at[1] > STREET_FEET + EYES)).toBe(true);
    });

    it('have nothing of their buildings lit across their mouths', () => {
        const lit = [Material.Warm, Material.Cool, Material.Awning] as number[];
        const strays = blocks.filter((b) => lit.includes(b.material) && Math.abs(b.at[0]) < HALF + 3 && inAlley(...b.at));
        expect(strays).toEqual([]);
    });
});

describe('the street’s lights', () => {
    const eye = streetPoint(80, 0, 8);

    it('are no more than the shader takes, which it counts the same', () => {
        const wgsl = readFileSync('src/lib/engine/shaders/wgsl/town.fragment.wgsl', 'utf8');
        expect(wgsl).toContain(`const LAMP_COUNT: u32 = ${LAMP_COUNT}u;`);
        expect(FIXED_LIGHTS.length).toBeGreaterThan(LAMP_COUNT - 2);
        expect(lightsAt({ time: 1, eye, train: 0 })).toHaveLength(LAMP_COUNT);
    });

    it('take the nearest of the standing ones, whatever passes first', () => {
        const near = streetPoint(CAFE.s + CAFE.long / 2, -(HALF - 2), FLOOR + 7);
        // (the walk's lamps, lit, come first wherever they are: none lit here)
        const lit = lightsAt({ time: 0, eye: near, steady: true, lanes: LAMPS_BEFORE.map(() => 0) });
        expect(lit[0].at.map(Math.round)).toEqual(near.map(Math.round));
        const passing = [{ at: eye, radius: 5, colour: [1, 0, 0] as [number, number, number] }];
        expect(lightsAt({ time: 0, eye, passing })[0]).toBe(passing[0]);
    });

    it('wash the street from under the train while it is over it, and not while it is away', () => {
        expect(trainLights(0).length).toBeGreaterThan(0);
        expect(trainLights(0).every((l) => l.at[1] < TRAIN_FLOOR)).toBe(true);
        expect(trainLights(400)).toEqual([]);
        expect(trainLights(undefined)).toEqual([]);
    });

    it('stutter in the alleys, and hold steady when less motion is asked for', () => {
        const levels = new Set(Array.from({ length: 80 }, (_, i) => strengthAt('stutter', 3, i / 11)));
        expect(levels.size).toBeGreaterThan(1);
        const still = (time: number) => lightsAt({ time, eye, steady: true }).map((l) => l.colour);
        expect(still(0.4)).toEqual(still(7.7));
    });
});

describe('what else moves, and the adverts', () => {
    it('flies hover cars and drones over the street, clear above your head', () => {
        for (const m of [...hoverCars(), ...drones(), ...birds()]) for (const [, y] of m.way) expect(y).toBeGreaterThan(STREET_FEET + 15);
        expect(hoverCars().length).toBeGreaterThanOrEqual(6);
        expect(drones().length).toBeGreaterThanOrEqual(6);
    });

    it('keeps the cats and the paper clear of where you walk', () => {
        const walk = Array.from({ length: 400 }, (_, i) => gridOf(STREET_WAY.pointOn(STREET_WAY.distanceTo('mouth') + i * 0.6).at));
        for (const m of critters())
            for (let t = 0; t < 60; t += 0.5) {
                const [u, , s] = gridOf(moverAt(m, t).at);
                const near = Math.min(...walk.map(([wu, , ws]) => Math.hypot(u - wu, s - ws)));
                expect(near, `${m.seed} at ${t}`).toBeGreaterThan(2.4);
            }
    });

    it('lights the ground under whatever flies nearest, three at most', () => {
        const eye = streetPoint(100, 0, 8);
        const lit = flyingLights([...hoverCars(), ...drones()], 2, eye);
        expect(lit).toHaveLength(3);
        expect(flyingLights([], 2, eye)).toEqual([]);
    });

    it('has adverts: moving screens on both sides, holograms, and trains every few seconds', () => {
        for (const side of [1, -1]) expect(made(Material.Billboard).filter((b) => Math.sign(b.at[0]) === side).length).toBeGreaterThan(200);
        expect(streetHolograms().length).toBeGreaterThanOrEqual(8);
        expect(TRAIN.every[1]).toBeLessThanOrEqual(22);
    });
});

describe('the street in the world', () => {
    it('stands wholly in the ground the atlas keeps for it, so nothing of the city grows into it', () => {
        const outside = blocks.map(world).filter(([x, , z]) => fromSite(STREET_SITE, x, z) > 0);
        expect(outside).toEqual([]);
        // measured from where the atlas says, running away from the harbour
        expect(streetPoint(-MOUTH, 0, STREET_SITE.origin[1])).toEqual(STREET_SITE.origin);
    });
});

describe('the people in the street', () => {
    it('are jointed people, out of the way you walk, none built into the street’s cubes', () => {
        const stances = posedStances(PEOPLE, STREET_FRAME, 0);
        const matrices = figureMatrices(PEOPLE.map(posedFigure), stances);
        expect(matrices.length / 16).toBeGreaterThan(PEOPLE.length * 80);
        // clear of the middle of the road, where you walk
        for (const person of PEOPLE) expect(Math.abs(person.at[0])).toBeGreaterThan(4);
        const flesh = blocks.filter((b) => [Material.Skin, Material.Cloth, Material.Hair].includes(b.material as never));
        expect(flesh).toEqual([]);
        // the cook and the barista
        expect(PEOPLE.filter((p) => p.pose === 'work')).toHaveLength(2);
        expect(PEOPLE.filter((p) => p.pose === 'umbrella').length).toBeGreaterThanOrEqual(3);
    });
});

describe('the screens on the walls', () => {
    const screens = streetScreens();

    it('have someone talking on some of them, both sides of the street', () => {
        const talkers = screens.filter((s) => s.shows === 'talker');
        expect(talkers.length).toBeGreaterThanOrEqual(6);
        expect(new Set(BILLBOARDS.filter((b) => b.talks).map((b) => b.side)).size).toBe(2);
        expect(talkers.length).toBeLessThan(screens.length);
    });

    it('do not cover one another', () => {
        for (const [i, a] of BILLBOARDS.entries())
            for (const b of BILLBOARDS.slice(i + 1)) {
                if (a.side !== b.side) continue;
                const apart = a.s + a.long <= b.s || b.s + b.long <= a.s || a.y + a.high <= b.y || b.y + b.high <= a.y;
                expect(apart, `${a.s} and ${b.s}`).toBe(true);
            }
    });

    it('mind their own business until the street stares, then every one goes wrong together', () => {
        const all = SCREENS_TURN.over;
        screens.forEach((_, i) => {
            expect(screenState(i, 1, undefined, undefined)).toEqual({ on: 1, look: 0, anger: 0 });
            expect(screenState(i, 1, all, undefined).look).toBe(1);
            expect(screenState(i, 1, all, undefined).anger).toBe(0);
            expect(screenState(i, 1, all, 100).anger).toBe(1);
        });
        // all in the same moment
        const midway = screens.map((_, i) => screenState(i, 1, 0.1, undefined).look);
        expect(new Set(midway).size).toBe(1);
        expect(screens.every((_, i) => screenState(i, 1, 0, undefined, true).look === 1)).toBe(true);
    });

    it('show an eye only once they look', () => {
        const matrices = () => {
            const out = new Float32Array(screens.length * 16);
            screens.forEach((screen, i) => screen.writeMatrix(out, i * 16));
            return out;
        };
        const calm = matrices();
        screens.forEach((screen, i) => {
            const drawn = calm.subarray(i * 16, i * 16 + 16).some((v) => v !== 0);
            expect(drawn).toBe(screen.shows === 'talker');
        });
        screens.forEach((screen) => screen.set({ on: 1, look: 1, anger: 0 }));
        const looking = matrices();
        screens.forEach((_, i) => expect(looking[i * 16 + 15]).toBe(1));
    });
});

describe('the street’s signs, lettered in one picture', () => {
    it('all fit in it: a sign set down past its edge shows no words', () => {
        const cells = SIGNS.map(cellOf);
        const at = packCells(cells);
        at.forEach((p, i) => {
            expect(p.x + cells[i].wide, SIGNS[i].id).toBeLessThanOrEqual(ATLAS.width);
            expect(p.y + cells[i].high, SIGNS[i].id).toBeLessThanOrEqual(ATLAS.height);
        });
    });
});
