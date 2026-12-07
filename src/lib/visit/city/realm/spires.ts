/**
 * The wards in the living lattice (see docs/DESIGN.md, "One living lattice"): woven spires that
 * climb out of sight, masses adrift above nothing, and tendrils that reach for the next
 * ward along each street. A ward listed here has no megalith; its machines' bays hang on
 * the main spire. Each ward has its own silhouette, so you can tell where you are.
 *
 * The tower is here too; the Watcher's eye hangs in front of it as a drawn object of its
 * own (`towerEye`), not built into the stone.
 */
import { rng } from '$lib/engine/shared/rng';
import {
	CELL,
	floating,
	snap,
	spire,
	tendril,
	type Cell,
	type FloatShape,
	type SpireShape
} from '$lib/engine/voxels/lattice';
import type { WardId } from '$lib/sims/topology';
import { BAY, faceOf, neighbours, PLACES, placeOf } from './plan';
import { fromSite, STREET_SITE } from '$lib/kit/atlas';

type Slim = Omit<SpireShape, 'x' | 'z' | 'seed' | 'y0'> & { dx: number; dz: number };
type Float = Omit<FloatShape, 'x' | 'z' | 'seed' | 'y'> & { dx: number; dy: number; dz: number };

type Look = {
	/** The broad spire the bays hang on; none for a quay. */
	main?: Omit<SpireShape, 'x' | 'z' | 'seed' | 'y0'>;
	slim?: Slim[];
	floats?: Float[];
	/** Side branches on each tendril. */
	branches?: number;
	/**
	 * Drawn in the street's voxel look (`towns.ts`): its spires and masses give way to buildings;
	 * only its tendrils, the ways to its neighbours, stay lattice.
	 */
	town?: boolean;
};

/** Nothing climbs higher than this: past the cloud, it is not seen. */
const TOP = 330;
const MAIN = 27;

const LOOKS: Partial<Record<WardId, Look>> = {
	// the harbour is a quay in the street's voxel look: `quay.ts`
	edge: {
		town: true,
		main: { height: TOP, radius: MAIN, lean: [14, -8], bend: 5, ribs: 6 },
		slim: [
			{ dx: 8, dz: -44, height: 260, radius: 12, lean: [-18, -24], ribs: 4 },
			{ dx: 14, dz: 44, height: 240, radius: 12, lean: [16, 22], ribs: 4 }
		],
		floats: [{ dx: 30, dy: 170, dz: 0, radius: 15 }],
		branches: 2
	},
	tower: {
		// the control plane: the one structure that is plainly the biggest, lost in the cloud
		main: {
			height: 420,
			radius: 36,
			lean: [10, -6],
			bend: 4,
			ribs: 8,
			bulges: { count: 5, amount: 0.1 },
			core: CELL * 4
		},
		slim: [
			{ dx: 6, dz: -46, height: 320, radius: 14, lean: [-14, -18], ribs: 4 },
			{ dx: 10, dz: 46, height: 300, radius: 14, lean: [12, 16], ribs: 4 }
		],
		floats: [
			{ dx: 20, dy: 250, dz: 30, radius: 16 },
			{ dx: 14, dy: 330, dz: -34, radius: 12 }
		],
		branches: 2
	},
	'service-row': {
		town: true,
		main: {
			height: TOP,
			radius: MAIN,
			lean: [6, 10],
			bend: 6,
			ribs: 7,
			bulges: { count: 4, amount: 0.12 }
		},
		slim: [
			{ dx: 14, dz: -50, height: 300, radius: 10, lean: [-10, -14], ribs: 4 },
			{ dx: 34, dz: -32, height: 220, radius: 8, lean: [-8, -12], ribs: 4 },
			{ dx: 14, dz: 50, height: 280, radius: 10, lean: [10, 14], ribs: 4 },
			{ dx: 34, dz: 32, height: 200, radius: 8, lean: [8, 12], ribs: 4 }
		],
		branches: 2
	},
	'cache-market': {
		town: true,
		main: { height: 230, radius: MAIN, lean: [-4, 6], bend: 4, ribs: 5 },
		slim: [{ dx: 16, dz: 48, height: 180, radius: 10, lean: [10, 12], ribs: 4 }],
		floats: [
			{ dx: 26, dy: 120, dz: -36, radius: 13 },
			{ dx: 40, dy: 170, dz: 10, radius: 16 },
			{ dx: 20, dy: 210, dz: 40, radius: 11 },
			{ dx: 52, dy: 100, dz: 44, radius: 9 }
		],
		branches: 1
	},
	'ledger-quarter': {
		town: true,
		main: {
			height: TOP,
			radius: MAIN + 6,
			lean: [0, 0],
			bend: 2,
			ribs: 9,
			bulges: { count: 9, amount: 0.2 }
		},
		slim: [
			{
				dx: 22,
				dz: 52,
				height: 270,
				radius: 12,
				lean: [8, 14],
				ribs: 6,
				bulges: { count: 6, amount: 0.2 }
			}
		],
		branches: 2
	},
	canals: {
		town: true,
		main: { height: 190, radius: MAIN + 4, lean: [10, -4], bend: 12, ribs: 5 },
		slim: [
			{ dx: 20, dz: -46, height: 120, radius: 10, lean: [14, -8], ribs: 3, bend: 8 },
			{ dx: 24, dz: 46, height: 110, radius: 10, lean: [14, 8], ribs: 3, bend: 8 }
		],
		branches: 4
	},
	'derived-yards': {
		main: { height: 210, radius: MAIN - 4, lean: [8, 8], bend: 5, ribs: 5 },
		slim: [
			{ dx: 14, dz: -36, height: 160, radius: 9, lean: [10, -10], ribs: 4 },
			{ dx: 26, dz: -12, height: 250, radius: 8, lean: [-8, 12], ribs: 4 },
			{ dx: 20, dz: 20, height: 190, radius: 9, lean: [12, 4], ribs: 4 },
			{ dx: 32, dz: 44, height: 140, radius: 8, lean: [6, 14], ribs: 3 }
		],
		branches: 2
	},
	bridgehead: {
		main: { height: 250, radius: MAIN - 8, lean: [0, 10], bend: 3, ribs: 5 },
		slim: [
			{ dx: 6, dz: -50, height: 300, radius: 10, lean: [18, 12], ribs: 4 },
			{ dx: 6, dz: 50, height: 300, radius: 10, lean: [18, -12], ribs: 4 }
		],
		branches: 2
	},
	'west-bank': {
		main: { height: 220, radius: MAIN, lean: [-8, 0], bend: 6, ribs: 6 },
		slim: [{ dx: 18, dz: -44, height: 160, radius: 10, lean: [-8, -10], ribs: 4 }],
		floats: [{ dx: 30, dy: 150, dz: 20, radius: 13 }],
		branches: 1
	}
};

/** Where the Watcher's eye hangs on the tower: in front of its west face, looking out over the road. */
export const towerEye = () => {
	const [tx, , tz] = placeOf('tower').centre;
	return { x: tx - 40, y: 210, z: tz, radius: 22 };
};

/** Wards drawn in the new look. */
export const LATTICE_WARDS: readonly WardId[] = Object.keys(LOOKS) as WardId[];

const seedOf = (ward: WardId, n: number) => {
	let h = n * 31;
	for (const ch of ward) h = (h * 33 + ch.charCodeAt(0)) % 1000;
	return h / 1000;
};

/** One ward's cells. */
const wardMemo = new Map<WardId, Cell[]>();
export const wardCells = (ward: WardId): Cell[] => {
	let cells = wardMemo.get(ward);
	if (!cells) wardMemo.set(ward, (cells = buildWardCells(ward)));
	return cells;
};

const buildWardCells = (ward: WardId): Cell[] => {
	const look = LOOKS[ward];
	if (!look) return [];
	const [cx, , cz] = placeOf(ward).centre;
	// the main spire's west wall stands just behind the bays' faces
	const face = cx - faceOf(ward) + BAY.size * 0.5 + 2;
	const out: Cell[] = [];
	if (look.town) {
		// buildings stand where the spires were (`towns.ts`): only the ways to its neighbours here
	} else {
		if (look.main)
			out.push(
				...spire({
					...look.main,
					x: snap(face + look.main.radius),
					z: snap(cz),
					y0: -6,
					seed: seedOf(ward, 1)
				})
			);
		(look.slim ?? []).forEach((s, i) =>
			out.push(
				...spire({
					...s,
					x: snap(face + (look.main?.radius ?? 0) + s.dx),
					z: snap(cz + s.dz),
					y0: -6,
					seed: seedOf(ward, 2 + i)
				})
			)
		);
		(look.floats ?? []).forEach((f, i) =>
			out.push(
				...floating({
					x: face + (look.main?.radius ?? 0) + f.dx,
					y: f.dy,
					z: cz + f.dz,
					radius: f.radius,
					seed: seedOf(ward, 12 + i)
				})
			)
		);
	}
	// a tendril to each neighbour, with branches that wander off it
	neighbours(ward, false).forEach((other, i) => {
		const [ox, , oz] = placeOf(other).centre;
		const away = Math.hypot(ox - cx, oz - cz) || 1;
		const [ux, uz] = [(ox - cx) / away, (oz - cz) / away];
		const [px, pz] = [-uz, ux];
		const root: [number, number, number] = [cx + ux * 12, 84 + i * 14, cz + uz * 12];
		const tip: [number, number, number] = [cx + ux * 84, 70 + i * 10, cz + uz * 84];
		const seed = seedOf(ward, 20 + i);
		out.push(...tendril({ from: root, to: tip, sag: 16, thickness: 2, seed }));
		for (let b = 0; b < (look.branches ?? 0); b++) {
			const t = 0.35 + 0.2 * b;
			const side = b % 2 ? 1 : -1;
			const at: [number, number, number] = [
				root[0] + (tip[0] - root[0]) * t,
				root[1] + (tip[1] - root[1]) * t - 16 * Math.sin(t * Math.PI),
				root[2] + (tip[2] - root[2]) * t
			];
			out.push(
				...tendril({
					from: at,
					to: [
						at[0] + px * side * 30 + ux * 10,
						at[1] + 20 + b * 8,
						at[2] + pz * side * 30 + uz * 10
					],
					sag: -8,
					thickness: 1,
					seed: seedOf(ward, 30 + i * 4 + b)
				})
			);
		}
	});
	return out;
};

export const latticeCells = (): Cell[] => LATTICE_WARDS.flatMap(wardCells);

// ── the endless country round the city ───────────────────────────────────────

/** How far the country keeps from the street you land in, and the giants further still. */
const STREET_MARGIN = 90;
const GIANT_MARGIN = 260;

/** How far from the city's edge the wilderness stands, nearest to farthest. */
export const WILD = { near: 150, far: 1500 } as const;

/** The box the city fills. */
const CITY = (() => {
	const xs = PLACES.map((p) => p.centre[0]);
	const zs = PLACES.map((p) => p.centre[2]);
	return {
		x0: Math.min(...xs) - 120,
		x1: Math.max(...xs) + 120,
		z0: Math.min(...zs) - 120,
		z1: Math.max(...zs) + 120
	};
})();

/** How far a point is outside the city's box (0 inside). */
export const outsideCity = (x: number, z: number) =>
	Math.hypot(Math.max(CITY.x0 - x, 0, x - CITY.x1), Math.max(CITY.z0 - z, 0, z - CITY.z1));

/**
 * The country all round, which has no edge: spires leaning every way, masses adrift at every
 * height, and tendrils strung between them, thicker the nearer the city. The fog takes it
 * long before it ends, so the city seems to stand in something that goes on for ever.
 */
export const wildCells = (
	seed = 7,
	count = 90,
	range: { near: number; far: number } = WILD
): Cell[] => {
	const next = rng(seed);
	const out: Cell[] = [];
	const centreX = (CITY.x0 + CITY.x1) / 2;
	const centreZ = (CITY.z0 + CITY.z1) / 2;
	const stood: { x: number; z: number; y: number }[] = [];
	let tries = 0;
	while (stood.length < count && tries++ < count * 40) {
		const angle = next() * Math.PI * 2;
		// most stand near, so there is always something in the haze
		const far = range.near + (range.far - range.near) * next() ** 1.8;
		const x = centreX + Math.cos(angle) * (CITY.x1 - CITY.x0 + far) * 0.75 + (next() - 0.5) * 200;
		const z = centreZ + Math.sin(angle) * (CITY.z1 - CITY.z0 + far) * 0.75 + (next() - 0.5) * 200;
		if (outsideCity(x, z) < range.near) continue;
		// the street you land in is kept clear, leaning tops and all
		if (fromSite(STREET_SITE, x, z) < STREET_MARGIN) continue;
		if (stood.some((o) => Math.hypot(o.x - x, o.z - z) < 70)) continue;
		stood.push({ x, z, y: 0 });
		const kind = next();
		const seedN = next();
		if (kind < 0.62) {
			const height = 140 + next() * 220;
			const radius = 8 + next() * 20;
			out.push(
				...spire({
					x: snap(x),
					z: snap(z),
					y0: -6,
					height,
					radius,
					lean: [(next() - 0.5) * 120, (next() - 0.5) * 120],
					bend: next() * 16,
					ribs: 3 + Math.floor(next() * 4),
					bulges:
						next() < 0.5
							? { count: 2 + Math.floor(next() * 5), amount: 0.1 + next() * 0.15 }
							: undefined,
					core: CELL * 3,
					seed: seedN
				})
			);
		} else if (kind < 0.85) {
			const y = 50 + next() * 230;
			stood[stood.length - 1].y = y;
			out.push(...floating({ x: snap(x), y, z: snap(z), radius: 9 + next() * 18, seed: seedN }));
		} else {
			// a strand hanging between here and wherever the haze takes it
			const angle2 = next() * Math.PI * 2;
			const reach = 60 + next() * 140;
			out.push(
				...tendril({
					from: [x, 60 + next() * 120, z],
					to: [x + Math.cos(angle2) * reach, 40 + next() * 160, z + Math.sin(angle2) * reach],
					sag: 10 + next() * 40,
					thickness: 2,
					seed: seedN
				})
			);
		}
	}
	return out;
};

/** Things in the near haze, close round the city: the city is not alone. */
export const NEAR = { near: 40, far: 260 } as const;
export const nearCells = (): Cell[] => wildCells(23, 70, NEAR);

/** Where the giants stand, from the city's edge. */
export const COLOSSI = { near: 70, far: 700, ceiling: 1100 } as const;

/**
 * Structures so large the visitor is a speck at their foot: broad woven towers that climb
 * past any sight, with masses adrift at their middle height. Their tops are never seen.
 */
export const colossiCells = (seed = 31, count = 9): Cell[] => {
	const next = rng(seed);
	const out: Cell[] = [];
	const centreX = (CITY.x0 + CITY.x1) / 2;
	const centreZ = (CITY.z0 + CITY.z1) / 2;
	const stood: { x: number; z: number }[] = [];
	for (let i = 0; stood.length < count && i < count * 60; i++) {
		// spread round the compass: each takes its own slice of the circle
		const angle = ((stood.length + next() * 0.7) / count) * Math.PI * 2;
		const far = COLOSSI.near + (COLOSSI.far - COLOSSI.near) * next() ** 1.4;
		const x = centreX + Math.cos(angle) * (CITY.x1 - CITY.x0 + far) * 0.75;
		const z = centreZ + Math.sin(angle) * (CITY.z1 - CITY.z0 + far) * 0.75;
		if (outsideCity(x, z) < COLOSSI.near) continue;
		if (fromSite(STREET_SITE, x, z) < GIANT_MARGIN) continue;
		if (stood.some((o) => Math.hypot(o.x - x, o.z - z) < 160)) continue;
		stood.push({ x, z });
		const seedN = next();
		const radius = 44 + next() * 36;
		out.push(
			...spire({
				x: snap(x),
				z: snap(z),
				y0: -6,
				height: 700 + next() * 420,
				radius,
				lean: [(next() - 0.5) * 220, (next() - 0.5) * 220],
				bend: 8 + next() * 20,
				ribs: 5 + Math.floor(next() * 4),
				bulges: { count: 3 + Math.floor(next() * 5), amount: 0.12 + next() * 0.12 },
				core: CELL * 4,
				seed: seedN
			})
		);
		for (let f = 0; f < 2; f++) {
			const a = next() * Math.PI * 2;
			const d = radius + 30 + next() * 60;
			out.push(
				...floating({
					x: snap(x + Math.cos(a) * d),
					y: 150 + next() * 450,
					z: snap(z + Math.sin(a) * d),
					radius: 22 + next() * 22,
					seed: next()
				})
			);
		}
	}
	return out;
};

/**
 * The ceiling: not a layer of blocks but great masses adrift high above, thin hollow shells
 * that the fog half takes. They are what the spires climb into, and they never close over:
 * you see between them to more haze.
 */
export const cloudCells = (seed = 53, count = 20): Cell[] => {
	const next = rng(seed);
	const out: Cell[] = [];
	const centreX = (CITY.x0 + CITY.x1) / 2;
	const centreZ = (CITY.z0 + CITY.z1) / 2;
	for (let i = 0; i < count; i++) {
		const angle = ((i + next() * 0.8) / count) * Math.PI * 2;
		const far = 60 + next() ** 1.3 * 900;
		out.push(
			...floating({
				x: snap(centreX + Math.cos(angle) * far),
				y: 300 + next() * 240,
				z: snap(centreZ + Math.sin(angle) * far),
				radius: 28 + next() * 30,
				seed: next()
			})
		);
	}
	return out;
};
