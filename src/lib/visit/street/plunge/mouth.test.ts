import { MAW } from '#lib/engine/voxels/figures/maw';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Blocks, Material } from '#lib/engine/voxels/town';
import { SHUTTER } from '#lib/visit/street/town/alive';
import { FALL_SECONDS, fallingFeet, RIFT } from '#lib/visit/street/fx/fall';
import { EYES, FLOOR, GATE, STREET_FEET } from '#lib/visit/street/layout';
import { LEGS } from '#lib/visit/street/ways/street-chase';
import { inWay } from '#lib/visit/street/town/clearance';
import { streetBlocks } from '#lib/visit/street/street';
import { STREET_RINGS, BURST, burstAt, chompAt, mouthSeen, gnashAt, EYES_OF, GNASH, GREAT, mouthBlocks, mouthOpen, MOUTHS, RINGS, seedOf, THROAT } from './mouth';
import { integration } from '#lib/_test/integration';

const chunk = readFileSync('src/lib/engine/shaders/wgsl/chunks/alive.wgsl', 'utf8');
const vertex = readFileSync('src/lib/engine/shaders/wgsl/town.vertex.wgsl', 'utf8');
const constant = (name: string, source = chunk) => Number(new RegExp(`const ${name} = (-?[\\d.]+);`).exec(source)?.[1]);

const made = (index = 0) => {
    const blocks = new Blocks({ origin: [0, FLOOR, 0] });
    mouthBlocks(blocks, index);
    return blocks.out;
};

/** How far a cube is from the great mouth's middle, across it. */
const outOf = ({ at: [u, , s] }: { at: number[] }) => Math.hypot(u - GREAT.at[0], s - GREAT.at[2]);

describe('the Watcher’s mouths', () => {
    it('keeps the shader’s numbers the same as its own', () => {
        const list = (name: string) =>
            [
                ...vertex
                    .split(`const ${name} = array`)[1]
                    .split(';')[0]
                    .matchAll(/vec[34]<f32>\((-?[\d.]+(?:, -?[\d.]+)+)\)/g)
            ].map(([, inside]) => inside.split(',').map(Number));
        expect(list('MOUTHS')).toEqual(MOUTHS.map((m) => [...m.at, m.radius]));
        expect(list('FACING')).toEqual(MOUTHS.map((m) => [...m.facing]));
        expect(constant('MOUTH_RINGS', vertex)).toBe(RINGS.length);
        for (const [name, value] of Object.entries(GNASH)) expect(constant(`GNASH_${name.toUpperCase()}`, vertex), name).toBe(value);
        expect(constant('BURST_OUT', vertex)).toBe(BURST.out);
        expect(constant('BURST_WIDE', vertex)).toBe(BURST.wide);
        expect(constant('BURST_REACH', vertex)).toBe(BURST.reach);
        expect(constant('BURST_STAGGER', vertex)).toBe(BURST.stagger);
        expect(constant('BURST_PULL', vertex)).toBe(BURST.pull);
        // the whole wave is done while the head is still round on it
        expect(BURST.stagger + BURST.out).toBeLessThan(BURST.seen);
        // the city is shoved out of the way of whichever burst out last
        expect(vertex).toContain('centre = shoved(centre);');
        expect(MOUTHS.length).toBeLessThanOrEqual(16);
        const [u, y, s] = GREAT.at;
        expect([constant('MOUTH_U'), constant('MOUTH_Y'), constant('MOUTH_S')]).toEqual([u, y, s]);
    });

    it('are gum and teeth, each cube knowing its mouth and its ring', () => {
        const cubes = made();
        expect(cubes.length).toBeGreaterThan(1000);
        expect(cubes.length).toBeLessThan(16000);
        expect(new Set(cubes.map((c) => c.material))).toEqual(new Set([Material.Gum, Material.Tooth, Material.Feeler, Material.Eye]));
        for (const { seed } of cubes) expect(Math.floor(seed * 16)).toBe(0);
        for (let ring = 0; ring < RINGS.length; ring++)
            for (const chance of [0, 0.5, 1]) expect(Math.floor(((Math.fround(seedOf(2, ring, chance)) * 16) % 1) * RINGS.length)).toBe(ring);
    });

    it('points its teeth inward, and never bites past its own middle', () => {
        const teeth = made().filter((c) => c.material === Material.Tooth);
        const mean = (list: typeof teeth) => list.reduce((sum, c) => sum + outOf(c), 0) / list.length;
        for (let ring = 0; ring < RINGS.length; ring++) {
            const own = teeth.filter((c) => Math.floor(((c.seed * 16) % 1) * RINGS.length) === ring);
            expect(mean(own.filter((c) => c.along > 0.75))).toBeLessThan(mean(own.filter((c) => c.along < 0.25)) - GREAT.radius * 0.05);
        }
        expect(Math.min(...teeth.map(outOf))).toBeGreaterThan(GNASH.close * GREAT.radius);
        // the throat is wider than all the gum rings, so nothing shows through between them
        expect(THROAT.radius).toBeGreaterThan(RINGS[0].out);
    });

    it('gnashes every ring, each out of step with the next', () => {
        const times = Array.from({ length: 500 }, (_, i) => i / 100);
        for (let ring = 0; ring < RINGS.length; ring++) {
            const bites = times.map((t) => gnashAt(t, ring));
            expect(Math.min(...bites)).toBe(0);
            expect(Math.max(...bites)).toBeGreaterThan(0.99);
        }
        expect(times.some((t) => Math.abs(gnashAt(t, 0) - gnashAt(t, 1)) > 0.9)).toBe(true);
        // no more than a bite a second
        expect(GNASH.rate).toBeLessThanOrEqual(1);
    });

    it('bites down on the shutter as it arrives, and opens again', () => {
        expect(chompAt(0)).toBe(0);
        expect(chompAt(GNASH.chomp)).toBe(1);
        expect(chompAt(GNASH.chomp + GNASH.held)).toBe(1);
        expect(chompAt(1000)).toBe(0);
        // every slat is down there by then, and not all of them gone
        const falling = GNASH.chomp - SHUTTER.hold - constant('FALL_WARN') - SHUTTER.high * constant('FALL_RISE');
        expect(0.5 * constant('FALL_G') * falling ** 2).toBeGreaterThanOrEqual(FLOOR - GREAT.at[1]);
        expect(GNASH.chomp - GNASH.closing).toBeLessThan(SHUTTER.hold + constant('FALL_WARN') + SHUTTER.gone);
    });
});

describe('the great mouth under the street', () => {
    it('lies far under the fall and the portal', () => {
        expect(fallingFeet(FALL_SECONDS + RIFT.reached)[1] - RIFT.below).toBeGreaterThan(GREAT.at[1] + 40);
    });

    it('takes the shutter’s slats, and nothing of its frame', () => {
        expect(constant('SHUTTER_S0')).toBe(SHUTTER.s0);
        expect(constant('SHUTTER_S1')).toBe(SHUTTER.s1);
        expect(constant('SHUTTER_HALF')).toBe(SHUTTER.half);
        expect(constant('SHUTTER_HIGH')).toBe(SHUTTER.high);
        expect(constant('SHUTTER_STRIP')).toBe(SHUTTER.strip);
        expect(constant('SHUTTER_GONE')).toBe(SHUTTER.gone);
        expect(constant('SHUTTER_HOLD')).toBe(SHUTTER.hold);
        expect(constant('SHUTTER_AFTER')).toBe(SHUTTER.after);
        expect(SHUTTER.s1).toBe(GATE.s);
        // long enough to be seen all the way down into it
        expect(0.5 * constant('FALL_G') * SHUTTER.gone ** 2).toBeGreaterThanOrEqual(FLOOR - GREAT.at[1]);
    });

    it('opens as the shutter goes, and not before', () => {
        expect(mouthOpen(undefined)).toBe(0);
        expect(mouthOpen(GNASH.opens / 2)).toBeCloseTo(0.5);
        expect(mouthOpen(1000)).toBe(1);
    });
});

describe('the mouths that break out of the city', () => {
    const others = MOUTHS.slice(1);

    it('are over the arcade’s doors first, then two with the second roof (nothing breaks out on the climb) and one in each leg after, in order', () => {
        expect(others.map((m) => m.breaks!.beat)).toEqual(['seen', 'chase5', ...LEGS.slice(4).map((l) => l.id)]);
        expect(others[1].breaks!.after).toBeLessThan(others[2].breaks!.after);
    });

    it('burst out one after another, each at its moment', () => {
        expect(burstAt(() => undefined)).toEqual([0, 0]);
        // not before its moment in its own beat
        expect(burstAt(({ beat, after }) => (beat === 'seen' ? 0 - after : undefined))).toEqual([0, 0]);
        expect(burstAt(({ beat }) => (beat === 'seen' ? 2 : undefined))).toEqual([1, 2]);
        // the latest that has come is the one growing; those before it are out
        expect(burstAt(({ beat }) => ({ seen: 90, chase5: 0.1 })[beat])).toEqual([3, 0.1]);
    });

    it('turn the head to each for a moment, longest to the one over the arcade', () => {
        for (const { breaks, at } of others) {
            const { beat, after } = breaks!;
            expect(mouthSeen(beat, after + 0.1)?.at).toEqual(at);
            expect(mouthSeen(beat, after - 0.1)).toBeUndefined();
            const long = beat === 'seen' ? BURST.stared : BURST.seen;
            expect(mouthSeen(beat, after + long - 0.1)).toBeDefined();
            expect(mouthSeen(beat, after + long + 0.1)).toBeUndefined();
        }
        expect(BURST.stared).toBeGreaterThan(BURST.seen);
        expect(mouthSeen('cliff', 0.5)).toBeUndefined();
    });

    it('break out as their leg begins, before the fight there takes your eyes', () => {
        for (const { breaks } of others) expect(breaks!.after).toBeLessThan(breaks!.beat === 'chase5' ? 2 : 0.5);
    });

    integration('stand in open sight of where their leg begins, within reach of the eyes', () => {
        const solid = new Set<string>();
        const key = (p: number[]) => p.map((v) => Math.floor(v / 1.5)).join();
        const unseen: number[] = [Material.Tendril, Material.Gloom, Material.Portal, Material.Veil];
        unseen.push(Material.Lash, Material.Grasp, Material.Hurl);
        for (const { at, size, material } of streetBlocks()) {
            if (material >= Material.Gum || unseen.includes(material)) continue;
            const h = size / 2;
            for (let u = at[0] - h + 0.1; u < at[0] + h; u += 0.75)
                for (let y = at[1] - h + 0.1; y < at[1] + h; y += 0.75) for (let s = at[2] - h + 0.1; s < at[2] + h; s += 0.75) solid.add(key([u, y, s]));
        }
        for (const { at, breaks } of others) {
            // the arcade's is seen from where you turn round: the first leg's start
            const leg = LEGS.find((l) => l.id === breaks!.beat) ?? LEGS[0];
            const [u, s, lift = 0] = leg.from;
            const eye = [u, STREET_FEET + lift + EYES, s];
            expect(Math.hypot(at[0] - u, at[2] - s), breaks!.beat).toBeLessThan(60);
            let hidden = 0;
            for (let k = 3; k < 55; k++) if (solid.has(key(eye.map((v, i) => v + (at[i] - v) * (k / 60))))) hidden++;
            // (a wire or a lantern across the view is nothing)
            expect(hidden, `${breaks!.beat} ${at}`).toBeLessThan(4);
        }
    });

    it('have eyes: some round the lip, one on each tentacle’s tip, each a lit iris round a slit', () => {
        for (let i = 0; i < MOUTHS.length; i++) {
            const eyes = made(i).filter((c) => c.material === Material.Eye);
            const ring = (c: (typeof eyes)[number]) => Math.floor(((c.seed * 16) % 1) * RINGS.length);
            expect(eyes.filter((c) => ring(c) === 1).length, `slit ${i}`).toBeGreaterThanOrEqual(EYES_OF.lip);
            expect(eyes.filter((c) => ring(c) === 0).length, `iris ${i}`).toBeGreaterThan(EYES_OF.lip);
            for (const c of eyes) expect(Math.floor(c.seed * 16)).toBe(i);
            // on the lip they are still; only those out on a tentacle move
            const lip = eyes.filter((c) => c.along === 0);
            expect(lip.length).toBeGreaterThan(0);
            expect(eyes.some((c) => c.along > 0)).toBe(true);
        }
    });

    it('have eyes that read as eyes: a pale ball, a filled red iris in it, a black slit, wide enough to see (owner, 2026-12-27)', () => {
        for (let i = 0; i < MOUTHS.length; i++) {
            const eyes = made(i).filter((c) => c.material === Material.Eye && c.along === 0);
            const part = (k: number) => eyes.filter((c) => Math.floor(((c.seed * 16) % 1) * RINGS.length) === k).length;
            const [iris, slit, ball] = [6, 3, 8];
            expect(part(0), `iris ${i}`).toBeGreaterThanOrEqual(EYES_OF.lip * iris);
            expect(part(1), `slit ${i}`).toBeGreaterThanOrEqual(EYES_OF.lip * slit);
            expect(part(2), `ball ${i}`).toBeGreaterThanOrEqual(EYES_OF.lip * ball);
            // each eye is a good part of the mouth's own: a fifth of the way round it at the least
            expect(Math.max(...eyes.map((c) => c.size)) * EYES_OF.across, `wide ${i}`).toBeGreaterThan(MOUTHS[i].radius * 0.2);
        }
    });

    it('draws the street’s mouth plainly: a ring of separate fangs, each tapering to a point, in a clean band of gum, in not many cubes (owner, 2026-12-28)', () => {
        const cubes = made(1);
        const ring = (c: (typeof cubes)[number]) => Math.floor(((c.seed * 16) % 1) * RINGS.length);
        const tips = cubes.filter((c) => c.material === Material.Tooth && ring(c) === 0 && c.along === 1);
        // ten fangs of up to two layers
        expect(tips.length).toBeGreaterThanOrEqual(10);
        expect(tips.length).toBeLessThanOrEqual(20);
        const roots = cubes.filter((c) => c.material === Material.Tooth && ring(c) === 0 && c.along === 0);
        expect(roots.length).toBeGreaterThan(tips.length);
        expect(cubes.length).toBeLessThan(2500);
    });

    it('has few teeth, each one plain to see (owner, 2026-12-28: way too many)', () => {
        expect(STREET_RINGS.reduce((n, ring) => n + ring.teeth, 0)).toBeLessThanOrEqual(10);
        expect(MAW.rings.reduce((n, ring) => n + ring.teeth, 0)).toBeLessThanOrEqual(30);
        for (const ring of MAW.rings) expect(ring.teeth).toBeLessThanOrEqual(12);
    });

    it('stand a small mouth’s teeth apart, so each reads as a tooth, and eye its tentacles down their length', () => {
        const cubes = made(1);
        const teeth = cubes.filter((c) => c.material === Material.Tooth && Math.floor(((c.seed * 16) % 1) * RINGS.length) === 0);
        const size = teeth[0].size;
        // joined cubes make one tooth; any two teeth of a ring keep a clear gap between them
        const groups: (typeof teeth)[] = [];
        for (const c of teeth) {
            const near = groups.filter((g) => g.some((o) => Math.hypot(o.at[0] - c.at[0], o.at[1] - c.at[1], o.at[2] - c.at[2]) < size * 1.3));
            const joined = [c, ...near.flat()];
            for (const g of near) groups.splice(groups.indexOf(g), 1);
            groups.push(joined);
        }
        expect(groups.length).toBeGreaterThan(5);
        expect(groups.length).toBeLessThan(MAW.rings[0].teeth);
        const eyes = cubes.filter((c) => c.material === Material.Eye && c.along > 0);
        expect(eyes.length).toBeGreaterThan(30);
    });

    it('have tentacles, the great one too, as the same mouth drawn finer and bigger', () => {
        const [great, small] = [made(0), made(1)];
        expect(great.filter((c) => c.material === Material.Feeler).length).toBeGreaterThan(20);
        expect(Math.max(...great.map((c) => c.size))).toBeLessThan(Math.max(...small.map((c) => c.size)) * 6);
        for (let i = 0; i < MOUTHS.length; i++) {
            const cubes = made(i);
            expect(cubes.filter((c) => c.material === Material.Feeler).length).toBeGreaterThan(20);
            for (const { seed } of cubes) expect(Math.floor(seed * 16)).toBe(i);
        }
    });

    integration('never reach into a way, however they bite and thrash', () => {
        const into = others.flatMap(({ radius, breaks }, i) => {
            const sweep = (GNASH.writhe + GNASH.grab) * radius;
            return made(i + 1)
                .filter(({ at: [u, y, s], along, material }) => {
                    const far =
                        material === Material.Feeler || material === Material.Eye
                            ? sweep * along * along
                            : (GNASH.close + GNASH.lift) * radius * (material === Material.Tooth ? along : 0);
                    return [-far, 0, far].some((du) => [-far, 0, far].some((dy) => [-far, 0, far].some((ds) => inWay(u + du, y + dy, s + ds))));
                })
                .map((c) => `${breaks!.beat} ${c.at.map((v) => v.toFixed(1))}`);
        });
        expect(into.slice(0, 8)).toEqual([]);
        expect(streetBlocks().some((b) => b.material === Material.Feeler)).toBe(true);
    });
});
