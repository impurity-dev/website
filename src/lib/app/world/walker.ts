/**
 * The visitor's feet in the hub's world during the opening: where they are asked to stand (a
 * spot of the street, a station of the approach) and walking there along the way, at a walker's
 * pace, a rise and fall with each step; and, when let go, walking home into the harbour.
 *
 * A machine (`stance`: home, standing, returning), held by the camera's while it rests. Each
 * frame it is asked where the eyes are (`guide`); with nowhere to take them it says nothing,
 * and the realm's own view has them.
 */
import { stride, towards } from '$lib/engine/cameras/head';
import type { Pose } from '$lib/engine/cameras/director';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { Machine } from '$lib/core/machine';
import { add3, sub3 } from '$lib/engine/voxels/shapes';
import { walkToward, type Walk, type Way } from '$lib/engine/cameras/way';
import { DUCK, STATIONS } from '$lib/visit/later/world';
import { CAUSEWAY, EYES } from '$lib/visit/later';
import {
	fallingAt,
	isRun,
	LOOK_AT,
	ridingAt,
	RUN_PACE,
	runWay,
	standAt,
	STREET_EYES,
	STREET_WAY,
	type Regard,
	type Stand as Wading
} from '$lib/visit/street';

/** A stand: a station of the approach, or a stand of the street. */
export type Stand = number | Wading;

/** While the camera rests: following the realm's own view, standing somewhere, or coming home. */
export type Stance = 'home' | 'standing' | 'returning';

export type StanceInput =
	/** Stand at `station`, or (with none) go on into the hub. */
	| { type: 'stand'; station: Stand | undefined }
	/** One frame of walking. */
	| { type: 'glide'; delta: number; ducked: boolean };

/** How far round the head comes to what the story has it look at. */
const DIRECTED = 0.92;
/** How the head comes round while walking from stand to stand. */
const WADE = { speed: 80, turn: 1.8 } as const;
/** Walking: units a second, the length of a step, and how much the eyes rise with it. */
const PACE = 20;
const STRIDE = 6;
const BOB = 0.28;
/** The longest the walk home to the harbour takes, however far out you are (skipping, say). */
const HOMEWARD = 8;

/** Where the eyes are at a stand, and what they rest on. */
export const standOf = (stand: Stand): Pose =>
	typeof stand === 'number' ? STATIONS[stand] : standAt(stand);

/**
 * A way walked (only its shape), how far along it to go, and the eyes over the feet there; where
 * the feet start on it if they come to it from elsewhere (else they are put at the goal), and
 * how fast they go.
 */
type Path = Pick<Way<string>, 'length' | 'pointOn'>;
type Along = { way: Path; goal: number; eyes: number; from?: number; pace?: number };

/** The way each stand is on: the street's for its spots, the causeway for the approach's. */
const alongTo = (stand: Stand): Along =>
	// a way of the chase: run from where it begins, where the last one came out, to its end
	typeof stand === 'string' && isRun(stand)
		? {
				way: runWay(stand),
				goal: runWay(stand).length,
				eyes: STREET_EYES,
				from: 0,
				pace: RUN_PACE
			}
		: typeof stand === 'number'
			? {
					// the run along the causeway (T7g): station to station at a run
					way: CAUSEWAY,
					goal: CAUSEWAY.distanceTo((['buoy', 'hull', 'pylon', 'wheel'] as const)[stand]),
					eyes: EYES,
					pace: RUN_PACE
				}
			: {
					way: STREET_WAY,
					// falling never walks (the walker follows the fall): where the fall begins, near enough
					goal: STREET_WAY.distanceTo(stand === 'falling' ? 'mouth' : stand),
					eyes: STREET_EYES
				};
const HOME: Along = { way: CAUSEWAY, goal: CAUSEWAY.distanceTo('harbour'), eyes: EYES };

export class Walker {
	/** Where they are standing; none = the hub's own view. */
	private station: Stand | undefined;
	/** Where they have been asked to stand, which holds through a flight. */
	private requested: Stand | undefined;
	/** What the story has the head turned to, in the street. */
	private directed: Regard | undefined;
	/** Where the feet are, and on which way. */
	private walk: Walk | undefined;
	private on: Path | undefined;
	private homePace: number | undefined;
	/** The pose being walked toward, carried from frame to frame. */
	private glide: Pose | undefined;
	/** What this frame's walking made of the eyes, if anything. */
	private guided: Pose | undefined;
	/** Seconds into the ride in, while standing in the train as it brings you in. */
	private riding = 0;
	/** Seconds into the fall, while falling off the edge past the shutter. */
	private falling = 0;

	readonly stance: Machine<Stance, StanceInput>;

	constructor(
		private readonly world: {
			/** Whether the hub's world is the one shown (the feet only walk there). */
			inHub: () => boolean;
			/** The realm's own view, to walk home into. */
			rig: () => Pose;
			/** A foot came down. */
			step: () => void;
			/** Home again: the realm's own view and the viewer's control take over. */
			home: () => void;
			reduced: () => boolean;
		}
	) {
		this.stance = new Machine<Stance, StanceInput>({
			id: 'stance',
			initial: 'home',
			states: {
				home: {
					to: ['standing'],
					enter: (from) => {
						if (!from) return;
						this.glide = undefined;
						this.world.home();
					},
					on: {
						stand: ({ station }) => {
							this.station = station;
							if (station === 'carriage') this.riding = 0;
							if (station === 'falling') this.falling = 0;
							return station === undefined ? undefined : 'standing';
						}
					}
				},
				standing: {
					to: ['returning'],
					// on coming to the way, wherever you were put
					enter: () => {
						this.glide = undefined;
						this.walk = undefined;
						this.on = undefined;
					},
					exit: (to) => {
						if (to === undefined) this.glide = undefined;
					},
					on: {
						stand: ({ station }) => {
							if (station === 'carriage' && this.station !== 'carriage') this.riding = 0;
							if (station === 'falling' && this.station !== 'falling') this.falling = 0;
							this.station = station;
							return station === undefined ? 'returning' : undefined;
						},
						// ducking while it looks
						glide: ({ delta, ducked }) => {
							if (!this.world.inHub()) return;
							// on the train coming in: the eyes go where it carries them, and the feet are
							// at its door on the way, for when you step off
							if (this.station === 'carriage') {
								this.riding += delta;
								this.on = STREET_WAY;
								this.walk = { s: STREET_WAY.distanceTo('carriage'), walked: 0 };
								this.follow(ridingAt(this.riding), delta);
								return;
							}
							// off the edge: the eyes go where the fall takes them
							if (this.station === 'falling') {
								this.falling += delta;
								this.walk = undefined;
								this.on = undefined;
								this.follow(fallingAt(this.falling), delta);
								return;
							}
							const stand = standOf(this.station!);
							const along = alongTo(this.station!);
							this.walkTo(along, delta, along.pace ?? PACE, (eyes) => {
								const low: Pose = {
									position: add3(eyes, [0, ducked && this.station ? -DUCK : 0, 0]),
									target: stand.target
								};
								return this.directed ? towards(low, LOOK_AT[this.directed], DIRECTED) : low;
							});
						}
					}
				},
				returning: {
					to: ['standing', 'home'],
					enter: () => {
						this.homePace = undefined;
					},
					exit: (to) => {
						if (to === undefined) this.glide = undefined;
					},
					on: {
						stand: ({ station }) => {
							this.station = station;
							return station === undefined ? undefined : 'standing';
						},
						// on along the way into the harbour, where the city's own view takes over
						glide: ({ delta }) => {
							if (!this.world.inHub()) return;
							if (!this.glide || !this.walk) return 'home';
							// only the causeway leads home: the street is shut in
							if (this.on !== CAUSEWAY) return 'home';
							// as fast as it takes to be home in time, worked out once, then held
							this.homePace ??= Math.max(PACE, (CAUSEWAY.length - this.walk.s) / HOMEWARD);
							const arrived = this.walkTo(HOME, delta, this.homePace, () => this.world.rig());
							if (arrived) return 'home';
						}
					}
				}
			}
		});
	}

	/** Where they have been asked to stand, if anywhere (it holds through a flight). */
	get wanted() {
		return this.requested;
	}

	/** Standing somewhere of the opening's, rather than following the hub's own view. */
	get standing() {
		return this.stance.is('standing');
	}

	/** The pose of where they stand now, while standing. */
	stand = (): Pose | undefined =>
		this.stance.is('standing') && this.station !== undefined ? standOf(this.station) : undefined;

	/** Asked to stand somewhere (or nowhere). True if that is a change. */
	ask = (station: Stand | undefined) => {
		if (station === this.requested) return false;
		this.requested = station;
		return true;
	};

	/** Turn the head to something in the street, as the story directs; nothing lets it be. */
	direct = (look: Regard | undefined) => (this.directed = look);

	/**
	 * Walk for one frame, if there is somewhere to walk (`send` hands the glide to the machine
	 * that holds the stance). The eyes, before the head turns them, or nothing.
	 */
	guide = (send: (input: StanceInput) => void, delta: number, ducked: boolean) => {
		this.guided = undefined;
		send({ type: 'glide', delta, ducked });
		return this.guided;
	};

	/**
	 * Walk toward a place along the way: the feet on the ground at a walking pace, a rise and
	 * fall with each step, eyes ahead while going and on what the place is for once there.
	 * True once there.
	 */
	private walkTo = (
		{ way, goal, eyes: over, from }: Along,
		delta: number,
		pace: number,
		there: (eyes: Vec3Tuple) => Pose
	) => {
		// put on another way (from the street to the water, say): you are where you are put
		if (way !== this.on) this.walk = undefined;
		this.on = way;
		const before = this.walk ?? { s: from ?? goal, walked: 0 };
		const reduced = this.world.reduced();
		this.walk = walkToward(before, goal, delta, reduced ? pace * 4 : pace);
		const moving = this.walk.s !== before.s;
		const { at, heading: forward } = way.pointOn(this.walk.s);
		// walking back down a way, you face the other way
		const back = goal < before.s ? -1 : 1;
		const heading = [forward[0] * back, forward[1] * back];
		const steps = this.walk.walked / STRIDE;
		if (Math.floor(steps) !== Math.floor(before.walked / STRIDE)) this.world.step();
		const bob = moving && !reduced ? Math.abs(Math.sin(steps * Math.PI)) * BOB : 0;
		const eyes: Vec3Tuple = [at[0], at[1] + over + bob, at[2]];
		const wanted: Pose = moving
			? {
					position: eyes,
					target: [eyes[0] + heading[0] * 40, eyes[1] + 1.5, eyes[2] + heading[1] * 40]
				}
			: there(eyes);
		this.follow({ ...wanted, position: eyes }, delta);
		return !moving;
	};

	/** The eyes are where the feet put them; only the head comes round, never faster than a head does. */
	private follow = (wanted: Pose, delta: number) => {
		const from = this.glide ?? wanted;
		const moved = sub3(wanted.position, from.position);
		const carried: Pose = { position: wanted.position, target: add3(from.target, moved) };
		this.glide = stride(carried, wanted, delta, WADE);
		this.guided = this.glide;
	};
}
