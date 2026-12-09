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
import { Traveller, groundOf } from '$lib/kit/waypoints';
import { DUCK, STATIONS } from '$lib/visit/later/world';
import { EYES, SHORE_LAYOUT } from '$lib/visit/later';
import {
	fallingAt,
	isRun,
	LOOK_AT,
	ridingAt,
	RUN_PACE,
	runEnds,
	standAt,
	STREET_EYES,
	STREET_LAYOUT,
	WRECK_WAY,
	type Regard,
	type Stand as Wading
} from '$lib/visit/street';
import {
	ARCADE_GROUND,
	arcadeStandAt,
	isArcadeStand,
	OUTSIDE,
	type ArcadeStand
} from './arcade-ground';

/** A stand: a station of the approach, a stand of the street, or a spot in the arcade. */
export type Stand = number | Wading | ArcadeStand;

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
export const standOf = (stand: Stand): Pose => {
	if (typeof stand === 'number') return STATIONS[stand];
	return isArcadeStand(stand) ? arcadeStandAt(stand) : standAt(stand);
};

/** The ground a stand is on: the street's waypoints, or the causeway's. */
type Ground = 'street' | 'shore' | 'arcade';

/**
 * Where a stand is on its ground (`kit/waypoints`): the waypoint to walk to, the ones to pass on
 * the way (a way of the chase is one of several between two ends), where it begins if you are not
 * there already, whether it is run, and the eyes over the feet.
 */
type Along = {
	ground: Ground;
	goal: string;
	via?: string[];
	from?: string;
	run?: boolean;
	eyes: number;
};

/** The causeway's places, by the number of the station of the approach. */
const STATION_IDS = ['buoy', 'hull', 'pylon', 'wheel'] as const;

/** The waypoint each stand is on: the street's for its spots, the causeway's for the approach's. */
const alongTo = (stand: Stand): Along => {
	// the run along the causeway (T7g): station to station at a run
	if (typeof stand === 'number')
		return { ground: 'shore', goal: STATION_IDS[stand], run: true, eyes: EYES };
	if (isArcadeStand(stand))
		return { ground: 'arcade', goal: stand.slice('arcade:'.length), eyes: STREET_EYES };
	// a way of the chase: run from where its leg begins to where it ends, by its own middle
	if (isRun(stand)) {
		const { from, to } = runEnds(stand);
		return { ground: 'street', goal: to, via: [stand], from, run: true, eyes: STREET_EYES };
	}
	// falling never walks (the walker follows the fall): where the fall begins, near enough
	return { ground: 'street', goal: stand === 'falling' ? 'mouth' : stand, eyes: STREET_EYES };
};
const HOME: Along = { ground: 'shore', goal: 'harbour', eyes: EYES };

export class Walker {
	/** Where they are standing; none = the hub's own view. */
	private station: Stand | undefined;
	/** Where they have been asked to stand, which holds through a flight. */
	private requested: Stand | undefined;
	/** What the story has the head turned to, in the street. */
	private directed: Regard | Vec3Tuple | undefined;
	/** The feet, one on each ground, and which of them is the one walking. */
	private readonly feet: Record<Ground, Traveller>;
	private ground: Ground | undefined;
	/** The stand the feet were last sent to, so they are sent once. */
	private sent: Stand | undefined;
	/** Whether the walk home has set off. */
	private homing = false;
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
			/** Where a point of the way up the wrecked car is now, carried as it comes down. */
			onCar?: (at: Vec3Tuple) => Vec3Tuple;
		}
	) {
		const speeds = { walk: PACE, run: RUN_PACE, ride: PACE };
		this.feet = {
			street: new Traveller(
				groundOf(STREET_LAYOUT, { id: 'street-feet', start: 'carriage', speeds })
			),
			shore: new Traveller(groundOf(SHORE_LAYOUT, { id: 'shore-feet', start: 'buoy', speeds })),
			arcade: new Traveller(groundOf(ARCADE_GROUND, { id: 'arcade-feet', start: OUTSIDE, speeds }))
		};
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
						this.sent = undefined;
						this.ground = undefined;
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
								if (this.sent !== 'carriage') this.putAt('street', 'carriage');
								this.sent = 'carriage';
								this.follow(ridingAt(this.riding), delta);
								return;
							}
							// off the edge: the eyes go where the fall takes them
							if (this.station === 'falling') {
								this.falling += delta;
								this.sent = undefined;
								this.ground = undefined;
								this.follow(fallingAt(this.falling), delta);
								return;
							}
							const stand = standOf(this.station!);
							const along = alongTo(this.station!);
							// in and out of the arcade is on foot, through its door
							if (this.ground === 'arcade' && along.ground === 'street') {
								const inside = this.feet.arcade;
								if (inside.node !== OUTSIDE || inside.target !== undefined) {
									const out: Along = { ground: 'arcade', goal: OUTSIDE, eyes: STREET_EYES };
									this.walkTo(`arcade:${OUTSIDE}` as Stand, out, delta, () => this.glide!);
									return;
								}
								this.putAt('street', 'door');
							}
							if (this.ground === 'street' && along.ground === 'arcade') {
								const outside = this.feet.street;
								if (outside.node !== 'door' || outside.target !== undefined) {
									const to: Along = { ground: 'street', goal: 'door', eyes: STREET_EYES };
									this.walkTo('door', to, delta, () => this.glide!);
									return;
								}
								this.putAt('arcade', OUTSIDE);
							}
							this.walkTo(this.station!, along, delta, (eyes) => {
								const low: Pose = {
									position: add3(eyes, [0, ducked && this.station ? -DUCK : 0, 0]),
									target: stand.target
								};
								if (!this.directed) return low;
								const at =
									typeof this.directed === 'string' ? LOOK_AT[this.directed] : this.directed;
								return towards(low, at, DIRECTED);
							});
						}
					}
				},
				returning: {
					to: ['standing', 'home'],
					enter: () => {
						this.homing = false;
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
							if (!this.glide || !this.ground) return 'home';
							// only the causeway leads home: the street is shut in
							if (this.ground !== 'shore') return 'home';
							const feet = this.feet.shore;
							if (!this.homing) {
								this.homing = true;
								// as fast as it takes to be home in time, worked out once, then held
								const told = feet.go(HOME.goal);
								feet.rate =
									(told.ok ? Math.max(1, told.seconds / HOMEWARD) : 1) *
									(this.world.reduced() ? 4 : 1);
							}
							const arrived = this.walkTo(undefined, HOME, delta, () => this.world.rig());
							if (arrived) return 'home';
						}
					}
				}
			}
		});
	}

	/** How far the feet have walked, on all their grounds. */
	get walked() {
		return Object.values(this.feet).reduce((all, feet) => all + feet.walked, 0);
	}

	/** Where they have been asked to stand, if anywhere (it holds through a flight). */
	get wanted() {
		return this.requested;
	}

	/** Standing somewhere of the opening's, rather than following the hub's own view. */
	get standing() {
		return this.stance.is('standing');
	}

	/** Forget where they were and were asked to be, so the next stand is not walked to. */
	reset = () => {
		this.requested = this.station = this.directed = this.ground = this.sent = undefined;
		this.glide = this.guided = undefined;
	};

	/** The pose of where they stand now, while standing. */
	stand = (): Pose | undefined =>
		this.stance.is('standing') && this.station !== undefined ? standOf(this.station) : undefined;

	/** Asked to stand somewhere (or nowhere). True if that is a change. */
	ask = (station: Stand | undefined) => {
		if (station === this.requested) return false;
		this.requested = station;
		return true;
	};

	/** Turn the head to something of the opening's (by name, or where it is); nothing lets it be. */
	direct = (look: Regard | Vec3Tuple | undefined) => (this.directed = look);

	/**
	 * Walk for one frame, if there is somewhere to walk (`send` hands the glide to the machine
	 * that holds the stance). The eyes, before the head turns them, or nothing.
	 */
	guide = (send: (input: StanceInput) => void, delta: number, ducked: boolean) => {
		this.guided = undefined;
		send({ type: 'glide', delta, ducked });
		return this.guided;
	};

	/** Put the feet at a waypoint of a ground, with no walk. */
	private putAt = (ground: Ground, waypoint: string) => {
		this.ground = ground;
		this.feet[ground].rate = 1;
		this.feet[ground].place(waypoint);
	};

	/**
	 * Walk toward a place along the waypoints: the feet on the ground at a walking pace, a rise and
	 * fall with each step, eyes ahead while going and on what the place is for once there. `stand`
	 * is sent for once (none: the walk home, already on its way). True once there.
	 */
	private walkTo = (
		stand: Stand | undefined,
		{ ground, goal, via, from, run, eyes: over }: Along,
		delta: number,
		there: (eyes: Vec3Tuple) => Pose
	) => {
		const feet = this.feet[ground];
		if (stand !== undefined && stand !== this.sent) {
			// put on another ground (from the street to the water, say): you are where you are put
			if (this.ground !== ground) this.putAt(ground, from ?? goal);
			else if (from && feet.node !== from) this.putAt(ground, from);
			this.sent = stand;
			feet.go(goal, run, via);
		}
		this.ground = ground;
		if (stand !== undefined) feet.rate = this.world.reduced() ? 4 : 1;
		const [moving, before] = [feet.target !== undefined, feet.walked];
		feet.step(delta);
		// up the wrecked car as it falls: the feet go with its floor
		const at = stand === `run:${WRECK_WAY}` ? (this.world.onCar?.(feet.at) ?? feet.at) : feet.at;
		const steps = feet.walked / STRIDE;
		if (Math.floor(steps) !== Math.floor(before / STRIDE)) this.world.step();
		const bob = moving && !this.world.reduced() ? Math.abs(Math.sin(steps * Math.PI)) * BOB : 0;
		const eyes: Vec3Tuple = [at[0], at[1] + over + bob, at[2]];
		const [dx, dz] = [Math.sin(feet.heading), Math.cos(feet.heading)];
		const wanted: Pose = moving
			? { position: eyes, target: [eyes[0] + dx * 40, eyes[1] + 1.5, eyes[2] + dz * 40] }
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
