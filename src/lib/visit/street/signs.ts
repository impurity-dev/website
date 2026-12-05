/**
 * The street's signs: Japanese and English stacked together, hung off the walls. They are words,
 * so they are drawn as text over the world (never voxel text); every character must be in the
 * font subset (a test checks). Fiction about the street, never about the owner. Pure.
 */
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { FLOOR, HALF, streetPoint, GATE, ARCADE, VENDING, STALL, PAVED, RAIL } from './layout';
import { STOP, TRAIN, TRAIN_FLOOR, YOUR_DOOR } from './train';

/** A sign's colour while calm (the turn makes them all red). */
export type SignTone = 'cyan' | 'magenta' | 'amber' | 'white' | 'blue';

export type Sign = {
	id: string;
	text: string;
	/** Read top to bottom. */
	vertical: boolean;
	/** Where its middle hangs. */
	at: Vec3Tuple;
	/** The height of one character, in world units. */
	size: number;
	tone: SignTone;
	/** Flickers now and then; `odd` flickers out of step with every other. */
	flicker?: 'now-and-then' | 'odd';
	/** Hung off a wall: where, so that arms can hold it. */
	hung?: { s: number; side: 1 | -1; y: number };
	/** Where it hangs: in the street, at the station (seen only once the train is near), or on the train (carried with it). */
	on?: 'station' | 'train';
};

/** A sign hung off a wall, standing out into the street, at `s` along it and `y` up. */
const hung = (
	id: string,
	text: string,
	s: number,
	side: 1 | -1,
	y: number,
	tone: SignTone,
	more: Partial<Sign> = {}
): Sign => ({
	id,
	text,
	vertical: true,
	at: streetPoint(s, side * (HALF - 2), y),
	size: 2.6,
	tone,
	hung: { s, side, y },
	...more
});

/**
 * The street's signs: Japanese and English stacked together. Fiction about the street, never
 * about the owner. Every character here must be in the font subset (a test checks).
 */
export const SIGNS: readonly Sign[] = [
	hung('karaoke', 'カラオケ', 60, -1, 24, 'magenta', { flicker: 'now-and-then' }),
	hung('allnight', '24時間', 50, 1, 20, 'cyan'),
	hung('ramen', 'ラーメン', STALL.s - 2, 1, 18, 'amber'),
	{
		id: 'noodles',
		text: 'NOODLES',
		vertical: false,
		at: streetPoint(STALL.s + STALL.long / 2, HALF - 7.2, PAVED + 7.2),
		size: 0.8,
		tone: 'white'
	},
	hung('cyber', '電脳', 95, 1, 30, 'blue'),
	hung('see', '見', 112, -1, 42, 'cyan', { flicker: 'odd', size: 4 }),
	hung('pharmacy', '薬', 124, 1, 22, 'white'),
	hung('izakaya', '居酒屋', 12, 1, 14, 'amber', { flicker: 'now-and-then' }),
	hung('hotel', 'HOTEL', 38, 1, 34, 'magenta', { size: 2.2 }),
	hung('club', 'クラブ', 64, -1, 20, 'blue'),
	hung('fortune', '占い', 84, -1, 15, 'magenta'),
	hung('bar', 'BAR', 102, 1, 13, 'cyan', { size: 2.2, flicker: 'now-and-then' }),
	hung('noodles-jp', '麺', 136, -1, 26, 'amber', { size: 3.4 }),
	{
		id: 'drinks',
		text: 'DRINKS',
		vertical: false,
		at: streetPoint(VENDING[0].s + 2.5, -(HALF - 2.5), PAVED + 7),
		size: 0.6,
		tone: 'white'
	},
	{
		id: 'iris',
		text: 'IRIS',
		vertical: false,
		at: streetPoint(ARCADE.s - 0.5, 0, FLOOR + ARCADE.door.high + 9),
		size: 7,
		tone: 'cyan'
	},
	{
		id: 'open',
		text: 'ALWAYS OPEN',
		vertical: false,
		at: streetPoint(ARCADE.s - 6.8, 0, FLOOR + ARCADE.door.high + 4.4),
		size: 1.1,
		tone: 'amber'
	},
	{
		id: 'closed',
		text: '通行止',
		vertical: false,
		at: streetPoint(GATE.s + 1, 0, FLOOR + GATE.shutter.high + 4),
		size: 1.8,
		tone: 'amber'
	},
	{
		id: 'no-exit',
		text: 'NO EXIT',
		vertical: false,
		at: streetPoint(GATE.s + 1, 0, FLOOR + GATE.shutter.high - 2.5),
		size: 1,
		tone: 'white',
		flicker: 'now-and-then'
	},
	// the station's name, on its canopy over the street, and on the screen over your door
	{
		id: 'station-jp',
		text: 'アイリス前',
		vertical: false,
		at: streetPoint(RAIL.s - TRAIN.half - 3, 0, TRAIN_FLOOR + 13),
		size: 1.6,
		tone: 'white',
		on: 'station'
	},
	{
		id: 'station',
		text: 'IRIS-MAE',
		vertical: false,
		at: streetPoint(RAIL.s - TRAIN.half - 3, 0, TRAIN_FLOOR + 11.4),
		size: 0.8,
		tone: 'cyan',
		on: 'station'
	},
	{
		id: 'next',
		text: '次は アイリス前 · NEXT IRIS-MAE',
		vertical: false,
		at: streetPoint(RAIL.s - TRAIN.half + 1.2, YOUR_DOOR + STOP, TRAIN_FLOOR + 11.25),
		size: 0.35,
		tone: 'amber',
		on: 'train'
	},
	{
		id: 'iris-jp',
		text: 'アイリス',
		vertical: true,
		at: streetPoint(ARCADE.s - 1, -(ARCADE.door.half + 8), FLOOR + 40),
		size: 5,
		tone: 'magenta',
		flicker: 'now-and-then'
	}
];

/** Every character the signs use, once each, in order: what the Japanese font is cut down to. */
export const signCharacters = (): string =>
	[...new Set(SIGNS.flatMap((sign) => [...sign.text]))].sort().join('');
