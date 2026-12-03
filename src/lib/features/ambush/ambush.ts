/**
 * What can happen to you on the way. Walking toward an open stretch, you may find it watched:
 *
 *   quiet → near → challenged → stumbling → passing → quiet
 *
 * The eye goes its round over the stretch (looking, then away): moving inside it while it looks
 * raises a typed challenge; standing still is always safe, so you can `stop` and wait. A drone
 * dives the moment you are inside. Failing costs signal and either throws you back to the last
 * landmark (the eye) or leaves you reeling a moment (a drone); nothing is ever shut by it.
 *
 * Nothing here moves or draws anyone: it is told where the visitor is, and asks its host.
 */
import { Machine } from '$lib/core/machine';
import { exposure } from '$lib/features/city';
import { Sweep, type Sight } from '$lib/features/stealth';
import { shouldIntercept, type Ambush as Challenge } from '$lib/features/watcher';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { zones as theZones, type Hunter, type Zone } from './zones';

/** How far short of a watched stretch it is noticed. */
export const APPROACH = 34;
/** How far past that again you must be before the same stretch can be watched afresh. */
const AWAY = 6;
/** Seconds of reeling after a drone has had you. */
export const STUMBLE = 1.6;
/** Seconds without moving before you count as standing still. */
const SETTLED = 0.25;

export const DRONE_PHRASES: readonly string[] = [
	'jam sensor',
	'cut feed',
	'blind iris',
	'drop packets',
	'null route'
];
const EYE_PHRASES: readonly string[] = [
	'go dark',
	'mask --signature',
	'spoof --mac',
	'scrub logs',
	'sever uplink',
	'hide pid',
	'salt hash'
];

export const LINES = {
	eyeFirst: [
		"[VESPER] Hold up. The eye is working that open stretch ahead. 'stop' short of it, and go when it looks away.",
		"[VESPER] If it catches you moving, type exactly what it throws at you. 'ghost' if you'd rather not be hunted."
	],
	eye: ['[VESPER] Open stretch ahead, and it is watching.'],
	droneFirst: [
		'[ORIN] Something circling ahead. When it dives, type what it shows you, before it hits.',
		"[ORIN] Where there's something to get behind, 'hide' does it too."
	],
	drone: ['[ORIN] Drone ahead.'],
	away: ['[VESPER] It has looked away. Go.'],
	thrown: (to: string) => `it throws you back to ${to}.`,
	reeling: 'the drone clips you. you reel.'
} as const;

/** Where the visitor is, this tick. */
export type Walker = {
	at: Vec3Tuple;
	/** Going somewhere (a stopped or standing visitor is not). */
	going: boolean;
	/** Up on a tendril: a ride cannot be stopped, so nothing is noticed from one. */
	riding?: boolean;
};

export type Outcome = 'evaded' | 'escaped' | 'seen' | 'dropped';

export type Host = {
	/** Ask the Watcher to challenge. False if it may not just now. */
	raise: (challenge: Challenge) => boolean;
	hold: (on: boolean) => void;
	/** Back to the last landmark; answers with its name. */
	knockBack: () => string | undefined;
	say: (lines: readonly string[]) => void;
};

export type Snapshot = {
	/** The hunter of the stretch being come to, if any. */
	hunter: Hunter | undefined;
	sight: Sight;
	/** Whether the visitor is inside the stretch. */
	inside: boolean;
	/** Whether they are moving. */
	going: boolean;
	challenged: boolean;
};

type State = 'quiet' | 'near' | 'challenged' | 'stumbling' | 'passing';
type Input =
	{ type: 'tick'; dt: number } | { type: 'outcome'; what: Outcome } | { type: 'call-off' };

const IDLE: Snapshot = {
	hunter: undefined,
	sight: 'clear',
	inside: false,
	going: false,
	challenged: false
};

const distance = (a: Vec3Tuple, b: Vec3Tuple) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export const createAmbush = (
	host: Host,
	{
		ghost = () => false,
		reduced = () => false,
		sheltered = () => false,
		random = Math.random,
		zones = theZones
	}: {
		ghost?: () => boolean;
		/** Less motion asked for: no clock. */
		reduced?: () => boolean;
		/** The Watcher is leaving the visitor be: no stretch is worth warning of. */
		sheltered?: () => boolean;
		random?: () => number;
		zones?: () => readonly Zone[];
	} = {}
) => {
	const sweep = new Sweep();
	/** The stretch in hand. */
	let zone: Zone | undefined;
	/** Stretches looked over and found quiet, or already dealt with, until you are well away. */
	const spent = new Set<string>();
	/** The first of each hunter is always met, and taught; then by the Watcher's own odds. */
	const met = new Map<Hunter, number>();
	let walker: Walker = { at: [0, 0, 0], going: false };
	let still = SETTLED;
	let wasInside = false;
	let toldAway = false;
	let reeling = 0;
	let snapshot = IDLE;
	const subscribers = new Set<(s: Snapshot) => void>();

	const publish = (next: Snapshot) => {
		if ((Object.keys(next) as (keyof Snapshot)[]).every((key) => next[key] === snapshot[key]))
			return;
		snapshot = next;
		subscribers.forEach((run) => run(next));
	};

	const moving = () => walker.going && still < SETTLED;
	const inside = () => !!zone && distance(walker.at, zone.at) < zone.radius;

	const show = (state: State) => {
		const eye = zone?.hunter === 'eye';
		exposure.at = eye ? zone!.at : undefined;
		exposure.radius = eye ? zone!.radius : 0;
		exposure.line = eye ? zone!.line : [];
		exposure.sight = eye ? sweep.sight : 'clear';
		exposure.since = eye ? sweep.since : 0;
		publish(
			zone
				? {
						hunter: zone.hunter,
						sight: exposure.sight,
						inside: inside(),
						going: walker.going,
						challenged: state === 'challenged'
					}
				: IDLE
		);
	};

	const leave = () => {
		zone = undefined;
		sweep.stop();
	};

	/** Is there a stretch just ahead that is to be watched this time? */
	const notice = (): State | void => {
		if (sheltered()) return;
		for (const candidate of zones()) {
			const away = distance(walker.at, candidate.at) - candidate.radius;
			if (away > APPROACH + AWAY) spent.delete(candidate.id);
			if (zone || away > APPROACH || spent.has(candidate.id) || !moving() || walker.riding)
				continue;
			const since = met.get(candidate.hunter);
			const watched = since === undefined || shouldIntercept(since, random);
			met.set(candidate.hunter, watched ? 0 : since! + 1);
			if (!watched) {
				spent.add(candidate.id);
				continue;
			}
			zone = candidate;
			const first = since === undefined;
			if (candidate.hunter === 'eye') {
				// it is just turning your way as you come up: walking straight in will not do
				sweep.start();
				while (sweep.sight === 'clear') sweep.sights.send({ type: 'tick', dt: 0.1 });
				toldAway = false;
				host.say(first ? LINES.eyeFirst : LINES.eye);
			} else host.say(first ? LINES.droneFirst : LINES.drone);
			wasInside = false;
		}
		return zone ? 'near' : undefined;
	};

	const challenge = (): State | void => {
		const eye = zone!.hunter === 'eye';
		const raised = host.raise({
			source: zone!.hunter,
			phrases: eye ? EYE_PHRASES : DRONE_PHRASES,
			also: !eye && zone!.cover ? ['hide', 'skip'] : ['skip'],
			timed: !reduced()
		});
		if (!raised) return;
		host.hold(true);
		return 'challenged';
	};

	const done = (): State => {
		spent.add(zone!.id);
		leave();
		return 'passing';
	};

	const machine = new Machine<State, Input>({
		id: 'ambush',
		initial: 'quiet',
		states: {
			quiet: { to: ['near'], on: { tick: () => notice() } },
			near: {
				to: ['quiet', 'challenged', 'passing'],
				on: {
					tick: ({ dt }) => {
						if (distance(walker.at, zone!.at) - zone!.radius > APPROACH + AWAY) {
							leave();
							return 'quiet';
						}
						const here = inside();
						// through it and out the other side
						if (wasInside && !here) return done();
						wasInside = here;
						if (zone!.hunter === 'drone') return here && moving() ? challenge() : undefined;
						sweep.sights.send({ type: 'tick', dt });
						if (sweep.sight === 'clear' && !walker.going && !toldAway) {
							toldAway = true;
							host.say(LINES.away);
						}
						if (sweep.sight !== 'clear') toldAway = false;
						return here && moving() && sweep.seen ? challenge() : undefined;
					},
					'call-off': () => {
						leave();
						return 'quiet';
					}
				}
			},
			challenged: {
				to: ['quiet', 'stumbling', 'passing'],
				on: {
					outcome: ({ what }) => {
						if (what !== 'seen') {
							host.hold(false);
							return done();
						}
						if (zone!.hunter === 'drone') {
							host.say([LINES.reeling]);
							reeling = STUMBLE;
							return 'stumbling';
						}
						const to = host.knockBack();
						host.hold(false);
						if (to) host.say([LINES.thrown(to)]);
						return done();
					},
					tick: () => {},
					'call-off': () => {
						host.hold(false);
						leave();
						return 'quiet';
					}
				}
			},
			stumbling: {
				to: ['quiet', 'passing'],
				on: {
					tick: ({ dt }) => {
						reeling -= dt;
						if (reeling > 0) return;
						host.hold(false);
						return done();
					},
					'call-off': () => {
						host.hold(false);
						leave();
						return 'quiet';
					}
				}
			},
			// the stretch is dealt with: on with the walk, and the next one may be noticed
			passing: { to: ['quiet'], on: { tick: () => 'quiet' } }
		}
	});
	machine.start();

	return {
		machine,
		get zone() {
			return zone;
		},
		snapshot: () => snapshot,
		subscribe: (run: (s: Snapshot) => void) => {
			subscribers.add(run);
			run(snapshot);
			return () => void subscribers.delete(run);
		},
		tick: (dt: number, next: Walker) => {
			still = distance(next.at, walker.at) > 0.05 ? 0 : still + dt;
			walker = { ...next, at: [...next.at] };
			// a ghost is not hunted: whatever was in hand is dropped
			if (ghost()) machine.send({ type: 'call-off' });
			else machine.send({ type: 'tick', dt });
			show(machine.state);
		},
		/** How the challenge came out. */
		outcome: (what: Outcome) => {
			machine.send({ type: 'outcome', what });
			show(machine.state);
		},
		/** A new visit: nothing has been met. */
		reset: () => {
			machine.send({ type: 'call-off' });
			leave();
			spent.clear();
			met.clear();
			still = SETTLED;
			show(machine.state);
		}
	};
};
export type Ambushes = ReturnType<typeof createAmbush>;
