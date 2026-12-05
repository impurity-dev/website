/** The people who pull you out, and the voice of the system itself. */
import type { Sight } from '$lib/kit/stealth';
import { FALL_SECONDS, LEGS, RIDE_SECONDS, RIFT, type Regard, type Stand } from '$lib/visit/street';

export type Speaker = 'vesper' | 'orin' | 'system' | 'rig' | 'attendant';

export const SPEAKERS: Record<Speaker, { name: string; role: string }> = {
	vesper: { name: 'VESPER', role: 'runs the crew' },
	orin: { name: 'ORIN', role: 'watches the watcher' },
	system: { name: 'SYSTEM', role: 'alert' },
	attendant: { name: 'ATTENDANT', role: 'over the speakers' },
	rig: { name: 'RIG', role: 'your own machine' }
};

export type BeatId =
	| 'ride'
	| 'platform'
	| 'roam'
	| 'arcade'
	| 'leave'
	| 'stir'
	| 'notice'
	| 'seen'
	| 'chase1'
	| 'chase2'
	| 'chase3'
	| 'chase4'
	| 'chase5'
	| 'cliff'
	| 'fall'
	| 'through'
	| 'safe'
	| 'purpose'
	| 'look'
	| 'check'
	| 'rules'
	| 'approach'
	| 'arrived';

export type Place = 'hub' | 'safehouse' | 'arcade';

export type Beat = {
	id: BeatId;
	who: Speaker;
	text: string;
	place: Place;
	/** Where you stand (see `STATIONS` and `OUTSIDE`); none = the hub's own view. */
	station?: number | Stand;
	/** What your head is turned to. */
	look?: Regard;
	/** What the eye is seen doing. */
	sight?: Sight;
	/** What to type to go on. */
	command?: string;
	/** Goes on by itself after this many seconds, so nobody is ever stuck. */
	after?: number;
	/** What is noticed on arriving at it, in the log (no one says it). */
	aside?: readonly string[];
	/** Part of the turn: hurried through when the tutorial is skipped (`skip`). */
	turn?: boolean;
	/** What happens to you on arriving at it, seen by the head. */
	gesture?: 'jolt';
	/** The fall: its quick-time events (`QUICK` in `visit/street/fall.ts`) are played in it. */
	quick?: boolean;
	/** Where a bare `skip` takes you from it, if somewhere of its own (the ride: to the street). */
	skips?: BeatId;
	/** A leg of the chase: the ways you may run, each typed as `cd <way>`. */
	ways?: readonly string[];
	/** In the chase, said once its ways are offered (when the leg waits for something first). */
	landed?: readonly string[];
};

/** What is said at each leg of the chase. */
const LEG_LINES: Record<
	(typeof LEGS)[number]['id'],
	Pick<Beat, 'who' | 'text' | 'look' | 'aside' | 'landed'>
> = {
	chase1: {
		who: 'rig',
		text: 'RUN. The street is coming apart behind you. Pick a way, any way: cd and where.'
	},
	chase2: { who: 'rig', text: 'It is still coming. Keep going.' },
	chase3: {
		who: 'rig',
		text: 'The street goes nowhere but the shutter. Get off it: left, through the buildings.'
	},
	// the train comes out of the tunnel over the arches, and the arches give way under it
	chase4: {
		who: 'rig',
		text: 'A train, coming out of the wall over the arches. The arches are not holding.',
		look: 'wreck',
		landed: [
			'the front car comes off its rail and down, nose first, onto the ground in front of you.',
			'it hangs there from the car behind, still in the tunnel. its doors have burst open, all the way up.'
		]
	},
	chase5: {
		who: 'rig',
		text: 'The station. Down to the street, and the shutter at the end of it.'
	}
};

/** The beats of the tutorial itself: `cd <section>` asks before leaving them. */
export const TUTORIAL: readonly BeatId[] = ['ride', 'platform', 'roam', 'arcade', 'leave'];

/** How much quicker the turn plays when the tutorial is skipped: about 3 s in all. */
export const HURRIED = 0.24;

/** The opening, in order. */
export const BEATS: readonly Beat[] = [
	// in on the last train: past the calm city, into the tunnel, braking into the station
	{
		id: 'ride',
		who: 'rig',
		text: 'Uplink holding. You came in on the last train: the city going by the windows, the next stop yours.',
		place: 'hub',
		station: 'carriage',
		after: RIDE_SECONDS + 0.6,
		skips: 'roam'
	},
	// the doors open onto the platform: down the stairs and through the gates to the street
	{
		id: 'platform',
		who: 'rig',
		text: 'IRIS-MAE. The doors are open, and the street is down the stairs. cd street.',
		place: 'hub',
		station: 'doorway',
		command: 'cd street',
		after: 45,
		skips: 'roam'
	},
	// free to wander the street outside, until something notices (or long enough has passed)
	{
		id: 'roam',
		who: 'rig',
		text: 'A street on the edge of the grid, and the arcade at the end of it is open. Nothing has noticed you. ls to look about.',
		place: 'hub',
		station: 'mouth',
		after: 150
	},
	// inside IRIS: the room to walk about in (its lessons come later); going back out is what wakes it
	{
		id: 'arcade',
		// the attendant: VESPER over the speakers, though nobody says so (the first lesson's line)
		who: 'attendant',
		text: 'Welcome to IRIS. Free play tonight. Have a look round first: ls shows what is here.',
		place: 'arcade',
		station: 'door',
		// time enough for the lessons; nobody is kept in here for good
		after: 600
	},
	// back out on the street: the doors shut behind you, and the street's tell (TUTORIAL 5.1)
	{
		id: 'leave',
		who: 'rig',
		text: 'Back out in the rain. The doors have shut behind you.',
		place: 'hub',
		// a few paces back from the doors, looking up at IRIS's front
		station: 'out',
		look: 'arcade',
		aside: [
			'over the doors, a dome camera. it was looking across the street when you went in. it is looking at you.',
			'high on the wall, 見 has stopped flickering. it is lit steady now, and not quite the colour it was.'
		],
		after: 5
	},
	// a few paces down the street: the music skips, the sign nearest the tower dims toward red
	{
		id: 'stir',
		who: 'rig',
		text: 'Something moved at the top of the tower. Weather, probably.',
		place: 'hub',
		station: 'out',
		look: 'eye',
		after: 4,
		turn: true
	},
	{
		id: 'notice',
		who: 'rig',
		text: 'Odd. My session list says there are two of us.',
		place: 'hub',
		station: 'out',
		look: 'eye',
		sight: 'turning',
		after: 3.5,
		turn: true
	},
	// the city wakes under the eye, from IRIS outward: the ground heaves, the buildings turn
	{
		id: 'seen',
		who: 'system',
		text: 'UPLINK EXPOSED. Something is looking straight at you.',
		place: 'hub',
		station: 'out',
		look: 'arcade',
		sight: 'sweeping',
		aside: [
			"IRIS's front is breathing. under it the street has started to move, like water.",
			'it is coming this way.'
		],
		after: 3.5,
		turn: true
	},
	// the chase: a leg at a time, a way of your choosing each, to the shutter at the shut end
	...LEGS.map((leg, i): Beat => ({
		id: leg.id,
		...LEG_LINES[leg.id],
		place: 'hub',
		// the first leg starts where you stand; after that, where the last way came out
		station: i === 0 ? 'out' : undefined,
		sight: 'sweeping',
		ways: Object.keys(leg.ways),
		turn: true
	})),
	// the shutter gives way: the street was a ledge all along. The reveal is the attendant's own
	// words, in VESPER's name (docs/TUTORIAL.md 3.3); her line is a draft of Claude's, to be
	// rewritten for the fall (T7e)
	{
		id: 'cliff',
		who: 'vesper',
		text: "Can I help? Free play's over, and there's nothing past that shutter but down. Trust me. cd shutter.",
		place: 'hub',
		look: 'drop',
		sight: 'sweeping',
		command: 'cd shutter',
		aside: [
			'the shutter buckles outward and is gone, and the building behind it goes after it.',
			'past the barrier the street just ends: a sheer drop into the city, and the city is moving.'
		],
		after: 14,
		turn: true
	},
	// off the edge, and down: three times the city comes at you, and a word must be typed
	{
		id: 'fall',
		who: 'vesper',
		text: "Don't look down. Things are going to come at you. When I say a word, type it. Don't think.",
		place: 'hub',
		station: 'falling',
		sight: 'sweeping',
		gesture: 'jolt',
		aside: ['you go over the edge.'],
		quick: true,
		after: FALL_SECONDS,
		turn: true
	},
	// a green portal opens under you: a ring of voxels round a light, and you fall through it
	{
		id: 'through',
		who: 'vesper',
		text: 'Green is ours. Through!',
		place: 'hub',
		station: 'falling',
		sight: 'sweeping',
		aside: [
			'under you, green cubes come out of nowhere and lock into a ring round a light, and you fall into it.'
		],
		after: RIFT.reached + 0.3
	},
	{
		id: 'safe',
		who: 'vesper',
		text: "You're below the waterline. It can't see in here. Yes, that was me over the speakers. I'm VESPER. That eye is the Watcher, and it keeps a copy of everyone it sees.",
		place: 'safehouse',
		command: 'next'
	},
	{
		id: 'purpose',
		who: 'orin',
		text: "ORIN. The five lights out there are Tyler's systems: who he is, where he's run, what he's built. That's what you came for. Each has a gate, and inside, something we'll need for what's coming.",
		place: 'safehouse',
		command: 'next'
	},
	{
		id: 'look',
		who: 'vesper',
		text: 'This shell is how you touch the world. See what is out there: type ls.',
		place: 'safehouse',
		command: 'ls'
	},
	{
		id: 'check',
		who: 'orin',
		text: "Those are your places. Now check yourself: type status. If your signal hits zero, you're traced.",
		place: 'safehouse',
		command: 'status'
	},
	{
		id: 'rules',
		who: 'vesper',
		text: "If it catches you travelling, type the phrase it throws at you. Don't want the hunt? Type ghost any time. Ready? Type leave.",
		place: 'safehouse',
		command: 'leave'
	},
	{
		id: 'approach',
		who: 'vesper',
		text: 'We go over the water, cover to cover. Move only while the eye is looking away. Type move.',
		place: 'hub',
		station: 1,
		sight: 'clear',
		command: 'move'
	},
	{
		id: 'arrived',
		who: 'vesper',
		text: 'You made it: the harbour, on your own two feet. The way on is under the water. Type hint where you are stuck, or cd about to walk straight in.',
		place: 'hub',
		command: 'next',
		after: 14
	}
];

/** Cover to be crossed on the approach: stations 1 to `LAST_COVER`. */
export const LAST_COVER = 3;

/** What is said on reaching each further piece of cover. */
export const COVER_LINES: Record<number, string> = {
	2: 'Good. Same again. Watch the meter: when it turns, you stay put.',
	3: 'One more. The gates are right there. Wait for it to look away.'
};

export const CAUGHT_LINES: readonly string[] = [
	'It caught the movement. Hold still. Wait for CLEAR, then move.',
	'Again? Breathe. Only go when the meter reads CLEAR.',
	"All right. I'll jam it. Next time you type move, you go."
];

export type TipId =
	'realm' | 'home' | 'stirring' | 'intercept' | 'evaded' | 'seen' | 'traced' | 'rerouted';

/** Said once each, the first time it matters, after the opening is over. */
export const TIPS: Record<TipId, { who: Speaker; text: string }> = {
	realm: {
		who: 'orin',
		text: "You're inside. ls to look around, cd into what you find, cat to read it. Tab completes. cd .. gets you out."
	},
	home: {
		who: 'orin',
		text: "Back on the water. Try ps. It's a live system: kill a service and watch the traffic."
	},
	rerouted: {
		who: 'orin',
		text: "See that? It went round the hole. Its gate still opens, and it'll be back shortly."
	},
	stirring: {
		who: 'vesper',
		text: "It's waking. Nothing to do yet. Just know it's looking."
	},
	intercept: {
		who: 'vesper',
		text: 'There! Type the phrase exactly. You have more time than you think.'
	},
	evaded: { who: 'orin', text: 'Clean. Slipping it buys you signal back.' },
	seen: { who: 'orin', text: 'It clipped you. Lie low and your signal heals.' },
	traced: {
		who: 'vesper',
		text: "It burned your name. We'll make you another. Type ghost if you've had enough of the hunt."
	}
};
