/** The people who pull you out, and the voice of the system itself. */
import type { Sight } from '$lib/kit/stealth';
import type { LookId, Spot } from '$lib/visit/street';

export type Speaker = 'vesper' | 'orin' | 'system' | 'rig' | 'attendant';

export const SPEAKERS: Record<Speaker, { name: string; role: string }> = {
	vesper: { name: 'VESPER', role: 'runs the crew' },
	orin: { name: 'ORIN', role: 'watches the watcher' },
	system: { name: 'SYSTEM', role: 'alert' },
	attendant: { name: 'ATTENDANT', role: 'over the speakers' },
	rig: { name: 'RIG', role: 'your own machine' }
};

export type BeatId =
	| 'roam'
	| 'arcade'
	| 'stir'
	| 'notice'
	| 'seen'
	| 'rescue'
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
	station?: number | Spot;
	/** What your head is turned to. */
	look?: LookId;
	/** What the eye is seen doing. */
	sight?: Sight;
	/** What to type to go on. */
	command?: string;
	/** Goes on by itself after this many seconds, so nobody is ever stuck. */
	after?: number;
};

/** The opening, in order. */
export const BEATS: readonly Beat[] = [
	// free to wander the street outside, until something notices (or long enough has passed)
	{
		id: 'roam',
		who: 'rig',
		text: 'Uplink holding. A street on the edge of the grid, and the arcade at the end of it is open. Nothing has noticed you. ls to look about.',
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
	{
		id: 'stir',
		who: 'rig',
		text: 'Something moved at the top of the tower. Weather, probably.',
		place: 'hub',
		station: 'door',
		look: 'eye',
		after: 4
	},
	{
		id: 'notice',
		who: 'rig',
		text: 'Odd. My session list says there are two of us.',
		place: 'hub',
		station: 'door',
		look: 'eye',
		sight: 'turning',
		after: 3.5
	},
	{
		id: 'seen',
		who: 'system',
		text: 'UPLINK EXPOSED. Something is looking straight at you.',
		place: 'hub',
		station: 'door',
		look: 'eye',
		sight: 'sweeping',
		after: 5
	},
	{
		id: 'rescue',
		who: 'vesper',
		// the reveal: the attendant's own words, in VESPER's name (docs/TUTORIAL.md 3.3)
		text: "Can I help? Free play's over. Don't move: I've got a back door open under you. Type follow.",
		place: 'hub',
		station: 'door',
		look: 'eye',
		sight: 'sweeping',
		command: 'follow',
		after: 18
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
