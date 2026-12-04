/**
 * IRIS as a place to explore (`features/explore`): its spots, the things at each, and the
 * doors back out to the street (`cd ..` from the doors, or `exit` from anywhere).
 */
import type { PlaceDef } from '$lib/features/explore';
import { SPOT_LOOKS, SPOTS, THINGS, type Spot } from './room';

const OUT = 'you push back out through the doors.';

export const ARCADE: PlaceDef<Spot> = {
	id: 'arcade',
	spots: SPOTS,
	start: 'door',
	called: { door: 'the doors' },
	views: SPOT_LOOKS,
	things: THINGS.map(({ id, spot, look, text }) => ({ id, spot, look, text })),
	aliases: { arcade: 'door' },
	ways: [{ words: ['..', 'street', '~', '/', 'out'], from: 'door', to: 'leave', line: OUT }],
	quit: { words: ['exit', 'leave'], line: OUT },
	help: [
		'ls [spot]     what is here (or there)   cd <spot>    walk there',
		'look [thing]  look about, or at a thing  cat <thing>  read what is on it',
		'pwd           where you are              cd ..        back out to the street'
	]
};
