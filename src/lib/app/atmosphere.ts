/**
 * The mood of the visit, from the first keystroke to being hunted: one machine that the
 * music, the world's turning and the dive's warp all follow (they hear `atmosphere.changed`
 * on the event bus, never this machine). It belongs to the director, beside the app's own.
 *
 *   hacking → diving → calm → uneasy → turning → angry
 *                     calm: street ⇄ arcade (where you are while it is calm; the owner,
 *                     2026-12-04: the mood holds the music, so the arcade's is a state of it)
 *
 * It only ever goes forward through a visit (a step may be skipped, never retraced), and a
 * new visit starts it again. Pure: events in, a state out.
 */
import { Machine, type StateDef } from '$lib/core/machine';
import type { Mood } from '$lib/engine/effects/turn';

export const MOODS = ['hacking', 'diving', 'calm', 'uneasy', 'turning', 'angry'] as const;
export type Atmosphere = (typeof MOODS)[number];

export type AtmosphereEvent =
	/** A new visit: breaking in again from the top. */
	| { type: 'hack' }
	/** Through the monitor's glass, into the grid. */
	| { type: 'dive' }
	/** The opening is at a beat (undefined: not running, skipped or over). */
	| { type: 'beat'; beat: string | undefined }
	/** In the world, whatever the way in (back from the résumé, say). */
	| { type: 'entered' }
	/** Where the visitor is while it is calm: out in the street or inside the arcade. */
	| { type: 'where'; where: Where };

export const WHERE = ['street', 'arcade'] as const;
export type Where = (typeof WHERE)[number];

/** Which of the calm places a beat of the opening is in. */
export const whereOf = (beat: string | undefined): Where =>
	beat === 'arcade' ? 'arcade' : 'street';

/** What each beat of the opening makes of the world: free and calm, then noticed, then hunted. */
const OF_BEAT: Record<string, Atmosphere> = {
	roam: 'calm',
	arcade: 'calm',
	stir: 'uneasy',
	notice: 'turning'
};
export const atmosphereOf = (beat: string | undefined): Atmosphere =>
	beat ? (OF_BEAT[beat] ?? 'angry') : 'angry';

/** How the world looks in each: being built for the dive and while free it is calm. */
export const WORLD_MOOD: Record<Atmosphere, Mood> = {
	hacking: 'calm',
	diving: 'calm',
	calm: 'calm',
	uneasy: 'calm',
	turning: 'turning',
	angry: 'angry'
};

/** While calm: out in the street, or inside the arcade, and back. */
const createWhere = () =>
	new Machine<Where, AtmosphereEvent>({
		id: 'where',
		initial: 'street',
		states: {
			street: {
				to: ['arcade'],
				on: { where: (e) => (e.type === 'where' && e.where === 'arcade' ? 'arcade' : undefined) }
			},
			arcade: {
				to: ['street'],
				on: { where: (e) => (e.type === 'where' && e.where === 'street' ? 'street' : undefined) }
			}
		}
	});

export const createAtmosphere = () => {
	const where = createWhere();
	const forward = (from: Atmosphere) => (to: Atmosphere) =>
		MOODS.indexOf(to) > MOODS.indexOf(from) ? to : undefined;
	const later = (from: Atmosphere) => MOODS.filter((m) => MOODS.indexOf(m) > MOODS.indexOf(from));
	const state = (name: Atmosphere, extra: StateDef<Atmosphere, AtmosphereEvent>['on'] = {}) => ({
		to: [...later(name), 'hacking'] as Atmosphere[],
		on: {
			hack: () => (name === 'hacking' ? undefined : 'hacking'),
			beat: ({ beat }: { beat: string | undefined }) => {
				// the opening ending says nothing while it never began: a fresh dive is still on its way
				if (!beat && (name === 'hacking' || name === 'diving')) return;
				return forward(name)(atmosphereOf(beat));
			},
			...extra
		}
	});
	const machine = new Machine<Atmosphere, AtmosphereEvent>({
		id: 'atmosphere',
		initial: 'hacking',
		states: {
			hacking: state('hacking', {
				dive: () => 'diving',
				// in the world without having dived: the world as it is, hunted
				entered: () => 'angry'
			}),
			diving: state('diving'),
			calm: { ...state('calm'), child: where },
			uneasy: state('uneasy'),
			turning: state('turning'),
			angry: state('angry')
		}
	});
	/** Where the visitor is while it is calm (the child of `calm`). */
	return Object.assign(machine, { where });
};
