import { MOUTHS } from '#lib/visit/street/plunge/mouth';
import { readFileSync } from 'node:fs';
import { DUCK } from '#lib/visit/street/plunge/duck';
import { describe, expect, it } from 'vitest';
import {
    ALIVE,
    aliveAt,
    BREACH,
    CLIFF,
    SHUTTER,
    COLLAPSE,
    collapses,
    droppedBy,
    releaseAt,
    slabOf,
    FALL,
    FATE_SALT,
    fateOf,
    FLICKER_MOST,
    WAVE,
    HOLE,
    inPit,
    KEPT,
    LEDGE,
    LONG_AGO,
    onLedge,
    PIT,
    suckedAt,
    suckedBy,
    TEAR,
    tearOf,
    since,
    SPAN,
    STREET_HALF,
    STRETCHES
} from './alive';
import { CHASE_EDGE, LEGS, RUNS, wordsOf } from '#lib/visit/street/ways/street-chase';
import { BREAK_SEED } from '#lib/visit/street/ways/train';
import { Material } from '#lib/engine/voxels/town';
import { ARCADE, BUILDINGS, FLOOR, GATE, HALF, LINE, RAIL, STANDS, streetBlocks, TRAIN, WRECK } from '#lib/visit/street/street';
import { PASSAGES, SHOTENGAI } from './quarter';
import { WAYS } from './alive';
import { integration } from '#lib/_test/integration';

const fragment = readFileSync('src/lib/engine/shaders/wgsl/town.fragment.wgsl', 'utf8');
const chunk = readFileSync('src/lib/engine/shaders/wgsl/chunks/alive.wgsl', 'utf8');
const constant = (name: string) => Number(new RegExp(`const ${name} = (-?[\\d.]+);`).exec(chunk)?.[1]);
const vector = (name: string) => new RegExp(`const ${name} = vec4<f32>\\(([^)]*)\\);`).exec(chunk)?.[1].split(',').map(Number);

describe('the overrun look', () => {
    it('runs a slow wave, never strobing, and has no banded red and white tear', () => {
        // the wave's crests pass a point under once a second
        expect(1 / WAVE.every).toBeLessThanOrEqual(FLICKER_MOST);
        expect(WAVE.run).toBeLessThan(WAVE.every);
        expect(fragment).not.toContain('vec3<f32>(0.9, 0.95, 1.0), band');
        expect(fragment).not.toContain('floor(time * 14.0)');
    });
});

describe('the red rippling out of the mouth', () => {
    it('begins at the mouth that bursts over the arcade, not along the street', () => {
        const [u, y, s] = MOUTHS[1].at;
        expect(ALIVE.mouth).toEqual([s, u, y]);
        expect(MOUTHS[1].breaks?.beat).toBe('seen');
        expect(chunk).toMatch(/let reach = length\(vec3<f32>\(at\.x - ALIVE_MOUTH\.x, at\.y - ALIVE_MOUTH\.y, p\.y - ALIVE_MOUTH\.z\)\)/);
    });

    it('is seen travelling: a hot rim on the front, none before it or after', () => {
        expect(chunk).toContain('fn aliveCrest(');
        expect(fragment).toContain('aliveCrest(input.vWorldPos)');
    });
});

describe('the street coming alive', () => {
    it('keeps the shader’s numbers the same as its own', () => {
        expect(constant('ALIVE_FROM')).toBe(ALIVE.from);
        expect(constant('ALIVE_SPEED')).toBe(ALIVE.speed);
        expect(constant('ALIVE_RAMP')).toBe(ALIVE.ramp);
        expect(chunk).toContain(`ALIVE_MOUTH = vec3<f32>(${ALIVE.mouth.map((v) => v.toFixed(1)).join(', ')})`);
        expect(constant('ALIVE_HEAVE')).toBe(ALIVE.heave);
        expect(constant('ALIVE_LOW')).toBe(ALIVE.low);
        expect(constant('ALIVE_LOOSE')).toBe(ALIVE.loose);
        expect(constant('ALIVE_DECAY')).toBe(ALIVE.decay);
        expect(constant('STREET_HALF')).toBe(STREET_HALF);
        expect(constant('FATE_SALT')).toBe(FATE_SALT);
        expect(constant('DISSOLVE')).toBe(ALIVE.dissolve);
        expect(constant('FLOOR_Y')).toBe(FLOOR);
        expect(constant('FALL_SPEED')).toBe(FALL.speed);
        expect(constant('FALL_SLAB')).toBe(FALL.slab);
        expect(constant('FALL_JITTER')).toBe(FALL.jitter);
        expect(constant('FALL_RISE')).toBe(FALL.rise);
        expect(constant('FALL_WARN')).toBe(FALL.warn);
        expect(constant('FALL_G')).toBe(FALL.g);
        expect(constant('FALL_GONE')).toBe(FALL.gone);
        expect(constant('FALL_YANK')).toBe(FALL.yank);
        expect(constant('COLLAPSE_OUT')).toBe(COLLAPSE.out);
        expect(constant('COLLAPSE_LEFT')).toBe(COLLAPSE.left);
        expect(constant('SPAN_SPEED')).toBe(SPAN.speed);
        expect(constant('SPAN_GONE')).toBe(SPAN.gone);
        // the first on the city's own clock, the rest on theirs
        expect(constant('FIRST_FOOT')).toBe(STRETCHES[0].foot);
        expect(constant('FIRST_TOP')).toBe(STRETCHES[0].top);
        expect(vector('FALL_FOOT')).toEqual(STRETCHES.slice(1).map((s) => s.foot));
        expect(vector('FALL_TOP')).toEqual(STRETCHES.slice(1).map((s) => s.top));
        expect(constant('SPAN_U0')).toBe(SPAN.u0);
        expect(constant('SPAN_U1')).toBe(SPAN.u1);
        expect(constant('SPAN_HALF')).toBe(SPAN.half);
        expect(constant('RAIL_S')).toBe(RAIL.s);
        expect(constant('CLIFF_NEAR')).toBe(CLIFF.near);
        expect(constant('CLIFF_BACK')).toBe(CLIFF.back);
        expect(constant('CLIFF_FAR')).toBe(CLIFF.far);
        expect(constant('CLIFF_HALF')).toBe(CLIFF.half);
        expect(constant('CLIFF_SINK')).toBe(CLIFF.sink);
        expect(constant('CLIFF_AT')).toBe(CLIFF.at);
        expect(constant('SHUTTER_HOLD')).toBe(SHUTTER.hold);
        expect(constant('SHUTTER_CAP')).toBe(SHUTTER.cap);
        expect(constant('SHUTTER_AFTER')).toBeCloseTo(SHUTTER.after);
        expect(constant('BREACH_S0')).toBe(BREACH.s0);
        expect(constant('BREACH_END')).toBe(BREACH.end);
        expect(constant('BREACH_EDGE')).toBe(BREACH.edge);
        expect(constant('BREACH_HALF')).toBe(BREACH.half);
        expect(constant('BREACH_FLOOR')).toBe(BREACH.floor);
        expect(constant('BREACH_DROP')).toBe(BREACH.drop);
        expect(constant('BREACH_LAST')).toBe(BREACH.last);
        expect(constant('BREACH_FAR')).toBe(BREACH.frontFar);
        expect(constant('BREACH_NEAR')).toBe(BREACH.frontNear);
        expect(constant('CLIFF_SHALLOW')).toBe(CLIFF.depth[0]);
        expect(constant('CLIFF_DEEP')).toBe(CLIFF.depth[1]);
        expect(constant('WAYS_U0')).toBe(WAYS.u0);
        expect(constant('WAYS_U1')).toBe(WAYS.u1);
        expect(constant('WAYS_S0')).toBe(WAYS.s0);
        expect(constant('WAYS_S1')).toBe(WAYS.s1);
        expect(constant('WAYS_SWAY')).toBe(WAYS.sway);
        // the fates' thresholds, as `fateOf` draws them
        expect(chunk).toMatch(/fateOf\(seed\) < 0\.4/);
    });

    it('holds still the walls of every way behind the row, and of the shopping street', () => {
        for (const p of PASSAGES) {
            expect(p.s0).toBeGreaterThan(WAYS.s0);
            expect(p.s1).toBeLessThan(WAYS.s1);
        }
        expect(WAYS.u1).toBeGreaterThanOrEqual(-STREET_HALF);
        expect(WAYS.u0).toBeLessThan(SHOTENGAI.u0 - 8);
        expect(WAYS.s0).toBeLessThan(SHOTENGAI.s0);
    });

    it('wakes at FOUR NINES first, and down the street toward the shut end after', () => {
        expect(aliveAt(ARCADE.s)).toBe(0);
        expect(aliveAt(STANDS.out)).toBeLessThan(aliveAt(STANDS.stall));
        expect(aliveAt(GATE.s)).toBeGreaterThan(aliveAt(STANDS.mouth));
        // the ground is what is low inside the walls: a person, the stall, never a storey up
        expect(ALIVE.low).toBeLessThan(FLOOR + 10);
    });

    it('gives each building a fate by its seed, some of each', () => {
        const fates = new Set(BUILDINGS.map((b) => fateOf(b.seed)));
        expect(fates).toEqual(new Set(['decay', 'tentacles', 'twist']));
        expect(fateOf(0.5)).toBe(fateOf(0.5));
    });

    integration('grows tentacles only out of the buildings whose fate it is', () => {
        const grown = new Set(
            streetBlocks()
                .filter((b) => b.material === Material.Tendril && b.seed !== DUCK.seed)
                .map((b) => b.seed)
        );
        const fated = BUILDINGS.filter((b) => fateOf(b.seed) === 'tentacles').map((b) => b.seed);
        expect(grown.size).toBeGreaterThan(0);
        expect([...grown].sort()).toEqual([...fated].sort());
    });

    it('is asleep until the eye has seen you, and every clock begins at its own beat', () => {
        for (const beat of ['ride', 'platform', 'roam', 'arcade', 'leave', 'stir', 'notice']) expect(since('seen', beat, 'turning')).toBeUndefined();
        expect(since('seen', 'seen', 'angry')).toBe(0);
        expect(since('seen', 'chase2', 'angry')).toBe(LONG_AGO);
        expect(since('chase2', 'chase1', 'angry')).toBeUndefined();
        expect(since('cliff', 'cliff', 'angry')).toBe(0);
        // after the opening: all of it, in an angry world; none of it, calm
        expect(since('cliff', 'safe', 'angry')).toBe(LONG_AGO);
        expect(since('cliff', undefined, 'angry')).toBe(LONG_AGO);
        expect(since('seen', undefined, 'calm')).toBeUndefined();
    });
});

describe('the city overrun', () => {
    it('drops what falls straight down, a lower cube never after a higher one', () => {
        for (const jitter of [0, 0.4, 1])
            for (let y = FLOOR; y < FLOOR + 110; y += 0.75) {
                const [low, high] = [releaseAt(90, 40, y, jitter), releaseAt(90, 40, y + 0.75, jitter)];
                expect(high).toBeGreaterThan(low);
                for (const t of [1, 3, 6]) expect(droppedBy(t - low)).toBeGreaterThanOrEqual(droppedBy(t - high));
            }
        // the shader moves it no other way: nothing sideways, and its time is its slab's
        expect(chunk).not.toMatch(/out\.shift/);
        expect(chunk).toMatch(/slabDelay\(slab, rest\.y\)/);
    });

    it('judges each cube where it rests, so its numbers are the same every frame', () => {
        const vertex = readFileSync('src/lib/engine/shaders/wgsl/town.vertex.wgsl', 'utf8');
        // never where it has swayed to: that gave every swaying cube a new number each frame
        expect(vertex).toContain('aliveOf(m[3].xyz,');
        expect(vertex.indexOf('aliveOf(m[3].xyz,')).toBeLessThan(vertex.indexOf('centre.x +='));
    });

    integration('keeps every cube inside one slab, so a column is one column', () => {
        const half = (n: number) => n / 2 - 1e-6;
        const split = streetBlocks().filter(
            ({ at: [u, , s], size, material }) =>
                // (the mouth never collapses: it is what things collapse into)
                material < Material.Gum && [u, s].some((v) => slabOf(v - half(size)) !== slabOf(v + half(size)))
        );
        expect(split).toEqual([]);
    });

    it('brings down the buildings beside it, but none a way runs through or behind', () => {
        expect(collapses(HALF + 8, COLLAPSE.left + 10)).toBe(true);
        expect(collapses(-HALF - 8, COLLAPSE.left + 10)).toBe(true);
        expect(collapses(-HALF - 8, COLLAPSE.left - 10)).toBe(false);
        const fallen = STRETCHES.flatMap((stretch) => {
            // every way walked once this stretch has begun to go
            const from = LEGS.findIndex((l) => l.id === stretch.at);
            // (the first goes before any leg; the last once they are all run)
            const later = stretch.at === 'cliff' ? [] : LEGS.slice(Math.max(0, from));
            return later
                .flatMap((l) => [...Object.values(l.ways), ...Object.values(l.tools ?? {}).map((t) => t.via)])
                .flat()
                .filter(([u, s]) => slabOf(s) >= stretch.foot && slabOf(s) < stretch.top && collapses(slabOf(u), slabOf(s)));
        });
        expect(fallen).toEqual([]);
    });

    it('takes the arches away before the car tips onto where they stood', () => {
        const last = SPAN.after + (SPAN.u1 - SPAN.u0) / SPAN.speed + 0.1 + SPAN.gone;
        expect(last).toBeLessThan(WRECK.arrive + 0.3);
    });
});

describe('the street falling away behind you', () => {
    it('goes a stretch at a time, end to end, from FOUR NINES down to the edge, never FOUR NINES itself', () => {
        expect(STRETCHES[0].top).toBeLessThan(ARCADE.s);
        for (let i = 1; i < STRETCHES.length; i++) expect(STRETCHES[i].top).toBe(STRETCHES[i - 1].foot);
        expect(STRETCHES.at(-1)!.foot).toBeGreaterThan(CHASE_EDGE[1]);
    });

    it('never under you: each stretch begins to fall as you leave it, ahead of where you stand', () => {
        // the first goes as the city wakes, while you stand turned to it, short of it
        expect(STRETCHES[0].at).toBe('seen');
        expect(STRETCHES[0].foot).toBeGreaterThan(LEGS[0].from[1]);
        for (const stretch of STRETCHES.slice(1)) {
            const leg = LEGS.find((l) => l.id === stretch.at);
            if (!leg) continue;
            // where you wait for the leg, and everything you run through in it, is short of it
            expect(stretch.foot).toBeGreaterThan(leg.from[1]);
            const points = [...Object.values(leg.ways), ...Object.values(leg.tools ?? {}).map((t) => t.via)];
            for (const [, s] of points.flat()) expect(s).toBeLessThan(stretch.foot);
        }
        // the last goes as you reach the edge, which stands; and the station stands till then,
        // since you come back down through it
        expect(STRETCHES.at(-1)!.at).toBe('cliff');
        expect(STRETCHES.at(-2)!.foot).toBeGreaterThan(RAIL.s + TRAIN.half + 1.5);
    });

    it('ends at a sheer drop: the barrier goes with the building, and you stand on the very lip', () => {
        // near enough the edge to see down past it
        expect(CHASE_EDGE[1]).toBeGreaterThan(CLIFF.near);
        expect(CHASE_EDGE[1] - CLIFF.near).toBeLessThan(2);
        expect(GATE.s + 3).toBeLessThan(CLIFF.near);
        expect(GATE.s).toBeLessThan(CLIFF.near);
        expect(CLIFF.back).toBe(GATE.s - GATE.deep);
        // beyond it the city sinks into a chasm, out of the way of the line and its calm city
        expect(CLIFF.far).toBeLessThan(CLIFF.back);
        expect(CLIFF.half).toBeLessThan(LINE.tunnel);
    });

    it('stands over the dark: the city’s sea is not drawn under the street or the chasm', () => {
        expect(HOLE.s0).toBeLessThan(CLIFF.far);
        expect(HOLE.s1).toBeGreaterThan(ARCADE.s);
        expect(HOLE.half).toBeGreaterThanOrEqual(CLIFF.half);
        expect(HOLE.half).toBeGreaterThan(HALF);
        // never under the calm city the train comes in past
        expect(HOLE.half).toBeLessThan(LINE.tunnel);
    });
});

const vertex = readFileSync('src/lib/engine/shaders/wgsl/town.vertex.wgsl', 'utf8');
const boxes = (name: string) =>
    [...(new RegExp(`const ${name} = array<vec4<f32>, \\d+>\\((.*)\\);`).exec(chunk)?.[1] ?? '').matchAll(/vec4<f32>\(([^)]*)\)/g)].map((m) => m[1].split(',').map(Number));

describe('the pit the quarter becomes under the roofs', () => {
    it('keeps the shader’s numbers the same as its own', () => {
        expect(constant('PIT_U0')).toBe(PIT.u0);
        expect(constant('PIT_U1')).toBe(PIT.u1);
        expect(constant('PIT_S0')).toBe(PIT.s0);
        expect(constant('PIT_S1')).toBe(PIT.s1);
        expect(constant('PIT_HIGH')).toBe(PIT.high);
        expect(constant('PIT_U')).toBe(PIT.middle.u);
        expect(constant('PIT_S')).toBe(PIT.middle.s);
        for (const key of ['speed', 'warn', 'yank', 'g', 'gone', 'rise', 'jitter', 'wind'] as const) expect(constant(`PIT_${key.toUpperCase()}`), key).toBe(PIT[key]);
        expect(boxes('KEPT')).toEqual(KEPT);
        expect(vector('LEDGE')).toEqual([LEDGE.u0, LEDGE.u1, LEDGE.s0, LEDGE.s1]);
        expect(Number(/const BREAK_SEED = ([\d.]+);/.exec(vertex)?.[1])).toBe(BREAK_SEED);
    });

    it('goes from its middle outward, the ledge from the roofs toward the line, each cube yanked down', () => {
        const near = suckedAt(PIT.middle.u + 2, FLOOR - 0.5, PIT.middle.s, 0);
        const far = suckedAt(PIT.middle.u + 20, FLOOR - 0.5, PIT.middle.s, 0);
        expect(far).toBeGreaterThan(near);
        const ledge = (u: number) => suckedAt(u, FLOOR - 0.5, (LEDGE.s0 + LEDGE.s1) / 2, 0);
        expect(ledge(LEDGE.u0 + 2)).toBeLessThan(ledge(LEDGE.u1 - 2));
        expect(suckedBy(PIT.warn)).toBe(0);
        expect(suckedBy(PIT.warn + 0.5)).toBeGreaterThan(10);
        // what is high is not the quarter's floor: the roofs, the city's walls
        expect(inPit(PIT.middle.u, PIT.high + 1, PIT.middle.s)).toBe(false);
        expect(inPit(PIT.middle.u, FLOOR - 0.5, PIT.middle.s)).toBe(true);
        // the viaduct is the train's to take; the ground under it is the pit's
        expect(inPit(PIT.middle.u, RAIL.y, RAIL.s)).toBe(false);
        expect(inPit(PIT.middle.u, FLOOR - 0.5, RAIL.s)).toBe(true);
    });

    it('never takes the ground from under a way run once you are up on the roofs, nor the ledge till you have left it', () => {
        const up = LEGS.findIndex((l) => l.id === 'chase5');
        for (const leg of LEGS.slice(up))
            for (const word of wordsOf(leg)) {
                const marks = RUNS[word];
                for (let i = 0; i < marks.length - 1; i++)
                    for (let k = 0; k <= 1; k += 0.1) {
                        const [a, b] = [marks[i], marks[i + 1]];
                        const [u, s, lift] = [0, 1, 2].map((j) => (a[j] ?? 0) + ((b[j] ?? 0) - (a[j] ?? 0)) * k);
                        if (Math.abs(lift) > 0.5) continue;
                        const gone = inPit(u, FLOOR - 0.5, s);
                        expect(!gone || (onLedge(u, s) && leg.id === 'chase6'), `${word} ${i} ${k.toFixed(1)}: ${u.toFixed(1)}, ${s.toFixed(1)}`).toBe(true);
                    }
            }
    });
});

describe('the picture tearing', () => {
    it('tears only as the city breaks, more often the more of your signal is gone', () => {
        expect(tearOf(false, 1)).toBe(0);
        expect(tearOf(true, 0)).toBe(1);
        expect(tearOf(true, 1)).toBeCloseTo(TEAR.strained);
        expect(tearOf(true, 0.5)).toBeGreaterThan(1);
        // the shader's wave of the city runs as hard as it
        expect(vertex).toMatch(/waveOf\(centre, shaderUniforms\.tear/);
    });
});

describe('the wave of what is overrun', () => {
    const wave = readFileSync('src/lib/engine/shaders/wgsl/chunks/wave.wgsl', 'utf8');
    const number = (name: string) => Number(new RegExp(`const ${name} = (-?[\\d.]+);`).exec(wave)?.[1]);

    it('has the numbers of WAVE: one slow pulse every few seconds, resting between', () => {
        expect(number('WAVE_EVERY')).toBe(WAVE.every);
        expect(number('WAVE_RUN')).toBe(WAVE.run);
        expect(number('WAVE_REACH')).toBe(WAVE.reach);
        expect(WAVE.run).toBeGreaterThanOrEqual(3);
        expect(WAVE.every).toBeGreaterThan(WAVE.run);
    });

    it('only ever moves a cube: it never scales, blinks, shears or flattens it', () => {
        expect(wave.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')).not.toMatch(/scale|blink|shear|size/i);
        expect(wave).toContain('fn waveOf(centre: vec3<f32>, k: f32, up: f32, span: f32, reach: f32, time: f32) -> Wave');
    });

    it('is what a figure glitches by, and a figure or a mouth is never sheared across the screen', () => {
        const folk = vertex.slice(vertex.indexOf('if (fit > 0.0)'), vertex.indexOf('let undone'));
        expect(folk).toContain('waveOf(centre, fit,');
        expect(folk).not.toMatch(/glitchOf|\.scale/);
        expect(vertex).not.toContain('tornBy');
    });
});
