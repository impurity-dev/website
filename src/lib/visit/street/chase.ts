/**
 * The chase (TUTORIAL 16.2): out of IRIS, the street coming alive behind you, you run for the
 * shut end by typing `cd <way>`. Five legs: down the street; off it to the left, through the
 * buildings into the quarter behind (the covered shopping street, the arches under the line);
 * up the train as it comes off its rail there, through it to the station; and down from the
 * station to the barrier before the shutter (`CHASE_EDGE`), where `cd shutter` takes you off
 * the drop (`fall.ts`). Each leg offers a few ways, each its own path, all coming out where the next leg
 * begins; a prize won in IRIS opens a way of its own (`tools`). Points are `[u, s]` on the
 * street's grid, with a lift for the feet over the street's (over a counter, up a stair). Pure.
 */
import { GATE, RAIL, STANDS, STREET_FEET } from './layout';
import { STATION_FEET } from './station';
import { TRAIN, TRAIN_DECK, TRAIN_FLOOR, WRECK, WRECKED } from './train';

/** A point of a way: across, along, and how far the feet are lifted there. */
export type Mark = readonly [u: number, s: number, lift?: number];

/** A prize won in IRIS that opens a way of its own. */
export type Prize = 'keychain' | 'globe' | 'stickers' | 'strip' | 'token';

/** A way only a prize opens: what you must carry, its points, what is noticed and what it does. */
export type Tool = {
	needs: Prize;
	via: readonly Mark[];
	/** Said when the way is offered. */
	offer: string;
	/** Said as you take it. */
	used: string;
};

export type Leg = {
	/** The beat it is played at. */
	id: 'chase1' | 'chase2' | 'chase3' | 'chase4' | 'chase5';
	from: Mark;
	to: Mark;
	/** Its ways, by the word you type after `cd`, each through its own points. */
	ways: Readonly<Record<string, readonly Mark[]>>;
	/** Ways a prize opens, by their word. */
	tools?: Readonly<Record<string, Tool>>;
	/** Seconds before its ways are offered (the wreck coming down). */
	waits?: number;
};

/** The lift of the feet standing on the platform (and in the train at it). */
const UP = STATION_FEET.platform[1] - STREET_FEET;

/** Where the chase ends: on the road before the barrier, the shutter ahead. */
export const CHASE_EDGE: Mark = [0, GATE.s + 7];

/** Where leg 3 comes out, in the quarter behind the street: by the arches, under the line. */
export const ARCHES_END: Mark = [-60, 40];

/** On the platform, at the train's door. */
const PLATFORM: Mark = [-6.5, 22, UP];

/**
 * A point on the aisle of the wrecked front car, `back` units from its back end toward its
 * nose, as it lies once down: `[u, s, lift]`.
 */
export const inWreck = (back: number): Mark => {
	const [cos, sin] = [Math.cos(WRECK.angle), Math.sin(WRECK.angle)];
	const feet = TRAIN_DECK + 0.35 - TRAIN_FLOOR;
	const u = WRECK.pivot - back * cos - feet * sin;
	const y = TRAIN_FLOOR - back * sin + feet * cos;
	return [u, RAIL.s, y - STREET_FEET];
};

const [STAIRTOP, STAIRFOOT] = [STATION_FEET.stairtop, STATION_FEET.stairfoot].map(
	([u, y, s]): Mark => [u, s, y - STREET_FEET]
);

export const LEGS: readonly Leg[] = [
	{
		id: 'chase1',
		from: [0, STANDS.out],
		to: [0, 84],
		ways: {
			awnings: [
				[-6.5, 108],
				[-6.75, 92]
			],
			crossing: [
				[2.5, 104],
				[-1, 94]
			],
			wires: [
				[7, 110],
				[7.25, 92]
			]
		}
	},
	{
		id: 'chase2',
		from: [0, 84],
		to: [-2, 64],
		ways: {
			// up and over the noodle stall's counter
			stall: [
				[5, 80],
				[7.5, 74, 1.5],
				[4, 68]
			],
			lanterns: [[-1.5, 76]],
			// along the left-hand pavement, under the club's sign
			club: [
				[-6.5, 78],
				[-6.75, 68]
			]
		},
		tools: {
			swing: {
				needs: 'keychain',
				via: [
					[3, 80, 2],
					[6, 73, 6],
					[2, 68, 2]
				],
				offer: "the wires sag low over the stall. your IRIS keychain's neon ring would hook one.",
				used: "you hook the keychain's ring over a wire and swing, over the stall and down."
			}
		}
	},
	{
		id: 'chase3',
		from: [-2, 64],
		to: ARCHES_END,
		ways: {
			// through the covered way in the buildings, and down the covered shopping street
			shotengai: [
				[-9, 65],
				[-31, 65],
				[-42, 62],
				[-42, 44]
			],
			// through the passage, down the back lane, and along the bars in the arches
			arches: [
				[-9, 49],
				[-29.5, 49],
				[-29.5, 38],
				[-50, 37]
			]
		},
		tools: {
			alley: {
				needs: 'stickers',
				via: [
					[-9, 57],
					[-29.5, 57],
					[-42, 52],
					[-54, 48]
				],
				offer:
					'a camera watches the shutter across the narrow alley. you have a sheet of SMILE! stickers.',
				used: 'a SMILE! sticker over its lens: it sees a cute face, and the shutter lets you by.'
			}
		}
	},
	{
		id: 'chase4',
		from: ARCHES_END,
		to: PLATFORM,
		// the train comes off its rail and down in front of you first
		waits: WRECKED + 0.3,
		ways: {
			// in at its nose, up its aisle, through to the second car and out at the platform
			train: [
				[-66, 36],
				inWreck(TRAIN.car - 1.5),
				inWreck(0.5),
				[-6.5, RAIL.s, UP],
				[-6.5, 25, UP]
			],
			// up the steel stair on the back of the buildings, into the tunnel beside the train
			gantry: [
				[-40, 38],
				[-28, 37, UP],
				[-25.5, 24.25, UP],
				[-11, 24, UP]
			]
		},
		tools: {
			door: {
				needs: 'strip',
				via: [
					[-29, 39],
					[-20, 33, 6],
					[-15, 21, UP],
					[-11, 21, UP]
				],
				offer:
					'a service door under the line, a face scanner beside it. you have four frames of your own face.',
				used: 'you hold the strip up to the scanner. it lets you in as yourself.'
			}
		}
	},
	{
		id: 'chase5',
		from: PLATFORM,
		to: CHASE_EDGE,
		ways: {
			// over the ticket gates and down the stairs
			stairs: [[-6.75, 21, UP + 1.5], STAIRTOP, STAIRFOOT],
			// off the platform's edge, down onto the road
			jump: [
				[0, 19.5, UP],
				[0, 11, 0]
			]
		},
		tools: {
			gates: {
				needs: 'token',
				via: [[-8.6, 21, UP], STAIRTOP, STAIRFOOT],
				offer: 'the ticket gates are still lit. you have a token.',
				used: 'you feed the gate a token. it opens for you.'
			}
		}
	}
];

/** The points of every way, from its leg's start, through its own, to its end. */
export const RUNS: Readonly<Record<string, readonly Mark[]>> = Object.fromEntries([
	...LEGS.flatMap((leg) => [
		...Object.entries(leg.ways).map(([word, via]) => [word, [leg.from, ...via, leg.to]] as const),
		...Object.entries(leg.tools ?? {}).map(
			([word, tool]) => [word, [leg.from, ...tool.via, leg.to]] as const
		)
	])
]);

/** Running: units a second (walking is 20). */
export const RUN_PACE = 32;

/** How long a leg waits for a way before the city catches you and throws you on (none under reduced motion). */
export const LEG_SECONDS = 10;

/** When it catches you: how long you stand, struck, before you are thrown on. */
export const STRUCK_SECONDS = 0.9;

/** How long the way named `word` takes to run, at a run. */
export const runSeconds = (word: string) => {
	const marks = RUNS[word];
	let length = 0;
	for (let i = 1; i < marks.length; i++)
		length += Math.hypot(marks[i][0] - marks[i - 1][0], marks[i][1] - marks[i - 1][1]);
	return length / RUN_PACE;
};

/** The leg played at `beat`, if it is one. */
export const legOf = (beat: string | undefined) => LEGS.find((l) => l.id === beat);
