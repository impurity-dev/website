import { describe, expect, it } from 'vitest';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { Material } from '#lib/engine/voxels/town';
import { BODY, clipsOf, type Solid } from '#lib/_test/clearance';
import { SPAN } from './alive';
import { isRun, wordOfRun } from '#lib/visit/street/buildings/stands';
import { LEGS, RUNS, type ChaseWay } from '#lib/visit/street/ways/street-chase';
import { PARKOUR } from '#lib/visit/street/ways/moves';
import { inWay } from './clearance';
import { STREET_LAYOUT } from '#lib/visit/street/buildings/stands';
import { ACROSS, AXIS, EYES, MOUTH, RAIL, streetBlocks, streetPoint, WIDER } from '#lib/visit/street/street';
import { STREET_FEET } from '#lib/visit/street/layout';
import { integration } from '#lib/_test/integration';

/** Hidden until they strike, or carried by the shader where the way does not run (the train). */
const AWAY = new Set<number>([
    Material.Portal,
    Material.Veil,
    // (kept clear of every way by `holes.test.ts`, with its writhing)
    Material.Grasp,
    Material.Lash,
    Material.Hurl,
    Material.Train,
    Material.TrainLit,
    Material.TrainDoor,
    Material.TrainSeat,
    Material.TrainTrim,
    Material.TrainStripe,
    Material.TrainDark,
    Material.TailLight
]);

const blocks = streetBlocks().filter((b) => !AWAY.has(b.material));

/** A point of the world on the street's grid, `[u, y, s]`. */
const ORIGIN = streetPoint(-MOUTH, 0, 0);
const toGrid = ([x, y, z]: Vec3Tuple): Vec3Tuple => {
    const [dx, dz] = [x - ORIGIN[0], z - ORIGIN[2]];
    return [dx * ACROSS[0] + dz * ACROSS[1], y, dx * AXIS[0] + dz * AXIS[1] - MOUTH];
};

/** The arches under the line, gone by the time any way of leg 4 is run (`SPAN`). */
const fallen = ({ at }: Solid) => Math.abs(at[2] - RAIL.s) < SPAN.half + 0.1 && at[0] > SPAN.u0 && at[0] < SPAN.u1;
/**
 * What a vault goes over: the feet are carried on a straight line from its start up to its top,
 * but the body over it on an arc (`liftIn`), so the thing vaulted (under the top, between the
 * two) is no clip; nothing else is let pass.
 */
const vaulted = (word: ChaseWay, { at, size }: Solid) =>
    (PARKOUR[word] ?? []).some((m) => {
        const [a, b] = [RUNS[word][m.at], RUNS[word][m.at + (m.span ?? 1)]];
        const reach = 0.6 + size / 2;
        const within = (k: 0 | 1, v: number) => v >= Math.min(a[k], b[k]) - reach && v <= Math.max(a[k], b[k]) + reach;
        if (!within(0, at[0]) || !within(1, at[2])) return false;
        const [ya, yb] = [STREET_FEET + (a[2] ?? 0), STREET_FEET + (b[2] ?? 0)];
        // a slide goes under: what is over the head as it is low
        if (m.kind === 'slide') return at[1] - size / 2 >= Math.min(ya, yb) + 2;
        if (m.kind === 'climb') return false;
        // a swing hangs from what it rides: the cable and its mast, over the head
        if (m.kind === 'swing' && at[1] - size / 2 >= Math.min(ya, yb) + 4) return true;
        // a vault, a leap, a drop, a swing goes over: what is under its higher end
        return at[1] + size / 2 <= Math.max(ya, yb) + 0.5;
    });
const WRECK_LEG = LEGS.find((l) => l.id === 'chase6')!;
const LEG4 = new Set([...Object.keys(WRECK_LEG.ways), ...Object.keys(WRECK_LEG.tools ?? {})]);

describe('the room to walk the street', () => {
    integration('has nothing in the way of the head or body on any hop of the street', () => {
        const clips = clipsOf(
            STREET_LAYOUT,
            blocks,
            { ...BODY, eyes: EYES },
            {
                local: toGrid,
                skip: (hop, solid) =>
                    ([hop.from, hop.to].some((id) => LEG4.has(id.slice(4))) && fallen(solid)) || [hop.from, hop.to].some((id) => isRun(id) && vaulted(wordOfRun(id), solid))
            }
        );
        expect(clips).toEqual([]);
    });

    it('keeps the dressing out of the room round every way, and only there', () => {
        // the middle of the street's walk and of a way of the chase, at head height
        expect(inWay(0, 1.6 + EYES, 100)).toBe(true);
        expect(inWay(-20 - WIDER, 8, 53)).toBe(false);
        expect(inWay(-30.2 - WIDER, 1.6 + EYES, 44)).toBe(true);
        // over the head, and off to the side, it is the city's
        expect(inWay(0, 30, 100)).toBe(false);
        expect(inWay(6, 1.6 + EYES, 100)).toBe(false);
    });
});
