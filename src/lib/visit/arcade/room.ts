/**
 * FOUR NINES, the arcade at the end of the street: one room of spots you walk between, each with
 * things to look at. A text adventure in the shell's words: the room is a directory, each spot
 * a directory inside it, each thing a file. Fiction about the arcade, never about the owner;
 * nothing here names what watches, and nothing says plainly that you are watched.
 *
 * Pure: where everything is (in the room's own units, the floor at 0, the doors at the front,
 * `z` running in), what it looks like, and what it is for (what is done with it is `acts.ts`).
 */
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { RESUME } from '$lib/content/resume';
import { JUKEBOX } from '$lib/kit/audio';
import { QUORUM_CARD, SAVE_TEXT, SCORE_INITIALS } from './hidden';
import { MIGRATING, ON_CALL, RUNBOOK } from './facts';
import type { Thing as PlaceThing } from '$lib/kit/explore';
import { layout, type Route } from '$lib/kit/waypoints';

export const SPOTS = ['door', 'wall', 'change', 'row', 'claw', 'booth', 'counter', 'back'] as const;
export type Spot = (typeof SPOTS)[number];

/** The room: its walls, and the height of its ceiling. */
export const ROOM = { left: -24, right: 24, front: 0, back: 56, ceiling: 13.5 } as const;
/** The doorway in the front wall, out to the street (the street's doors slide across it). */
export const DOORS = { x: 0, half: 7, high: 12 } as const;
/** The window onto the street, beside the doorway. */
export const WINDOW = { from: -15, to: -8, low: 1.5, high: 9 } as const;
/** How high the eyes are over the floor (as in the street). */
export const EYES = 7.5;

/** A thing in the room: a thing of a place to explore, at a spot, and where it is for the head. */
export type Thing = PlaceThing<Spot> & {
	spot: Spot;
	/** Where it is, for the head to turn to. */
	at: Vec3Tuple;
};

/** Where the feet stand at each spot, and what the eyes rest on there. */
export const STANDS: Record<Spot, { feet: Vec3Tuple; faces: Vec3Tuple }> = {
	door: { feet: [DOORS.x, 0, 7], faces: [2, 5, 34] },
	wall: { feet: [-14, 0, 27], faces: [-24, 7, 27] },
	change: { feet: [-12, 0, 10], faces: [-16, 4, 1] },
	row: { feet: [2, 0, 21], faces: [2, 5, 30] },
	claw: { feet: [11, 0, 27], faces: [19, 5, 28] },
	booth: { feet: [6, 0, 42], faces: [6, 5, 54] },
	counter: { feet: [16, 0, 10], faces: [16, 4, 1] },
	back: { feet: [-14, 0, 45], faces: [-14, 6, 56] }
};

/**
 * The ways between the spots, as the feet walk them (the row of cabinets and the walls are in
 * the way, so some go round: `via`). Each is walkable either way; a spot with no way to another
 * is walked to through the others. Move a spot above, or a turn here, and the walk follows.
 */
export const ROUTES: readonly Route[] = [
	{ from: 'door', to: 'change' },
	{ from: 'change', to: 'counter' },
	{ from: 'change', to: 'row' },
	{ from: 'row', to: 'wall' },
	{ from: 'row', to: 'claw' },
	// round the end of the row, never through the cabinets
	{ from: 'claw', to: 'booth', via: [[12, 0, 36]] },
	{ from: 'wall', to: 'back', via: [[-14, 0, 36]] },
	{ from: 'booth', to: 'back', via: [[-4, 0, 44]] }
];

/** The room's spots as waypoints (`kit/waypoints`): where the feet stand, and what the eyes rest on. */
export const ARCADE_LAYOUT = layout({
	waypoints: Object.fromEntries(
		SPOTS.map((s) => [s, { at: STANDS[s].feet, look: STANDS[s].faces }])
	) as Record<Spot, { at: Vec3Tuple; look: Vec3Tuple }>,
	ways: ROUTES
});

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
		look: 'glass doors, rain running down them, the street’s signs bleeding through in smears of colour.',
		use: 'they slide open as you step up, and shut again as you step back. cd .. goes out.',
		keep: 'they are doors.'
	},
	{
		id: 'rain',
		spot: 'door',
		at: [-11.5, 6, 0],
		look: 'it is coming down hard out there. in here it is warm and it smells of ozone and old carpet.',
		use: 'you put a hand flat to the glass. cold. the rain runs on down past it.',
		keep: 'it is on the other side of the glass.'
	},
	{
		id: 'scores',
		spot: 'wall',
		at: [-23.5, 7, 27],
		look: 'a tall board of high scores, lit from behind. the names go back a long way.',
		// the owner's headline numbers, kept as an arcade keeps its records
		text: [
			'HIGH SCORES',
			// and beside each, the initials of whoever set it (`hidden.ts`)
			...RESUME.metrics.map(
				(m, i) => `${i + 1}. ${SCORE_INITIALS[i] ?? '???'}  ${m.value.padEnd(8)} ${m.label}`
			)
		],
		verb: 'cat',
		use: 'it is a board. it only shows what has been done.',
		keep: 'it is bolted to the wall, floor to ceiling.'
	},
	{
		id: 'changer',
		spot: 'change',
		at: [-17.5, 4, 1],
		look: 'a change machine, its slot lit: FREE PLAY TONIGHT.',
		text: ['FREE PLAY TONIGHT', 'TOKENS FOR PRIZES ONLY'],
		verb: 'use',
		keep: 'it is the size of a fridge, and bolted down.'
	},
	{
		id: 'token',
		spot: 'change',
		at: [-17.5, 3, 2.6],
		look: 'a brass token, FOUR NINES stamped on one side, a ring round a dot on the other.',
		verb: 'take',
		appears: true
	},
	{
		id: 'bench',
		spot: 'change',
		at: [-11.5, 1.5, 1.5],
		look: 'a bench along the window. the cushion is still warm, though nobody is sitting on it.',
		use: 'you sit a moment and watch the rain. then you get up again.',
		keep: 'it is bolted to the floor.'
	},
	...CABINETS.map((c): Thing => ({
		id: c.id,
		spot: 'row',
		at: [c.x, 5, ROW_Z],
		look:
			'dead' in c
				? `${c.title}, dark. a note is taped across its screen.`
				: `${c.title}, its screen running its attract loop in big chunky pixels.`,
		text:
			'dead' in c
				? ['OUT OF ORDER. DO NOT UNPLUG.', MIGRATING]
				: [`${c.title}  ·  FREE PLAY`, ...(c.id === 'quorum' ? [QUORUM_CARD] : [])],
		verb: 'play',
		keep: 'it is a cabinet the weight of a car.'
	})),
	{
		id: 'players',
		spot: 'row',
		at: [-6, 5.5, 27.75],
		look: 'two players: one hunched at PACKET RUN, one at a machine down the right wall, faces lit by the screens. neither looks round.',
		use: 'you watch over a shoulder for a while. they do not seem to mind.',
		keep: 'they are busy.'
	},
	{
		id: 'claw',
		spot: 'claw',
		at: [19, 5, 28],
		look: 'GRAB.EXE, a claw machine stuffed with prizes. the claw hangs perfectly still.',
		text: ['GRAB.EXE', 'ONE TOKEN A GRAB', 'EVERY PLAY A WINNER*', '*terms apply'],
		verb: 'use',
		keep: 'the prizes are behind glass. that is what the claw is for.'
	},
	{
		id: 'prize',
		spot: 'claw',
		at: [17, 3.5, 27],
		look: 'something has dropped into the chute.',
		verb: 'take',
		appears: true
	},
	{
		id: 'booth',
		spot: 'booth',
		at: [10, 5, 52],
		look: 'a photo booth with a curtain half drawn. sample strips are pinned beside it.',
		text: ['PHOTO · 4 POSES', 'LOOK AT THE LENS'],
		verb: 'use',
		keep: 'you would need a van.'
	},
	{
		id: 'samples',
		spot: 'booth',
		at: [13.2, 6, 51],
		look: 'sample strips pinned beside the booth: strangers mid-blink, mid-laugh, one pulling a face.',
		use: 'you straighten one. the pin is loose.',
		keep: 'they are the booth’s, pinned up for show.'
	},
	{
		id: 'strip',
		spot: 'booth',
		at: [11.5, 4.8, 49.6],
		look: 'a photo strip, still warm from the printer.',
		verb: 'take',
		appears: true
	},
	{
		id: 'jukebox',
		spot: 'booth',
		at: [1.5, 4, 54],
		look: 'a jukebox, chrome and neon, a track already spinning.',
		verb: 'use',
		keep: 'it is bolted down, and it would miss its room.'
	},
	{
		id: 'prizes',
		spot: 'counter',
		at: [16, 6, 0.8],
		look: 'shelves of prizes behind the counter: plush, badges, keyrings, all with the same logo. nobody has bought one in years: the tickets go in the slot now.',
		use: 'they are for show. the tickets go in the slot: use slot.',
		keep: 'they are for show. the tickets go in the slot: use slot.'
	},
	{
		id: 'slot',
		names: ['ticket-slot', 'access'],
		spot: 'counter',
		at: [14.5, 4, 3],
		look: 'a ticket slot set into the counter, lit amber, marked ACCESS REQUESTS.',
		text: ['ACCESS REQUESTS', 'ONE TICKET = ONE APPROVAL', 'GRANTED JUST IN TIME'],
		verb: 'use',
		keep: 'it is set into the counter.'
	},
	{
		id: 'attendant',
		spot: 'counter',
		at: [17.25, 5.5, 2.25],
		look: 'the attendant behind the counter, stamping access requests without reading them.',
		keep: 'they are working.'
	},
	{
		id: 'glove',
		spot: 'counter',
		at: [19.5, 6, 4.9],
		look: 'power gloves on a rack on the counter: black plates, a lens in each palm holding a blue light, waiting for a grant.',
		text: ['ONE EACH. FOR THE WAY OUT.', 'LOADED AT THE SLOT.'],
		verb: 'take',
		keep: 'one each.'
	},
	{
		id: 'bell',
		spot: 'counter',
		at: [13, 3.8, 3],
		look: 'a brass bell on the counter. RING FOR SERVICE.',
		text: ['RING FOR SERVICE'],
		verb: 'use',
		keep: 'it is screwed to the counter.'
	},
	{
		id: 'staff-door',
		spot: 'back',
		at: [-16, 4.5, 56],
		look: 'a door marked STAFF ONLY. no handle on this side.',
		text: ['STAFF ONLY'],
		use: 'no handle on this side. you push; it does not move.',
		keep: 'it is a door.'
	},
	{
		id: 'corkboard',
		spot: 'back',
		at: [-9, 6, 56],
		look: 'a corkboard of notices, layered three deep.',
		text: [
			'LOST: one umbrella, black',
			'TOURNAMENT NIGHT: every night',
			ON_CALL,
			'please do not tap the glass'
		],
		verb: 'cat',
		use: 'you lift a notice. there is an older one under it, and another under that.',
		keep: 'they are pinned three deep. you leave them.'
	},
	{
		id: '.note',
		spot: 'back',
		at: [-7.5, 4.5, 56],
		look: 'a folded note pushed in behind the corkboard, out of sight.',
		text: [
			'if you found this, you looked where nobody looks.',
			'ls -a shows what is kept out of sight. keep doing it.',
			'- a friend'
		],
		verb: 'cat',
		keep: 'you leave it where it was, for the next one.',
		hidden: true
	},
	{
		id: '.runbook',
		spot: 'back',
		at: [-10.5, 4.5, 56],
		look: 'a runbook in a plastic sleeve, pinned behind the corkboard where only staff would look.',
		text: [...RUNBOOK],
		verb: 'cat',
		keep: 'it is the staff’s. you put it back.',
		hidden: true
	},
	{
		id: '.save',
		spot: 'row',
		at: [9, 4, ROW_Z],
		look: 'a save file, still on DEEP STACK, though nothing powers it.',
		text: [...SAVE_TEXT],
		verb: 'cat',
		keep: 'it is a file on a dead machine.',
		hidden: true
	}
];

/** What the claw can win, in the order it gives them. */
export const PRIZES: readonly { id: string; look: string }[] = [
	{ id: 'keychain', look: 'a FOUR NINES keychain: a neon ring round a dot, on a little chain.' },
	{ id: 'figure', look: 'a capsule-toy figure: a little cyber-runner, one of a set of six.' },
	{ id: 'globe', look: 'a snow globe of the street at night, rain instead of snow.' },
	{ id: 'stickers', look: 'a sheet of SMILE! stickers: cute faces and a little camera.' },
	{ id: 'shirt', look: 'a t-shirt folded small, FOUR NINES · ALWAYS OPEN in chrome across it.' }
];

/** The jukebox's tracks, by title (their music is `kit/audio/jukebox.ts`). */
export const TRACKS: readonly string[] = JUKEBOX.map((track) => track.title);

/** What each spot looks like, taken in as a whole. */
export const SPOT_LOOKS: Record<Spot, string> = {
	door: 'just inside the doors. the room opens out ahead: cabinets glowing, a carpet that glows back.',
	wall: 'the high score wall, floor to ceiling.',
	change: 'the change machine and a bench, by the front window.',
	row: 'the cabinet aisle: PACKET RUN, QUORUM, RAINLINE, and DEEP STACK, dark.',
	claw: 'GRAB.EXE, the claw machine, in a pool of its own light.',
	booth: 'the photo booth, and the jukebox beside it.',
	counter:
		'the prize counter: shelves of prizes, a lit ticket slot marked ACCESS REQUESTS, and a bell.',
	back: 'the back wall: a staff door, and a corkboard of notices.'
};

/** The things always at a spot, not hidden (what is only there some of the time is not). */
export const thingsAt = (spot: Spot) =>
	THINGS.filter((t) => t.spot === spot && !t.appears && !t.hidden);
export const findThing = (id: string) => THINGS.find((t) => t.id === id);
