import { applySpots, spotUniforms, type Spot } from '$lib/engine/effects/spotlights';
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
import { footprintUniforms } from './citadel';
import { applyStorm, STORM_UNIFORMS, type StormState } from './storm';

export type CityOptions = {
	growths: number;
	/** Growths fill an annulus around the hub, beyond the districts. */
	minRadius: number;
	maxRadius: number;
	/** They rise from below the waterline. */
	ground: number;
	minHeight: number;
	maxHeight: number;
	/** A handful of colossi that loom over the rest. */
	colossi: number;
	/** Small, quick-cycling growths flanking the hub, where the churn is seen. */
	nearby: { count: number; minRadius: number; maxRadius: number };
	/** Edge length of one voxel. */
	voxelSize: number;
};

export const CITY: CityOptions = {
	// more sites than are ever standing: many are empty or half-built at any moment
	growths: 320,
	minRadius: 135,
	maxRadius: 340,
	ground: -6,
	minHeight: 14,
	maxHeight: 70,
	colossi: 14,
	nearby: { count: 36, minRadius: 96, maxRadius: 130 },
	voxelSize: 3.5
};

/** Smog swallows the far growths; the near ones stay readable. */
export const CITY_FOG_SCALE = 0.52;

/**
 * The surface shell of one organic voxel mass: a lumpy, leaning column that swells,
 * pinches and tapers to a ragged crown. Positions are voxel centres.
 */
export const generateGrowth = (
	[x, z]: readonly [number, number],
	height: number,
	radius: number,
	options: CityOptions = CITY,
	random: () => number = Math.random
): Vec3Tuple[] => {
	const { voxelSize: s, ground } = options;
	const layers = Math.max(2, Math.round(height / s));
	const [lobes, twist, swell] = [2 + Math.floor(random() * 3), random() * 6, random() * 6];
	const lean = [(random() - 0.5) * 0.25, (random() - 0.5) * 0.25];
	/** Radius in voxels of a layer at angle `a`. */
	const profile = (layer: number, a: number) => {
		if (layer >= layers) return 0;
		const t = layer / layers;
		const taper = 1 - t * t * 0.75;
		const bulge = 1 + 0.22 * Math.sin(t * 9 + swell);
		const lumps = 1 + 0.28 * Math.sin(a * lobes + twist + t * 5);
		return (radius / s) * taper * bulge * lumps;
	};

	const voxels: Vec3Tuple[] = [];
	const reach = Math.ceil((radius / s) * 1.6);
	for (let layer = 0; layer < layers; layer++) {
		for (let i = -reach; i <= reach; i++) {
			for (let k = -reach; k <= reach; k++) {
				const r = Math.hypot(i, k);
				const a = Math.atan2(k, i);
				const edge = profile(layer, a);
				if (r > edge) continue;
				// Keep only what can be seen: the wall, and any ledge the layer above leaves bare.
				if (r < Math.min(edge - 1.2, profile(layer + 1, a) - 0.3)) continue;
				voxels.push([
					x + (i + lean[0] * layer) * s,
					ground + layer * s,
					z + (k + lean[1] * layer) * s
				]);
			}
		}
	}
	return voxels;
};

export type CityVoxel = {
	p: Vec3Tuple;
	/** Shared by every voxel of one growth; drives its lifecycle. */
	seed: number;
	/** Height within the growth, 0 (foot) to 1 (crown): build and collapse order. */
	rise: number;
	/** Multiplies the lifecycle period: above 1 changes more slowly. */
	pace: number;
};

/** How much slower the colossi turn over, and how much faster the nearby growths do. */
export const PACE = { common: 1, colossus: 2.4, nearby: 0.65 } as const;

/** Radians either side of -X kept empty: the visitor approaches across that water. */
export const APPROACH_GAP = 0.75;

/**
 * Angles either side of +X (away from the establishing shot) that nearby growths fill:
 * wide enough to clear the hub, narrow enough to stay in frame.
 */
export const NEARBY_ARC = { from: 0.5, to: 1.55 } as const;

/** Every growth around the hub. Heights skew short, taller with distance. */
export const generateCityVoxels = (
	options: CityOptions = CITY,
	random: () => number = Math.random
): CityVoxel[] => {
	const { growths, colossi, nearby, minRadius, maxRadius, minHeight, maxHeight } = options;
	const voxels: CityVoxel[] = [];
	const grow = (angle: number, distance: number, height: number, radius: number, pace: number) => {
		const centre = [Math.cos(angle) * distance, Math.sin(angle) * distance] as const;
		const shell = generateGrowth(centre, height, radius, options, random);
		const seed = random();
		const top = shell.reduce((high, [, y]) => Math.max(high, y), options.ground + 1);
		for (const p of shell) {
			const rise = (p[1] - options.ground) / (top - options.ground);
			voxels.push({ p, seed, rise, pace });
		}
	};
	// anywhere but the water the visitor comes in over, which is toward -X
	const anywhere = () => {
		const angle = APPROACH_GAP + random() * (Math.PI * 2 - APPROACH_GAP * 2);
		return angle + Math.PI;
	};
	for (let i = 0; i < growths; i++) {
		const reach = Math.sqrt(random());
		const height = minHeight + random() ** 2 * (maxHeight - minHeight) * (0.6 + reach * 0.8);
		const distance = minRadius + reach * (maxRadius - minRadius);
		grow(anywhere(), distance, height, 5 + random() * 9, PACE.common);
	}
	for (let i = 0; i < colossi; i++) {
		const distance = minRadius + 50 + random() * (maxRadius - minRadius - 50);
		// kept well under the tower: nothing out there rivals it
		const height = maxHeight * (1 + random() * 0.3);
		grow(anywhere(), distance, height, 11 + random() * 6, PACE.colossus);
	}
	for (let i = 0; i < nearby.count; i++) {
		const side = i % 2 === 0 ? 1 : -1;
		const angle = side * (NEARBY_ARC.from + random() * (NEARBY_ARC.to - NEARBY_ARC.from));
		const distance = nearby.minRadius + random() * (nearby.maxRadius - nearby.minRadius);
		grow(angle, distance, 18 + random() * 28, 4 + random() * 4, PACE.nearby);
	}
	return voxels;
};

/** Translation + uniform scale; lifecycle data rides in the spare fourth row. */
export const packCity = (voxels: readonly CityVoxel[], voxelSize: number) => {
	const matrices = new Float32Array(voxels.length * 16);
	const s = voxelSize * 0.96;
	voxels.forEach(({ p, seed, rise, pace }, i) => {
		const o = i * 16;
		composeToArray([s, s, s], [0, 0, 0, 1], p, matrices, o);
		matrices[o + 3] = seed;
		matrices[o + 7] = rise;
		matrices[o + 11] = pace;
	});
	return { matrices, count: voxels.length };
};

export class CityManager {
	private readonly disposable = new DisposableManager();
	private readonly mesh: Mesh;
	private readonly material: ShaderMaterial;
	private readonly total: number;
	private time = 0;

	constructor({
		scene,
		shaders,
		options = CITY
	}: {
		scene: SceneContext;
		shaders: ShaderManager;
		options?: CityOptions;
	}) {
		this.mesh = createBox(scene.surface.engine, { size: 1 });
		this.mesh.name = 'city';
		this.mesh.pickable = false;
		this.material = createShaderMaterial({
			name: 'city',
			...shaders.get('city'),
			attributes: ['position', 'normal'],
			uniforms: [
				'view',
				'viewProjection',
				'cameraPosition',
				{ name: 'time', type: 'f32' },
				{ name: 'fogScale', type: 'f32', defaultValue: CITY_FOG_SCALE },
				...footprintUniforms(),
				...spotUniforms(),
				...STORM_UNIFORMS
			]
		});
		this.mesh.material = this.material;

		const { matrices, count } = packCity(generateCityVoxels(options), options.voxelSize);
		this.total = count;
		setThinInstances(this.mesh, matrices, count);

		addToScene(scene, this.mesh);
		this.disposable.addSubscriber(() => removeFromScene(scene, this.mesh));
	}

	setActive = (active: boolean) => setThinInstanceCount(this.mesh, active ? this.total : 0);

	update = (dt: number, storm: StormState) => {
		this.time += dt;
		setShaderFloat(this.material, 'time', this.time);
		applyStorm(this.material, storm);
	};

	/** Searchlights falling on it this frame. */
	setSpots = (spots: readonly Spot[]) => applySpots(this.material, spots);

	dispose = () => this.disposable.dispose();
}
