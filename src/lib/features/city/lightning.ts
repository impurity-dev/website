import {
	addToScene,
	createBox,
	createShaderMaterial,
	removeFromScene,
	setShaderFloat,
	setThinInstanceCount,
	setThinInstances,
	type Mesh,
	type SceneContext,
	type ShaderMaterial
} from '@babylonjs/lite';
import { DisposableManager } from '$lib/engine/shared/disposable';
import { composeToArray, type Vec3Tuple } from '$lib/engine/shared/math';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import { CLOUDS } from './clouds';
import { citadelStrikePoint } from './citadel';
import { createStormState, type StormState } from './storm';

// ─── Bolt geometry ────────────────────────────────────────────────────────────

export type BoltOptions = {
	/** Midpoint-displacement subdivisions of the main channel. */
	depth: number;
	/** Initial sideways jitter as a fraction of bolt length; halves-ish each level. */
	roughness: number;
	branches: number;
	/** Edge length of each bolt voxel; points are snapped to this grid. */
	voxelSize: number;
};

export const BOLT: BoltOptions = { depth: 6, roughness: 0.22, branches: 3, voxelSize: 0.4 };

const lerp3 = (a: Readonly<Vec3Tuple>, b: Readonly<Vec3Tuple>, t: number): Vec3Tuple => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t
];

const distance3 = (a: Readonly<Vec3Tuple>, b: Readonly<Vec3Tuple>) =>
	Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Jagged polyline from `start` to `end` by recursive midpoint displacement. */
export const jaggedPath = (
	start: Vec3Tuple,
	end: Vec3Tuple,
	depth: number,
	roughness: number,
	random: () => number
): Vec3Tuple[] => {
	let points: Vec3Tuple[] = [start, end];
	let offset = distance3(start, end) * roughness;
	for (let level = 0; level < depth; level++) {
		const next: Vec3Tuple[] = [points[0]];
		for (let i = 1; i < points.length; i++) {
			const mid = lerp3(points[i - 1], points[i], 0.5);
			mid[0] += (random() * 2 - 1) * offset;
			mid[1] += (random() * 2 - 1) * offset * 0.3;
			mid[2] += (random() * 2 - 1) * offset;
			next.push(mid, points[i]);
		}
		points = next;
		offset *= 0.55;
	}
	return points;
};

/**
 * Snap polylines to a voxel grid, filling every segment. Paths are rasterised
 * independently (never joined to each other) and voxels are de-duplicated across all of them.
 */
export const voxelizePaths = (
	paths: readonly (readonly Vec3Tuple[])[],
	voxelSize: number
): Vec3Tuple[] => {
	const seen = new Set<string>();
	const voxels: Vec3Tuple[] = [];
	const add = (p: Readonly<Vec3Tuple>) => {
		const cell = p.map((v) => Math.round(v / voxelSize));
		const key = cell.join(',');
		if (seen.has(key)) return;
		seen.add(key);
		voxels.push([cell[0] * voxelSize, cell[1] * voxelSize, cell[2] * voxelSize]);
	};
	for (const points of paths) {
		if (points.length === 1) add(points[0]);
		for (let i = 1; i < points.length; i++) {
			const steps = Math.max(1, Math.ceil(distance3(points[i - 1], points[i]) / (voxelSize * 0.5)));
			for (let s = 0; s <= steps; s++) add(lerp3(points[i - 1], points[i], s / steps));
		}
	}
	return voxels;
};

/** Voxels for a branching bolt from `start` (cloud) to `end` (impact). */
export const generateBolt = (
	start: Vec3Tuple,
	end: Vec3Tuple,
	random: () => number = Math.random,
	options: BoltOptions = BOLT
): Vec3Tuple[] => {
	const main = jaggedPath(start, end, options.depth, options.roughness, random);
	const paths = [main];
	const length = distance3(start, end);
	for (let b = 0; b < options.branches; b++) {
		// Fork from the upper two-thirds, heading down and away.
		const from = main[Math.floor((0.1 + random() * 0.55) * (main.length - 1))];
		const angle = random() * Math.PI * 2;
		const reach = length * (0.15 + random() * 0.2);
		const to: Vec3Tuple = [
			from[0] + Math.cos(angle) * reach,
			from[1] - reach * (0.6 + random() * 0.6),
			from[2] + Math.sin(angle) * reach
		];
		paths.push(jaggedPath(from, to, options.depth - 2, options.roughness, random));
	}
	return voxelizePaths(paths, options.voxelSize);
};

/** Write voxel positions as scaled matrices; returns how many fit in `out`. */
export const writeBoltMatrices = (
	voxels: readonly Vec3Tuple[],
	voxelSize: number,
	out: Float32Array
): number => {
	const count = Math.min(voxels.length, Math.floor(out.length / 16));
	const s = voxelSize;
	for (let i = 0; i < count; i++) composeToArray([s, s, s], [0, 0, 0, 1], voxels[i], out, i * 16);
	return count;
};

// ─── Timing ───────────────────────────────────────────────────────────────────

/** Return strokes of a real strike: [start time (s), peak brightness]. */
const PULSES: readonly (readonly [number, number])[] = [
	[0, 1],
	[0.09, 0.55],
	[0.19, 0.9],
	[0.33, 0.35]
];
const PULSE_DECAY = 0.04;
export const STRIKE_DURATION = 0.6;

/** Flicker envelope of a strike `age` seconds after it begins. */
export const flashCurve = (age: number): number => {
	if (age < 0 || age >= STRIKE_DURATION) return 0;
	let flash = 0;
	for (const [start, peak] of PULSES) {
		if (age >= start) flash = Math.max(flash, peak * Math.exp(-(age - start) / PULSE_DECAY));
	}
	return flash;
};

export type Strike = {
	start: Vec3Tuple;
	end: Vec3Tuple;
	target: 'tower' | 'ocean';
};

export type StormOptions = {
	minInterval: number;
	maxInterval: number;
	/** Probability a strike hits the tower instead of open water. */
	towerChance: number;
	/** Picks a point on the tower's flank (below the clouds). */
	towerTarget: (random: () => number) => Vec3Tuple;
	/** Open-water strikes land in a ring around the tower axis. */
	pivot: [number, number];
	minRadius: number;
	maxRadius: number;
	/** Bolts start at the underside of the cloud ceiling. */
	cloudBaseY: number;
};

const CLOUD_UNDERSIDE = CLOUDS.baseY - 2 * CLOUDS.voxelSize;

export const STORM: StormOptions = {
	minInterval: 1.5,
	maxInterval: 5,
	towerChance: 0.45,
	towerTarget: (random) => citadelStrikePoint(random, CLOUD_UNDERSIDE - 2),
	pivot: [0, 0],
	minRadius: 40,
	maxRadius: 90,
	cloudBaseY: CLOUD_UNDERSIDE
};

/** Schedules strikes and tracks the current flash. Pure logic; no GPU. */
export class StormController {
	readonly state: StormState = createStormState();
	private readonly options: StormOptions;
	private readonly random: () => number;
	private strike: Strike | null = null;
	private age = 0;
	private untilNext: number;

	constructor(options: StormOptions = STORM, random: () => number = Math.random) {
		this.options = options;
		this.random = random;
		this.untilNext = this.nextInterval();
	}

	get current() {
		return this.strike;
	}

	/** Strike on the next update, on cue. */
	force = () => {
		this.strike = null;
		this.untilNext = 0;
	};

	/** Advance time; returns a strike only on the frame it begins. */
	update = (dt: number): Strike | null => {
		let started: Strike | null = null;
		if (this.strike) {
			this.age += dt;
			if (this.age >= STRIKE_DURATION) {
				this.strike = null;
				this.untilNext = this.nextInterval();
			}
		} else {
			this.untilNext -= dt;
			if (this.untilNext <= 0) {
				started = this.strike = this.createStrike();
				this.age = 0;
				const [x, , z] = started.end;
				this.state.position = [x, (started.start[1] + started.end[1]) / 2, z];
			}
		}
		this.state.flash = this.strike ? flashCurve(this.age) : 0;
		return started;
	};

	private nextInterval = () =>
		this.options.minInterval +
		this.random() * (this.options.maxInterval - this.options.minInterval);

	private createStrike = (): Strike => {
		const o = this.options;
		const hitsTower = this.random() < o.towerChance;
		let end: Vec3Tuple;
		if (hitsTower) {
			end = o.towerTarget(this.random);
		} else {
			const angle = this.random() * Math.PI * 2;
			const radius = o.minRadius + this.random() * (o.maxRadius - o.minRadius);
			end = [o.pivot[0] + Math.cos(angle) * radius, -2, o.pivot[1] + Math.sin(angle) * radius];
		}
		const start: Vec3Tuple = [
			end[0] + (this.random() * 2 - 1) * 8,
			o.cloudBaseY,
			end[2] + (this.random() * 2 - 1) * 8
		];
		return { start, end, target: hitsTower ? 'tower' : 'ocean' };
	};
}

// ─── Rendering ────────────────────────────────────────────────────────────────

export const BOLT_CAPACITY = 2560;

export class LightningManager {
	private readonly disposable = new DisposableManager();
	private readonly mesh: Mesh;
	private readonly material: ShaderMaterial;
	private readonly matrices = new Float32Array(BOLT_CAPACITY * 16);
	private readonly controller: StormController;
	private readonly random: () => number;
	private active = true;

	constructor({
		scene,
		shaders,
		controller = new StormController(),
		random = Math.random
	}: {
		scene: SceneContext;
		shaders: ShaderManager;
		controller?: StormController;
		random?: () => number;
	}) {
		this.controller = controller;
		this.random = random;
		this.mesh = createBox(scene.surface.engine, { size: 1 });
		this.mesh.name = 'lightning';
		this.mesh.pickable = false;
		this.material = createShaderMaterial({
			name: 'bolt',
			...shaders.get('bolt'),
			attributes: ['position', 'normal'],
			uniforms: ['view', 'viewProjection', { name: 'intensity', type: 'f32' }]
		});
		this.mesh.material = this.material;

		// Pre-size the pool once, then only change the active count per strike.
		setThinInstances(this.mesh, this.matrices, BOLT_CAPACITY);
		setThinInstanceCount(this.mesh, 0);

		addToScene(scene, this.mesh);
		this.disposable.addSubscriber(() => removeFromScene(scene, this.mesh));
	}

	/** Shared flash state other managers light themselves with. */
	get storm(): StormState {
		return this.controller.state;
	}

	/** Strike on cue. */
	strike = () => this.controller.force();

	/** Hidden realms have no weather: stop striking and clear the bolt and flash. */
	setActive = (active: boolean) => {
		this.active = active;
		if (!active) {
			this.controller.state.flash = 0;
			setThinInstanceCount(this.mesh, 0);
			setShaderFloat(this.material, 'intensity', 0);
		}
	};

	update = (dt: number) => {
		if (!this.active) return;
		const wasActive = this.controller.current !== null;
		const strike = this.controller.update(dt);
		if (strike) {
			const voxels = generateBolt(strike.start, strike.end, this.random);
			setThinInstanceCount(this.mesh, writeBoltMatrices(voxels, BOLT.voxelSize, this.matrices));
		} else if (wasActive && this.controller.current === null) {
			setThinInstanceCount(this.mesh, 0);
		}
		setShaderFloat(this.material, 'intensity', this.controller.state.flash);
	};

	dispose = () => this.disposable.dispose();
}
