/**
 * The people who stay put in the street: a cook at the noodle stall and two customers on its
 * stools, a barista and a guest at the espresso bar, someone at the vending machines, passers-by
 * under clear umbrellas, two waiting out of the rain. The crowd's jointed people
 * (`engine/voxels/figures/person.ts`), each held in a pose, and none in the way you walk. Pure.
 */
import { dressed, type Person } from '#lib/engine/voxels/figures/person';
import { LEANER_AT, POSTS, STANDS_UNDER } from '#lib/visit/street/buildings/lanes';
import { CAFE, HALF, LENGTH, PAVED, ROAD, STALL, VENDING, WIDER } from '#lib/visit/street/layout';

const [EAST, WEST, ON, BACK] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
] as const;

/** Where they are, on the street's grid (`u` across, `s` along). */
const STAYING: readonly Person[] = [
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
    // the first stretch, so it is not bare: a pair talking under the izakaya's sign, someone choosing at the new machine,
    // a smoker in the lee of the station's bridge, a sitter on a step by the hotel, one more under an umbrella
    { at: [HALF - 1.5, PAVED, 20.5], faces: WEST, pose: 'stand', look: dressed(0.233, { head: 'cap', carries: 'bag' }) },
    { at: [HALF - 1.5, PAVED, 22.25], faces: BACK, pose: 'stand', look: dressed(0.419, { head: 'long', height: 0.97 }) },
    { at: [HALF - 3, PAVED, VENDING[4].s + 1.125], faces: WEST, pose: 'stand', look: dressed(0.571, { head: 'hood', carries: 'pack' }) },
    { at: [-(HALF - 1.5), PAVED, 27], faces: EAST, pose: 'phone', look: dressed(0.907, { head: 'hood', height: 1.02 }) },
    { at: [HALF - 1.5, PAVED, 36.25], faces: WEST, pose: 'sit', seat: 3, look: dressed(0.347, { head: 'cap', height: 0.95 }) },
    { at: [HALF - 1.5, PAVED, 54.25], faces: ON, pose: 'umbrella', look: dressed(0.763, { head: 'long' }) },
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

/**
 * The man of the first walk (`walk.ts`): an ordinary man, the same in each place. In the first long alley he leans on the
 * wall smoking; in the second he stands under each post in turn, farthest first. The walk says which are shown, and when
 * he looks at you and glitches (`street-people.ts`).
 */
const MAN_LOOK = dressed(0.611, { height: 1.05, head: 'hair' });
const LEANER: Person = { ...LEANER_AT(), pose: 'smoke', look: MAN_LOOK };
const UNDER: readonly Person[] = POSTS.map((_, i) => ({ ...STANDS_UNDER(i), pose: 'stand', look: MAN_LOOK }));

/** Everyone who stays put, the man last: his indices are `MAN`. */
export const PEOPLE: readonly Person[] = [...STAYING, LEANER, ...UNDER];

/** Which of `PEOPLE` is the man: leaning in the first alley, and under each post of the second. */
export const MAN = { leaning: STAYING.length, posts: UNDER.map((_, i) => STAYING.length + 1 + i) } as const;

/** How near the arcade's front (along the street) someone waits to be one of those who look at you. */
const BY_THE_ARCADE = 34;

/** Those of `PEOPLE` waiting by the arcade's front, as indices. */
export const ARCADE_FOLK: readonly number[] = PEOPLE.flatMap((p, i) => (p.at[2] > LENGTH - BY_THE_ARCADE ? [i] : []));
