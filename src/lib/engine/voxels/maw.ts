/**
 * The Watcher's face, defined once: concentric rings of fangs round a throat, an eye set in the
 * throat as its pupil. The tower draws it on its face (`monolith` shader, which mirrors `MAW`),
 * the street's mouths take its fang profile, and the drones and the HUD eye are small ones. It is
 * drawn rough and hard-edged, not fleshy: the cells of a ring, lit along their edges, a throat
 * with a few thin contours. Pure: numbers and cells in, cells out; it knows no game part.
 *
 * Everything is in a unit-radius frame facing +Z; `mawCells` makes the voxels, and `jaw` and
 * `fangTip` are what the shaders compute the same way.
 */
import { rng } from '#lib/engine/shared/rng';
import type { Vec3Tuple } from '#lib/engine/shared/math';

export enum MawPart {
    Fang = 0,
    /** The ring a fang is rooted in. */
    Lip = 1,
    /** A thin line round the throat. */
    Contour = 2,
    Iris = 3,
    Slit = 4,
    /** A root reaching out of the lip into whatever the face forms from. */
    Root = 5,
    /** A jointed limb a drone keeps folded under its face, out when it hunts. */
    Limb = 6
}

export type MawCell = {
    part: MawPart;
    /** Centre, in radii. */
    p: Vec3Tuple;
    size: number;
    seed: number;
};

/** One ring of teeth: rooted at `out`, reaching toward `in` (radii), this many teeth. */
export type MawRing = { out: number; in: number; teeth: number };

export const MAW = {
    /** Outermost first. Each ring turns the other way and a third of a tooth behind the last. */
    rings: [
        { out: 1, in: 0.72, teeth: 24 },
        { out: 0.72, in: 0.5, teeth: 18 },
        { out: 0.5, in: 0.34, teeth: 14 }
    ] as readonly MawRing[],
    /** The throat's edge, inside the last ring, and the eye in it: iris and slit, in radii. */
    throat: 0.34,
    iris: 0.2,
    slit: 0.03,
    /** How far a fang still reaches in with the jaws wide, and shut: of its full length. */
    wide: 0.35,
    shut: 1,
    /** The thinnest a cell is drawn, and the thickest, in radii: coarse, so the face stays rough. */
    cells: { fine: 0.05, coarse: 0.09 }
} as const;

/** 0 at the base of a tooth, 1 at its tip, `angle` round the ring (radians). */
export const tooth = (ring: MawRing, angle: number, turn = 0) => {
    const k = (angle / (Math.PI * 2) + turn) * ring.teeth;
    return 1 - Math.abs((k - Math.floor(k)) * 2 - 1);
};

/**
 * How shut the jaws are, 0 wide to 1 shut, from the eye's mood: a stare gapes, an open lid
 * lets them part, and the lid closing brings them together.
 */
export const jaw = (lid: number, stare: number) => {
    const open = Math.max(0, Math.min(1, Math.max(stare, lid * 0.5)));
    return 1 - open;
};

/** How far in toward the throat (radii from the middle) one tooth's tip reaches. */
export const fangTip = (ringIndex: number, angle: number, shut: number) => {
    const ring = MAW.rings[ringIndex];
    const reach = MAW.wide + (MAW.shut - MAW.wide) * shut;
    // each ring is a third of a tooth behind the one outside it
    const turn = ringIndex / (ring.teeth * 3);
    return ring.out - (ring.out - ring.in) * tooth(ring, angle, turn) * reach;
};

/** Limbs on a drone, each this many cells long, and how far they pull in when folded (of their reach). */
export const LIMB = { count: 6, length: 9, folded: 0.3 } as const;

/**
 * Where a limb cell at `p` (as `mawCells` lays it, fully out) is with its limbs `unfold`ed
 * (0 folded .. 1 out): drawn in under the rim, behind the face, and the shader does the same.
 */
export const limbPosition = (p: Vec3Tuple, unfold: number): Vec3Tuple => {
    const k = LIMB.folded + (1 - LIMB.folded) * Math.max(0, Math.min(1, unfold));
    return [p[0] * k, p[1] * k, -0.1 + (p[2] + 0.1) * k];
};

const snapTo = (v: number, step: number) => Math.round(v / step) * step;

/**
 * The face as voxels. `rings` and `eye` leave out what a small one cannot hold: a drone draws one
 * ring and the eye. `seed` makes the roots and each cell's own number; the rest is the same every time.
 */
export const mawCells = (
    options: {
        rings?: number;
        eye?: boolean;
        roots?: number;
        limbs?: number;
        seed?: number;
        shut?: number;
    } = {}
): MawCell[] => {
    const { rings = MAW.rings.length, eye = true, roots = 0, limbs = 0, seed = 1, shut = 0.6 } = options;
    const next = rng(seed);
    const out: MawCell[] = [];
    const seen = new Set<string>();
    const add = (part: MawPart, x: number, y: number, z: number, size: number) => {
        const [sx, sy] = [snapTo(x, size), snapTo(y, size)];
        const key = `${part}:${sx},${sy},${z}`;
        if (seen.has(key)) return;
        seen.add(key);
        out.push({ part, p: [sx, sy, z], size, seed: next() });
    };
    const { coarse, fine } = MAW.cells;

    for (let ring = 0; ring < Math.min(rings, MAW.rings.length); ring++) {
        const { out: rim, teeth } = MAW.rings[ring];
        // the lip the teeth are rooted in
        const around = Math.ceil(teeth * 3);
        for (let a = 0; a < around; a++) {
            const angle = (a / around) * Math.PI * 2;
            add(MawPart.Lip, Math.cos(angle) * rim, Math.sin(angle) * rim, 0, coarse);
        }
        // each tooth: a row of cells from the lip in toward its tip
        for (let t = 0; t < teeth; t++) {
            const angle = ((t + 0.5) / teeth) * Math.PI * 2;
            const tip = fangTip(ring, angle, shut);
            const length = rim - tip;
            const n = Math.max(1, Math.round(length / coarse));
            for (let k = 0; k <= n; k++) {
                const r = rim - (length * k) / n;
                add(MawPart.Fang, Math.cos(angle) * r, Math.sin(angle) * r, 0.04 * (k / n), coarse);
            }
        }
    }
    if (eye) {
        // a thin contour round the throat, then the iris as a ring and its slit
        const around = Math.ceil(MAW.throat * 60);
        for (let a = 0; a < around; a++) {
            const angle = (a / around) * Math.PI * 2;
            add(MawPart.Contour, Math.cos(angle) * MAW.throat, Math.sin(angle) * MAW.throat, -0.02, fine);
        }
        const reach = Math.ceil(MAW.iris / fine);
        for (let i = -reach; i <= reach; i++)
            for (let j = -reach; j <= reach; j++) {
                const [x, y] = [i * fine, j * fine];
                const d = Math.hypot(x, y);
                if (d > MAW.iris || d < MAW.iris - fine * 1.2) continue;
                add(MawPart.Iris, x, y, 0.02, fine);
            }
        for (let j = -reach; j <= reach; j++) {
            const y = j * fine;
            if (Math.abs(y) <= MAW.iris * 0.86) add(MawPart.Slit, 0, y, 0.03, MAW.slit * 1.6);
        }
    }
    for (let r = 0; r < roots; r++) {
        let angle = (r / roots) * Math.PI * 2 + next() * 0.3;
        const length = 4 + Math.floor(next() * 6);
        const bend = (next() - 0.5) * 0.12;
        for (let k = 0; k < length; k++) {
            angle += bend;
            const dist = MAW.rings[0].out + 0.06 + k * 0.08;
            const size = coarse * (1 - (k / length) * 0.6);
            add(MawPart.Root, Math.cos(angle) * dist, Math.sin(angle) * dist, -k * 0.03, size);
        }
    }
    // limbs: out from the lip, bending twice at the joints, back behind the face (folded by the shader)
    for (let l = 0; l < limbs; l++) {
        const base = (l / limbs) * Math.PI * 2 + 0.3;
        for (let k = 0; k < LIMB.length; k++) {
            const bend = base + (k > 3 ? 0.35 : k > 1 ? -0.2 : 0);
            const dist = MAW.rings[0].out * 0.8 + k * 0.1;
            add(MawPart.Limb, Math.cos(bend) * dist, Math.sin(bend) * dist, -0.1 - k * 0.025, coarse * (1 - (k / LIMB.length) * 0.5));
        }
    }
    return out;
};
