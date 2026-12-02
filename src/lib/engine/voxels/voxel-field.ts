import { applySpots, spotUniforms, type Spot } from '../effects/spotlights';
import {
	addToScene,
	createBox,
	createShaderMaterial,
	removeFromScene,
	setShaderFloat,
	setShaderUniform,
	setThinInstanceColors,
	setThinInstanceCount,
	setThinInstances,
	type Mesh,
	type SceneContext,
	type ShaderMaterial
} from '@babylonjs/lite';
import type { Rgb } from '$lib/content/locations';
import { DisposableManager } from '../shared/disposable';
import type { Vec3Tuple } from '../shared/math';
import type { ShaderManager } from '../shaders/manager';

/** How the `voxel` shader animates an instance (see voxel.vertex.wgsl). */
export enum Motion {
	Static = 0,
	/** Emission blinks on/off. p1 = rate (Hz). */
	Blink = 1,
	/** Falls (or rises if p1 < 0) and wraps. p1 = speed, p2 = column height centred on origin.y. */
	Fall = 2,
	/** Orbits the realm's vertical axis. p1 = angular speed (rad/s). */
	Orbit = 3,
	/** Rides outward from the axis and wraps. p1 = speed, p2 = max radius. */
	Ring = 4,
	/** Hovers up and down. p1 = amplitude, p2 = frequency. */
	Bob = 5,
	/** Swells and contracts, glowing on the swell. p1 = amplitude, p2 = phase (use path distance for travelling pulses). */
	Pulse = 6
}

/** Added to the packed motion code for voxels that must hold still (text, panels). */
export const RIGID_FLAG = 16;

export type Voxel = {
	p: Vec3Tuple;
	/** Uniform size or per-axis size. Default 1. */
	s?: number | Vec3Tuple;
	/** Albedo, or emissive colour when `e > 0`. */
	c: Rgb;
	/** Emission strength (HDR; > 1 blooms). Default 0. */
	e?: number;
	m?: Motion;
	p1?: number;
	p2?: number;
	/** Exempt from the organic wander and breathing (keeps text legible). */
	rigid?: boolean;
};

/**
 * Pack voxels into thin-instance buffers. Each matrix is translation + per-axis scale;
 * the motion parameters ride in the matrix's unused fourth row (indices 3, 7, 11),
 * which the shader reads as `world0.w`, `world1.w`, `world2.w`. Colours are
 * (r, g, b, emission).
 */
export const packVoxels = (voxels: readonly Voxel[]) => {
	const count = voxels.length;
	const matrices = new Float32Array(count * 16);
	const colors = new Float32Array(count * 4);
	voxels.forEach((v, i) => {
		const o = i * 16;
		const [sx, sy, sz] = typeof v.s === 'number' ? [v.s, v.s, v.s] : (v.s ?? [1, 1, 1]);
		matrices[o + 0] = sx;
		matrices[o + 3] = (v.m ?? Motion.Static) + (v.rigid ? RIGID_FLAG : 0);
		matrices[o + 5] = sy;
		matrices[o + 7] = v.p1 ?? 0;
		matrices[o + 10] = sz;
		matrices[o + 11] = v.p2 ?? 0;
		matrices[o + 12] = v.p[0];
		matrices[o + 13] = v.p[1];
		matrices[o + 14] = v.p[2];
		matrices[o + 15] = 1;
		colors.set([v.c[0], v.c[1], v.c[2], v.e ?? 0], i * 4);
	});
	return { matrices, colors, count };
};

export type FieldLook = {
	/** Glow colour of circuit traces and edges. */
	accent: Rgb;
	/** Centre of the realm: origin of breathing waves, orbit/ring axis, fall column. */
	origin: Vec3Tuple;
	/** How alive the voxels are: breathing swell and independent wander (0 = still). */
	breath: number;
	/** Fog as if distances were scaled by this (lower = clearer). */
	fogScale: number;
};

/** One realm's voxels: a single thin-instanced mesh with the `voxel` material. */
export class VoxelField {
	private readonly disposable = new DisposableManager();
	private readonly mesh: Mesh;
	private readonly material: ShaderMaterial;
	private readonly total: number;
	private readonly colors: Float32Array;
	private time = 0;
	private heat = 0;
	private power = 1;
	private chaos = 0;

	constructor({
		scene,
		shaders,
		name,
		voxels,
		look
	}: {
		scene: SceneContext;
		shaders: ShaderManager;
		name: string;
		voxels: readonly Voxel[];
		look: FieldLook;
	}) {
		this.mesh = createBox(scene.surface.engine, { size: 1 });
		this.mesh.name = name;
		this.mesh.pickable = false;
		this.material = createShaderMaterial({
			name: `voxel-${name}`,
			...shaders.get('voxel'),
			attributes: ['position', 'normal'],
			uniforms: [
				'view',
				'viewProjection',
				'cameraPosition',
				{ name: 'time', type: 'f32' },
				{ name: 'accent', type: 'vec3<f32>', defaultValue: look.accent },
				{ name: 'origin', type: 'vec3<f32>', defaultValue: look.origin },
				{ name: 'breath', type: 'f32', defaultValue: look.breath },
				{ name: 'fogScale', type: 'f32', defaultValue: look.fogScale },
				{ name: 'heat', type: 'f32', defaultValue: 0 },
				{ name: 'power', type: 'f32', defaultValue: 1 },
				{ name: 'chaos', type: 'f32', defaultValue: 0 },
				{ name: 'chaosPush', type: 'f32', defaultValue: 0 },
				{ name: 'chaosFocus', type: 'vec3<f32>', defaultValue: [0, 0, 0] },
				...spotUniforms()
			]
		});
		this.mesh.material = this.material;

		const { matrices, colors, count } = packVoxels(voxels);
		this.total = count;
		this.colors = colors;
		setThinInstances(this.mesh, matrices, count);
		setThinInstanceColors(this.mesh, colors);

		addToScene(scene, this.mesh);
		this.disposable.addSubscriber(() => removeFromScene(scene, this.mesh));
	}

	get count() {
		return this.total;
	}

	/** Show or hide every voxel without touching GPU resources. */
	setActive = (active: boolean) => {
		setThinInstanceCount(this.mesh, active ? this.total : 0);
		// Lite marks colours as uploaded even when it synced while nothing was showing, which
		// would leave a field hidden at start-up black for good. Send them again on show.
		if (active) setThinInstanceColors(this.mesh, this.colors);
	};

	/** Make the field's light flare (0..1): fissures most, lettering a little. */
	setHeat = (heat: number) => {
		if (heat === this.heat) return;
		this.heat = heat;
		setShaderFloat(this.material, 'heat', heat);
	};

	/** Turn the field's own light down (1 = normal, near 0 = nearly out). */
	setPower = (power: number) => {
		if (power === this.power) return;
		this.power = power;
		setShaderFloat(this.material, 'power', power);
	};

	/** How far the field is undone (0 whole, 1 gone), carried round `focus`. */
	setChaos = (amount: number, focus: readonly [number, number, number], push = 0) => {
		if (amount === this.chaos && amount === 0) return;
		this.chaos = amount;
		setShaderFloat(this.material, 'chaos', amount);
		setShaderFloat(this.material, 'chaosPush', push);
		setShaderUniform(this.material, 'chaosFocus', [...focus]);
	};

	update = (dt: number) => {
		this.time += dt;
		setShaderFloat(this.material, 'time', this.time);
	};

	/** Searchlights falling on it this frame. */
	setSpots = (spots: readonly Spot[]) => applySpots(this.material, spots);

	dispose = () => this.disposable.dispose();
}
