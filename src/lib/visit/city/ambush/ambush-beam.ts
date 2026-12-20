/** Where the eye's beam falls on a watched stretch, for each part of its round. Pure. */
import { SWEEP } from '#lib/kit/stealth';
import type { Exposure } from '#lib/visit/city/metropolis/index';
import type { BeamShape } from '#lib/engine/effects/light/beam';
import type { Rgb } from '#lib/content/locations';
import type { Vec3Tuple } from '#lib/engine/math/math';

const RED: Rgb = [1, 0.07, 0.06];
/** How far off to the side the beam starts as it turns toward the stretch. */
const WIDE = 90;

export const sweepBeam = ({ at, radius, sight, since }: Exposure, eye: Vec3Tuple): BeamShape | undefined => {
    if (!at || sight === 'clear') return undefined;
    // across the line from the eye to the stretch
    const [dx, dz] = [at[0] - eye[0], at[2] - eye[2]];
    const flat = Math.hypot(dx, dz) || 1;
    const [sx, sz] = [-dz / flat, dx / flat];
    const turning = sight === 'turning';
    const off = turning ? WIDE * (1 - Math.min(1, since / SWEEP.turning)) : Math.sin((since / SWEEP.sweeping) * Math.PI * 2) * radius * 0.7;
    return {
        apex: eye,
        tip: [at[0] + sx * off, at[1] - 2, at[2] + sz * off],
        radius: radius * (turning ? 0.55 : 0.8),
        power: turning ? 0.35 : 0.8,
        tint: RED
    };
};
