/**
 * The alley behind the shutter (owner, 2026-12-17): a long dark corridor through the building at
 * the street's end, walled and roofed in concrete, lit by a line of strips, the floor painted
 * down the middle. It is there all along; the shutter hides it, and what smashes the shutter
 * shows it. Its floor is cubes under `BREACH.floor`, which the town shader drops away in two
 * sweeps (`alive.wgsl`, `ALLEY` in `plunge.ts`): ahead of you, then under you. Pure: cubes.
 */
import { Blocks, Material } from '#lib/engine/voxels/town';
import { box, COARSE, FINE, FLOOR, GATE, putter, ROAD } from '#lib/visit/street/layout';
import { ALLEY } from '#lib/visit/street/plunge/plunge';

/** Whether a cube would stand in the alley's room: the gate's body and the city beyond leave it clear. */
export const inBreach = (u: number, y: number, s: number) => Math.abs(u) < ALLEY.half + 0.01 && y < FLOOR + ALLEY.high && s < GATE.s - 1 && s > ALLEY.end - 1;

/** The alley: walls, a roof, strip lights, and a floor with a painted line. */
export const breach = (blocks: Blocks) => {
    const put = putter(blocks, 0.43, FLOOR + ALLEY.high + COARSE);
    const [s0, s1] = [ALLEY.end, GATE.s - 1];
    const top = FLOOR + ALLEY.high;
    for (const side of [-1, 1]) {
        const [a, b] = side < 0 ? [-ALLEY.half - COARSE, -ALLEY.half] : [ALLEY.half, ALLEY.half + COARSE];
        box(put, [a, b], [ROAD, top + COARSE], [s0, s1], Material.Concrete, COARSE);
        // a band of hazard paint along each wall's foot, and a pipe up high
        box(put, side < 0 ? [b - FINE, b] : [a, a + FINE], [ROAD, ROAD + FINE], [s0, s1], Material.Paint, FINE);
        box(put, side < 0 ? [b - FINE * 2, b] : [a, a + FINE * 2], [top - 3, top - 3 + FINE * 2], [s0, s1], Material.Metal, FINE);
    }
    box(put, [-ALLEY.half - COARSE, ALLEY.half + COARSE], [top, top + COARSE], [s0, s1], Material.Concrete, COARSE);
    // strips of light along the roof, every so often
    for (let s = s0 + 3; s < s1 - 2; s += 6) box(put, [-1.5, 1.5], [top - FINE, top], [s, s + FINE * 2], Material.Cool, FINE);
    // the floor: one row of fine cubes to the road's height, a dashed line down its middle
    for (let u = -ALLEY.half + FINE / 2; u < ALLEY.half; u += FINE)
        for (let s = s0 + FINE / 2; s < s1; s += FINE) {
            const line = Math.abs(u) < FINE / 2 + 1e-6 && Math.floor((s - s0) / 3) % 2 === 0;
            put(u, ROAD - FINE / 2, s, line ? Material.Paint : Material.Stone, FINE);
        }
};
