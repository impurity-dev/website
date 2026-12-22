/**
 * The people who stay put in the street: a cook at the noodle stall and two customers on its
 * stools, a barista and a guest at the espresso bar, someone at the vending machines, passers-by
 * under clear umbrellas, two waiting out of the rain. The crowd's jointed people
 * (`engine/voxels/figures/person.ts`), each held in a pose, and none in the way you walk. Pure.
 */
import { dressed, type Person } from '#lib/engine/voxels/figures/person';
import { CAFE, HALF, LENGTH, PAVED, ROAD, STALL, VENDING, WIDER } from '#lib/visit/street/layout';

const [EAST, WEST, ON, BACK] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
] as const;

/** Where they are, on the street's grid (`u` across, `s` along). */
export const PEOPLE: readonly Person[] = [
    // behind the stall's counter, ladle in hand, facing the street
    {
        at: [HALF - 3, PAVED, STALL.s + 3.125],
        faces: WEST,
        pose: 'work',
        look: dressed(0.311, { head: 'cap', carries: 'ladle' })
    },
    // on two of its stools, at the counter
    { at: [4.125 + WIDER, ROAD, 71.25], faces: EAST, pose: 'sit', seat: 10, look: dressed(0.527) },
    {
        at: [4.125 + WIDER, ROAD, 76.125],
        faces: EAST,
        pose: 'sit',
        seat: 10,
        look: dressed(0.743, { head: 'hood', height: 0.96 })
    },
    // the barista behind the espresso bar's counter, and a guest at one of its tables outside
    {
        at: [-(HALF + 3), PAVED, CAFE.s + 6.375],
        faces: EAST,
        pose: 'work',
        look: dressed(0.389, { head: 'long' })
    },
    {
        at: [-(HALF - 1.5), PAVED, CAFE.s + 1.125],
        faces: ON,
        pose: 'sit',
        seat: 6,
        look: dressed(0.671, { head: 'long', height: 0.94 })
    },
    // choosing at the first vending machine
    {
        at: [-(HALF - 3), PAVED, VENDING[0].s + 1.125],
        faces: WEST,
        pose: 'stand',
        look: dressed(0.169, { head: 'hood', carries: 'pack' })
    },
    // passers-by on the pavements, under clear umbrellas
    { at: [-(HALF - 1.5), PAVED, 40.5], faces: ON, pose: 'umbrella', look: dressed(0.281) },
    {
        at: [HALF - 1.5, PAVED, 92.25],
        faces: BACK,
        pose: 'umbrella',
        look: dressed(0.617, { head: 'long', carries: 'bag' })
    },
    {
        at: [-(HALF - 1.5), PAVED, 124.5],
        faces: ON,
        pose: 'umbrella',
        look: dressed(0.853, { head: 'cap', height: 1.05, lit: true })
    },
    // waiting out of the rain: by the shut end, and under the arcade's canopy
    {
        at: [HALF - 1.5, PAVED, 14.25],
        faces: WEST,
        pose: 'phone',
        look: dressed(0.437, { head: 'hood' })
    },
    {
        at: [5.25, ROAD, LENGTH - 3.75],
        faces: WEST,
        pose: 'stand',
        look: dressed(0.959, { height: 1.04, carries: 'bag' })
    },
    // and more of those waiting by the arcade's front, who now and then look at you (`looks.ts`)
    { at: [-6, ROAD, LENGTH - 5.25], faces: EAST, pose: 'phone', look: dressed(0.113, { head: 'hood' }) },
    { at: [HALF - 1.5, PAVED, LENGTH - 11.25], faces: WEST, pose: 'stand', look: dressed(0.377, { head: 'long', carries: 'bag' }) },
    { at: [-(HALF - 1.5), PAVED, LENGTH - 17.25], faces: EAST, pose: 'umbrella', look: dressed(0.689, { height: 1.03 }) },
    { at: [HALF - 1.5, PAVED, LENGTH - 24.75], faces: WEST, pose: 'phone', look: dressed(0.521, { head: 'cap' }) }
];

/** How near the arcade's front (along the street) someone waits to be one of those who look at you. */
const BY_THE_ARCADE = 34;

/** Those of `PEOPLE` waiting by the arcade's front, as indices. */
export const ARCADE_FOLK: readonly number[] = PEOPLE.flatMap((p, i) => (p.at[2] > LENGTH - BY_THE_ARCADE ? [i] : []));
