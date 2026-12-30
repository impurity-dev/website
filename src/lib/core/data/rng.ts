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

/** A 32-bit FNV-1a hash of `text`, to seed a generator from a name: `rng(hashString(name))`. */
export const hashString = (text: string) => {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
};

/** Where a thing gets its draws, 0 to 1: a `Dice` in a visit or a test (the same numbers for the same seed), `UNSEEDED` when nothing is held to one. */
export type Draws = { next: () => number };

export type DiceProps = { seed: number };

/** Seeded draws: `new Dice({ seed })`. */
export class Dice implements Draws {
    private readonly draw: () => number;

    constructor(props: DiceProps) {
        this.draw = rng(props.seed);
    }

    next = () => this.draw();
}

/** Unseeded draws, for what is not held to a seed. */
export const UNSEEDED: Draws = { next: () => Math.random() };
