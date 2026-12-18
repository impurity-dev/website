/**
 * How far the city is built and undone: the build that rises round a focus (or a district's own
 * staging of it), and how far a trip has broken the world apart. What stands asks it how much
 * of itself is there.
 */
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { BUILD, builtAt, type BuildShape } from '#lib/engine/effects/build';
import type { District, Staging } from './metropolis';

export type Building = { elapsed: number; focus: Vec3Tuple };

export type ConstructionProps = { districts: readonly District[] };

export class Construction {
    /** How far into being built round `building.focus`, or nothing once whole. */
    building: Building | undefined;
    /** How far the world is broken apart by a trip (0 to 1). */
    undone = 0;

    constructor(private readonly props: ConstructionProps) {}

    /** How a district would have the city built, while it is watched from there. */
    staging = (): Staging | undefined => this.props.districts.map((d) => d.staging?.()).find((s) => s);

    /** How much of what stands at `at` is there: not before the build reaches it, nor undone. */
    solid = (at: Vec3Tuple) => {
        const stage = this.staging();
        const build = stage ?? this.building;
        const shape: BuildShape | undefined = stage?.shape;
        return build && build.elapsed <= builtAt(build.focus, at, shape) + BUILD.pop ? 0 : Math.max(0, 1 - this.undone);
    };

    /** Seconds since the build reached `at` (negative: not yet; endless once all is built). */
    sinceBuilt = (at: Vec3Tuple) => {
        const stage = this.staging();
        const build = stage ?? this.building;
        return build ? build.elapsed - builtAt(build.focus, at, stage?.shape) - BUILD.pop : Infinity;
    };
}
