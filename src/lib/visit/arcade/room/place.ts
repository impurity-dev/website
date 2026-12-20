/**
 * FOUR NINES as a place to explore (`kit/explore`): its spots, the things at each, and the
 * doors back out to the street (`cd ..` from the doors, or `exit` from anywhere).
 */
import type { PlaceDef } from '#lib/kit/explore';
import { ACTS, describe, FLOOR, present, suggest, type Floor } from '#lib/visit/arcade/play/arcade-acts';
import { SPOT_LOOKS, SPOTS, THINGS, type Spot } from './room';

const OUT = 'you push back out through the doors.';

export const ARCADE: PlaceDef<Spot, Floor> = {
    id: 'arcade',
    root: '/mnt/street/arcade',
    spots: SPOTS,
    start: 'door',
    called: { door: 'the doors' },
    views: SPOT_LOOKS,
    things: THINGS,
    initial: FLOOR,
    acts: ACTS,
    present,
    describe,
    suggest,
    aliases: { arcade: 'door' },
    ways: [{ words: ['..', 'street', '~', '/', 'out'], from: 'door', to: 'leave', line: OUT }],
    quit: { words: ['exit', 'leave'], line: OUT },
    help: [
        'ls [-a] [spot]  what is here (or there)   cd <spot>      walk there',
        'look [thing]    look about, or at a thing  cat <thing>    read what is on it',
        'use <thing>     work it                    take <thing>   pick it up',
        'play <game>     play a cabinet             inv            what you carry',
        'pwd             where you are              cd ..          back out to the street'
    ]
};
