/**
 * IRIS from inside, drawn in the city: its room is built into the arcade's building on the
 * street (the frame says where), so you walk in and out of it with no change of world. It
 * never turns: the anger lives outside. The feet are walked by whoever hosts the world.
 */
import type { SceneContext } from '@babylonjs/lite';
import type { Rgb } from '$lib/content/locations';
import { Turn } from '$lib/engine/effects/turn';
import type { Sight } from '$lib/engine/scene/realm';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { LatticeSkin } from '$lib/engine/voxels/lattice-skin';
import { VoxelManager } from '$lib/engine/voxels/manager';
import { packBlocks, type Frame } from '$lib/engine/voxels/town';
import { arcadeBlocks } from './interior';
import { ROOM, SPOTS, STANDS, THINGS, findThing, type Spot } from './room';
import { CabinetScreens } from './screens';

/** The room's own light while calm, which is always: its neon's base colour. */
const NEON: Rgb = [0.9, 0.3, 1];

/** A point of the world in the room's own measures (the frame's axes are at right angles). */
export const inRoomOf = (frame: Frame, [x, y, z]: Vec3Tuple): Vec3Tuple => {
	const [ox, oy, oz] = frame.at([0, 0, 0]);
	const [dx, dz] = [x - ox, z - oz];
	return [dx * frame.x[0] + dz * frame.x[2], y - oy, dx * frame.z[0] + dz * frame.z[2]];
};

/** Whether a point (in the room's measures) is inside the room. */
export const isInside = ([x, y, z]: Vec3Tuple) =>
	x > ROOM.left && x < ROOM.right && z > ROOM.front && z < ROOM.back && y < ROOM.ceiling;

/** The spot nearest a point of the room's floor. */
export const spotNear = ([x, , z]: Vec3Tuple): Spot => {
	const off = (s: Spot) => Math.hypot(STANDS[s].feet[0] - x, STANDS[s].feet[2] - z);
	return SPOTS.reduce((best, s) => (off(s) < off(best) ? s : best));
};

export class ArcadeSet {
	/** The ward it lies beside: drawn only while that ward is near. */
	readonly ward = 'harbour';
	readonly airAt: Vec3Tuple;
	private readonly frame: Frame;
	private readonly skin: LatticeSkin;
	private readonly screens: CabinetScreens;
	private eyes: Vec3Tuple = [0, 0, -1];
	private shown = false;

	constructor({
		scene,
		shaders,
		frame
	}: {
		scene: SceneContext;
		shaders: ShaderManager;
		frame: Frame;
	}) {
		this.frame = frame;
		this.airAt = frame.at([0, 0, 0]);
		this.skin = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			cells: packBlocks(arcadeBlocks(), frame),
			accent: NEON,
			calm: NEON,
			name: 'arcade-room',
			shader: 'town',
			sway: 0
		});
		const calm = new Turn([0, 0, 0]);
		calm.set('calm');
		this.skin.setTurn(calm);
		this.screens = new CabinetScreens({ scene, shaders, frame });
	}

	/** None of its skins turn with the city. */
	skins = (): LatticeSkin[] => [];
	/** Built and undone with the city's, but never turned. */
	steady = (): LatticeSkin[] => [this.skin];

	seenFrom = (eye: Vec3Tuple) => {
		this.eyes = inRoomOf(this.frame, eye);
	};

	/** Whether the eyes are in the room. */
	indoors = () => isInside(this.eyes);

	/** No rain falls in the room, seen from inside or from the street. */
	roof = () => {
		const middle = this.frame.at([0, 0, (ROOM.front + ROOM.back) / 2]);
		const top = this.frame.at([0, ROOM.ceiling, 0])[1];
		return {
			at: [middle[0], middle[2]] as [number, number],
			axis: [this.frame.z[0], this.frame.z[2]] as [number, number],
			along: (ROOM.back - ROOM.front) / 2 + 1.5,
			across: ROOM.right,
			top
		};
	};

	/** A spot or a thing named at the prompt (`arcade:<name>`), for the head to turn to. */
	locate = (what: string): Vec3Tuple | undefined => {
		if (!what.startsWith('arcade:')) return undefined;
		const name = what.slice('arcade:'.length);
		const spot = SPOTS.find((s) => s === name);
		if (spot) {
			if (spot === spotNear(this.eyes)) return undefined;
			const [x, , z] = STANDS[spot].feet;
			return this.frame.at([x, this.eyes[1], z]);
		}
		const thing = findThing(name);
		return thing && this.frame.at(thing.at);
	};

	/** The things at the spot you stand at, so that looking at one offers the command. */
	sights = (): Sight[] => {
		if (!this.indoors()) return [];
		const spot = spotNear(this.eyes);
		return THINGS.filter((t) => t.spot === spot && !t.appears && !t.hidden).map((t) => ({
			key: t.id,
			at: this.frame.at(t.at),
			label: t.id,
			// what it is for: use the changer, play a cabinet, read the scores
			command: `${t.verb ?? 'look'} ${t.id}`
		}));
	};

	/** A cabinet played runs its demo on its screen. */
	acted = ({ verb, thing }: { verb: string; thing: string }) => {
		if (verb === 'play') this.screens.play(thing);
	};

	/** The demo's tell: an eye, for a frame, on PACKET RUN. */
	glimpsed = (what: string) => {
		if (what === 'demo') this.screens.glimpse();
	};

	setActive = (active: boolean) => {
		this.skin.setActive(active);
		// told again as the city is: a demo running is not cut short
		if (active !== this.shown) this.screens.setActive(active);
		this.shown = active;
	};

	update = (dt: number) => {
		this.skin.update(dt);
		this.screens.update(dt);
	};

	dispose = () => {
		this.skin.dispose();
		this.screens.dispose();
	};
}
