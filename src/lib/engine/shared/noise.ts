/**
 * Deterministic, tileable 2D value noise for CPU-side generation. "Tileable" means
 * the field repeats every `period` lattice cells, so content generated on one tile
 * can be wrapped around the camera in a shader with no visible seam.
 */

/** Integer lattice hash → [0, 1). */
export const latticeHash = (ix: number, iz: number, seed: number) => {
    let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
};

const wrapIndex = (i: number, period: number) => ((i % period) + period) % period;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Value noise in [0, 1) at (x, z) in lattice units, repeating every `period` cells. */
export const tileableValueNoise = (x: number, z: number, period: number, seed = 0) => {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = smooth(x - ix);
    const fz = smooth(z - iz);
    const x0 = wrapIndex(ix, period);
    const x1 = wrapIndex(ix + 1, period);
    const z0 = wrapIndex(iz, period);
    const z1 = wrapIndex(iz + 1, period);
    const a = latticeHash(x0, z0, seed);
    const b = latticeHash(x1, z0, seed);
    const c = latticeHash(x0, z1, seed);
    const d = latticeHash(x1, z1, seed);
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
};

/**
 * Fractal (fBm) tileable noise over a unit tile: `u`, `v` ∈ [0, 1) wrap seamlessly.
 * Returns roughly [0, 1).
 */
export const tileableFbm = (u: number, v: number, basePeriod = 4, octaves = 4, seed = 0) => {
    let value = 0;
    let amplitude = 0.5;
    let total = 0;
    for (let o = 0; o < octaves; o++) {
        const period = basePeriod << o;
        value += tileableValueNoise(u * period, v * period, period, seed + o * 1013) * amplitude;
        total += amplitude;
        amplitude *= 0.5;
    }
    return value / total;
};
