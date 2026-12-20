/** The people in the room, drawn on joints: the crowd round the pit and the regulars. */
import { dressed, type Person } from '#lib/engine/voxels/figures/person';
import { middleAt, SPECTATORS } from '#lib/visit/arcade/cabinets/course';
import { GALLERY_PEOPLE } from './structure';
import { HALL } from './room';

/** The crowd on the pit's floor, watching the loop, and the referee at the line with the flag up. */
const CROWD: readonly Person[] = [
    ...SPECTATORS.map(({ at, faces }, i): Person => ({
        at: [at[0], -HALL.pit, at[1]],
        faces,
        pose: i % 3 === 0 ? 'phone' : 'stand',
        look: dressed(0.07 + i * 0.083, {
            head: (['hair', 'long', 'hood', 'cap'] as const)[i % 4],
            height: 0.9 + (i % 3) * 0.06,
            carries: i % 4 === 1 ? 'bag' : undefined
        })
    })),
    // the referee, at the line, inside the course, the flag up
    {
        at: [middleAt(0).at[0], -HALL.pit, middleAt(0).at[1] + 7],
        faces: [0, -1],
        pose: 'strap',
        look: dressed(0.97, { head: 'cap', lit: true })
    }
];

/**
 * The people in the arcade: the attendant behind the prize counter, one playing in the row and
 * one at a machine along the wall, one waiting for the photo booth, one reading the scores. The
 * city's jointed people, each held in a pose.
 */
export const PEOPLE: readonly Person[] = [
    ...CROWD,
    { at: [17.25, 0, 2.25], faces: [0, 1], pose: 'work', look: dressed(0.173, { head: 'cap' }) },
    // up on the gallery, behind the glass, where no one goes
    {
        at: GALLERY_PEOPLE[0],
        faces: [0, -1],
        pose: 'stand',
        look: dressed(0.311, { head: 'long' })
    },
    {
        at: GALLERY_PEOPLE[1],
        faces: [-1, 0],
        pose: 'phone',
        look: dressed(0.719, { height: 1.04 })
    },
    { at: [-6, 0, 27.75], faces: [0, 1], pose: 'play', look: dressed(0.389, { head: 'hood' }) },
    // along the right wall, out of the row's sight lines, so every live screen can be seen
    {
        at: [19.5, 0, 40.125],
        faces: [1, 0],
        pose: 'play',
        look: dressed(0.661, { head: 'long', height: 0.94 })
    },
    {
        at: [13.5, 0, 46.5],
        faces: [0, 1],
        pose: 'phone',
        look: dressed(0.827, { height: 1.05, carries: 'pack' })
    },
    {
        at: [-20.25, 0, 23.25],
        faces: [-1, 0],
        pose: 'stand',
        look: dressed(0.547, { head: 'long', carries: 'bag' })
    }
];
