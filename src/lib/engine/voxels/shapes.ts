import type { Rgb } from '#lib/content/locations';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { ADVANCE, facingBasis, layoutText, LINE_HEIGHT, GLYPH_HEIGHT, textWidth } from './font';
import { Motion, type Voxel } from './block';

export type Random = () => number;

export const add3 = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scale3 = (a: Vec3Tuple, s: number): Vec3Tuple => [a[0] * s, a[1] * s, a[2] * s];
export const sub3 = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const len3 = (a: Vec3Tuple) => Math.hypot(a[0], a[1], a[2]);
export const cross3 = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export const norm3 = (a: Vec3Tuple): Vec3Tuple => {
    const l = len3(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
};
export const lerp3 = (a: Vec3Tuple, b: Vec3Tuple, t: number): Vec3Tuple => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => lerp3(a, b, t);
export const jitter = (random: Random, amount: number): Vec3Tuple => [(random() * 2 - 1) * amount, (random() * 2 - 1) * amount, (random() * 2 - 1) * amount];

/** Unit vector on the XZ plane at `angle` (radians from +X). */
export const radial = (angle: number): Vec3Tuple => [Math.cos(angle), 0, Math.sin(angle)];

/** Triangle wave in [0, 1]: 0 → 1 → 0 over `period`. */
export const pingPong = (t: number, period: number) => {
    const x = (((t / period) % 2) + 2) % 2;
    return x <= 1 ? x : 2 - x;
};

/**
 * Roughen a grid of voxels so it reads as grown rather than placed: every voxel is
 * nudged and resized a little, and some split into a jittered cluster of smaller ones.
 */
export const greeble = (points: readonly Vec3Tuple[], size: number, random: Random, style: (p: Vec3Tuple, i: number) => Omit<Voxel, 'p' | 's'>, splitChance = 0.25): Voxel[] => {
    const out: Voxel[] = [];
    points.forEach((p, i) => {
        const look = style(p, i);
        if (random() < splitChance) {
            const pieces = 2 + Math.floor(random() * 3);
            for (let k = 0; k < pieces; k++) {
                out.push({
                    ...look,
                    p: add3(p, jitter(random, size * 0.3)),
                    s: size * (0.4 + random() * 0.25)
                });
            }
        } else {
            out.push({
                ...look,
                p: add3(p, jitter(random, size * 0.06)),
                s: size * (0.88 + random() * 0.18)
            });
        }
    });
    return out;
};

/** Points along a polyline, `step` apart. */
export const polylinePoints = (path: readonly Vec3Tuple[], step: number): Vec3Tuple[] => {
    const out: Vec3Tuple[] = [];
    for (let i = 1; i < path.length; i++) {
        const n = Math.max(1, Math.ceil(len3(sub3(path[i], path[i - 1])) / step));
        for (let k = i === 1 ? 0 : 1; k <= n; k++) out.push(lerp3(path[i - 1], path[i], k / n));
    }
    if (path.length === 1) out.push(path[0]);
    return out;
};

/** Cubic Bézier sampled into `segments` + 1 points. */
export const bezier = (p0: Vec3Tuple, p1: Vec3Tuple, p2: Vec3Tuple, p3: Vec3Tuple, segments: number): Vec3Tuple[] =>
    Array.from({ length: segments + 1 }, (_, i) => {
        const t = i / segments;
        const u = 1 - t;
        const a = u * u * u;
        const b = 3 * u * u * t;
        const c = 3 * u * t * t;
        const d = t * t * t;
        return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1], a * p0[2] + b * p1[2] + c * p2[2] + d * p3[2]];
    });

/** A hanging cable from `a` to `b` that sags by `sag` at its middle. */
export const catenary = (a: Vec3Tuple, b: Vec3Tuple, sag: number, segments: number): Vec3Tuple[] =>
    Array.from({ length: segments + 1 }, (_, i) => {
        const t = i / segments;
        const p = lerp3(a, b, t);
        p[1] -= sag * 4 * t * (1 - t);
        return p;
    });

/** Largest font pixel (≤ `max`) at which `text` fits in `width`. */
export const fitPixel = (text: string, width: number, max: number) => Math.min(max, width / Math.max(1, text.length * ADVANCE - 1));

export type TextLine = {
    text: string;
    pixel: number;
    color: Rgb;
    /** Emission. */
    e: number;
    /** Extra gap above this line, in world units. */
    gapAbove?: number;
};

export type TextBlockOptions = {
    /** Centre of the block. */
    centre: Vec3Tuple;
    /** The side the text is read from. */
    normal: Vec3Tuple;
    motion?: Pick<Voxel, 'm' | 'p1' | 'p2'>;
};

const lineHeight = (line: TextLine) => line.pixel * GLYPH_HEIGHT;
const lineGap = (line: TextLine) => line.pixel * (LINE_HEIGHT - GLYPH_HEIGHT) + (line.gapAbove ?? 0);

/** Total height of a stack of text lines. */
export const blockHeight = (lines: readonly TextLine[]) => lines.reduce((h, line, i) => h + lineHeight(line) + (i ? lineGap(line) : 0), 0);

/** Widest line of a block, in world units. */
export const blockWidth = (lines: readonly TextLine[]) => Math.max(0, ...lines.map((l) => textWidth(l.text.length, l.pixel)));

/** Voxel text: a centred stack of lines, each with its own size and colour. */
export const textBlock = (lines: readonly TextLine[], options: TextBlockOptions): Voxel[] => {
    const { right, up } = facingBasis(options.normal);
    const voxels: Voxel[] = [];
    let y = blockHeight(lines) / 2;
    lines.forEach((line, i) => {
        if (i) y -= lineGap(line);
        y -= lineHeight(line);
        const origin = add3(options.centre, scale3(up, y));
        for (const p of layoutText([line.text], { origin, right, up, pixel: line.pixel })) {
            voxels.push({
                p,
                s: line.pixel * 0.92,
                c: line.color,
                e: line.e,
                rigid: true,
                ...options.motion
            });
        }
    });
    return voxels;
};

/**
 * A slab behind a text block: a dark voxel panel with a glowing frame, sitting just
 * behind the text plane.
 */
export const panel = (width: number, height: number, options: TextBlockOptions & { cell: number; color: Rgb; frame: Rgb; frameGlow: number }): Voxel[] => {
    const { right, up } = facingBasis(options.normal);
    const back = add3(options.centre, scale3(norm3(options.normal), -options.cell * 1.2));
    const cols = Math.max(1, Math.ceil(width / options.cell));
    const rows = Math.max(1, Math.ceil(height / options.cell));
    const voxels: Voxel[] = [];
    for (let i = 0; i <= cols; i++) {
        for (let j = 0; j <= rows; j++) {
            const x = (i / cols - 0.5) * width;
            const y = (j / rows - 0.5) * height;
            const border = i === 0 || j === 0 || i === cols || j === rows;
            const p = add3(back, add3(scale3(right, x), scale3(up, y)));
            voxels.push({
                p,
                s: options.cell,
                c: border ? options.frame : options.color,
                e: border ? options.frameGlow : 0,
                rigid: true,
                ...options.motion
            });
        }
    }
    return voxels;
};

/** Motes drifting in a cylinder around the origin: falling, rising or orbiting dust. */
export const motes = (
    count: number,
    random: Random,
    opts: {
        minRadius: number;
        maxRadius: number;
        minY: number;
        maxY: number;
        size: [number, number];
        color: () => Rgb;
        e: [number, number];
        motion: Pick<Voxel, 'm' | 'p1' | 'p2'> | (() => Pick<Voxel, 'm' | 'p1' | 'p2'>);
    }
): Voxel[] =>
    Array.from({ length: count }, () => {
        const r = opts.minRadius + random() * (opts.maxRadius - opts.minRadius);
        const p = add3(scale3(radial(random() * Math.PI * 2), r), [0, opts.minY + random() * (opts.maxY - opts.minY), 0]);
        const motion = typeof opts.motion === 'function' ? opts.motion() : opts.motion;
        return {
            p,
            s: opts.size[0] + random() * (opts.size[1] - opts.size[0]),
            c: opts.color(),
            e: opts.e[0] + random() * (opts.e[1] - opts.e[0]),
            ...motion
        };
    });

export { Motion };
