import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

import * as lite from '@babylonjs/lite';
import { createFakeScene } from '#lib/_test/lite-mock';
import { undeclaredUniforms } from '#lib/_test/shader-uniforms';
import { ShaderLibrary } from '#lib/engine/shaders/library';
import { Material } from '#lib/engine/voxels/town';
import {
    attackAt,
    attackCompanions,
    COMPANION,
    BODIES,
    DEBRIS,
    FALL,
    FALL_CLEAR,
    FALL_LEGS,
    FALL_BODIES,
    fallingBodies,
    fallingDebris,
    legAt,
    FALL_SECONDS,
    fallingAt,
    fallingFeet,
    HURL_REF,
    QUICK,
    RIFT,
    riftAt,
    riftGrid
} from './fall';
import { ALLEY, FALL_START, holdAt, LEG_SECONDS } from '#lib/visit/street/plunge/plunge';
import { CLIFF } from '#lib/visit/street/town/alive';
import { RiftDisc, riftForm, riftOpen } from './rift';
import { GATE, STREET_FEET, streetBlocks } from '#lib/visit/street/street';
import { integration } from '#lib/_test/integration';

const gap = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((v, i) => v - b[i]));

describe('the fall', () => {
    it('runs down the alley, stops at the new edge, teeters, falls, never a jump', () => {
        // in through the broken shutter, a run, to the edge where the floor went
        expect(fallingFeet(0)[2]).toBeCloseTo(ALLEY.from, 0);
        expect(fallingFeet(0)[2]).toBeLessThan(GATE.s);
        expect(fallingFeet(ALLEY.run)[2]).toBeCloseTo(ALLEY.stop, 1);
        expect(ALLEY.stop).toBeGreaterThan(ALLEY.edge);
        let last = fallingAt(0).position;
        for (let t = 0.05; t < FALL_SECONDS + RIFT.reached; t += 0.05) {
            const now = fallingAt(t).position;
            expect(gap(now, last)).toBeLessThan(FALL.speed * 0.05 + 1.2);
            last = now;
        }
        // teetering, still on the floor; then over it
        expect(fallingFeet(FALL_START - 0.3)[1]).toBeCloseTo(STREET_FEET, 1);
        expect(fallingFeet(FALL_START + 0.8)[1]).toBeLessThan(STREET_FEET);
        // down, and looking down
        const late = fallingAt(FALL_SECONDS);
        expect(late.position[1]).toBeLessThan(-60);
        // still in the chasm, never under the city past it
        expect(fallingFeet(FALL_SECONDS + RIFT.reached)[2]).toBeGreaterThan(CLIFF.far - 20);
    });

    it('comes at you three times, one at a time, each with its word and time enough to type it', () => {
        expect(QUICK).toHaveLength(3);
        expect(new Set(QUICK.map((q) => q.attack))).toEqual(new Set(['slab', 'lash', 'block']));
        for (let i = 0; i < QUICK.length; i++) {
            const q = QUICK[i];
            expect(q.at).toBeGreaterThan(FALL_START);
            expect(q.seconds).toBeGreaterThanOrEqual(3);
            if (i) expect(q.at).toBeGreaterThan(QUICK[i - 1].at + QUICK[i - 1].seconds);
        }
        expect(QUICK.at(-1)!.at + QUICK.at(-1)!.seconds).toBeLessThan(FALL_SECONDS);
    });

    it('flies each attack at you, landing as its time runs out; dodged, it goes past', () => {
        for (let i = 0; i < QUICK.length; i++) {
            const q = QUICK[i];
            const end = q.at + q.seconds;
            expect(attackAt(i, q.at - 0.1, undefined).shown).toBe(false);
            const start = attackAt(i, q.at, undefined);
            const eyes = fallingAt(end).position;
            expect(start.shown).toBe(true);
            expect(gap(start.at, fallingAt(q.at).position)).toBeGreaterThan(25);
            // not dodged: on you
            expect(gap(attackAt(i, end, undefined).at, eyes)).toBeLessThan(3);
            expect(attackAt(i, end + 1, { how: 'hit', at: end }).shown).toBe(false);
            // dodged half way: it lands beside you, and goes on past
            const at = q.at + q.seconds / 2;
            const dodged = attackAt(i, at, { how: 'dodge', at });
            expect(gap(dodged.at, fallingAt(at).position)).toBeGreaterThan(5);
            expect(attackAt(i, at + 2, { how: 'dodge', at }).shown).toBe(false);
        }
    });

    it('opens the portal under you, where the fall takes you', () => {
        const [, y] = riftGrid();
        const end = fallingFeet(FALL_SECONDS + RIFT.reached);
        expect(y).toBeLessThan(end[1] + 6.4);
        expect(gap(riftAt(), fallingAt(FALL_SECONDS + RIFT.reached).position)).toBeLessThan(RIFT.below + 1);
        // the light inside opens out after the ring begins, and is gone once you are through
        expect(riftForm(undefined)).toBe(0);
        expect(riftForm(0)).toBe(0);
        expect(riftForm(RIFT.forms)).toBe(1);
        expect(riftOpen(RIFT.reached)).toBe(RIFT.reached);
        expect(riftOpen(RIFT.reached + 4)).toBeUndefined();
    });

    integration('builds the portal’s ring and what is thrown out of the street’s own cubes, out of sight till wanted', () => {
        const blocks = streetBlocks();
        const ring = blocks.filter((b) => b.material === Material.Portal);
        expect(ring.length).toBeGreaterThan(150);
        const [cu, , cs] = riftGrid();
        for (const b of ring) expect(Math.hypot(b.at[0] - cu, b.at[2] - cs)).toBeGreaterThan(RIFT.radius - 1);
        const slab = blocks.filter((b) => b.material === Material.Hurl);
        expect(slab.length).toBeGreaterThan(60);
        for (const b of slab) expect(Math.abs(b.at[1] - HURL_REF[1])).toBeLessThan(1);
        // the shader knows where the slab is built
        const vertex = readFileSync('src/lib/engine/shaders/wgsl/town.vertex.wgsl', 'utf8');
        expect(Number(/const HURL_Y = (-?[\d.]+);/.exec(vertex)?.[1])).toBe(HURL_REF[1]);
    });

    it('draws the inside of the portal with a shader given every uniform it reads', () => {
        vi.mocked(lite.createShaderMaterial).mockClear();
        const shaders = new ShaderLibrary();
        new RiftDisc({ scene: createFakeScene() as never, shaders, at: riftAt() });
        const options = vi.mocked(lite.createShaderMaterial).mock.calls[0][0];
        expect(undeclaredUniforms(shaders.get('rift'), options.uniforms)).toEqual([]);
    });
});

describe('the fall in legs', () => {
    it('has three legs, each holding one event, in order', () => {
        expect(FALL_LEGS.map((l) => l.quick)).toEqual([0, 1, 2]);
        FALL_LEGS.forEach((leg, i) => {
            expect(leg.from).toBeLessThanOrEqual(QUICK[i].at);
            if (i) expect(leg.from).toBeGreaterThan(FALL_LEGS[i - 1].from);
            if (i) expect(leg.from).toBeGreaterThan(QUICK[i - 1].at);
        });
        expect(legAt(-1)).toBeUndefined();
        expect(legAt(FALL_SECONDS)!.id).toBe('maw');
    });

    it('spins debris the same every time, thicker each leg, never in the eyes', () => {
        expect(fallingDebris(3)).toEqual(fallingDebris(3));
        expect(fallingDebris(FALL_START + 1).length).toBe(DEBRIS.perLeg[0]);
        expect(fallingDebris(FALL_START + 2 * LEG_SECONDS + 2).length).toBe(DEBRIS.perLeg[2]);
        for (let t = 0; t < FALL_SECONDS; t += 0.25) {
            const eyes = fallingAt(t).position;
            for (const p of fallingDebris(t)) expect(gap(p.at, eyes)).toBeGreaterThanOrEqual(FALL_CLEAR - 1e-6);
        }
    });

    it('swirls in a funnel: narrower, the further below you, and thicker each leg', () => {
        const t = 12;
        const eyes = fallingAt(t).position;
        const radius = (p: { at: number[] }) => Math.hypot(p.at[0] - eyes[0], p.at[2] - eyes[2]);
        const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
        const pieces = fallingDebris(t);
        const above = pieces.filter((p) => p.at[1] > eyes[1] + 10).map(radius);
        const below = pieces.filter((p) => p.at[1] < eyes[1] - 25).map(radius);
        expect(above.length).toBeGreaterThan(5);
        expect(below.length).toBeGreaterThan(5);
        expect(mean(below)).toBeLessThan(mean(above) * 0.85);
        expect(DEBRIS.perLeg[2]).toBeGreaterThan(DEBRIS.perLeg[0] * 3);
    });

    it('drops the city’s cars, blocks and people into the maw, within budget, never in the eyes', () => {
        const count = (k: string) => FALL_BODIES.filter((b) => b.kind === k).length;
        expect(count('car')).toBe(BODIES.car);
        expect(count('person')).toBe(BODIES.person);
        expect(count('block')).toBe(BODIES.block);
        let most = 0;
        for (let t = 0; t < FALL_SECONDS + RIFT.reached; t += 0.25) {
            const bodies = fallingBodies(t);
            most = Math.max(most, bodies.length);
            const eyes = fallingAt(t).position;
            for (const b of bodies) expect(gap(b.at, eyes)).toBeGreaterThanOrEqual(FALL_CLEAR - 1e-6);
        }
        expect(most).toBeGreaterThan(5);
        expect(most).toBeLessThanOrEqual(FALL_BODIES.length);
        // swallowed: nothing falls once the maw has had it
        expect(fallingBodies(FALL_SECONDS + 30)).toEqual([]);
    });

    it('leaves the events’ times as they were', () => {
        expect(QUICK.map((q) => q.at)).toEqual([0, 1, 2].map((i) => holdAt(i) + 0.2));
    });

    it('shows each attack falling beside you, then hands over where it is thrown', () => {
        QUICK.forEach((q, i) => {
            expect(attackCompanions(q.at - COMPANION.lead - 0.1)).toEqual([]);
            const before = attackCompanions(q.at - 0.01);
            expect(before).toHaveLength(1);
            expect(gap(before[0].at, attackAt(i, q.at, undefined).at)).toBeLessThan(0.5);
            expect(attackCompanions(q.at + 0.01)).toEqual([]);
        });
    });
});
