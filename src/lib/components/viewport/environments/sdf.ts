/**
 * @fileoverview SDF (Signed Distance Field) primitives for voxel placement.
 *
 * Every export const returns a signed float:
 *   - negative = inside the shape
 *   - zero     = exactly on the surface
 *   - positive = outside the shape
 *
 * Basic usage:
 * @example
 * // Solid fill
 * if (sdBox(x, y, z, 4, 3, 2) < 0.5) placeVoxel(x, y, z);
 *
 * // Shell only (hollow)
 * if (Math.abs(sdBox(x, y, z, 4, 3, 2)) < 0.5) placeVoxel(x, y, z);
 */

// ─── Types ────────────────────────────────────────────────────────────────────

/** A signed distance value. Negative = inside, zero = surface, positive = outside. */
type SDF = number;

/** A composable SDF export const — takes a point in 3D space, returns signed distance. */
type SDFFn = (x: number, y: number, z: number) => SDF;

/** A voxel with grid position and which structure part placed it. */
interface Voxel {
	x: number;
	y: number;
	z: number;
	/** Raw signed distance at this point. Useful for shader-side surface detection. */
	distance: SDF;
	/** True if this voxel is on the surface shell rather than the interior. */
	shell: boolean;
	/** Arbitrary tag — use for part IDs, biome types, material, etc. */
	tag: number;
}

/** Axis-aligned bounding box for the voxelization sweep. */
interface Bounds {
	minX: number;
	maxX: number;
	minY: number;
	maxY: number;
	minZ: number;
	maxZ: number;
}

/** Options for {@link voxelize}. */
interface VoxelizeOptions {
	/** Grid step size. 1 = one voxel per unit. Default: 1. */
	resolution?: number;
	/**
	 * Maximum distance from surface to include.
	 * 0.5 = solid fill (everything inside).
	 * Use higher values for thicker shells.
	 * Default: 0.5
	 */
	threshold?: number;
	/** Tag applied to every voxel produced by this call. Default: 0. */
	tag?: number;
}

// ─── Primitives ───────────────────────────────────────────────────────────────

/**
 * Axis-aligned box centered at the origin.
 *
 * Why this formula:
 * q measures how far past each face the point is (negative = short of the face).
 * Outside distance = Euclidean length of the positive-clamped q vector — this
 * correctly handles corners (all 3 positive), edges (2 positive), and faces (1 positive).
 * Inside distance = the least-negative component of q — the closest face.
 * Summing both gives a smooth, correct gradient everywhere.
 *
 * @param x - Sample point X
 * @param y - Sample point Y
 * @param z - Sample point Z
 * @param sx - Half-extent on X axis (box spans -sx..+sx)
 * @param sy - Half-extent on Y axis (box spans -sy..+sy)
 * @param sz - Half-extent on Z axis (box spans -sz..+sz)
 * @returns Signed distance to the box surface
 *
 * @example
 * // A 8×6×4 box centered at origin
 * sdBox(x, y, z, 4, 3, 2);
 *
 * // A floor slab at y=0..1, spanning ±10 in X and Z
 * sdBox(x, y - 0.5, z, 10, 0.5, 10);
 */
export const sdBox = (x: number, y: number, z: number, sx: number, sy: number, sz: number): SDF => {
	const qx = Math.abs(x) - sx;
	const qy = Math.abs(y) - sy;
	const qz = Math.abs(z) - sz;
	return (
		Math.sqrt(Math.max(qx, 0) ** 2 + Math.max(qy, 0) ** 2 + Math.max(qz, 0) ** 2) +
		Math.min(Math.max(qx, qy, qz), 0)
	);
};

/**
 * Vertical cylinder centered at the origin (aligned to Y axis).
 *
 * Why this formula:
 * d2d = signed distance to an infinite circle in XZ (the curved wall).
 * dy  = signed distance to a 1D slab capping the top and bottom.
 * Same box trick in 2D: combine radial and axial components so the rim
 * edges have correct Euclidean distance, not a sharp artifact.
 *
 * @param x - Sample point X
 * @param y - Sample point Y
 * @param z - Sample point Z
 * @param r - Radius
 * @param h - Half-height (cylinder spans -h..+h on Y)
 * @returns Signed distance to the cylinder surface
 *
 * @example
 * // A tower of radius 2, height 20, base at y=0
 * sdCylinder(x, y - 10, z, 2, 10);
 */
export const sdCylinder = (x: number, y: number, z: number, r: number, h: number): SDF => {
	const d2d = Math.sqrt(x * x + z * z) - r;
	const dy = Math.abs(y) - h;
	return Math.sqrt(Math.max(d2d, 0) ** 2 + Math.max(dy, 0) ** 2) + Math.min(Math.max(d2d, dy), 0);
};

/**
 * Sphere centered at the origin.
 *
 * Why this formula:
 * The simplest SDF. A sphere is isotropic — equal in all directions.
 * Distance from center minus radius. Gradient is always a unit vector
 * pointing away from center. Everything else in this library is a
 * variation of this idea applied to more complex shapes.
 *
 * @param x - Sample point X
 * @param y - Sample point Y
 * @param z - Sample point Z
 * @param r - Radius
 * @returns Signed distance to the sphere surface
 *
 * @example
 * // A dome: intersect a sphere with a box to cut the bottom half off
 * sdIntersect(sdSphere(x, y - 10, z, 6), sdBox(x, y - 7, z, 7, 3, 7));
 */
export const sdSphere = (x: number, y: number, z: number, r: number): SDF => {
	return Math.sqrt(x * x + y * y + z * z) - r;
};

/**
 * Cone with base at y=0 and tip at y=h. Simplified version — less precise
 * at the base rim but sufficient for voxel placement.
 *
 * Why this formula:
 * At any height y, the allowed radius shrinks linearly from r (at base)
 * to 0 (at tip). The parameter t = 1 - y/h gives that taper factor.
 * Checking the horizontal distance against r*t gives a clean cone.
 * The guard clauses handle below-base and above-tip cases cleanly.
 *
 * @param x - Sample point X
 * @param y - Sample point Y
 * @param z - Sample point Z
 * @param r - Base radius at y=0
 * @param h - Height (tip at y=h)
 * @returns Signed distance to the cone surface
 *
 * @example
 * // Spire sitting on top of a tower that ends at y=18
 * sdCone(x, y - 18, z, 3, 14);
 */
export const sdCone = (x: number, y: number, z: number, r: number, h: number): SDF => {
	if (y < 0) return Math.sqrt(x * x + z * z + y * y); // below base
	if (y > h) return Math.sqrt(x * x + z * z + (y - h) ** 2); // above tip
	const t = 1 - y / h;
	return Math.sqrt(x * x + z * z) - r * t;
};

/**
 * Capsule — a cylinder with hemispherical end caps, defined by two endpoints.
 * The most versatile primitive after box. Anything elongated and rounded.
 *
 * Why this formula:
 * Find the closest point on the line segment A→B using scalar projection,
 * clamped to 0..1 so we stay within the segment (not the infinite line).
 * Distance from the sample point to that closest point, minus r, is the SDF.
 * The clamping is what gives hemispherical caps instead of flat ends.
 *
 * @param x  - Sample point X
 * @param y  - Sample point Y
 * @param z  - Sample point Z
 * @param ax - Segment start X
 * @param ay - Segment start Y
 * @param az - Segment start Z
 * @param bx - Segment end X
 * @param by - Segment end Y
 * @param bz - Segment end Z
 * @param r  - Tube radius
 * @returns Signed distance to the capsule surface
 *
 * @example
 * // A flying buttress leaning from (7, 0, 2) down to (4, 8, 2)
 * sdCapsule(x, y, z, 7, 0, 2, 4, 8, 2, 0.8);
 *
 * // An arch: two capsules meeting at a peak
 * const left  = sdCapsule(x, y, z, -3, 0, 0,  0, 6, 0, 0.5);
 * const right = sdCapsule(x, y, z,  3, 0, 0,  0, 6, 0, 0.5);
 * sdUnion(left, right);
 */
export const sdCapsule = (
	x: number,
	y: number,
	z: number,
	ax: number,
	ay: number,
	az: number,
	bx: number,
	by: number,
	bz: number,
	r: number
): SDF => {
	const dx = bx - ax,
		dy = by - ay,
		dz = bz - az;
	const px = x - ax,
		py = y - ay,
		pz = z - az;
	const t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)));
	return Math.sqrt((px - t * dx) ** 2 + (py - t * dy) ** 2 + (pz - t * dz) ** 2) - r;
};

/**
 * Torus aligned to the Y axis.
 *
 * Why this formula:
 * A torus is two nested circles. First, find the distance to the ring
 * centerline in XZ — that's just sqrt(x²+z²) - R (a circle SDF in 2D).
 * Then treat that distance and y as a 2D point, and do a circle SDF again.
 * Distance to a circle of circles. The nesting is what produces the
 * donut shape with correct gradients everywhere.
 *
 * @param x - Sample point X
 * @param y - Sample point Y
 * @param z - Sample point Z
 * @param R - Ring radius (center of tube from origin in XZ)
 * @param r - Tube radius
 * @returns Signed distance to the torus surface
 *
 * @example
 * // A portal ring floating at y=5, ring radius 4, tube thickness 0.5
 * sdTorus(x, y - 5, z, 4, 0.5);
 */
export const sdTorus = (x: number, y: number, z: number, R: number, r: number): SDF => {
	const q = Math.sqrt(x * x + z * z) - R;
	return Math.sqrt(q * q + y * y) - r;
};

/**
 * Octahedron — a double pyramid with 8 triangular faces.
 * Produces the L1 (Manhattan) unit ball. Great for crystals and gems.
 *
 * Why this formula:
 * An octahedron's surface satisfies |x|+|y|+|z| = s exactly.
 * That sum minus s is the SDF — no square roots needed.
 * The 1/sqrt(3) factor normalizes the gradient to unit length,
 * so the distance is metrically correct (not just a shape indicator).
 * The flat faces and sharp edges emerge naturally from the L1 norm.
 *
 * @param x - Sample point X
 * @param y - Sample point Y
 * @param z - Sample point Z
 * @param s - Size (distance from center to each tip)
 * @returns Signed distance to the octahedron surface
 *
 * @example
 * // A crystal shard, tip at y=4
 * sdOctahedron(x, y - 2, z, 2);
 */
export const sdOctahedron = (x: number, y: number, z: number, s: number): SDF => {
	return (Math.abs(x) + Math.abs(y) + Math.abs(z) - s) * 0.57735;
};

/**
 * Square-base pyramid with base at y=0 and tip at y=h.
 * Base spans -1..+1 in X and Z — scale via {@link sdScale} to resize.
 *
 * Why this formula:
 * Like a cone but with square cross-section. We fold to the positive
 * quadrant then measure distance to the slanted planar face.
 * The fold + project + combine pattern matches the box formula but
 * applied to a diagonal face rather than an axis-aligned one.
 *
 * @param x - Sample point X
 * @param y - Sample point Y
 * @param z - Sample point Z
 * @param h - Height (tip at y=h, base at y=0 spanning ±1 in X/Z)
 * @returns Signed distance to the pyramid surface
 *
 * @example
 * // A rooftop pyramid, base 6×6, height 4, sitting at y=10
 * sdScale((x, y, z) => sdPyramid(x, y, z, 4/6), x, y - 10, z, 6);
 */
export const sdPyramid = (x: number, y: number, z: number, h: number): SDF => {
	let px = Math.abs(x),
		pz = Math.abs(z);
	if (pz > px) {
		[px, pz] = [pz, px];
	}
	px -= 0.5;
	pz -= 0.5;

	const qx = pz * h - y * 0.5;
	const qy = pz * 0.5 + y * h;
	const qz = px;
	const s = Math.max(-qx, 0);

	const d1 = Math.sqrt(Math.max(qx, 0) ** 2 + qy ** 2 + qz ** 2);
	const d2 = Math.sqrt(s ** 2 + qy ** 2);
	const d3 = Math.sqrt(qz ** 2 + Math.max(-y, 0) ** 2);

	return Math.sqrt(Math.min(d1, d2, d3)) * Math.sign(Math.max(qy, -y));
};

// ─── Combinators ──────────────────────────────────────────────────────────────
//
// Because every SDF returns a consistent float, shapes compose with
// simple arithmetic. No geometry engine. No mesh booleans.
// The entire algebra follows from: negative = inside.

/**
 * Union of two SDFs — the combined volume of both shapes.
 * Result is inside wherever either shape is inside.
 *
 * @example
 * // Tower body + conical spire
 * sdUnion(sdCylinder(x, y-10, z, 2, 10), sdCone(x, y-20, z, 2.5, 8));
 */
export const sdUnion = (a: SDF, b: SDF): SDF => {
	return Math.min(a, b);
};

/**
 * Subtract shape B from shape A — carves B out of A.
 * Result is inside only where A is inside AND B is outside.
 *
 * @example
 * // Wall with a doorway cut out
 * sdSubtract(sdBox(x, y-5, z, 6, 5, 0.5), sdBox(x, y-1.5, z-0.5, 1, 1.5, 1));
 */
export const sdSubtract = (a: SDF, b: SDF): SDF => {
	return Math.max(a, -b);
};

/**
 * Intersection — only where both shapes overlap.
 * Result is inside only where both A and B are inside.
 *
 * @example
 * // Half-column: full cylinder intersected with a box
 * sdIntersect(sdCylinder(x, y-5, z, 2, 5), sdBox(x+2, y-5, z, 2, 5, 2));
 */
export const sdIntersect = (a: SDF, b: SDF): SDF => {
	return Math.max(a, b);
};

/**
 * Smooth union — blends two shapes together, dissolving the seam.
 *
 * Why this formula:
 * Plain min() produces a sharp crease where shapes meet. The quadratic
 * h term detects proximity to the crease and smoothly pulls it inward.
 * k=0 degenerates to sharp union. k=2 gives very soft blending.
 * Larger k = wider blend zone.
 *
 * @param a - First SDF value
 * @param b - Second SDF value
 * @param k - Blend radius. 0 = sharp (same as union), 2+ = very soft.
 * @returns Blended signed distance
 *
 * @example
 * // Tower base merging smoothly into the ground plane
 * sdSmoothUnion(sdCylinder(x, y-5, z, 3, 5), sdBox(x, y+0.5, z, 12, 0.5, 12), 1.5);
 */
export const sdSmoothUnion = (a: SDF, b: SDF, k: number): SDF => {
	const h = Math.max(k - Math.abs(a - b), 0) / k;
	return Math.min(a, b) - h * h * k * 0.25;
};

/**
 * Smooth subtract — carves B out of A with a rounded edge at the cut.
 *
 * @param a - Base shape SDF value
 * @param b - Shape to subtract SDF value
 * @param k - Blend radius for the rounded edge
 * @returns Smoothly subtracted signed distance
 *
 * @example
 * // Arched window with rounded edges
 * sdSmoothSubtract(sdBox(x, y-5, z, 4, 5, 0.5), sdCapsule(x, y, z, -1,0,0, 1,0,0, 1.2), 0.3);
 */
export const sdSmoothSubtract = (a: SDF, b: SDF, k: number): SDF => {
	const h = Math.max(k - Math.abs(a + b), 0) / k;
	return Math.max(a, -b) + h * h * k * 0.25;
};

// ─── Transform helpers ────────────────────────────────────────────────────────
//
// Never bake position into the SDF export consts themselves.
// Instead, transform the sample point before passing it in.
// This keeps every primitive simple, centered, and axis-aligned.
// Moving/scaling is just arithmetic on x, y, z.

/**
 * Translate a sample point before evaluating an SDF.
 * Moves the shape to position (tx, ty, tz) in world space.
 *
 * Why translate the point (not the shape):
 * SDFs describe fields, not geometry. Shifting the sample point in the
 * opposite direction is equivalent to moving the shape — and it keeps
 * every primitive's math centered at origin where it's simplest.
 *
 * @param sdfFn - The SDF export const to evaluate
 * @param x  - Sample point X
 * @param y  - Sample point Y
 * @param z  - Sample point Z
 * @param tx - Translation X
 * @param ty - Translation Y
 * @param tz - Translation Z
 * @returns SDF value at the translated point
 *
 * @example
 * // Place a sphere at (10, 5, -3)
 * sdTranslate(sdSphere, x, y, z, 10, 5, -3, 4);
 */
export const sdTranslate = (
	sdfFn: SDFFn,
	x: number,
	y: number,
	z: number,
	tx: number,
	ty: number,
	tz: number
): SDF => {
	return sdfFn(x - tx, y - ty, z - tz);
};

/**
 * Uniformly scale a shape around the origin.
 * Shrinks/grows the sample space, then corrects the returned distance.
 *
 * Why multiply the result by s:
 * Scaling space by 1/s compresses distances by the same factor.
 * Multiplying the result by s restores metric correctness so the
 * returned value is still a true distance in world units.
 *
 * @param sdfFn - The SDF export const to evaluate
 * @param x - Sample point X
 * @param y - Sample point Y
 * @param z - Sample point Z
 * @param s - Uniform scale factor
 * @returns Scaled signed distance
 *
 * @example
 * // A pyramid with base ±3 in X/Z and height 5
 * sdScale((x, y, z) => sdPyramid(x, y, z, 5/3), x, y, z, 3);
 */
export const sdScale = (sdfFn: SDFFn, x: number, y: number, z: number, s: number): SDF => {
	return sdfFn(x / s, y / s, z / s) * s;
};

/**
 * Mirror the sample point on the X axis before evaluating.
 * Produces two symmetrical copies of the shape for free.
 *
 * Why Math.abs works:
 * Folding x to its absolute value collapses negative-x space onto
 * positive-x space. The SDF sees only one half, but both halves
 * evaluate identically — instant bilateral symmetry at zero cost.
 *
 * @param sdfFn - The SDF export const to evaluate
 * @param x - Sample point X
 * @param y - Sample point Y
 * @param z - Sample point Z
 * @returns SDF value mirrored on X
 *
 * @example
 * // Two buttresses symmetrically on either side of the nave
 * sdMirrorX((x, y, z) => sdCapsule(x, y, z, 5, 0, 0, 4, 8, 0, 0.8), x, y, z);
 */
export const sdMirrorX = (sdfFn: SDFFn, x: number, y: number, z: number): SDF => {
	return sdfFn(Math.abs(x), y, z);
};

/**
 * Repeat the shape infinitely in X and Z with given periods.
 * The SDF is evaluated once in the repeated cell — zero extra cost
 * regardless of how many copies there are.
 *
 * Why round() works:
 * Dividing by the period and rounding maps the sample point to the
 * nearest cell origin. Subtracting that offset folds the point back
 * into the canonical cell. The SDF sees a single centered copy.
 *
 * @param sdfFn - The SDF export const to evaluate in the repeated cell
 * @param x  - Sample point X
 * @param y  - Sample point Y
 * @param z  - Sample point Z
 * @param px - Repeat period on X axis
 * @param pz - Repeat period on Z axis
 * @returns SDF value in the nearest repeated cell
 *
 * @example
 * // Battlements along a wall: box repeated every 2 units in X
 * sdRepeatXZ((x, y, z) => sdBox(x, y-14.5, z, 0.6, 0.5, 0.6), x, y, z, 2, 999);
 *
 * // Fence posts every 3 units
 * sdRepeatXZ((x, y, z) => sdCylinder(x, y-2, z, 0.2, 2), x, y, z, 3, 999);
 */
export const sdRepeatXZ = (
	sdfFn: SDFFn,
	x: number,
	y: number,
	z: number,
	px: number,
	pz: number
): SDF => {
	const rx = x - px * Math.round(x / px);
	const rz = z - pz * Math.round(z / pz);
	return sdfFn(rx, y, rz);
};

// ─── Voxelizer ────────────────────────────────────────────────────────────────

/**
 * Convert any SDF export const into an array of voxels by sweeping a grid
 * and testing every point against the SDF.
 *
 * This is the only export const that touches the grid — everything above is
 * pure math. Separate them so you can swap out rendering without
 * touching the shape logic.
 *
 * @param sdfFn  - The SDF to evaluate at each grid point
 * @param bounds - Axis-aligned region to sweep
 * @param opts   - Resolution, threshold, and tag options
 * @returns Array of placed voxels
 *
 * @example
 * const nave = (x: number, y: number, z: number) =>
 *   sdBox(x, y - 7, z, 4, 7, 10);
 *
 * const voxels = voxelize(nave, {
 *   minX: -10, maxX: 10,
 *   minY:   0, maxY: 20,
 *   minZ: -15, maxZ: 15,
 * }, { tag: PART.NAVE });
 */
export const voxelize = (sdfFn: SDFFn, bounds: Bounds, opts: VoxelizeOptions = {}): Voxel[] => {
	const { resolution = 1, threshold = 0.5, tag = 0 } = opts;
	const voxels: Voxel[] = [];

	for (let x = bounds.minX; x <= bounds.maxX; x += resolution) {
		for (let y = bounds.minY; y <= bounds.maxY; y += resolution) {
			for (let z = bounds.minZ; z <= bounds.maxZ; z += resolution) {
				const d = sdfFn(x, y, z);
				if (d < threshold) {
					voxels.push({
						x,
						y,
						z,
						distance: d,
						shell: d > -resolution, // true = on surface, false = interior
						tag
					});
				}
			}
		}
	}

	return voxels;
};

/**
 * Pack an array of voxels into flat Float32Arrays ready for BabylonJS
 * ThinInstance buffers.
 *
 * Produces two buffers:
 * - `matrices`  — 16 floats per voxel, translation matrix for ThinInstance
 * - `metadata`  — 4 floats per voxel: x, y, z, tag (pass as instanceData)
 *
 * @param voxels - Output of {@link voxelize}, optionally merged from multiple calls
 * @returns Object containing the two typed arrays and voxel count
 *
 * @example
 * const { matrices, metadata, count } = packVoxels(voxels);
 * mesh.thinInstanceSetBuffer('matrix',       matrices, 16, false);
 * mesh.thinInstanceSetBuffer('instanceData', metadata,  4, false);
 * mesh.thinInstanceCount = count;
 */
export const packVoxels = (
	voxels: Voxel[]
): {
	matrices: Float32Array;
	metadata: Float32Array;
	count: number;
} => {
	const count = voxels.length;
	const matrices = new Float32Array(count * 16);
	const metadata = new Float32Array(count * 4);

	voxels.forEach(({ x, y, z, tag }, i) => {
		// Column-major identity matrix with translation
		matrices[i * 16 + 0] = 1;
		matrices[i * 16 + 5] = 1;
		matrices[i * 16 + 10] = 1;
		matrices[i * 16 + 12] = x;
		matrices[i * 16 + 13] = y;
		matrices[i * 16 + 14] = z;
		matrices[i * 16 + 15] = 1;

		metadata[i * 4 + 0] = x;
		metadata[i * 4 + 1] = y;
		metadata[i * 4 + 2] = z;
		metadata[i * 4 + 3] = tag;
	});

	return { matrices, metadata, count };
};
