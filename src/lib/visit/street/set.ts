/**
 * The street as it is drawn: its cubes (one skin, the `town` shader), the train over the rail,
 * the steam off the stall and the signs. It stands in the city's world and turns with it, but
 * the city knows it only as a district it was handed (`District` in `visit/city/realm`): it is
 * made here and given to the city by whoever builds the world.
 */
import type { SceneContext } from '@babylonjs/lite';
import type { Rgb } from '$lib/content/locations';
import { BUILD, builtAt } from '$lib/engine/effects/build';
import { SteamPlume } from '$lib/engine/effects/steam';
import type { Turn } from '$lib/engine/effects/turn';
import type { HungSign } from '$lib/engine/scene/realm';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import { DisposableManager } from '$lib/engine/shared/disposable';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { LatticeSkin } from '$lib/engine/voxels/lattice-skin';
import { VoxelManager } from '$lib/engine/voxels/manager';
import { streetCubes, type Packed } from './cubes';
import { doorsShut, lightOf, marksAt, type Marks } from './marks';
import { CLIFF, hole, since, SPAN, streetLine, STRETCHES } from './alive';
import { LEGS } from './chase';
import { LASH } from './lash';
import { QUARTER, shotengaiRoof } from './quarter';
import { tunnelLightAt } from './train';
import { attackAt, QUICK, riftAt, type Outcome } from './fall';
import { RiftDisc, riftForm, riftOpen } from './rift';
import type { Mood } from '$lib/engine/effects/turn';
import { standAt } from './stands';
import {
	ARCADE,
	ACROSS,
	AXIS,
	HALF,
	SIGNS,
	STALL_STEAM,
	STOP,
	streetPoint,
	TRAIN_FLOOR,
	TrainRun,
	WRECK
} from './street';

/** The street's own light while calm: the neon and the wash on its lower walls. */
const CALM: Rgb = [0.25, 0.85, 1];
/** Its light once the world has turned. */
const ANGRY: Rgb = [1, 0.04, 0.07];
/** How far from the station the train is when the street comes into sight: your door at its wall. */
const SIGHTED = HALF - 4;
/** The leg of the chase played behind the street: none of its signs are in sight. */
const BEHIND = LEGS[3].id;
/** Seconds for the doors to slide shut, and for the camera to come round. */
const MARKING = 0.8;

export class StreetSet {
	/** The ward it lies beside: drawn only while that ward is near. */
	readonly ward = 'harbour';
	/** Where its air is judged: the fog is the street's, calm or turned, as it is here. */
	readonly airAt: Vec3Tuple = standAt('mouth').position;
	private readonly disposable = new DisposableManager();
	private readonly skin: LatticeSkin;
	private readonly steam: SteamPlume;
	/** How long it has stood: what its train runs to. */
	private time = 0;
	/** What has happened to it in the opening, and how far each has got on screen (0..1). */
	private marks: Marks = marksAt(undefined);
	private shut = 0;
	private watched = 0;
	/** Where the opening is, and how the world looks: what the city coming alive follows. */
	private at: string | undefined;
	private turned: Mood = 'angry';
	/**
	 * Seconds since each began (undefined: not yet): the city coming alive, each stretch of the
	 * street falling away, the shutter giving way, and the city lashing at you (and where).
	 */
	private alive: number | undefined;
	private falls: (number | undefined)[] = STRETCHES.map(() => undefined);
	private shutter: number | undefined;
	/** Seconds since the train came out over the arches behind the street (they give way under it). */
	private span: number | undefined;
	private lash: { clock: number; s: number } | undefined;
	/** Seconds into the fall, and since the portal began to open under you; how each attack went. */
	private falling: number | undefined;
	private opened: number | undefined;
	private outcomes: (Outcome | undefined)[] = [];
	/** How far left or right of the street's middle the eyes are. */
	private aside = 0;
	/** How far along the street the eyes are: the arcade's doors open to them. */
	private along = 0;
	/** The light inside the portal. */
	private readonly rift: RiftDisc;
	private shown = true;
	/** Whether the clocks were last set by a beat of the opening (else by the mood alone). */
	private paced = false;
	private readonly line = streetLine();
	/** The train: bringing you in, at the platform, pulling out, then by the timetable. */
	readonly train = new TrainRun();

	/** Made once its cubes are packed (off the page, in `cubes.ts`). */
	static create = async ({ scene, shaders }: { scene: SceneContext; shaders: ShaderManager }) =>
		new StreetSet({ scene, shaders }, await streetCubes());

	private constructor(
		{ scene, shaders }: { scene: SceneContext; shaders: ShaderManager },
		cubes: Packed
	) {
		this.skin = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			cells: cubes,
			accent: ANGRY,
			calm: CALM,
			name: 'street',
			shader: 'town',
			sway: 4
		});
		this.steam = new SteamPlume({
			scene,
			shaders,
			name: 'stall-steam',
			options: { ...STALL_STEAM, puffs: 24, life: 3.2, rise: 6, size: 2.2, strength: 0.18 }
		});
		this.rift = new RiftDisc({ scene, shaders, at: riftAt() });
		this.disposable.add(this.skin);
		this.disposable.add(this.steam);
		this.disposable.add(this.rift);
	}

	/** Its skins, turned, built and undone with the city's. */
	skins = (): LatticeSkin[] => [this.skin];

	setActive = (active: boolean) => {
		this.shown = active;
		this.skin.setActive(active);
		this.rift.setActive(active);
		this.steam.setActive(active);
	};

	/** The opening is at `beat`: its doors shut, its camera turns, its signs change, as by then. */
	beat = (beat: string | undefined) => {
		this.at = beat;
		this.train.beat(beat);
		this.marks = marksAt(beat);
		// a world built late, or a fresh visit: as it is by now, with nothing to watch happen
		if (!this.marks.watched) this.watched = 0;
		this.wake();
	};

	/** Calm, turning or angry: the city follows it too (the opening over, the street has gone). */
	mood = (mood: Mood) => {
		this.turned = mood;
		this.wake();
	};

	/** Something done in the opening: the city lashing at you, where you stand along the street; in the fall, an attack dodged or landed. */
	acted = ({ verb, detail }: { verb: string; thing: string; detail?: number }) => {
		if (verb === 'strike' && detail !== undefined) this.lash = { clock: 0, s: detail };
		if ((verb === 'dodge' || verb === 'hit') && detail !== undefined && this.falling !== undefined)
			this.outcomes[detail] = { how: verb, at: this.falling };
	};

	/**
	 * Each clock as it should be by now: one already running keeps its own pace; one that began
	 * before this world heard of it is long done; a fresh visit stops them all.
	 */
	private wake = () => {
		// clocks set by a beat run on at their own pace; ones set only by the mood (no beat yet,
		// or the opening over) are whatever the mood says
		const keep = this.paced && this.at !== undefined;
		this.paced = this.at !== undefined;
		const clock = (now: number | undefined, from: string) => {
			const by = since(from, this.at, this.turned);
			return by === undefined ? undefined : keep ? (now ?? by) : by;
		};
		this.alive = clock(this.alive, 'seen');
		this.falls = STRETCHES.map((stretch, i) => clock(this.falls[i], stretch.at));
		this.shutter = clock(this.shutter, 'cliff');
		this.span = clock(this.span, LEGS[3].id);
		if (this.alive === undefined) this.lash = undefined;
		this.falling = clock(this.falling, 'fall');
		this.opened = clock(this.opened, 'through');
		if (this.falling === undefined) this.outcomes = [];
	};

	/**
	 * What the city is doing to you now: in the chase, its lash along the street where you
	 * stand; in the fall, whichever attack is coming (the lash reaching for you, or the slab or
	 * the block thrown), as `attackAt` has it.
	 */
	private attacks = () => {
		let lash: { clock: number; by: number[] } | undefined;
		let hurl: { by: number[]; spin: number; size: number } | undefined;
		if (this.lash)
			lash = { clock: this.lash.clock, by: [AXIS[0] * this.lash.s, 0, AXIS[1] * this.lash.s] };
		const t = this.falling;
		if (t === undefined) return { lash, hurl };
		QUICK.forEach((quick, i) => {
			const outcome = this.outcomes[i];
			const { at, spin, shown } = attackAt(i, t, outcome);
			if (!shown) return;
			if (quick.attack === 'lash') {
				// its tip comes at you; it uncoils slowly as it comes, then whips and goes back in
				const tip = streetPoint(LASH.to[2], LASH.to[0], LASH.to[1]);
				const end = outcome?.at;
				const clock = end === undefined ? (t - quick.at) * 0.3 : 1.2 + (t - end) * 2;
				lash = { clock, by: [at[0] - tip[0], at[1] - tip[1], at[2] - tip[2]] };
			} else hurl = { by: at, spin, size: quick.attack === 'block' ? 2.6 : 1 };
		});
		return { lash, hurl };
	};

	/** Where the eyes are, in the world. */
	seenFrom = ([x, , z]: Vec3Tuple) => {
		const [ox, oz, ax, az] = this.line;
		this.along = (x - ox) * ax + (z - oz) * az;
		this.aside = (x - ox) * -az + (z - oz) * ax;
	};

	/** No rain under the shopping street's glass, for eyes behind the row (else the arcade's). */
	roof = () => (this.shown && this.aside < QUARTER.u1 ? shotengaiRoof() : undefined);

	/** Where no sea is drawn under it: the street stands over the dark (a ledge all along). */
	hole = () => (this.shown ? hole() : undefined);

	update = (dt: number) => {
		this.time += dt;
		const ease = (now: number, on: boolean) =>
			on ? Math.min(1, now + dt / MARKING) : Math.max(0, now - dt / MARKING);
		this.shut = ease(this.shut, doorsShut(this.at, this.along));
		this.watched = ease(this.watched, this.marks.watched);
		const tick = (clock: number | undefined) => (clock === undefined ? undefined : clock + dt);
		this.alive = tick(this.alive);
		this.falls = this.falls.map(tick);
		this.shutter = tick(this.shutter);
		this.span = tick(this.span);
		this.falling = tick(this.falling);
		this.opened = tick(this.opened);
		if (this.lash) this.lash.clock += dt;
		if (this.lash && this.lash.clock > LASH.seconds) this.lash = undefined;
		this.train.step(dt);
		this.skin.setMarks(
			[this.shut, this.watched, this.alive ?? -1, this.shutter ?? -1],
			// the first stretch falls on the city's own clock; the shader is told the rest
			this.falls.slice(1).map((f) => f ?? -1),
			this.line
		);
		const { lash, hurl } = this.attacks();
		this.skin.setStrike(lash, hurl, this.train.doors);
		const open = riftOpen(this.opened);
		this.skin.setRift(open, riftAt(), riftForm(open) * 1.4);
		this.rift.update(dt, open);
		// carried along `u`; the cube's own x axis (which the shader carries it on) runs the other way
		const offset = this.train.offset;
		this.skin.setTrain(offset === undefined ? undefined : -offset);
		// riding in through the tunnel: its lamps flash by
		this.skin.setTunnel(
			this.train.run === 'riding' && offset !== undefined
				? tunnelLightAt(offset, this.time)
				: undefined
		);
		this.skin.setWreck(this.span === undefined ? -1 : this.span - SPAN.after, this.train.tilt, [
			WRECK.pivot,
			TRAIN_FLOOR
		]);
		this.skin.update(dt);
		this.steam.update(dt);
	};

	/**
	 * Its signs, red as far as the change has reached each; while the world is being built,
	 * only those the build has reached.
	 */
	signs = (turn: Turn, building: { elapsed: number; focus: Vec3Tuple } | undefined): HungSign[] => {
		// behind the street in the chase (the quarter, the wrecked train), its signs are behind walls
		// (they are drawn over the world, so they would show through)
		// nor from inside the arcade
		if (this.at === BEHIND || this.along > ARCADE.s) return [];
		const { run, offset } = this.train;
		const aboard = run === 'riding' || run === 'standing';
		// how far the train is from the station: out past the city, the street is not in sight
		const away = aboard ? (offset ?? STOP) - STOP : 0;
		return SIGNS.filter(
			(sign) =>
				(!building || building.elapsed > builtAt(building.focus, sign.at) + BUILD.pop) &&
				// in the tunnel or out past the city, the street's signs are behind walls
				(sign.on === 'train' ? aboard : away < SIGHTED) &&
				// one hung in a stretch of the street that has fallen away has gone with it
				!this.fallen(sign.at)
		).map((sign) => {
			const at: Vec3Tuple =
				sign.on === 'train'
					? [sign.at[0] + ACROSS[0] * away, sign.at[1], sign.at[2] + ACROSS[1] * away]
					: sign.at;
			return { ...sign, at, ...lightOf(sign, this.marks, turn.angerAt(at[0], at[2])) };
		});
	};

	/**
	 * Whether `at` (in the world) was in a stretch of the street that has fallen (every sign hangs
	 * inside its walls, on a bracket that falls with it), or past the shutter once it has gone.
	 */
	private fallen = (at: Vec3Tuple) => {
		const [x, z, ax, az] = this.line;
		const s = (at[0] - x) * ax + (at[2] - z) * az;
		// the shutter, its building and what hangs on its face go once it has given way
		if ((this.shutter ?? -1) > 0.5 && s < CLIFF.near + 1.5) return true;
		return STRETCHES.some(
			(stretch, i) => (this.falls[i] ?? -1) > 1 && s >= stretch.foot && s < stretch.top
		);
	};

	dispose = () => this.disposable.dispose();
}
