/**
 * The people on the train you arrive on: some on the benches, some holding a strap, some over a
 * phone. The same jointed people as the street's (`engine/voxels/figures/person.ts`), aboard (so they are
 * carried with it); they stay on it when you get off. None is in your window, in your face or in
 * your way out. Pure.
 */
import type { Figure } from '#lib/engine/voxels/figures/jointed-figures';
import { dressed, J, posedFigure, posedStances, type Look, type Person, type Pose } from '#lib/engine/voxels/figures/person';
import type { Stance } from '#lib/engine/voxels/figures/jointed-figures';
import type { Frame } from '#lib/engine/voxels/town';
import { RAIL } from '#lib/visit/street/layout';
import { TRAIN, TRAIN_DECK } from '#lib/visit/street/ways/train';

/** On a bench: how far from the middle, and how many cubes high the hips are over the floor. */
const BENCH = TRAIN.half - 1.875;
const SEAT = 3;

type Dress = Partial<Omit<Look, 'seed' | 'umbrella'>>;

/** Seated on the bench on the platform's side (`-1`) or the far one, facing across. */
const sat = (u: number, side: 1 | -1, seed: number, dress: Dress = {}): Person => ({
    at: [u, TRAIN_DECK, RAIL.s + side * BENCH],
    faces: [0, -side],
    pose: 'sit',
    seat: SEAT,
    look: dressed(seed, dress)
});

/** Standing, facing along the train (`way`). */
const stood = (u: number, off: number, pose: Pose, way: 1 | -1, seed: number, dress: Dress = {}): Person => ({
    at: [u, TRAIN_DECK, RAIL.s + off],
    faces: [way, 0],
    pose,
    look: dressed(seed, dress)
});

/**
 * Where each is, as the train is laid (`u` along it from its middle, the second car from 0.75).
 * Those standing face down the car, so you see them whole; each seed picks their colours.
 */
export const PASSENGERS: readonly Person[] = [
    // your car, down its length (what you see as it comes together round you)
    sat(19.5, -1, 0.04, { head: 'long' }),
    sat(24.75, -1, 0.08, { head: 'hood', height: 1.04 }),
    sat(36, -1, 0.027),
    sat(14.25, 1, 0.067, { head: 'cap', height: 0.94 }),
    sat(21, 1, 0.04, { lit: true }),
    sat(33.75, 1, 0.08, { head: 'long', height: 0.92 }),
    sat(36.75, 1, 0.01, { head: 'hood' }),
    stood(19.5, 1.5, 'strap', -1, 0.081, { carries: 'pack', height: 1.05 }),
    stood(28.5, -1.5, 'phone', -1, 0.041, { head: 'long' }),
    stood(42, 2.25, 'stand', -1, 0.068, { head: 'cap', carries: 'box' }),
    // across the aisle from you
    stood(10.5, 2.25, 'strap', -1, 0.028, { head: 'hood', carries: 'bag', lit: true }),
    // the car ahead, seen through the way between
    sat(-9, 1, 0.041, { head: 'cap' }),
    sat(-21, -1, 0.08, { head: 'long' }),
    sat(-33, 1, 0.027, { height: 1.06 }),
    stood(-15, 1.5, 'strap', 1, 0.067, { head: 'long', height: 0.95 }),
    stood(-27, -2.25, 'phone', 1, 0.04, { head: 'hood' })
];

/** How far the car's rocking throws someone: those on their feet more than those sat down. */
const THROWN = { sat: 0.07, stood: 0.28 } as const;

/**
 * How everyone aboard is `time` seconds on, swaying as the car does (`sway`, -1 to 1): those
 * standing shift their feet's weight, those sat nod with it, and now and then one looks up the
 * car or thumbs at a phone. With the clock stopped (less motion asked for) they sit still.
 */
export const passengerStances = (frame: Frame, time: number, sway: number): Stance[] =>
    posedStances(PASSENGERS, frame, time).map((stance, i) => {
        const person = PASSENGERS[i];
        const own = person.look.seed * 53 + i;
        const lean = time ? sway + 0.25 * Math.sin(time * 1.3 + own) : 0;
        const by = lean * (person.pose === 'sit' ? THROWN.sat : THROWN.stood);
        const [x, y, z] = person.at;
        const angles = [...stance.angles!];
        // a glance about, each in their own time
        const glance = Math.max(0, Math.sin(time * 0.6 + own * 2.4)) ** 6;
        angles[J.neck] += time ? glance * (i % 2 ? 0.9 : -0.9) : 0;
        if (time && person.pose === 'phone') angles[J.elbowR] += 0.12 * Math.max(0, Math.sin(time * 7));
        if (time && person.pose === 'sit') angles[J.elbowL] += 0.1 * Math.sin(time * 0.9 + own);
        if (person.pose === 'strap') angles[J.armR] += 0.12 * lean;
        if (person.pose === 'strap' || person.pose === 'stand' || person.pose === 'phone') {
            angles[J.hipL] += 0.07 * lean;
            angles[J.hipR] -= 0.07 * lean;
        }
        return { ...stance, at: frame.at([x, y, z + by]), angles };
    });

export const passengerFigures = (): Figure[] => PASSENGERS.map((p) => ({ ...posedFigure(p), aboard: true }));
