/**
 * What comes up out of the dark once the street has fallen away (owner, 2026-12-26: "the only thing we can see
 * coming up from the ground is big tentacles and eyeballs and mouths, all on tentacles"). Each is a tall tentacle
 * that sways up out of the chasm and sinks back, ending in an eye or a ring of teeth round a gum. Pure: where they
 * stand and what they are made of; `StreetSet` shows them only where the ground has fallen.
 */
import { rng } from '#lib/core/data/rng';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { Mover, MoverSwarm, Part } from '#lib/engine/voxels/figures/movers';
import { Material } from '#lib/engine/voxels/town';
import { FLOOR, HALF, streetPoint } from '#lib/visit/street/layout';
import { STRETCHES } from '#lib/visit/street/town/alive';

/**
 * How many to a fallen stretch; how many segments each stalk has and how long one is; how far under the old floor the
 * crest waits (`deep`) and how far over it the crest comes (`crest`); the seconds of one rise and sink. The stalk is as long as the
 * canyon is deep, so what comes up is seen climbing out of the dark a long way down (owner, 2026-12-27).
 */
export const RISING = { each: 5, segments: 30, reach: 3.4, deep: 150, crest: 30, period: 24 } as const;

/** The stalk's length, and where its root waits and stands over the old floor (the crest is the stalk's far end). */
export const STALK = RISING.segments * RISING.reach;
export const WAIT = { low: -RISING.deep - STALK, high: RISING.crest - STALK } as const;

/** One tall tentacle ending in `end`: an eye, or a mouth. Boxes `[ahead, up, right]`. */
export const tentacleOf = (seed: number, mouth: boolean): Part[] => {
    const random = rng(Math.floor(seed * 1e6));
    const curl = 0.5 + random();
    const parts: Part[] = [];
    for (let i = 0; i < RISING.segments; i++) {
        const k = i / RISING.segments;
        const girth = 5 - 3.4 * k;
        parts.push({ at: [Math.sin(k * 5 * curl) * 2.2, i * RISING.reach, Math.cos(k * 4 * curl) * 1.6], size: [girth, RISING.reach + 0.2, girth], material: Material.Tendril });
    }
    const top: Vec3Tuple = [Math.sin(curl * 5) * 2.2, STALK, Math.cos(curl * 4) * 1.6];
    if (!mouth) {
        parts.push({ at: [top[0], top[1] + 1.2, top[2]], size: [4.6, 4.6, 4.6], material: Material.Gum });
        parts.push({ at: [top[0] + 2.2, top[1] + 1.2, top[2]], size: [1.2, 3, 3], material: Material.Eye });
        return parts;
    }
    parts.push({ at: [top[0], top[1] + 1, top[2]], size: [3, 2.4, 3], material: Material.Gum });
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        parts.push({ at: [top[0] + Math.cos(a) * 2.6, top[1] + 1.6, top[2] + Math.sin(a) * 2.6], size: [0.9, 2.2, 0.9], material: Material.Tooth });
    }
    return parts;
};

/** Every one of them, standing in a fallen stretch's reach, swaying up and sinking on a cycle of its own. */
export const risingMovers = (): Mover[] => {
    const random = rng(8801);
    return STRETCHES.slice(1).flatMap(({ foot, top }) =>
        Array.from({ length: RISING.each }, () => {
            const s = foot + random() * (top - foot);
            const u = (random() * 2 - 1) * (HALF + 8);
            const [x0, , z0] = streetPoint(s, u, FLOOR + WAIT.low);
            const [x1, , z1] = streetPoint(s, u, FLOOR + WAIT.high);
            const seed = random();
            // up and down along one short way: its height is the whole of the way, its length the cycle
            const way: Vec3Tuple[] = [
                [x0, FLOOR + WAIT.low, z0],
                [x1 + 1, FLOOR + WAIT.high, z1],
                [x0, FLOOR + WAIT.low, z0]
            ];
            return { way, speed: 2 / (RISING.period * (0.8 + 0.5 * seed)), from: seed * 2, seed, parts: tentacleOf(seed, random() > 0.5) };
        })
    );
};

type RisingProps = { swarm: MoverSwarm };

/** The tentacles of the chasm drawn: only once the street has begun to fall, and each only where its ground has fallen. */
export class Rising {
    constructor(private readonly props: RisingProps) {}

    /** One frame: shown when `open`, each where `fallen` says its ground has; still under reduced motion. */
    step = (dt: number, open: boolean, still: boolean, fallen: (at: Vec3Tuple) => boolean) => {
        this.props.swarm.skin.setActive(open);
        if (open) this.props.swarm.update(still ? 0 : dt, (_, at) => !fallen([at[0], FLOOR, at[2]]));
    };
}
