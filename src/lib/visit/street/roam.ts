/**
 * The street, where a new arrival may wander before anything notices them: three spots to
 * walk to, something to read at each, things to look at, the arcade at one end and a shutter
 * down across the other, with no way out. A place like any other (`kit/explore`): this
 * is only what is in it.
 */
import type { PlaceDef, Thing } from '$lib/kit/explore';

export const SPOTS = ['mouth', 'stall', 'door'] as const;
export type Spot = (typeof SPOTS)[number];

/** What the head can be turned to in the street: a spot, or a thing seen from anywhere. */
export const LOOKS = [
	...SPOTS,
	'arcade',
	'signs',
	'lanterns',
	'vending',
	'wires',
	'rail',
	'shutter',
	'cook',
	'people',
	'eye'
] as const;
export type LookId = (typeof LOOKS)[number];

/** Said, quietly, as one more place is reached. */
const UNEASE = [
	'A lamp high on the tower behind you came on, and went off again.',
	'Every sign in the street flickered at once. Then only one.'
];

/** Words that name the city beyond the street, or a way out of it: none open from here. */
const CITY =
	/^\/?(?:~\/)?(about|experience|projects|skills|contact|city|gates?|harbour|edge|tower|out|exit)\/?$/;

const THINGS: readonly Thing<Spot>[] = [
	{
		id: 'jack.log',
		spot: 'mouth',
		aim: 'mouth',
		look: 'your rig’s log of where the uplink came out.',
		text: ['uplink opened here.', 'rain temperature: 37.0 C', '(that is the temperature of a body)']
	},
	{
		id: 'menu.txt',
		spot: 'stall',
		aim: 'stall',
		look: 'the stall’s menu, chalked on a board under the awning.',
		text: [
			'NOODLES · OPEN LATE',
			'shoyu · miso · black garlic',
			"on the regulars' board, one tab: 11408 bowls, all paid"
		]
	},
	{
		id: 'hours.txt',
		spot: 'door',
		aim: 'door',
		look: 'the hours, on a brass plate by the doors.',
		text: [
			'IRIS · AMUSEMENTS',
			'HOURS: ALWAYS OPEN',
			'scratched into the frame: M. KAY WAS HERE',
			'under it, deeper: DO NOT LOOK UP'
		]
	},
	{
		id: 'arcade',
		names: ['iris'],
		look: 'IRIS. the whole front is light: cabinets glowing behind the glass, a jingle leaking out.'
	},
	{
		id: 'signs',
		look: 'signs stacked down every wall, Japanese and English, humming. one of them is out of step.'
	},
	{
		id: 'lanterns',
		look: 'paper lanterns strung across the street, swaying a little in no wind at all.'
	},
	{
		id: 'vending',
		look: 'vending machines, lit and humming. a can drops in one. nobody is there.'
	},
	{ id: 'wires', look: 'wires slung roof to roof, thick with years of other wires.' },
	{ id: 'rail', look: 'an elevated rail crosses the far end, over an alley. the line is quiet.' },
	{
		id: 'shutter',
		look: 'a steel shutter rolled down across the end of the street, a barrier striped before it. ROAD CLOSED, in two languages. nobody has opened it in a long time.'
	},
	{
		id: 'cook',
		spot: 'stall',
		look: 'the cook ladles broth without looking up. the steam takes the light from every sign.'
	},
	{
		id: 'people',
		names: ['passers-by', 'crowd'],
		look: 'a few people out in the rain, under clear umbrellas with lit rims. nobody hurries.'
	},
	{
		id: 'eye',
		names: ['tower'],
		look: 'the top of the tower is lost in cloud. you look away first, without deciding to.'
	}
];

export const STREET: PlaceDef<Spot> = {
	id: 'street',
	root: '/mnt/street',
	spots: SPOTS,
	start: 'mouth',
	called: { mouth: 'the shut end of the street', door: "the arcade's door" },
	views: {
		mouth:
			'the shut end of the street: the shutter down behind you, the street running on to the arcade’s light.',
		stall:
			'a noodle stall under a striped awning, steam curling off the pot, stools along the counter.',
		door: 'IRIS’s glass doors, warm light behind them and a jingle leaking out.'
	},
	things: THINGS,
	aliases: { '..': 'mouth', '/': 'mouth', '~': 'mouth', start: 'mouth' },
	ways: [
		{
			words: ['arcade', 'iris'],
			from: 'door',
			to: 'enter',
			line: 'the glass doors slide open. warm air, and music.',
			near: 'the doors are open. cd arcade again to go in.'
		}
	],
	shut: {
		test: CITY,
		error: 'no route: the street is shut at this end. (skip tutorial goes straight to the city)',
		aim: 'shutter'
	},
	help: [
		'ls            what you can make out      cat <file>   read what is here',
		'cd <place>    walk there                 look <thing> turn your head',
		'pwd           where you are              skip tutorial  straight to the city'
	],
	notes: [
		'at the end of the street: the arcade, IRIS. it is open.',
		'behind you: a shutter down across the street. there is no other way out.'
	],
	firstVisit: (_, count) => UNEASE[count - 1],
	suggest: (visit, here) => {
		if (!visit.listed && !visit.visited.length) return 'ls';
		const file = THINGS.find((t) => t.spot === here && t.text);
		if (here !== 'mouth' && file && !visit.read.includes(file.id)) return `cat ${file.id}`;
		const next = SPOTS.find((s) => s !== here && s !== 'mouth' && !visit.visited.includes(s));
		return next && next !== 'door' ? `cd ${next}` : 'cd arcade';
	}
};
