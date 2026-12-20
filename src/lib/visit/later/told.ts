/**
 * The beats the crew only tell, drawn (plan 08): the searchlight sweep and the drone's dive in the
 * safehouse, then on the causeway the sea's wave, the drones diving and the eye's beam. Pure: the
 * seconds since the beat began in, the shapes out. Each plays once, from 0 to its length, and is
 * gone before the beat after it (the quick-time events are four seconds, the drills wait on you).
 */
import type { AttackId } from '#lib/content/attacks';
import type { BeatId } from '#lib/content/beats';
import { CELL, Kind, snap, type Cell } from '#lib/engine/voxels/lattice/lattice';
import type { BeamShape } from '#lib/engine/effects/light/beam';
import type { Vec3Tuple } from '#lib/engine/math/math';

export type Told = 'sweep' | 'dive' | 'wave' | 'drones' | 'beam';

/** How long each is drawn, in seconds. The causeway's are within their quick-time event's four. */
export const TOLD_SECONDS: Readonly<Record<Told, number>> = {
    sweep: 6,
    dive: 3.5,
    wave: 4,
    drones: 4,
    beam: 4
};

/** The safehouse beats that draw one, and the causeway's attacks, by the name the story gives. */
export const TOLD_BY_BEAT: Readonly<Partial<Record<BeatId, Told>>> = { round: 'sweep', drone: 'dive' };
export const TOLD_BY_ATTACK: Readonly<Partial<Record<AttackId, Told>>> = {
    wave: 'wave',
    drones: 'drones',
    beam: 'beam'
};

/** How far through it is `seconds` in, 0..1; none before it begins or once it is over. */
export const toldPhase = (kind: Told, seconds: number): number | undefined => (seconds < 0 || seconds >= TOLD_SECONDS[kind] ? undefined : seconds / TOLD_SECONDS[kind]);

/** Rises to 1 in the middle and falls back: a thing that comes and goes. */
const swell = (p: number) => Math.sin(Math.PI * p);
const ease = (p: number) => p * p * (3 - 2 * p);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: Vec3Tuple, b: Vec3Tuple, k: number): Vec3Tuple => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

const COLD: [number, number, number] = [0.85, 0.95, 1];
const RED: [number, number, number] = [1, 0.1, 0.08];

/**
 * The safehouse, in its own units (the room is 44 wide, the viewer at the front looking to the back):
 * a searchlight swinging along the outside of the back wall, so its light crosses the room.
 */
export const sweepShaft = (phase: number): BeamShape => {
    const x = mix(-20, 20, phase);
    return {
        apex: [x * 1.5, 22, 30],
        tip: [x, 0, 8],
        radius: 7,
        power: 0.55 * swell(phase),
        tint: COLD
    };
};

/**
 * A drone's dive at the viewer in the safehouse: down from the back corner and on, stopping a
 * room short of the eyes (the head is at [0, 9.5, -20]). The dive is the lamp's light, red.
 */
const diveAt = (phase: number): Vec3Tuple => lerp3([-16, 18, 20], [-1.5, 10.5, -8], ease(Math.min(1, phase * 1.3)));

export const diveShaft = (phase: number, eye: Vec3Tuple): BeamShape => ({
    apex: diveAt(phase),
    tip: eye,
    radius: 2.4,
    power: 0.8 * swell(phase),
    tint: RED
});

/** Where the causeway's effects stand: the visitor's eye, and which way along the way is on. */
export type Along = { eye: Vec3Tuple; ahead: readonly [number, number] };

/** The unit way on in the plane, from the eye toward `to`. */
export const aheadOf = (eye: Vec3Tuple, to: Vec3Tuple): [number, number] => {
    const [dx, dz] = [to[0] - eye[0], to[2] - eye[2]];
    const length = Math.hypot(dx, dz) || 1;
    return [dx / length, dz / length];
};

const at = ({ eye, ahead }: Along, forward: number, side: number, up: number): Vec3Tuple => [
    eye[0] + ahead[0] * forward - ahead[1] * side,
    eye[1] + up,
    eye[2] + ahead[1] * forward + ahead[0] * side
];

/**
 * The sea standing up beside the causeway, a wall of red cubes, and coming over: it rises on the
 * left, then leans across until it is overhead, the last of it a lip a few cells wide.
 */
export const waveCells = (phase: number, along: Along): Cell[] => {
    const rise = ease(Math.min(1, phase / 0.55));
    const lean = ease(Math.max(0, (phase - 0.5) / 0.5));
    const height = 20 * rise;
    const out: Cell[] = [];
    const seen = new Set<string>();
    for (let f = -12; f <= 40; f += CELL * 2) {
        for (let y = 0; y <= height; y += CELL) {
            const top = height > 0 ? y / height : 0;
            // the wall leans over the way as it grows, and its top is a lip
            const side = mix(-17, -3, lean * top ** 2) - top * 3 * rise;
            for (let thick = 0; thick < 2; thick++) {
                const p = at(along, f, side - thick * CELL, y - 4);
                const [x, h, z] = [snap(p[0]), snap(p[1]), snap(p[2])];
                const key = `${x},${h},${z}`;
                if (seen.has(key)) continue;
                seen.add(key);
                out.push({
                    at: [x, h, z],
                    along: top,
                    seed: 1 + (((f + 12) / CELL / 2) % 5),
                    kind: Kind.Body
                });
            }
        }
    }
    return out;
};

const DRONES = 3;

/** Where drone `i` of three is: out of the rain above, and down at the visitor, never to arrive. */
export const droneAt = (i: number, phase: number, along: Along): Vec3Tuple => {
    const side = (i - 1) * 9;
    const dive = ease(Math.min(1, phase * 1.25));
    return at(along, mix(34 + i * 6, 7, dive), mix(side, side * 0.3, dive), mix(34, 2, dive));
};

/** Each drone's body: a few cells, so it is seen against the rain. */
export const droneCells = (phase: number, along: Along): Cell[] =>
    Array.from({ length: DRONES }, (_, i) => {
        const [x, y, z] = droneAt(i, phase, along);
        return [
            [0, 0, 0],
            [1, 0, 0],
            [-1, 0, 0],
            [0, 0, 1]
        ].map(([dx, , dz], k): Cell => ({
            at: [snap(x) + dx * CELL, snap(y), snap(z) + dz * CELL],
            along: k ? 1 : 0,
            seed: 3 + i,
            kind: k ? Kind.Float : Kind.Body
        }));
    }).flat();

/** Each drone's lamp, on the visitor. */
export const droneShafts = (phase: number, along: Along): BeamShape[] =>
    Array.from({ length: DRONES }, (_, i) => ({
        apex: droneAt(i, phase, along),
        tip: at(along, 0, 0, -1),
        radius: 1.8,
        power: 0.7 * swell(phase),
        tint: RED
    }));

/**
 * The eye in the tower opening all the way, and its light coming down the causeway: it opens,
 * holds, and goes out (the shaft lands a little ahead of the visitor, never on the eyes).
 */
export const eyeShaft = (phase: number, along: Along, from: Vec3Tuple): BeamShape => ({
    apex: from,
    tip: at(along, 14, 0, -5),
    radius: mix(6, 20, ease(Math.min(1, phase * 2))),
    power: 0.9 * Math.min(1, phase * 6) * (1 - ease(Math.max(0, (phase - 0.8) / 0.2))),
    tint: RED
});
