/**
 * The arcade's dynamic light (owner, 2026-12-14: more of it, and fewer lit cubes): a pool of point
 * lamps that breathe, flicker, sweep and flash with what is going on, from which the sixteen the
 * town shader can walk (`LAMP_COUNT`) are chosen each frame, the ones nearest the eyes. Pure: in
 * the room's measures, from the time, the cluster and the eyes.
 */
import type { Spot as Lamp } from '#lib/engine/effects/spotlights';
import { LAMP_COUNT } from '#lib/engine/effects/lamps';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { AMBER, CYAN, PINK, VIOLET, glow } from './theme';
import { middleAt } from '#lib/visit/arcade/cabinets/course';
import { kartRoom, roleOf, ROLES, TINTS } from '#lib/visit/arcade/cabinets/karts';
import { CABINETS, ROW_Z } from '#lib/visit/arcade/room/room';
import type { Snapshot } from '#lib/visit/arcade/cabinets/track';

export { glow };

/** A lamp that breathes between `low` and 1 of its reach, `rate` times a second. */
const breathe = (time: number, rate: number, phase = 0, low = 0.8) => low + (1 - low) * (0.5 + 0.5 * Math.sin(time * rate * Math.PI * 2 + phase));

/** What lights the room's fixtures (in the room's measures), moving with the time. */
const fixtures = (time: number): Lamp[] => [
    // each live cabinet, its screen's colour, breathing out of step
    ...CABINETS.filter((c) => !('dead' in c && c.dead)).map((c, i): Lamp => ({
        at: [c.x, 5, ROW_Z - 2],
        radius: 13 * breathe(time, 0.35, i * 2.1),
        colour: glow(c.hue + 0.04 * Math.sin(time * 0.4 + i))
    })),
    // the counter, the claw, the booth, the change machine
    { at: [17, 7, 4], radius: 16 * breathe(time, 0.2), colour: PINK },
    { at: [19.5, 6, 28], radius: 12 * breathe(time, 0.5, 1), colour: CYAN },
    { at: [10, 8, 51], radius: 12 * breathe(time, 0.3, 2), colour: VIOLET },
    { at: [-14, 6, 6], radius: 14, colour: CYAN },
    // the high score wall, amber, a slow shimmer down it
    { at: [-21, 7, 27], radius: 14 * breathe(time, 0.15, 0.5, 0.85), colour: AMBER },
    // each pinball table, its light colour changing fast, flickering as the ball is flung
    ...[12.5, 16.5, 20.5].map((z, i): Lamp => ({
        at: [21, 5, z],
        radius: 9 * (0.65 + 0.35 * Math.abs(Math.sin(time * (7 + i * 2.3) + i))),
        colour: glow(time * 0.15 + i / 3)
    })),
    // the mirror ball's two beams wheeling round the room, and a light running down the vault's ribs
    ...[0, 1].map((k): Lamp => {
        const turn = time * 0.45 + k * Math.PI;
        return {
            at: [Math.cos(turn) * 9, 9, 36 + Math.sin(turn) * 9],
            radius: 11,
            colour: k ? PINK : CYAN
        };
    }),
    {
        at: [Math.sin(time * 0.7) * 16, 11, 7 + (0.5 + 0.5 * Math.sin(time * 0.23)) * 42],
        radius: 10,
        colour: glow(time * 0.05)
    },
    // the doorway, cool, from the street
    { at: [0, 8, 3], radius: 14, colour: CYAN }
];

/** The racing music's beats a second (the driving track's own tempo, near enough). */
const BEATS = 2;

/** A lamp's strobe: bright on the beat, falling off between, its own turn of the chase. */
const strobe = (time: number, turn: number) => 0.25 + 0.75 * (0.5 + 0.5 * Math.cos(Math.PI * 2 * (time * BEATS - turn))) ** 3;

/**
 * The hall's light, a racing rave (owner, 2026-12-14): three washes down its length strobing on the
 * beat in changing colour, six beams chasing each other round the course, each its own hue turning
 * fast, and the line's flash when a lap is made.
 */
const hall = (time: number, flash: number): Lamp[] => {
    const line = middleAt(0).at;
    const washes: Lamp[] = [
        [-10, 86],
        [10, 108],
        [-6, 136]
    ].map(([x, z], i) => ({
        at: [x, -1, z],
        radius: 32 * strobe(time, i / 3),
        colour: glow(time * 0.4 + i * 0.33)
    }));
    const beams: Lamp[] = Array.from({ length: 6 }, (_, i) => {
        const [x, z] = middleAt(time * 0.045 + i / 6).at;
        return {
            at: [x, 6, z],
            radius: 24 * strobe(time, i / 6),
            colour: glow(time * 0.6 + i / 6)
        };
    });
    return [
        ...washes,
        ...beams,
        // a lap committed: the line flares, and the flare falls away
        { at: [line[0], 2, line[1]], radius: 34 * flash, colour: CYAN }
    ];
};

/** A headlamp for each kart still running, and a glow ahead of the leader. */
const karts = (snap: Snapshot, time: number): Lamp[] =>
    snap.karts
        .filter((k) => roleOf(k, snap) !== ROLES.down)
        .map((k): Lamp => {
            const { at, forward } = kartRoom(k);
            const lead = k.id === snap.leader;
            // the cut-off flicker, sure of themselves
            const flick = roleOf(k, snap) === ROLES.cutOff ? 0.5 + 0.5 * Math.sin(time * 40 + k.id) ** 2 : 1;
            return {
                at: [at[0] + forward[0] * (lead ? 6 : 3), at[1] + 3, at[2] + forward[1] * (lead ? 6 : 3)],
                radius: (lead ? 22 : 14) * flick,
                colour: TINTS[k.id]
            };
        });

/** Every lamp there might be, in the room's measures. */
export const lampPool = (time: number, snap: Snapshot, flash: number): Lamp[] => [...fixtures(time), ...hall(time, flash), ...karts(snap, time)];

/** The lamps to give the shader: the sixteen that reach nearest the eyes (a lamp is counted by its edge). */
export const lampsAt = (time: number, snap: Snapshot, flash: number, eyes: Vec3Tuple): Lamp[] =>
    lampPool(time, snap, flash)
        .filter((l) => l.radius > 0.5)
        .map((l) => ({
            l,
            off: Math.hypot(l.at[0] - eyes[0], l.at[1] - eyes[1], l.at[2] - eyes[2]) - l.radius
        }))
        .sort((a, b) => a.off - b.off)
        .slice(0, LAMP_COUNT)
        .map(({ l }) => l);
