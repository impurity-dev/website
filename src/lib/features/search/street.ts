/**
 * A district's streets: where its door has to be found. Two forks and then a row of three
 * buildings, each way marked by a landmark tall enough to read from where you crouch. The
 * camera walks from fork to fork as the search goes on. Layout is pure.
 */
import type { SceneContext } from '@babylonjs/lite';
import type { Rgb } from '$lib/content/locations';
import type { Pose } from '$lib/engine/cameras/director';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import { streetId, type District, type Landmark, type Side } from './districts';
import {
	defaultEntry,
	defaultExit,
	type Marker,
	type Realm,
	type RealmTheme
} from '$lib/engine/scene/realm';
import { lerp3, Motion, type Random } from '$lib/engine/voxels/shapes';
import { VoxelField, type Voxel } from '$lib/engine/voxels/voxel-field';

/** Distance from one fork to the next. */
export const LEG = 70;
/** How far to each side a way stands. */
export const SPREAD: Record<Side, number> = { left: -17, ahead: 0, right: 17 };
/** How far beyond where you stand the landmarks are. */
export const REACH = 40;
/** Seconds for the camera to close most of the way to the next fork. */
const WALK_LAG = 0.7;
const PORTRAIT_FOV = 1.45;
const PORTRAIT_TARGET = -3;

const STONE: Rgb = [0.032, 0.03, 0.042];
const DARK: Rgb = [0.018, 0.018, 0.026];
const WINDOW: Rgb = [0.9, 0.55, 0.25];

export const streetRig = (step: number, t: number): Pose => ({
	position: [Math.sin(t * 0.17) * 0.6, 7 + Math.sin(t * 0.23) * 0.2, step * LEG],
	target: [0, 12, step * LEG + REACH]
});

type Put = (x: number, y: number, z: number, extra?: Partial<Voxel>) => void;

/** Each landmark has its own outline, drawn about its own foot. */
const SHAPES: Record<Landmark, (put: Put, glow: Rgb) => void> = {
	mast: (put, glow) => {
		for (let y = 0; y < 24; y++) {
			const w = 2.4 * (1 - y / 28);
			put(-w, y, 0, { s: 0.45 });
			put(w, y, 0, { s: 0.45 });
			if (y % 4 === 0) for (let x = -w; x <= w; x += 0.7) put(x, y, 0, { s: 0.35 });
		}
		put(0, 25, 0, { s: 1.2, c: glow, e: 2.2, m: Motion.Blink, p1: 0.9 });
	},
	arch: (put, glow) => {
		for (let a = 0; a <= Math.PI; a += 0.07) {
			// broken near the crown
			if (a > 1.75 && a < 2.15) continue;
			put(Math.cos(a) * 7, 6 + Math.sin(a) * 7, 0, { s: 1.4 });
			if (Math.round(a / 0.07) % 5 === 0)
				put(Math.cos(a) * 5.8, 6 + Math.sin(a) * 5.8, -0.5, { s: 0.5, c: glow, e: 1.4 });
		}
		for (let y = 0; y < 6; y++) for (const x of [-7, 7]) put(x, y, 0, { s: 1.4 });
	},
	tank: (put, glow) => {
		for (let y = 0; y < 9; y++) for (const x of [-3, 3]) put(x, y, 0, { s: 0.6 });
		for (let y = 9; y < 18; y++)
			for (let a = 0; a < Math.PI * 2; a += 0.28)
				put(Math.cos(a) * 4.5, y, Math.sin(a) * 4.5, {
					s: 1.1,
					...(y === 13 ? { c: glow, e: 1.1 } : {})
				});
		for (let x = -3; x <= 3; x++) put(x, 18.6, 0, { s: 1.2 });
	},
	crane: (put, glow) => {
		for (let y = 0; y < 22; y++) put(-3, y, 0, { s: 1 });
		for (let x = -7; x <= 8; x++) put(x, 22, 0, { s: 1 });
		for (let y = 14; y < 22; y++) put(7, y, 0, { s: 0.25 });
		put(7, 13, 0, { s: 2.2, c: glow, e: 1.2, m: Motion.Bob, p1: 0.5, p2: 0.6 });
	},
	obelisk: (put, glow) => {
		for (let y = 0; y < 23; y++) {
			const w = Math.max(0, 2 - y / 13);
			for (let x = -w; x <= w; x += 1) put(x, y, 0, { s: 1.05 });
		}
		put(0, 24, 0, { s: 1.6, c: glow, e: 2, m: Motion.Pulse, p1: 0.15, p2: 0 });
	},
	stacks: (put, glow) => {
		for (let layer = 0; layer < 5; layer++) {
			const y = layer * 4.4 + 1;
			const shift = layer % 2 ? 1 : -1;
			for (let x = -6; x <= 6; x++) for (let h = 0; h < 3; h++) put(x + shift, y + h, 0, { s: 1 });
			for (let x = -6; x <= 6; x += 1) put(x + shift, y + 3.2, -0.6, { s: 0.4, c: glow, e: 1.6 });
		}
	},
	dome: (put, glow) => {
		for (let y = 0; y < 7; y++) for (let x = -6; x <= 6; x += 3) put(x, y, 0, { s: 1.2 });
		for (let lat = 0; lat <= Math.PI / 2; lat += 0.16)
			for (let a = 0; a <= Math.PI; a += 0.16)
				put(
					Math.cos(a) * Math.cos(lat) * 7,
					7 + Math.sin(lat) * 7,
					-Math.sin(a) * Math.cos(lat) * 5,
					{
						s: 1,
						...(Math.round(lat / 0.16) === 3 ? { c: glow, e: 1.2 } : {})
					}
				);
	},
	helix: (put, glow) => {
		for (let y = 0; y < 26; y += 0.6) {
			const a = y * 0.55;
			for (const turn of [0, Math.PI])
				put(Math.cos(a + turn) * 4, y, Math.sin(a + turn) * 4, {
					s: 1,
					...(turn ? { c: glow, e: 1.2 } : {})
				});
			if (Math.round(y / 0.6) % 4 === 0)
				for (let k = -0.7; k <= 0.7; k += 0.35)
					put(Math.cos(a) * 4 * k, y, Math.sin(a) * 4 * k, { s: 0.35 });
		}
	},
	dish: (put, glow) => {
		for (let y = 0; y < 9; y++) put(0, y, 0, { s: 1.6 });
		for (let r = 0; r <= 8; r += 0.9)
			for (let a = 0; a < Math.PI * 2; a += 0.9 / Math.max(1, r))
				put(Math.cos(a) * r, 15 + Math.sin(a) * r, (r * r) / -14 + 3, {
					s: 0.85,
					...(r > 7.4 ? { c: glow, e: 1.1 } : {})
				});
		put(0, 15, -3, { s: 1.3, c: glow, e: 2.4, m: Motion.Blink, p1: 0.6 });
	},
	forge: (put, glow) => {
		for (const [x, h] of [
			[-4.5, 20],
			[0, 15],
			[4.5, 23]
		]) {
			for (let y = 0; y < h; y++) for (const dx of [-0.9, 0.9]) put(x + dx, y, 0, { s: 1.05 });
			put(x, h + 0.5, 0, { s: 2, c: [1, 0.35, 0.05], e: 2.4, m: Motion.Pulse, p1: 0.25, p2: x });
			for (let k = 1; k < 6; k++)
				put(x + Math.sin(k * 2.1), h + k * 1.8, 0, {
					s: 0.5,
					c: glow,
					e: 0.9,
					m: Motion.Bob,
					p1: 0.7,
					p2: k
				});
		}
	}
};

/** One landmark standing with its foot at `at`, lit in the district's colour. */
export const landmarkVoxels = (kind: Landmark, [ax, ay, az]: Vec3Tuple, glow: Rgb): Voxel[] => {
	const voxels: Voxel[] = [];
	// a landmark has to be told apart through the haze, so all of it is faintly lit
	const body: Rgb = [0.04 + glow[0] * 0.3, 0.04 + glow[1] * 0.3, 0.05 + glow[2] * 0.3];
	SHAPES[kind]((x, y, z, extra = {}) => {
		const voxel: Voxel = { p: [ax + x, ay + y, az + z], s: 1, c: body, e: 0.55, ...extra };
		voxels.push({ ...voxel, rigid: true });
	}, glow);
	return voxels;
};

export const generateStreetVoxels = (district: District, accent: Rgb, random: Random): Voxel[] => {
	const voxels: Voxel[] = [];
	const length = LEG * 3 + 40;
	// wet paving, broken up so it never reads as one slab
	for (let z = -12; z < length; z += 2)
		for (let x = -34; x <= 34; x += 2)
			if (random() < 0.8)
				voxels.push({
					p: [x + random() * 0.4, -1.4 + random() * 0.5, z],
					s: [1.8, 0.8, 1.8],
					c: DARK
				});
	// the walls of the street, with a few windows still lit
	for (let z = -6; z < length; z += 9) {
		for (const side of [-1, 1]) {
			const x = side * (36 + random() * 8);
			const height = 10 + random() * 24;
			for (let y = 0; y < height; y += 2) {
				for (let w = -3; w <= 3; w += 2) {
					const lit = random() < 0.05;
					voxels.push({
						p: [x, y, z + w],
						s: lit ? [2.1, 0.8, 0.8] : 2,
						c: lit ? (random() < 0.5 ? WINDOW : accent) : STONE,
						e: lit ? 0.9 : 0
					});
				}
			}
		}
	}
	district.forks.forEach((fork, step) => {
		for (const way of fork.ways) {
			voxels.push(
				...landmarkVoxels(way.landmark, [SPREAD[way.side], -1, step * LEG + REACH], accent)
			);
		}
		// something broken to crouch behind, low enough to see over
		for (let k = 0; k < 70; k++)
			voxels.push({
				p: [(random() - 0.5) * 22, -0.6 + random() ** 2 * 2.2, step * LEG + 13 + random() * 3],
				s: 0.5 + random() * 0.9,
				c: random() < 0.3 ? [0.09, 0.032, 0.02] : STONE
			});
	});
	// embers and ash drifting the length of it
	for (let k = 0; k < 260; k++)
		voxels.push({
			p: [(random() - 0.5) * 66, random() * 28, random() * length],
			s: 0.12 + random() * 0.16,
			c: accent,
			e: 0.5 + random() * 0.8,
			m: Motion.Bob,
			p1: 0.8,
			p2: 0.1 + random() * 0.4
		});
	return voxels;
};

export const streetTheme = (accent: Rgb): RealmTheme => ({
	accent: [accent[0] * 0.12, accent[1] * 0.12, accent[2] * 0.12],
	fogColor: [0.006 + accent[0] * 0.012, 0.006 + accent[1] * 0.012, 0.01 + accent[2] * 0.012],
	fogDensity: 0.011,
	clearColor: [0.004, 0.004, 0.008]
});

export class StreetRealm implements Realm {
	readonly id: string;
	readonly theme: RealmTheme;
	private readonly field: VoxelField;
	private step = 0;
	/** Where the walk has got to, in forks. */
	private at = 0;
	private clock = 0;
	fov: number | undefined;

	constructor(
		scene: SceneContext,
		shaders: ShaderManager,
		private readonly district: District,
		accent: Rgb,
		random: Random = Math.random
	) {
		this.id = streetId(district.realm);
		this.theme = streetTheme(accent);
		this.field = new VoxelField({
			scene,
			shaders,
			name: this.id,
			voxels: generateStreetVoxels(district, accent, random),
			look: { accent: this.theme.accent, origin: [0, 6, LEG], breath: 0.02, fogScale: 0.8 }
		});
	}

	/** Walk on to a fork (or, with `jump`, simply be there). */
	stand = (step: number, jump = false) => {
		this.step = step;
		if (jump) this.at = step;
	};

	/** An upright screen needs a wider lens to keep the ways at both sides in view. */
	fit = (aspect: number) => {
		this.fov = aspect < 1 ? PORTRAIT_FOV : undefined;
	};

	rig = (): Pose => {
		const pose = streetRig(this.at, this.clock);
		// upright, the search panel has the bottom: look lower so the landmarks ride above it
		if (this.fov) pose.target[1] = PORTRAIT_TARGET;
		return pose;
	};
	entry = (): Pose => defaultEntry(this.rig());
	exit = (_to: string, current: Pose) => defaultExit(current);

	/** The name of each way, over what marks it. */
	markers = (): Marker[] =>
		Math.abs(this.at - this.step) > 0.15
			? []
			: this.district.forks[this.step].ways.map((way) => ({
					path: `${this.id}/${way.side}`,
					at: lerp3([SPREAD[way.side], 3, this.step * LEG + REACH], [0, 7, this.step * LEG], 0.08),
					kind: 'tag' as const,
					label: way.side.toUpperCase(),
					hidden: false,
					state: 'idle' as const
				}));

	setActive = (active: boolean) => this.field.setActive(active);

	update = (dt: number) => {
		this.clock += dt;
		this.at += (this.step - this.at) * (1 - Math.exp(-dt / WALK_LAG));
		this.field.update(dt);
	};

	dispose = () => this.field.dispose();
}
