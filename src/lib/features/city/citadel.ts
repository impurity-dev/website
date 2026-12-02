/**
 * The megaliths: one colossal structure for each ward, standing in the sea on its own rock.
 * Pure shapes (signed distance fields, drawn on the sea's 1-unit grid) and the manager that
 * draws them with the `monolith` shader, which also gives the water its shoreline. The
 * bays for each ward's machines are set into the west face of its base, so every shape here
 * keeps that face flat and clear up to its bay rows.
 */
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
import { DisposableManager } from '$lib/engine/shared/disposable';
import { translationToArray, type Vec3Tuple } from '$lib/engine/shared/math';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import { sdBox, voxelize } from '$lib/engine/scene/sdf';
import { breathe } from '$lib/core/time';
import type { WardId } from '$lib/features/topology';
import { applyDoorLight, doorLightUniforms, type DoorLight } from './door-light';
import { LATTICE_WARDS } from './spires';
import { BAY, BUILDINGS, HEIGHTS, MEGALITH, PLACES, placeOf, TOWER_FACE } from './plan';
import { applyStorm, STORM_UNIFORMS, type StormState } from './storm';

/** How much larger the old watchtower is drawn: it is the biggest thing there is. */
export const TOWER_SCALE = 1.5;
/** The tower's eye, on the face of its head (in the tower's own, unscaled, terms). */
const EYE = { x: -17, y: 109, radius: 13 } as const;

/** Wards that have a megalith: all of them, the harbour's being only a quay. */
const STANDING = PLACES;

export const CITADEL = {
	/** The ground each structure stands on, as circles. At most `SHORES`. */
	footprint: STANDING.map(({ centre, id }) => ({
		x: centre[0],
		z: centre[2],
		radius: id === 'tower' ? 58 : id === 'harbour' ? 30 : MEGALITH.shore
	})),
	/**
	 * The rock everything grows from: level around each structure, then falling in broken
	 * steps into the sea.
	 */
	shelf: { top: 5, terrace: 2.5, fall: 0.85, foot: -6, reach: 20 }
} as const;

/** Footings the shaders know of: `shore0..shore{SHORES-1}`. Mirrors the `monolith` chunk. */
export const SHORES = 10;

const C = CITADEL;
const clampUnit = (v: number) => Math.min(1, Math.max(0, v));

/** Bottom of the foundations. */
const BASE = -8;

const taperBox = (
	x: number,
	y: number,
	z: number,
	y0: number,
	y1: number,
	h0: number,
	h1: number
) => {
	const t = clampUnit((y - y0) / (y1 - y0));
	const h = h0 + (h1 - h0) * t;
	return sdBox(x, y - (y0 + y1) / 2, z, h, (y1 - y0) / 2, h);
};

const octagon = (x: number, y: number, z: number, r: number, y0: number, y1: number) => {
	const [ax, az] = [Math.abs(x), Math.abs(z)];
	return Math.max(Math.max(ax, az, (ax + az) * 0.7071) - r, y0 - y, y - y1);
};

const block = (x: number, y: number, z: number, halfX: number, halfZ: number, top: number) =>
	sdBox(x, y - (BASE + top) / 2, z, halfX, (top - BASE) / 2, halfZ);

const segment2 = (a: number, b: number, p: [number, number], q: [number, number]) => {
	const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
	const t = clampUnit(((a - p[0]) * dx + (b - p[1]) * dy) / (dx * dx + dy * dy));
	return Math.hypot(a - p[0] - t * dx, b - p[1] - t * dy);
};

/** How tall the flat, bay-bearing base of a ward's megalith is. */
const baseTop = (ward: WardId) => {
	const rows = BUILDINGS.find((b) => b.ward === ward)?.rows ?? 1;
	return BAY.firstRow + rows * BAY.rowStep + 12;
};

const HALF = MEGALITH.half;

// ── the old watchtower, at tower scale ───────────────────────────────────────

const TOWER = {
	foot: 24,
	neck: 14,
	galleries: [22, 40, 58, 76],
	head: { halfX: 17, halfZ: 18, bottom: 90, top: 128 },
	upper: { foot: 13, neck: 8, top: 204, galleries: [146, 166, 186] },
	crown: 240,
	spire: 274
} as const;

const unscaledTower = (x: number, y: number, z: number) => {
	const T = TOWER;
	const { head, upper } = T;
	const taperAt = (from: number, to: number, a: number, b: number, h: number) =>
		from + (to - from) * clampUnit((h - a) / (b - a));
	const width = (h: number) => taperAt(T.foot, T.neck, 5, head.bottom, h);
	const above = (h: number) => taperAt(upper.foot, upper.neck, head.top, upper.top, h);
	let d = Math.min(
		octagon(x, y, z, width(y), BASE, head.bottom + 1),
		octagon(x, y, z, above(y), head.top - 1, upper.top)
	);
	for (const level of T.galleries)
		d = Math.min(d, octagon(x, y, z, width(level) + 3, level - 0.7, level + 0.7));
	for (const level of upper.galleries)
		d = Math.min(d, octagon(x, y, z, above(level) + 2.5, level - 0.7, level + 0.7));
	const out = (Math.abs(x) + Math.abs(z)) * 0.7071;
	const across = Math.abs(Math.abs(x) - Math.abs(z)) * 0.7071;
	d = Math.min(d, Math.max(across - 1.8, segment2(out, y, [31, 3], [18, 48]) - 2.2));
	const rib = Math.max(Math.abs(Math.abs(z) - 6) - 0.9, Math.abs(Math.abs(x) - width(y)) - 1.1);
	d = Math.min(d, Math.max(rib, 6 - y, y - head.bottom));
	const middle = (head.bottom + head.top) / 2;
	d = Math.min(d, sdBox(x, y - middle, z, head.halfX, (head.top - head.bottom) / 2, head.halfZ));
	for (const level of [head.bottom, head.top])
		d = Math.min(d, octagon(x, y, z, head.halfZ + 2.5, level - 1.4, level + 1.4));
	d = Math.min(
		d,
		taperBox(Math.abs(x) - 14, y, Math.abs(z) - 15, head.top, head.top + 30, 2.2, 0.3)
	);
	d = Math.min(d, taperBox(x, y, z, upper.top, T.crown, 11, 3));
	d = Math.min(d, taperBox(x, y, z, T.crown, T.spire, 2, 0.4));
	const ring = Math.hypot(y - EYE.y, z) - (EYE.radius + 1.2);
	return Math.min(d, Math.hypot(ring, Math.max(0, Math.abs(x - (EYE.x - 1)) - 1.2)) - 1.1);
};

/** How far from its axis the tower can reach at a height (its own terms): beyond it, nothing. */
const reachAt = (h: number) =>
	h < 6 ? 36 : h <= 90 ? 34 : h <= 130 ? 22 : h <= 206 ? 17 : h <= 242 ? 12 : 5;

/** Far from the tower, a cheap answer will do: there is nothing there to measure. */
export const towerSdf = (x: number, y: number, z: number) => {
	const [ux, uy, uz] = [x / TOWER_SCALE, y / TOWER_SCALE, z / TOWER_SCALE];
	const out = Math.max(Math.abs(ux), Math.abs(uz)) - reachAt(uy);
	if (uy > -9 && uy < 280 && out > 4) return out * TOWER_SCALE;
	return unscaledTower(ux, uy, uz) * TOWER_SCALE;
};

/** Where the tower's eye is, in the world. */
export const towerEye = () => {
	const [tx, , tz] = placeOf('tower').centre;
	return {
		x: tx + EYE.x * TOWER_SCALE - 1.5,
		y: EYE.y * TOWER_SCALE,
		z: tz,
		radius: EYE.radius * TOWER_SCALE
	};
};

// ── a megalith for each kind of ward ─────────────────────────────────────────

type Shape = (x: number, y: number, z: number, height: number, top: number) => number;

/** Horizontal grooves, like drawers or courses of stone, so a great face reads as built. */
const courses = (y: number, step: number, depth: number) =>
	((Math.floor(y / step) % 2) + 2) % 2 === 0 ? depth : 0;

const SHAPES: Partial<Record<WardId, Shape>> = {
	// a gate for everything that arrives: the base, then two pylons and a lintel across them
	edge: (x, y, z, H, top) => {
		let d = block(x, y, z, HALF, HALF, top);
		for (const side of [-1, 1]) {
			d = Math.min(d, taperBox(x, y, z - side * 17, top, H, 11.5, 8));
			d = Math.min(d, block(x - 2, y, z - side * 17, 9, 8, H * 0.45));
		}
		d = Math.min(d, sdBox(x, y - H * 0.86, z, 9, 5, 26));
		return d;
	},
	// ranks of racks: a slab for each, none the same height
	'service-row': (x, y, z, H, top) => {
		let d = block(x, y, z, HALF, HALF, top);
		[-22, -11, 0, 11, 22].forEach((offset, i) => {
			const slabTop = H * (0.62 + ((i * 37) % 5) * 0.09);
			const groove = courses(y, 4, 0.7);
			d = Math.min(d, block(x - 4, y, z - offset, 14 - groove, 4.6 - groove, slabTop));
		});
		return d;
	},
	// a broad stepped hill of hot keys, its top aglow
	'cache-market': (x, y, z, H, top) => {
		let d = block(x, y, z, HALF, HALF, top);
		const tiers = 5;
		for (let t = 1; t <= tiers; t++) {
			const half = HALF - t * 4.2;
			d = Math.min(d, block(x, y, z, half, half, top + ((H - top) * t) / tiers));
		}
		return d;
	},
	// the book of record: a vast banded slab, a pylon at each corner
	'ledger-quarter': (x, y, z, H) => {
		const groove = courses(y, 3, 0.8);
		let d = block(x, y, z, HALF - groove, HALF - groove, H * 0.86);
		for (const [cx, cz] of [
			[-1, -1],
			[-1, 1],
			[1, -1],
			[1, 1]
		])
			d = Math.min(d, taperBox(x - cx * 21, y, z - cz * 21, H * 0.8, H, 7, 2.4));
		return d;
	},
	// a wall of vaults: three towers, each opening onto the water
	canals: (x, y, z, H, top) => {
		let d = block(x, y, z, HALF, HALF, top);
		[-17, 0, 17].forEach((offset, i) => {
			const towerTop = H * (i === 1 ? 1 : 0.82);
			d = Math.min(d, taperBox(x, y, z - offset, top, towerTop, 8.5, 5));
		});
		return d;
	},
	// three stacks of derived data rising from one foot, each ringed like a drum
	'derived-yards': (x, y, z, H, top) => {
		let d = block(x, y, z, HALF, HALF, top);
		[-16, 0, 16].forEach((offset, i) => {
			const stackTop = H * (0.7 + i * 0.15);
			const band = ((Math.floor(y / 5) % 2) + 2) % 2 === 0 ? 0 : 0.9;
			d = Math.min(d, octagon(x - 2, y, z - offset, 9.5 - band, top - 1, stackTop));
		});
		return d;
	},
	// a pylon with a dish turned toward the other region
	bridgehead: (x, y, z, H, top) => {
		let d = Math.min(block(x, y, z, HALF, HALF, top), taperBox(x, y, z, top, H, 14, 3));
		for (const level of [H * 0.62, H * 0.74]) d = Math.min(d, sdBox(x, y - level, z, 1, 1, 14));
		// the back of a sphere: its hollow side faces the water to the west
		const bowl = Math.abs(Math.hypot(x - 8, y - H * 0.84, z) - 16) - 1.2;
		return Math.min(d, Math.max(bowl, -(x - 6)));
	},
	// a copy of the ledger, smaller, far across the water
	'west-bank': (x, y, z, H, top) => {
		const groove = courses(y, 3, 0.7);
		return Math.min(
			block(x, y, z, HALF - groove, HALF - groove, top),
			taperBox(x, y, z, top, H, 21, 9)
		);
	},
	// only a quay: the harbour is where you arrive, not a place to look up at
	harbour: (x, y, z) => {
		let d = block(x, y, z, 34, 22, 8);
		// a gantry over the water's edge
		d = Math.min(d, block(x + 24, y, z - 10, 2.2, 2.2, 24), block(x + 24, y, z + 10, 2.2, 2.2, 24));
		d = Math.min(d, sdBox(x + 12, y - 24, z, 14, 1.2, 12.5));
		return d;
	}
};

/** One ward's megalith, in its own coordinates (the ward's centre is the origin). */
export const megalithSdf = (ward: WardId, x: number, y: number, z: number) => {
	const H = HEIGHTS[ward];
	if (ward === 'tower') {
		// the old watchtower rises on a base that holds the control plane's bays
		// and a plinth out in front of it, which holds the control plane's bays
		const plinth = block(
			x + (TOWER_FACE + 36) / 2,
			y,
			z,
			(TOWER_FACE - 36) / 2,
			HALF,
			baseTop(ward)
		);
		return Math.min(plinth, towerSdf(x, y, z));
	}
	return SHAPES[ward]!(x, y, z, H, baseTop(ward));
};

/** Signed distance on the ground plane to the footings. Mirrors WGSL. */
export const shoreDistance = (x: number, z: number) =>
	Math.min(...C.footprint.map((f) => Math.hypot(x - f.x, z - f.z) - f.radius));

/** Roots are not drawn here: the footings are many and none is the root of the rest. */
export const rootStrength = () => 0;

/** Height of the top block of the rock in the column at (x, z), if any rock is there. */
export const shelfHeight = (x: number, z: number): number | undefined => {
	const { top, terrace, fall, foot, reach } = C.shelf;
	const d = shoreDistance(x, z);
	if (d > reach) return undefined;
	// uneven edges, but dead level around the footings
	const rough = (Math.sin(x * 0.53 + z * 0.21) + Math.sin(z * 0.47 - x * 0.31)) * 1.3;
	const drawn = d + rough * clampUnit(d / 5);
	const height = top - Math.max(0, drawn - terrace) * fall;
	const level = Math.min(top, Math.floor(height + 1e-6));
	return level >= foot ? level : undefined;
};

const buildingSdf = (x: number, y: number, z: number) => {
	let d = Infinity;
	for (const w of STANDING) {
		const [lx, lz] = [x - w.centre[0], z - w.centre[2]];
		const reach = REACH[w.id] + 4;
		if (Math.abs(lx) < reach && Math.abs(lz) < reach) d = Math.min(d, megalithSdf(w.id, lx, y, lz));
	}
	return d;
};

/** The extent of the ground the rock covers. */
export const CITADEL_BOUNDS = (() => {
	const xs = C.footprint.map((f) => [
		f.x - f.radius - C.shelf.reach,
		f.x + f.radius + C.shelf.reach
	]);
	const zs = C.footprint.map((f) => [
		f.z - f.radius - C.shelf.reach,
		f.z + f.radius + C.shelf.reach
	]);
	return {
		minX: Math.floor(Math.min(...xs.flat())),
		maxX: Math.ceil(Math.max(...xs.flat())),
		minZ: Math.floor(Math.min(...zs.flat())),
		maxZ: Math.ceil(Math.max(...zs.flat()))
	};
})();

/** The visible blocks of the rock around one footing, skipping what is inside a structure. */
const shelfAround = (f: (typeof C.footprint)[number]): Vec3Tuple[] => {
	const { foot } = C.shelf;
	const voxels: Vec3Tuple[] = [];
	const level = (x: number, z: number) => shelfHeight(x, z) ?? foot - 1;
	const span = Math.ceil(f.radius + C.shelf.reach);
	for (let x = Math.floor(f.x) - span; x <= Math.floor(f.x) + span; x++) {
		for (let z = Math.floor(f.z) - span; z <= Math.floor(f.z) + span; z++) {
			// a column belongs to the footing nearest it, so overlaps are drawn once
			const nearest = C.footprint.reduce(
				(best, g) =>
					Math.hypot(x - g.x, z - g.z) - g.radius < Math.hypot(x - best.x, z - best.z) - best.radius
						? g
						: best,
				f
			);
			if (nearest !== f) continue;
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

/** How far each megalith reaches from its centre (the plinth, the struts, the dish), and no further. */
const REACH: Record<WardId, number> = {
	harbour: 40,
	edge: 32,
	'service-row': 32,
	'cache-market': 32,
	'ledger-quarter': 32,
	canals: 32,
	'derived-yards': 32,
	tower: 62,
	bridgehead: 36,
	'west-bank': 32
};

/** How tall a slice of a megalith is voxelised at a time, so the page can breathe between. */
const BAND = 70;

/** One ward's megalith, surface only, a band at a time. */
async function* shellOf(ward: WardId): AsyncGenerator<Vec3Tuple[]> {
	const [cx, , cz] = placeOf(ward).centre;
	const half = REACH[ward];
	for (let y = BASE; y <= HEIGHTS[ward] + 4; y += BAND) {
		yield voxelize((x, vy, z) => megalithSdf(ward, x - cx, vy, z - cz), {
			minX: cx - half,
			maxX: cx + half,
			minY: y,
			maxY: Math.min(y + BAND - 1, HEIGHTS[ward] + 4),
			minZ: cz - half,
			maxZ: cz + half
		})
			.filter((v) => v.shell)
			.map(({ x, y: vy, z }): Vec3Tuple => [x, vy, z]);
	}
}

/**
 * Voxelise every megalith's surface and the rock into translation matrices. It takes a few
 * seconds in all, so it stops to let the page paint between pieces.
 */
export const generateCitadelVoxels = async () => {
	const voxels: Vec3Tuple[] = [];
	for (const w of STANDING.filter((p) => !LATTICE_WARDS.includes(p.id)))
		for await (const band of shellOf(w.id)) {
			voxels.push(...band);
			await breathe();
		}
	for (const f of C.footprint) {
		voxels.push(...shelfAround(f));
		await breathe();
	}
	const matrices = new Float32Array(voxels.length * 16);
	voxels.forEach(([x, y, z], i) => translationToArray(x, y, z, matrices, i * 16));
	return { matrices, count: voxels.length };
};

// ─── Sea interaction ──────────────────────────────────────────────────────────

/** Custom uniforms required by the `monolith` WGSL chunk: where the footings are. */
export const footprintUniforms = (): ShaderUniformDecl[] =>
	Array.from({ length: SHORES }, (_, i): ShaderUniformDecl => {
		const f = C.footprint[i];
		return {
			name: `shore${i}`,
			type: 'vec4<f32>',
			// an unused slot is a footing far away, so it never reaches anything
			defaultValue: f ? [f.x, f.z, f.radius, 0] : [1e6, 1e6, 1, 0]
		};
	});

// ─── Rendering ────────────────────────────────────────────────────────────────

export class CitadelManager {
	private readonly disposable = new DisposableManager();
	private readonly mesh: Mesh;
	private readonly material: ShaderMaterial;
	private readonly total: number;
	private time = 0;

	/** Built from the voxels of `generateCitadelVoxels`, which the page waits for apart. */
	constructor({
		scene,
		shaders,
		voxels
	}: {
		scene: SceneContext;
		shaders: ShaderManager;
		voxels: { matrices: Float32Array; count: number };
	}) {
		this.mesh = createBox(scene.surface.engine, { size: 1 });
		this.mesh.name = 'citadel';
		const eye = towerEye();
		this.material = createShaderMaterial({
			name: 'citadel',
			...shaders.get('monolith'),
			attributes: ['position', 'normal'],
			uniforms: [
				'view',
				'viewProjection',
				'cameraPosition',
				{ name: 'time', type: 'f32' },
				{ name: 'rose', type: 'vec4<f32>', defaultValue: [eye.x, eye.y, eye.z, eye.radius] },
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

		const { matrices, count } = voxels;
		this.total = count;
		setThinInstances(this.mesh, matrices, count);

		addToScene(scene, this.mesh);
		this.disposable.addSubscriber(() => removeFromScene(scene, this.mesh));
	}

	get count() {
		return this.total;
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

	/** What the lit places are casting onto the water and the rock. */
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
