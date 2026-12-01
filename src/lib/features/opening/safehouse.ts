/**
 * THE UNDERTOW: the crew's hideout below the waterline. A pumping chamber they have made
 * their own, where nothing the Watcher owns can see in.
 */
import type { SceneContext } from '@babylonjs/lite';
import type { Rgb } from '$lib/content/locations';
import type { Pose } from '$lib/engine/cameras/director';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import {
	defaultEntry,
	defaultExit,
	type Marker,
	type Realm,
	type RealmTheme
} from '$lib/engine/scene/realm';
import { motes, Motion, polylinePoints, catenary, type Random } from '$lib/engine/voxels/shapes';
import { VoxelField, type Voxel } from '$lib/engine/voxels/voxel-field';

export const SAFEHOUSE_THEME: RealmTheme = {
	// colours every block's edges and circuitry, so it is kept low: lamps do the lighting
	accent: [0.035, 0.12, 0.11],
	fogColor: [0.004, 0.011, 0.013],
	fogDensity: 0.022,
	clearColor: [0.003, 0.009, 0.011]
};

export const ROOM = { halfX: 22, back: 20, front: -22, ceiling: 20 } as const;

const STONE: Rgb = [0.035, 0.04, 0.045];
const IRON: Rgb = [0.06, 0.05, 0.045];
const CRATE: Rgb = [0.075, 0.05, 0.025];
const TEAL: Rgb = [0.2, 0.85, 0.75];
const AMBER: Rgb = [1, 0.62, 0.15];
const RED: Rgb = [1, 0.12, 0.1];

/** Where the two of them stand, and the colour each is lit by. */
export const CREW = [
	{ name: 'vesper', at: [-6.5, 0.7, 0] as Vec3Tuple, glow: AMBER },
	{ name: 'orin', at: [7, 0.7, 2] as Vec3Tuple, glow: TEAL }
] as const;

const SKIN: Rgb = [0.5, 0.3, 0.22];

/** A figure's two arms: both at its sides, or the right one raised mid-gesture. */
export const armVoxels = ([x, y, z]: Vec3Tuple, glow: Rgb, raised: boolean): Voxel[] => {
	const size = 0.4;
	const coat: Rgb = [glow[0] * 0.09 + 0.02, glow[1] * 0.09 + 0.02, glow[2] * 0.09 + 0.025];
	const part = (u: number, v: number, forward: number, extra: Partial<Voxel> = {}): Voxel => ({
		p: [x + u * size, y + v * size, z - forward],
		s: [size * 0.96, size * 0.96, 0.7],
		c: coat,
		m: Motion.Pulse,
		p1: 0.015,
		p2: v * 0.35,
		...extra
	});
	const hanging = (u: number) =>
		Array.from({ length: 8 }, (_, i) => part(u, 9 + i, 0, i === 0 ? { c: SKIN, e: 0.15 } : {}));
	if (!raised) return [...hanging(-6), ...hanging(6)];
	const upper = [16, 15, 14].map((v) => part(6, v, 0));
	// the forearm comes up and out, with an open hand talking
	const fore = [part(7, 14, 0.4), part(8, 15, 0.8), part(9, 16, 1.1)];
	const hand = [
		[10, 17],
		[10, 18],
		[11, 17]
	].map(([u, v]) => part(u, v, 1.3, { c: SKIN, e: 0.35, m: Motion.Bob, p1: 0.22, p2: 5 }));
	return [...hanging(-6), ...upper, ...fore, ...hand];
};

/**
 * A hooded figure facing the viewer, built in half-size blocks so it reads as a person:
 * boots and parted legs, a long coat, arms hanging clear of it, shoulders, and a hood
 * around a lit visor. Their own colour trims the coat, so each stands out from the dark.
 */
export const figureVoxels = ([x, y, z]: Vec3Tuple, glow: Rgb, arms = true): Voxel[] => {
	const voxels: Voxel[] = [];
	const size = 0.4;
	const coat: Rgb = [glow[0] * 0.09 + 0.02, glow[1] * 0.09 + 0.02, glow[2] * 0.09 + 0.025];
	/** One block at column `u`, row `v` of the figure. */
	const block = (u: number, v: number, extra: Partial<Voxel> = {}) =>
		voxels.push({
			p: [x + u * size, y + v * size, z],
			s: [size * 0.96, size * 0.96, 0.9],
			c: coat,
			m: Motion.Pulse,
			p1: 0.015,
			p2: v * 0.35,
			...extra
		});
	const trim: Partial<Voxel> = { c: glow, e: 0.9 };

	// legs and boots, apart
	for (let v = 0; v <= 6; v++) {
		for (const u of [-2, -1, 1, 2]) block(u, v, v === 0 ? { c: IRON } : {});
	}
	// coat flaring at the hem, narrowing to the waist, then out to the shoulders
	const halves = [4, 4, 3, 3, 2, 2, 3, 3, 4, 5, 5];
	halves.forEach((half, row) => {
		const v = 7 + row;
		for (let u = -half; u <= half; u++) {
			// the coat's open front and its edges carry their colour
			const lit = u === 0 && row < 9 ? true : Math.abs(u) === half && row % 2 === 0;
			block(u, v, lit ? trim : {});
		}
	});
	// arms hanging clear of the body
	if (arms) voxels.push(...armVoxels([x, y, z], glow, false));
	// the hood: a bright-edged shell around a dark face with a lit visor
	for (let u = -4; u <= 4; u++) {
		for (let v = 18; v <= 25; v++) {
			const round = Math.abs(u) + Math.max(0, v - 22);
			if (round > 5) continue;
			const rim = round >= 4 || v === 25;
			if (rim) block(u, v, { c: coat, e: 0 });
			else block(u, v, { p: [x + u * size, y + v * size, z + 0.45], c: [0.006, 0.006, 0.008] });
		}
	}
	// the face below the visor: cheeks, a nose, the line of a mouth
	for (let u = -2; u <= 2; u++) {
		for (const v of [19, 20]) {
			if (v === 19 && Math.abs(u) === 2) continue;
			const mouth = v === 19 && Math.abs(u) < 2;
			block(u, v, {
				p: [x + u * size, y + v * size, z + (u === 0 && v === 20 ? -0.2 : 0.05)],
				c: mouth ? [0.09, 0.04, 0.035] : SKIN,
				e: mouth ? 0 : 0.22
			});
		}
	}
	for (let u = -2; u <= 2; u++) {
		block(u, 21, { p: [x + u * size, y + 21 * size, z - 0.1], c: glow, e: u === 0 ? 1.6 : 2.8 });
	}
	return voxels;
};

export const generateSafehouseVoxels = (random: Random = Math.random): Voxel[] => {
	const { halfX, back, front, ceiling } = ROOM;
	const voxels: Voxel[] = [];
	const put = (v: Voxel) => voxels.push(v);

	// floor of flagstones, with water standing in the channels
	for (let x = -halfX; x <= halfX; x++) {
		for (let z = front; z <= back; z++) {
			const channel = Math.abs(Math.abs(x) - 12) < 1.5;
			put(
				channel
					? {
							p: [x, -0.6, z],
							s: 1,
							c: [0.02, 0.09, 0.1],
							e: 0.25,
							m: Motion.Pulse,
							p1: 0.08,
							p2: z * 0.6
						}
					: { p: [x, (random() - 0.5) * 0.16, z], s: 0.97, c: STONE }
			);
		}
	}
	// walls, rough-laid; the back one has the hatch they will lead you out through
	for (let y = 1; y <= ceiling; y++) {
		for (let x = -halfX; x <= halfX; x++) {
			const hatch = Math.abs(x) <= 3 && y <= 9;
			if (!hatch) put({ p: [x, y, back + (random() < 0.12 ? -0.5 : 0)], s: 1, c: STONE });
		}
		for (let z = front; z < back; z++) {
			for (const x of [-halfX, halfX]) {
				put({ p: [x + (random() < 0.12 ? -Math.sign(x) * 0.5 : 0), y, z], s: 1, c: STONE });
			}
		}
	}
	// the hatch: a lit frame, and the dark water light beyond it
	for (let y = 1; y <= 10; y++) {
		for (const x of [-4, 4]) put({ p: [x, y, back - 0.4], s: 0.9, c: IRON });
		if (y % 2 === 0) put({ p: [-3.4, y, back - 0.8], s: 0.3, c: AMBER, e: 1.4 });
	}
	for (let x = -4; x <= 4; x++) put({ p: [x, 10, back - 0.4], s: 0.9, c: IRON });
	for (let x = -3; x <= 3; x++) {
		for (let y = 1; y <= 9; y++) {
			put({
				p: [x, y, back + 2],
				s: 0.9,
				c: [0.12, 0.02, 0.025],
				e: 0.35,
				m: Motion.Pulse,
				p1: 0.2,
				p2: y * 0.7 + x
			});
		}
	}
	// ribs across the ceiling, and a grating the red light leaks down through
	for (let z = front + 4; z <= back; z += 8) {
		for (let x = -halfX; x <= halfX; x++) {
			const drop = Math.round((x / halfX) ** 2 * 4);
			put({ p: [x, ceiling - drop, z], s: [1, 0.8, 1], c: IRON });
			if (x % 9 === 0 && x !== 0)
				put({ p: [x, ceiling - drop - 0.9, z], s: [0.8, 0.3, 0.8], c: AMBER, e: 1.5 });
		}
	}
	for (let i = 0; i < 40; i++) {
		put({
			p: [(random() - 0.5) * 8, ceiling + 1, (random() - 0.5) * 8],
			s: [1, 0.3, 1],
			c: RED,
			e: 0.7,
			m: Motion.Blink,
			p1: 0.15 + random() * 0.3
		});
	}
	// server racks down both walls, working
	for (const side of [-1, 1]) {
		for (let bay = 0; bay < 4; bay++) {
			const z = -12 + bay * 8;
			for (let y = 1; y <= 11; y++) {
				for (let dz = -2; dz <= 2; dz++) {
					put({ p: [side * (halfX - 2), y, z + dz], s: [1.6, 0.9, 0.95], c: IRON });
					if (random() < 0.16 && y % 2 === 0) {
						put({
							p: [side * (halfX - 3), y, z + dz],
							s: [0.2, 0.25, 0.45],
							c: random() < 0.8 ? TEAL : AMBER,
							e: 0.9,
							m: Motion.Blink,
							p1: 0.3 + random() * 2.5
						});
					}
				}
			}
		}
	}
	// the table, with the cluster turning above it in light
	for (let x = -3; x <= 3; x++) {
		for (let z = -3; z <= 3; z++) {
			if (Math.hypot(x, z) <= 3.4) put({ p: [x, 2.4, z + 3], s: [1, 0.5, 1], c: IRON });
		}
	}
	for (let y = 0; y <= 2; y++) put({ p: [0, y + 0.6, 3], s: [1.6, 0.9, 1.6], c: IRON });
	// a model of the hub: the tower and its five
	for (let y = 0; y < 12; y++) {
		put({
			p: [0, 3.2 + y * 0.35, 3],
			s: 0.34 - y * 0.012,
			c: RED,
			e: 1.3,
			m: Motion.Pulse,
			p1: 0.1,
			p2: y * 0.4
		});
	}
	put({ p: [0, 6.6, 2.6], s: 0.7, c: RED, e: 3, m: Motion.Blink, p1: 0.35 });
	const colours: Rgb[] = [[0.62, 0.25, 1], AMBER, [0.1, 0.9, 1], [0.22, 1, 0.35], [0.75, 0.9, 1]];
	colours.forEach((c, i) => {
		const angle = Math.PI * (0.75 + i * 0.375);
		for (let y = 0; y < 3; y++) {
			put({
				p: [Math.sin(angle) * 2.4, 3.1 + y * 0.35, 3 + Math.cos(angle) * 2.4],
				s: 0.34,
				c,
				e: 2,
				m: Motion.Pulse,
				p1: 0.15,
				p2: i + y
			});
		}
	});
	// crates, cable runs, and the crew
	for (const [cx, cz, tall] of [
		[-14, -4, 3],
		[-11, -6, 1],
		[14, -2, 2],
		[13, 9, 4],
		[-15, 12, 2]
	]) {
		for (let y = 0; y < tall; y++) {
			put({ p: [cx + (random() - 0.5) * 0.5, 1.1 + y * 2, cz], s: 1.9, c: CRATE });
			put({ p: [cx, 1.1 + y * 2, cz - 1], s: [1.5, 0.2, 0.15], c: AMBER, e: 0.5 });
		}
	}
	for (let i = 0; i < 7; i++) {
		// only behind the crew, so nothing is ever strung across their faces
		const from: Vec3Tuple = [-halfX + 1, 13 + random() * 5, 8 + random() * 11];
		const to: Vec3Tuple = [halfX - 1, 13 + random() * 5, 8 + random() * 11];
		polylinePoints(catenary(from, to, 3 + random() * 4, 40), 0.55).forEach((p, k) =>
			put(k % 11 === 0 ? { p, s: 0.4, c: TEAL, e: 1.2 } : { p, s: 0.28, c: IRON })
		);
	}
	// drips
	voxels.push(
		...motes(70, random, {
			minRadius: 12,
			maxRadius: 20,
			minY: 0,
			maxY: ceiling,
			size: [0.05, 0.12],
			color: () => TEAL,
			e: [0.3, 0.7],
			motion: () => ({ m: Motion.Fall, p1: 3 + random() * 5, p2: ceiling })
		})
	);
	return voxels;
};

/** Standing just inside, looking across the table at the two of them. */
export const safehouseRig = (t: number): Pose => ({
	position: [Math.sin(t * 0.13) * 1.2, 9.5 + Math.sin(t * 0.21) * 0.3, -20],
	target: [Math.sin(t * 0.09) * 0.6, 4.8, 5]
});

/** Screens narrower than this step back and look wider, to keep both of them in shot. */
const NARROW = 1;

export class SafehouseRealm implements Realm {
	readonly id = 'safehouse';
	readonly theme = SAFEHOUSE_THEME;
	/** Nothing the Watcher owns gets in here. */
	readonly safe = true;
	fov: number | undefined;
	private readonly room: VoxelField;
	private readonly crew: { body: VoxelField; resting: VoxelField; talking: VoxelField }[];
	private speaker: string | undefined;
	private active = false;

	constructor({
		scene,
		shaders,
		random = Math.random
	}: {
		scene: SceneContext;
		shaders: ShaderManager;
		random?: Random;
	}) {
		const look = {
			accent: SAFEHOUSE_THEME.accent,
			origin: [0, 4, 3] as Vec3Tuple,
			breath: 0.018,
			fogScale: 0.7
		};
		const field = (name: string, voxels: Voxel[]) =>
			new VoxelField({ scene, shaders, name, voxels, look });
		this.room = field('safehouse', generateSafehouseVoxels(random));
		this.crew = CREW.map((m) => ({
			body: field(`crew-${m.name}`, figureVoxels(m.at, m.glow, false)),
			resting: field(`crew-${m.name}-arms`, armVoxels(m.at, m.glow, false)),
			talking: field(`crew-${m.name}-gesture`, armVoxels(m.at, m.glow, true))
		}));
	}

	rig = safehouseRig;
	entry = (): Pose => defaultEntry(safehouseRig(0));
	exit = (_to: string, current: Pose) => defaultExit(current);

	fit = (aspect: number) => {
		this.fov = aspect < NARROW ? 1.66 : undefined;
	};

	/** Whoever is talking lights up and raises a hand. */
	speak = (who: string | undefined) => {
		if (who === this.speaker) return;
		this.speaker = who;
		this.show();
	};

	/** Their names, over their heads. */
	markers = (): Marker[] =>
		CREW.map((m) => ({
			path: m.name,
			// at their feet: the crew channel has the top of the screen
			at: [m.at[0], m.at[1] - 0.2, m.at[2] - 1],
			kind: 'tag',
			label: m.name.toUpperCase(),
			note: this.speaker === m.name ? 'speaking' : undefined,
			hidden: false,
			state: this.speaker === m.name ? 'focused' : 'idle'
		}));

	setActive = (active: boolean) => {
		this.active = active;
		this.room.setActive(active);
		this.show();
	};

	private show = () => {
		CREW.forEach((member, i) => {
			const speaking = this.speaker === member.name;
			const { body, resting, talking } = this.crew[i];
			body.setActive(this.active);
			resting.setActive(this.active && !speaking);
			talking.setActive(this.active && speaking);
			for (const part of [body, talking]) part.setHeat(speaking ? 0.22 : 0);
		});
	};

	update = (dt: number) => {
		this.room.update(dt);
		for (const { body, resting, talking } of this.crew) {
			body.update(dt);
			resting.update(dt);
			talking.update(dt);
		}
	};

	dispose = () => {
		this.room.dispose();
		for (const { body, resting, talking } of this.crew) {
			body.dispose();
			resting.dispose();
			talking.dispose();
		}
	};
}

export const createSafehouseRealm = (
	scene: SceneContext,
	shaders: ShaderManager,
	random?: Random
) => new SafehouseRealm({ scene, shaders, random });
