/**
 * A low-poly head and shoulders, drawn as vectors in a 200 × 240 box. Only the left half
 * is written down; the right is its mirror image, so the face is exactly symmetrical.
 */
export type Point = readonly [number, number];

export const CENTRE_X = 100;

/** Named vertices of the left half; those with x = CENTRE_X sit on the midline. */
export const VERTICES = {
    // silhouette of the head, crown to chin
    crown: [100, 24],
    skull: [75, 29],
    brink: [60, 44],
    temple: [53, 68],
    side: [53, 93],
    cheekbone: [57, 116],
    jaw: [68, 137],
    jawline: [83, 152],
    chin: [100, 158],
    // neck, collar and shoulder
    neckTop: [76, 146],
    neckBase: [75, 174],
    trapezius: [57, 184],
    shoulder: [27, 195],
    arm: [13, 212],
    hem: [8, 232],
    hemMid: [100, 232],
    collar: [100, 197],
    chest: [60, 214],
    // face
    hairline: [100, 46],
    forehead: [77, 52],
    browOuter: [64, 78],
    brow: [82, 73],
    glabella: [100, 79],
    eyeOuter: [66, 89],
    eyeTop: [78, 84],
    eyeInner: [90, 90],
    eyeBottom: [78, 94],
    bridge: [100, 91],
    nostril: [91, 114],
    noseTip: [100, 117],
    cheek: [70, 112],
    lipCorner: [84, 130],
    lipTop: [100, 126],
    lipBottom: [100, 136],
    chinPad: [88, 146],
    chinTip: [100, 148]
} as const satisfies Record<string, Point>;

export type Vertex = keyof typeof VERTICES;

/** Polylines of the outline. */
export const OUTLINE: Vertex[][] = [
    ['crown', 'skull', 'brink', 'temple', 'side', 'cheekbone', 'jaw', 'jawline', 'chin'],
    ['neckTop', 'neckBase', 'trapezius', 'shoulder', 'arm', 'hem']
];

/** Triangulation of the face and chest. */
export const MESH: Vertex[][] = [
    // brow and forehead
    ['crown', 'hairline', 'forehead', 'crown'],
    ['skull', 'forehead', 'brink'],
    ['temple', 'forehead', 'browOuter', 'temple'],
    ['forehead', 'brow', 'hairline', 'glabella', 'brow', 'browOuter', 'side'],
    // around the eyes and nose
    ['browOuter', 'eyeOuter', 'side'],
    ['brow', 'eyeTop'],
    ['glabella', 'eyeInner', 'bridge', 'glabella'],
    ['bridge', 'nostril', 'noseTip', 'bridge'],
    ['eyeInner', 'nostril', 'cheek', 'eyeBottom'],
    ['eyeOuter', 'cheek', 'side'],
    // cheeks, mouth and jaw
    ['cheek', 'cheekbone', 'side'],
    ['cheek', 'jaw', 'lipCorner', 'cheek'],
    ['nostril', 'lipCorner', 'lipTop', 'nostril'],
    ['noseTip', 'lipTop'],
    ['lipCorner', 'lipBottom', 'chinTip', 'chinPad', 'lipCorner'],
    ['jaw', 'chinPad', 'jawline'],
    ['chinPad', 'chin', 'chinTip'],
    // chest
    ['neckBase', 'collar', 'chest', 'neckBase'],
    ['trapezius', 'chest', 'shoulder'],
    ['chest', 'arm'],
    ['chest', 'hem'],
    ['collar', 'hemMid', 'chest']
];

export const EAR: Point[] = [
    [53, 86],
    [45, 88],
    [47, 108],
    [56, 115]
];

export const mirror = ([x, y]: Point): Point => [2 * CENTRE_X - x, y];

const path = (points: Point[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('');

/** SVG path data for polylines of the left half and their mirror images. */
export const mirrored = (lines: Point[][]) => lines.map((line) => path(line) + path(line.map(mirror))).join('');

const resolve = (lines: Vertex[][]) => lines.map((line) => line.map((name): Point => VERTICES[name]));

export const OUTLINE_PATH = mirrored([...resolve(OUTLINE), EAR]);
export const MESH_PATH = mirrored(resolve(MESH));

/** One eye as a pointed lens, and its mirror. */
export const EYES_PATH = (() => {
    const { eyeOuter: o, eyeTop: t, eyeInner: i, eyeBottom: b } = VERTICES;
    const lens = ([a, c, d, e]: Point[]) => `M${a}Q${c} ${d}Q${e} ${a}Z`;
    const left: Point[] = [o, [t[0], t[1] - 2], i, [b[0], b[1] + 2]];
    return lens(left) + lens(left.map(mirror));
})();

export const PUPILS: Point[] = [[VERTICES.eyeTop[0], 89], mirror([VERTICES.eyeTop[0], 89])];

/** The closed silhouette, for tinting the figure. */
export const SILHOUETTE_PATH = (() => {
    const left = resolve(OUTLINE);
    const head = left[0];
    const body = left[1];
    const half: Point[] = [...head.slice(0, 7), VERTICES.neckTop, ...body.slice(1)];
    return `${path([...half, ...half.map(mirror).reverse()])}Z`;
})();

/** Every vertex once, both halves: the glowing nodes of the scan. */
export const NODES: Point[] = (Object.values(VERTICES) as Point[]).flatMap((point) => (point[0] === CENTRE_X ? [point] : [point, mirror(point)]));
