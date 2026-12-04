/**
 * IRIS, the arcade at the end of the street: one room of spots you walk between, each with
 * things to look at. A text adventure in the shell's words: the room is a directory, each spot
 * a directory inside it, each thing a file. Fiction about the arcade, never about the owner;
 * nothing here names what watches, and nothing says plainly that you are watched.
 *
 * Pure: where everything is (in the room's own units, the floor at 0, the doors at the front,
 * `z` running in), and what it looks like.
 */
import type { Vec3Tuple } from '$lib/engine/shared/math';

export const SPOTS = ['door', 'wall', 'change', 'row', 'claw', 'booth', 'counter', 'back'] as const;
export type Spot = (typeof SPOTS)[number];

/** The room: its walls, and the height of its ceiling. */
export const ROOM = { left: -24, right: 24, front: 0, back: 56, ceiling: 13.5 } as const;
/** The doors in the front wall, out to the street. */
export const DOORS = { x: -14, half: 4.5, high: 9 } as const;
/** How high the eyes are over the floor (as in the street). */
export const EYES = 7.5;

export type Thing = {
	id: string;
	spot: Spot;
	/** Where it is, for the head to turn to. */
	at: Vec3Tuple;
	/** What it looks like. */
	look: string;
	/** What is written on it, if anything. */
	text?: string[];
};

/** Where the feet stand at each spot, and what the eyes rest on there. */
export const STANDS: Record<Spot, { feet: Vec3Tuple; faces: Vec3Tuple }> = {
	door: { feet: [DOORS.x, 0, 7], faces: [2, 5, 34] },
	wall: { feet: [-14, 0, 27], faces: [-24, 7, 27] },
	change: { feet: [2, 0, 10], faces: [5, 4, 1] },
	row: { feet: [2, 0, 21], faces: [2, 5, 30] },
	claw: { feet: [11, 0, 27], faces: [19, 5, 28] },
	booth: { feet: [6, 0, 42], faces: [6, 5, 54] },
	counter: { feet: [16, 0, 10], faces: [16, 4, 1] },
	back: { feet: [-14, 0, 45], faces: [-14, 6, 56] }
};

/** The cabinets in the row, left to right as you face them. */
export const CABINETS = [
	{ id: 'packet-run', title: 'PACKET RUN', x: -6, hue: 0.05 },
	{ id: 'quorum', title: 'QUORUM', x: -1, hue: 0.4 },
	{ id: 'rainline', title: 'RAINLINE', x: 4, hue: 0.65 },
	{ id: 'deep-stack', title: 'DEEP STACK', x: 9, hue: 0.9, dead: true }
] as const;
/** Where the row's cabinets stand, their screens toward the door. */
export const ROW_Z = 30;

export const THINGS: readonly Thing[] = [
	{
		id: 'doors',
		spot: 'door',
		at: [DOORS.x, 5, 0],
		look: 'glass doors, rain running down them, the street’s signs bleeding through in smears of colour.'
	},
	{
		id: 'rain',
		spot: 'door',
		at: [DOORS.x + 3, 6, 0],
		look: 'it is coming down hard out there. in here it is warm and it smells of ozone and old carpet.'
	},
	{
		id: 'scores',
		spot: 'wall',
		at: [-23.5, 7, 27],
		look: 'a tall board of high scores, lit from behind. the names go back a long way.',
		text: ['HIGH SCORES', 'the board flickers too fast to read just now.']
	},
	{
		id: 'changer',
		spot: 'change',
		at: [5, 4, 1],
		look: 'a change machine, its slot lit: FREE PLAY TONIGHT.',
		text: ['FREE PLAY TONIGHT', 'TOKENS FOR PRIZES ONLY']
	},
	{
		id: 'bench',
		spot: 'change',
		at: [-2, 1.5, 1.5],
		look: 'a bench along the window. the cushion is still warm, though nobody is sitting on it.'
	},
	...CABINETS.map((c): Thing => ({
		id: c.id,
		spot: 'row',
		at: [c.x, 5, ROW_Z],
		look:
			'dead' in c
				? `${c.title}, dark. a note is taped across its screen.`
				: `${c.title}, its screen running its attract loop in big chunky pixels.`,
		text: ['dead' in c ? 'OUT OF ORDER. DO NOT UNPLUG.' : `${c.title}  ·  INSERT COIN`]
	})),
	{
		id: 'claw',
		spot: 'claw',
		at: [19, 5, 28],
		look: 'GRAB.EXE, a claw machine stuffed with prizes. the claw hangs perfectly still.',
		text: ['GRAB.EXE', 'EVERY PLAY A WINNER*', '*terms apply']
	},
	{
		id: 'booth',
		spot: 'booth',
		at: [10, 5, 52],
		look: 'a photo booth with a curtain half drawn. sample strips are pinned beside it.'
	},
	{
		id: 'jukebox',
		spot: 'booth',
		at: [1.5, 4, 54],
		look: 'a jukebox, chrome and neon, a track already spinning.'
	},
	{
		id: 'prizes',
		spot: 'counter',
		at: [16, 6, 0.8],
		look: 'shelves of prizes behind the counter: plush, badges, keyrings, all with the same logo.'
	},
	{
		id: 'bell',
		spot: 'counter',
		at: [13, 3.8, 3],
		look: 'a brass bell on the counter. RING FOR SERVICE.'
	},
	{
		id: 'staff-door',
		spot: 'back',
		at: [-16, 4.5, 56],
		look: 'a door marked STAFF ONLY. no handle on this side.'
	},
	{
		id: 'corkboard',
		spot: 'back',
		at: [-9, 6, 56],
		look: 'a corkboard of notices, layered three deep.',
		text: [
			'LOST: one umbrella, black',
			'TOURNAMENT NIGHT: every night',
			'please do not tap the glass'
		]
	}
];

/** What each spot looks like, taken in as a whole. */
export const SPOT_LOOKS: Record<Spot, string> = {
	door: 'just inside the doors. the room opens out ahead: cabinets glowing, a carpet that glows back.',
	wall: 'the high score wall, floor to ceiling.',
	change: 'the change machine and a bench, by the front window.',
	row: 'the cabinet aisle: PACKET RUN, QUORUM, RAINLINE, and DEEP STACK, dark.',
	claw: 'GRAB.EXE, the claw machine, in a pool of its own light.',
	booth: 'the photo booth, and the jukebox beside it.',
	counter: 'the prize counter: shelves of prizes, a ticket slot and a bell.',
	back: 'the back wall: a staff door, and a corkboard of notices.'
};

export const thingsAt = (spot: Spot) => THINGS.filter((t) => t.spot === spot);
export const findThing = (id: string) => THINGS.find((t) => t.id === id);
