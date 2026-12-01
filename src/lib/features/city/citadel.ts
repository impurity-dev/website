import {
	addToScene,
	createBox,
	createShaderMaterial,
	removeFromScene,
	setShaderFloat,
	setShaderUniform,
	setThinInstanceCount,
	setThinInstances,
	type Mesh,
	type SceneContext,
	type ShaderMaterial,
	type ShaderUniformDecl
} from '@babylonjs/lite';
import { applySpots, spotUniforms, type Spot } from '$lib/engine/effects/spotlights';
import type { ArchShape } from './portal';
import { DisposableManager } from '$lib/engine/shared/disposable';
import { translationToArray, type Vec3Tuple } from '$lib/engine/shared/math';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import { applyDoorLight, doorLightUniforms, type DoorLight } from './door-light';
import { sdBox, voxelize } from '$lib/engine/scene/sdf';
import { applyStorm, STORM_UNIFORMS, type StormState } from './storm';

/** A way into a district: a hole in the front of its gatehouse. */
export type Gate = {
	/** Plane of the wall it is cut through, facing -X toward the viewer. */
	face: number;
	z: number;
	arch: ArchShape;
};

export type DistrictKind = 'cortex' | 'archive' | 'foundry' | 'helix' | 'signal';

export type District = { kind: DistrictKind; x: number; z: number };

const GATE_ARCH: ArchShape = { halfWidth: 3.3, spring: 5.5, eye: 6 };
/** How far in front of a district's centre its gatehouse stands. */
const GATE_OUT = 7.5;

/**
 * The hub: the Panopticon Cluster. A watchtower whose eye sees everything, ringed by five
 * districts on their own rock in a black sea: one service for each place you can go.
 * Listed in destination order, from the viewer's left. World units; the tower is at the
 * origin and the viewer looks toward +X.
 */
const DISTRICTS: readonly District[] = [
	{ kind: 'cortex', x: 10, z: 62 },
	{ kind: 'archive', x: -30, z: 31 },
	{ kind: 'foundry', x: -48, z: 0 },
	{ kind: 'helix', x: -30, z: -31 },
	{ kind: 'signal', x: 10, z: -62 }
];

export const CITADEL = {
	districts: DISTRICTS,
	gates: DISTRICTS.map(({ x, z }): Gate => ({ face: x - GATE_OUT, z, arch: GATE_ARCH })),
	/** Height of the gates' thresholds: the top of the rock. */
	sill: 5.5,
	/** How far each gate reaches into its gatehouse. */
	recess: 4.5,
	gatehouse: { depth: 5, halfZ: 5.5, top: 18 },
	/** The ground each structure stands on, as circles (the tower first). */
	footprint: [{ x: 0, z: 0, radius: 24 }, ...DISTRICTS.map(({ x, z }) => ({ x, z, radius: 9 }))],
	/**
	 * The rock everything grows from: level around each structure, then falling in broken
	 * steps into the sea, drawn out along roots, with a gentler stair below each gate.
	 */
	shelf: {
		top: 5,
		terrace: 2.5,
		fall: 0.85,
		stairFall: 0.45,
		stairLength: 17,
		foot: -6,
		reach: 22
	},
	/**
	 * Colossal on purpose: everything else is a speck at its foot, and its top is lost in
	 * the cloud. The shaft narrows to carry the head, climbs on above it, and ends unseen.
	 */
	tower: {
		foot: 24,
		neck: 14,
		galleries: [22, 40, 58, 76],
		head: { halfX: 17, halfZ: 18, bottom: 90, top: 128 },
		upper: { foot: 13, neck: 8, top: 204, galleries: [146, 166, 186] },
		crown: 240,
		spire: 274
	},
	/** The eye, on the face of the tower's head. */
	eye: { x: -17, y: 109, radius: 13 }
} as const;

const C = CITADEL;

const clampUnit = (v: number) => Math.min(1, Math.max(0, v));

/** Bottom of the foundations. */
const BASE = -8;

/** Box with half widths that taper linearly from `h0` at `y0` to `h1` at `y1`. */
const taper = (x: number, y: number, z: number, y0: number, y1: number, h0: number, h1: number) => {
	const t = clampUnit((y - y0) / (y1 - y0));
	const h = h0 + (h1 - h0) * t;
	return sdBox(x, y - (y0 + y1) / 2, z, h, (y1 - y0) / 2, h);
};

/** An eight-sided column of radius `r` between `y0` and `y1`. */
const octagon = (x: number, y: number, z: number, r: number, y0: number, y1: number) => {
	const [ax, az] = [Math.abs(x), Math.abs(z)];
	return Math.max(Math.max(ax, az, (ax + az) * 0.7071) - r, y0 - y, y - y1);
};

/** A box standing on the foundations up to `top`. */
const block = (x: number, y: number, z: number, halfX: number, halfZ: number, top: number) =>
	sdBox(x, y - (BASE + top) / 2, z, halfX, (top - BASE) / 2, halfZ);

/** Distance from (a, b) to the 2D segment p → q. */
const segment2 = (a: number, b: number, p: [number, number], q: [number, number]) => {
	const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
	const t = clampUnit(((a - p[0]) * dx + (b - p[1]) * dy) / (dx * dx + dy * dy));
	return Math.hypot(a - p[0] - t * dx, b - p[1] - t * dy);
};

/** The watchtower. */
export const towerSdf = (x: number, y: number, z: number) => {
	const T = C.tower;
	const { head, upper } = T;
	const taperAt = (from: number, to: number, a: number, b: number, h: number) =>
		from + (to - from) * clampUnit((h - a) / (b - a));
	const width = (h: number) => taperAt(T.foot, T.neck, 5, head.bottom, h);
	const above = (h: number) => taperAt(upper.foot, upper.neck, head.top, upper.top, h);
	let d = Math.min(
		octagon(x, y, z, width(y), BASE, head.bottom + 1),
		octagon(x, y, z, above(y), head.top - 1, upper.top)
	);
	// walkways ringing the shaft, floor upon floor of them
	for (const level of T.galleries) {
		d = Math.min(d, octagon(x, y, z, width(level) + 3, level - 0.7, level + 0.7));
	}
	for (const level of upper.galleries) {
		d = Math.min(d, octagon(x, y, z, above(level) + 2.5, level - 0.7, level + 0.7));
	}
	// four great struts bracing its foot, on the diagonals
	const out = (Math.abs(x) + Math.abs(z)) * 0.7071;
	const across = Math.abs(Math.abs(x) - Math.abs(z)) * 0.7071;
	d = Math.min(d, Math.max(across - 1.8, segment2(out, y, [31, 3], [18, 48]) - 2.2));
	// ribs running up the faces, to give the eye something to climb
	const rib = Math.max(Math.abs(Math.abs(z) - 6) - 0.9, Math.abs(Math.abs(x) - width(y)) - 1.1);
	d = Math.min(d, Math.max(rib, 6 - y, y - head.bottom));

	// the head that carries the eye, with heavy lips above and below
	const middle = (head.bottom + head.top) / 2;
	d = Math.min(d, sdBox(x, y - middle, z, head.halfX, (head.top - head.bottom) / 2, head.halfZ));
	for (const level of [head.bottom, head.top]) {
		d = Math.min(d, octagon(x, y, z, head.halfZ + 2.5, level - 1.4, level + 1.4));
	}
	// prongs off the head, then the crown and a needle into the cloud
	d = Math.min(d, taper(Math.abs(x) - 14, y, Math.abs(z) - 15, head.top, head.top + 30, 2.2, 0.3));
	d = Math.min(d, taper(x, y, z, upper.top, T.crown, 11, 3));
	d = Math.min(d, taper(x, y, z, T.crown, T.spire, 2, 0.4));

	// a ring standing proud of the face around the eye, so it sits in a socket
	const ring = Math.hypot(y - C.eye.y, z) - (C.eye.radius + 1.2);
	return Math.min(d, Math.hypot(ring, Math.max(0, Math.abs(x - (C.eye.x - 1)) - 1.2)) - 1.1);
};

/** What rises behind each gate, in the district's own coordinates. */
const LANDMARKS: Record<DistrictKind, (x: number, y: number, z: number) => number> = {
	// a domed mind bristling with antennae
	cortex: (x, y, z) => {
		const dome = Math.max(Math.hypot(x - 2, y - 15, z) - 8, 13 - y);
		let d = Math.min(dome, block(x - 2, y, z, 5, 5, 14));
		for (const [dx, dz, top] of [
			[2, 0, 33],
			[-1, 5, 28],
			[-1, -5, 28],
			[6, 3, 26],
			[6, -3, 26]
		]) {
			d = Math.min(d, taper(x - dx, y, z - dz, 18, top, 0.9, 0.35));
		}
		return d;
	},
	// stacked racks of records, banded like drawers
	archive: (x, y, z) => {
		const drawer = ((Math.floor(y) % 4) + 4) % 4 === 0 ? 0.9 : 0;
		return Math.min(
			block(x - 2, y, z - 6, 3 - drawer, 2.2 - drawer, 23),
			block(x - 3, y, z, 3.5 - drawer, 2.2 - drawer, 31),
			block(x - 2, y, z + 6, 3 - drawer, 2.2 - drawer, 19)
		);
	},
	// a forge hall under three stacks
	foundry: (x, y, z) => {
		let d = block(x - 2.5, y, z, 4.5, 8, 15);
		for (const [dx, dz, top, r] of [
			// kept low: this district stands in front of the tower
			[3, -5, 22, 1.8],
			[5, 0, 24, 2.2],
			[3, 5, 20, 1.8]
		]) {
			const round = Math.hypot(x - dx, z - dz);
			d = Math.min(d, Math.max(round - r, y - top, BASE - y));
			d = Math.min(d, Math.max(Math.abs(round - r - 0.4) - 0.6, Math.abs(y - top + 1) - 0.7));
		}
		return d;
	},
	// two strands wound about each other, with rungs
	helix: (x, y, z) => {
		let d = octagon(x - 2, y, z, 6, BASE, 9);
		if (y < 6 || y > 34) return d;
		const turn = y * 0.34;
		const [cx, cz] = [Math.cos(turn) * 5, Math.sin(turn) * 5];
		const [px, pz] = [x - 2, z];
		d = Math.min(d, Math.hypot(px - cx, pz - cz) - 1.5, Math.hypot(px + cx, pz + cz) - 1.5);
		if (Math.abs((y % 4) - 2) < 0.6) {
			d = Math.min(d, segment2(px, pz, [cx, cz], [-cx, -cz]) - 0.6);
		}
		return d;
	},
	// a mast with a dish turned toward whoever is listening
	signal: (x, y, z) => {
		let d = Math.min(block(x - 2, y, z, 4.5, 4.5, 11), taper(x - 2, y, z, 11, 36, 2.4, 0.4));
		for (const level of [26, 31]) d = Math.min(d, sdBox(x - 2, y - level, z, 0.5, 0.5, 5));
		// the back of a sphere: its hollow side faces the viewer, well above the gate's name
		const bowl = Math.abs(Math.hypot(x + 5.5, y - 29, z) - 7) - 0.7;
		return Math.min(d, Math.max(bowl, -2.5 - x));
	}
};

/** The space a gate opens into its gatehouse (negative inside). */
export const gateCavity = (x: number, y: number, z: number, { face, z: at, arch }: Gate) => {
	const [u, v] = [z - at, y - C.sill];
	const { halfWidth: w, spring } = arch;
	const sides =
		v <= spring
			? Math.abs(u) - w
			: Math.max(Math.hypot(u + w, v - spring), Math.hypot(u - w, v - spring)) - 2 * w;
	return Math.max(sides - 0.7, -v, face - 2 - x, x - (face + C.recess));
};

/** One district: its gatehouse, with the gate cut into it, and its landmark behind. */
export const districtSdf = (i: number, x: number, y: number, z: number) => {
	const { kind, x: cx, z: cz } = C.districts[i];
	const [lx, lz] = [x - cx, z - cz];
	const { depth, halfZ, top } = C.gatehouse;
	const house = block(lx + GATE_OUT - depth / 2, y, lz, depth / 2, halfZ, top);
	// the gate is cut last, so nothing behind can close it up again
	return Math.max(Math.min(house, LANDMARKS[kind](lx, y, lz)), -gateCavity(x, y, z, C.gates[i]));
};

/** Signed distance on the ground plane to the structures' footings. Mirrors WGSL. */
export const shoreDistance = (x: number, z: number) =>
	Math.min(...C.footprint.map((f) => Math.hypot(x - f.x, z - f.z) - f.radius));

/** 1 along the lines the roots run out on. Mirrors `rootStrength` in WGSL. */
export const rootStrength = (x: number, z: number) => {
	const angle = Math.atan2(z, x);
	const wander =
		Math.sin(Math.hypot(x, z) * 0.11) * 1.6 + Math.sin(Math.hypot(x, z) * 0.037 + angle * 2) * 1.2;
	return Math.max(Math.cos(angle * 13 + wander), 0) ** 10;
};

/** Height of the top block of the rock in the column at (x, z), if any rock is there. */
export const shelfHeight = (x: number, z: number): number | undefined => {
	const { top, terrace, fall, stairFall, stairLength, foot, reach } = C.shelf;
	const d = shoreDistance(x, z);
	if (d > reach) return undefined;
	// uneven edges, but dead level around the footings
	const rough = (Math.sin(x * 0.53 + z * 0.21) + Math.sin(z * 0.47 - x * 0.31)) * 1.3;
	const drawn =
		d + rough * clampUnit(d / 5) - rootStrength(x, z) * Math.max(0, Math.min(8, d * 0.6));
	let height = top - Math.max(0, drawn - terrace) * fall;

	for (const gate of C.gates) {
		const out = gate.face - x;
		if (Math.abs(z - gate.z) <= gate.arch.halfWidth + 0.5 && out > 0 && out < stairLength) {
			height = Math.max(height, top - Math.max(0, out - 3) * stairFall);
		}
	}
	const level = Math.min(top, Math.floor(height + 1e-6));
	return level >= foot ? level : undefined;
};

const shelfSdf = (x: number, y: number, z: number) => {
	const height = shelfHeight(x, z);
	return height === undefined ? Infinity : Math.max(y - height, BASE - y);
};

const buildingSdf = (x: number, y: number, z: number) => {
	let d = towerSdf(x, y, z);
	for (let i = 0; i < C.districts.length; i++) {
		const { x: cx, z: cz } = C.districts[i];
		// nothing of a district reaches further than this from its centre
		if (Math.hypot(x - cx, z - cz) < 16) d = Math.min(d, districtSdf(i, x, y, z));
	}
	return d;
};

/** Signed distance field of the whole hub: structures and the rock they grow from. */
export const citadelSdf = (x: number, y: number, z: number) =>
	Math.min(buildingSdf(x, y, z), shelfSdf(x, y, z));

/** The ground area the hub's structures and rock fit inside. */
export const CITADEL_BOUNDS = { minX: -82, maxX: 52, minZ: -96, maxZ: 96, minY: BASE, maxY: 276 };

/**
 * The visible blocks of the rock: each column's top, and as much of its side as the
 * columns around it leave bare, skipping whatever is already inside a structure.
 */
export const generateShelfVoxels = () => {
	const { foot } = C.shelf;
	const voxels: Vec3Tuple[] = [];
	const level = (x: number, z: number) => shelfHeight(x, z) ?? foot - 1;
	for (let x = CITADEL_BOUNDS.minX; x <= CITADEL_BOUNDS.maxX; x++) {
		for (let z = CITADEL_BOUNDS.minZ; z <= CITADEL_BOUNDS.maxZ; z++) {
			const top = shelfHeight(x, z);
			if (top === undefined) continue;
			const lowest = Math.min(level(x + 1, z), level(x - 1, z), level(x, z + 1), level(x, z - 1));
			for (let y = Math.max(foot, Math.min(top, lowest + 1)); y <= top; y++) {
				if (buildingSdf(x, y, z) >= 0.5) voxels.push([x, y, z]);
			}
		}
	}
	return voxels;
};

const shellOf = (
	sdf: (x: number, y: number, z: number) => number,
	[cx, cz]: [number, number],
	half: number,
	top: number
) =>
	voxelize(sdf, {
		minX: cx - half,
		maxX: cx + half,
		minY: BASE,
		maxY: top,
		minZ: cz - half,
		maxZ: cz + half
	})
		.filter((v) => v.shell)
		.map(({ x, y, z }): Vec3Tuple => [x, y, z]);

/** Voxelise the structures' surface shells and the rock into translation matrices. */
export const generateCitadelVoxels = () => {
	// on whole numbers, so the structures, their rock and the sea share one grid
	const voxels: Vec3Tuple[] = [
		...shellOf(towerSdf, [0, 0], 36, CITADEL_BOUNDS.maxY),
		...C.districts.flatMap((d, i) =>
			shellOf((x, y, z) => districtSdf(i, x, y, z), [d.x, d.z], 15, 38)
		),
		...generateShelfVoxels()
	];
	const matrices = new Float32Array(voxels.length * 16);
	voxels.forEach(([x, y, z], i) => translationToArray(x, y, z, matrices, i * 16));
	return { matrices, count: voxels.length };
};

// ─── Sea interaction ──────────────────────────────────────────────────────────

/** Custom uniforms required by the `monolith` WGSL chunk: where the footings are. */
export const footprintUniforms = (): ShaderUniformDecl[] =>
	C.footprint.map((f, i): ShaderUniformDecl => ({
		name: `shore${i}`,
		type: 'vec4<f32>',
		defaultValue: [f.x, f.z, f.radius, 0]
	}));

/** Lightning rods: the tower's crown and the tops of the districts, below `maxHeight`. */
export const citadelStrikePoint = (random: () => number, maxHeight: number): Vec3Tuple => {
	const { head, upper } = C.tower;
	const rods: Vec3Tuple[] = [
		[0, upper.top, 0],
		[14, head.top + 29, 15],
		[14, head.top + 29, -15],
		// the tallest point of the archive, the foundry and the signal
		[C.districts[1].x + 3, 31, C.districts[1].z],
		[C.districts[2].x + 5, 24, C.districts[2].z],
		[C.districts[4].x + 2, 36, C.districts[4].z]
	];
	const candidates = rods.filter(([, y]) => y <= maxHeight);
	return candidates[Math.floor(random() * candidates.length) % candidates.length];
};

// ─── Rendering ────────────────────────────────────────────────────────────────

export class CitadelManager {
	private readonly disposable = new DisposableManager();
	private readonly mesh: Mesh;
	private readonly material: ShaderMaterial;
	private readonly total: number;
	private time = 0;

	constructor({ scene, shaders }: { scene: SceneContext; shaders: ShaderManager }) {
		this.mesh = createBox(scene.surface.engine, { size: 1 });
		this.mesh.name = 'citadel';
		this.material = createShaderMaterial({
			name: 'citadel',
			...shaders.get('monolith'),
			attributes: ['position', 'normal'],
			uniforms: [
				'view',
				'viewProjection',
				'cameraPosition',
				{ name: 'time', type: 'f32' },
				{ name: 'rose', type: 'vec4<f32>', defaultValue: [C.eye.x, C.eye.y, 0, C.eye.radius] },
				{ name: 'eyeLid', type: 'f32', defaultValue: 1 },
				{ name: 'eyeStare', type: 'f32', defaultValue: 0 },
				{ name: 'eyeAim', type: 'vec2<f32>', defaultValue: [0, 0] },
				{ name: 'eyeFocus', type: 'f32', defaultValue: 0 },
				...footprintUniforms(),
				...spotUniforms(),
				...doorLightUniforms(),
				...STORM_UNIFORMS
			]
		});
		this.mesh.material = this.material;

		const { matrices, count } = generateCitadelVoxels();
		this.total = count;
		setThinInstances(this.mesh, matrices, count);

		addToScene(scene, this.mesh);
		this.disposable.addSubscriber(() => removeFromScene(scene, this.mesh));
	}

	setActive = (active: boolean) => setThinInstanceCount(this.mesh, active ? this.total : 0);

	/** Open (0..1) the rose-window eye and fix (0..1) its gaze on the viewer. */
	setEye = (lid: number, stare: number) => {
		setShaderFloat(this.material, 'eyeLid', lid);
		setShaderFloat(this.material, 'eyeStare', stare);
	};

	/** Turn the iris toward `at` (rose radii across and up), by `focus` (0..1) of the way. */
	setAim = (at: [number, number], focus: number) => {
		setShaderUniform(this.material, 'eyeAim', at);
		setShaderFloat(this.material, 'eyeFocus', focus);
	};

	/** What the doors and the eye are casting onto the steps. */
	setLight = (light: DoorLight) => applyDoorLight(this.material, light);

	update = (dt: number, storm: StormState) => {
		this.time += dt;
		setShaderFloat(this.material, 'time', this.time);
		applyStorm(this.material, storm);
	};

	/** Searchlights falling on it this frame. */
	setSpots = (spots: readonly Spot[]) => applySpots(this.material, spots);

	dispose = () => this.disposable.dispose();
}
