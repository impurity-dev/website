/** Every place and stage of the visit, as the admin map draws them: read from the parts' own data. */
import { BEATS, type BeatId } from '$lib/visit/story';
import { STAGES } from '$lib/visit/breakin';
import { SPOTS as STREET_SPOTS } from '$lib/visit/street';
import { ARCADE_SPOTS, LESSONS } from '$lib/visit/arcade';
import { LANDMARKS, onFoot } from '$lib/visit/city/realm';
import { CHAPTERS } from '$lib/visit/city/hub';
import { WAVES } from '$lib/visit/blackout';
import { DESTINATIONS, locationPath } from '$lib/content/locations';
import type { Target } from '../jump';

export type Destination = {
	id: string;
	label: string;
	to: Target;
	/** Typed at the shell once there. */
	run?: string;
	/** Places and stages within this one. */
	within?: Destination[];
};

export type Part = { title: string; nodes: Destination[] };

/** Where each stretch of the opening begins: a new beat falls into the stretch it is added to. */
const STRETCHES: readonly [string, BeatId][] = [
	['Street', 'ride'],
	['The turn', 'stir'],
	['Chase', 'chase1'],
	['Fall', 'cliff'],
	['Safehouse', 'safe'],
	['The run', 'flee1']
];

const spotsIn = (beat: BeatId, spots: readonly string[]): Destination[] =>
	spots.map((spot) => ({
		id: `beat:${beat}/${spot}`,
		label: spot,
		to: { at: 'beat', beat, spot }
	}));

const WITHIN: Partial<Record<BeatId, Destination[]>> = {
	roam: spotsIn('roam', STREET_SPOTS),
	arcade: [
		...spotsIn('arcade', ARCADE_SPOTS),
		...LESSONS.map((lesson): Destination => ({
			id: `lesson:${lesson.id}`,
			label: `lesson: ${lesson.title}`,
			to: { at: 'beat', beat: 'arcade', lesson: lesson.id }
		}))
	]
};

const beats = (): Part[] => {
	const parts: Part[] = [];
	for (const { id } of BEATS) {
		const title = STRETCHES.find(([, first]) => first === id)?.[0];
		if (title) parts.push({ title, nodes: [] });
		parts.at(-1)!.nodes.push({
			id: `beat:${id}`,
			label: id,
			to: { at: 'beat', beat: id },
			within: WITHIN[id]
		});
	}
	return parts;
};

export const PARTS: readonly Part[] = [
	{
		title: 'Break-in',
		nodes: [
			// the last stage is the identity scan itself
			...STAGES.slice(0, -1).map((stage): Destination => ({
				id: `breakin:${stage}`,
				label: stage,
				to: { at: 'breakin', stage }
			})),
			{ id: 'scan', label: 'identity scan', to: { at: 'scan' } }
		]
	},
	...beats(),
	{
		title: 'City journey',
		nodes: CHAPTERS.map((chapter): Destination => ({
			id: `chapter:${chapter.id}`,
			label: chapter.id,
			to: { at: 'city', node: chapter.from }
		}))
	},
	{
		title: 'City waypoints',
		nodes: LANDMARKS.filter(onFoot).map((l): Destination => ({
			id: `city:${l.id}`,
			label: `${l.kind === 'plaza' ? '' : `${l.kind} · `}${l.names[0]}`,
			to: { at: 'city', node: l.id }
		}))
	},
	{
		title: 'Sections',
		nodes: DESTINATIONS.map(({ id }): Destination => ({
			id: `section:${id}`,
			label: id,
			to: { at: 'section', section: id },
			run: `cd ${locationPath(id)}`
		}))
	},
	{
		title: 'Endgame',
		nodes: [
			{ id: 'blackout:door', label: 'blackout: door', to: { at: 'blackout' } },
			...WAVES.map((wave, i): Destination => ({
				id: `blackout:${i}`,
				label: `wave: ${wave.title.toLowerCase()}`,
				to: { at: 'blackout', wave: i }
			})),
			{ id: 'blackout:review', label: 'review', to: { at: 'blackout', wave: 'review' } },
			{ id: 'cinematic', label: 'arrival cinematic', to: { at: 'cinematic' } }
		]
	}
];

/** A move from one chain of the map to another, and what makes it. */
export type Link = { from: string; to: string; how: string };

/** Where free play begins, and where the fight and the cinematic give you back to. */
const HARBOUR = 'city:plaza:harbour';

/** What carries the visit into each stretch of the opening, from the end of the one before. */
const INTO: Record<string, string> = {
	Street: 'the scan grants an alias: the dive',
	'The turn': 'something notices',
	Chase: 'it sees you: run',
	Fall: 'the shutter at the end of the street',
	Safehouse: 'through the green portal',
	'The run': 'valgrind frees the safehouse'
};

export const LINKS: readonly Link[] = [
	...PARTS.flatMap((part, i): Link[] =>
		INTO[part.title]
			? [{ from: PARTS[i - 1].nodes.at(-1)!.id, to: part.nodes[0].id, how: INTO[part.title] }]
			: []
	),
	{ from: 'beat:arrived', to: HARBOUR, how: 'the opening is over' },
	...CHAPTERS.map((chapter): Link => ({
		from: `chapter:${chapter.id}`,
		to: `city:${chapter.to}`,
		how: `solving ${chapter.id} opens the way there`
	})),
	...LANDMARKS.filter((l) => onFoot(l) && l.section).map((l): Link => ({
		from: `city:${l.id}`,
		to: `section:${l.section}`,
		how: `enter, at the ${l.section} door`
	})),
	{ from: HARBOUR, to: 'blackout:door', how: 'blackout, from anywhere in free play' },
	{ from: 'blackout:review', to: HARBOUR, how: 'leaving the fight' },
	{ from: 'cinematic', to: HARBOUR, how: 'the cinematic ends' }
];

/** Every destination in the order of the visit, for back and next. */
export const ALL: readonly Destination[] = PARTS.flatMap((part) =>
	part.nodes.flatMap((node) => [node, ...(node.within ?? [])])
);

/** Where the visitor is now, as the machines have it. */
export type Now = {
	app: string;
	scene: string | undefined;
	/** The break-in's stage. */
	stage: string;
	beat: string | undefined;
	/** The prompt's path while exploring the street or arcade: its last part is the spot. */
	cwd: string | undefined;
	/** The realm landed in. */
	realm: string;
	/** The landmark of the city stood at. */
	node: string | undefined;
	fight: { phase: string; wave: number };
};

/** The destination that is where the visitor is, if any. */
export const here = (now: Now): string | undefined => {
	if (now.app === 'scan') return 'scan';
	if (now.app === 'boot') return now.stage === 'biometric' ? 'scan' : `breakin:${now.stage}`;
	if (now.app !== 'world') return undefined;
	if (now.scene === 'cinematic') return 'cinematic';
	if (now.scene === 'blackout') {
		const { phase, wave } = now.fight;
		return `blackout:${phase === 'door' || phase === 'review' ? phase : wave}`;
	}
	if (now.beat) {
		const spot = `beat:${now.beat}/${now.cwd?.split('/').at(-1)}`;
		return ALL.some((d) => d.id === spot) ? spot : `beat:${now.beat}`;
	}
	if (now.realm && now.realm !== 'hub') return `section:${now.realm}`;
	return now.node && `city:${now.node}`;
};
