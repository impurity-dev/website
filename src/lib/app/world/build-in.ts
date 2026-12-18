/**
 * The world built round the feet on arrival (`engine/effects/build.ts`): the ground spreads
 * from where you stand, then everything rises out of it, bottom up. This keeps the time and
 * tells the realm each frame how far it has got.
 */
import { BUILD_SECONDS } from '#lib/engine/effects/build';
import type { Realm } from '#lib/engine/scene/realm';
import type { Vec3Tuple } from '#lib/engine/shared/math';

/** The longest step taken in one frame, so a hitch never skips the build. */
const MAX_STEP = 0.1;

export class BuildIn {
    /** How far into the build, and where it was begun; nothing once whole. */
    private building: { elapsed: number; focus: Vec3Tuple } | undefined;

    /**
     * Begin building `realm` round the feet at `at`: what is under them is the ground, and spreads
     * first (a train you arrive in comes up round you before the city below rises).
     */
    begin = (realm: Realm | undefined, [x, y, z]: Vec3Tuple) => {
        this.building = { elapsed: 0, focus: [x, Math.max(0, y), z] };
        realm?.build?.(0, this.building.focus);
    };

    /** One frame of it: nothing at first, whole by the end. */
    step = (realm: Realm | undefined, delta: number) => {
        const building = this.building;
        if (!building) return;
        building.elapsed += Math.min(MAX_STEP, delta);
        const done = building.elapsed >= BUILD_SECONDS;
        realm?.build?.(done ? undefined : building.elapsed, building.focus);
        if (done) this.building = undefined;
    };
}
