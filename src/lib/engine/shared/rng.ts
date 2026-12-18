/** A small seeded generator (mulberry32): the same numbers for the same seed, every visit. */
export const rng = (seed: number) => {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

/** The generator seed of anything with a `seed` in 0..1, told apart from its siblings by `salt`. */
export const seedOf = (entity: { seed: number }, salt = 0) => Math.floor(entity.seed * 1e9) + salt;
