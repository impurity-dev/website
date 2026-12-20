/** The upright cabinets and the pinball tables: their styles, and how each is built. */
import { Blocks, Material, type MaterialId } from '#lib/engine/voxels/town';
import { FINE, putter } from '#lib/visit/arcade/look/arcade-build';

/** How one kind of upright differs from the next: the wings, the art, the marquee, the controls, the crown. */
export type Style = {
    /** Half its width: the screen is the same, the cabinet round it is not. */
    half: number;
    art: 'stripes' | 'checks' | 'glow';
    marquee: 'flat' | 'arch' | 'step';
    controls: 'stick' | 'wheel' | 'ball' | 'guns';
    crown: 'bar' | 'dome' | 'none';
    bezel: MaterialId;
    /** What makes it a machine of its own: a silhouette no other has. */
    shape: 'tower' | 'racer' | 'stack' | 'gunner' | 'pad';
};

export const STYLES: readonly Style[] = [
    {
        half: 1.5,
        art: 'stripes',
        marquee: 'flat',
        controls: 'stick',
        crown: 'none',
        bezel: Material.Trim,
        shape: 'tower'
    },
    {
        half: 1.8,
        art: 'checks',
        marquee: 'arch',
        controls: 'wheel',
        crown: 'bar',
        bezel: Material.Metal,
        shape: 'racer'
    },
    {
        half: 1.5,
        art: 'glow',
        marquee: 'step',
        controls: 'ball',
        crown: 'dome',
        bezel: Material.Trim,
        shape: 'stack'
    },
    {
        half: 1.8,
        art: 'stripes',
        marquee: 'arch',
        controls: 'guns',
        crown: 'dome',
        bezel: Material.Stone,
        shape: 'gunner'
    },
    {
        half: 1.5,
        art: 'checks',
        marquee: 'step',
        controls: 'stick',
        crown: 'bar',
        bezel: Material.Metal,
        shape: 'pad'
    }
];

/** What a cabinet's shape adds to the box (in its own terms: `a` across, `d` back from the face). */
const extras = (place: (a: number, y: number, d: number, m: MaterialId, size?: number) => void, { shape }: Style, half: number) => {
    if (shape === 'tower') {
        // a lit spine and a stepped crest climbing well over the others
        for (let y = 8.6; y < 11; y += FINE) place(0, y, 0.6, Material.Neon, FINE / 2);
        for (let k = 0; k < 3; k++) for (const a of [-1, 1] as const) place(a * (0.9 - k * 0.3), 8.6 + k * FINE, 0.6, Material.Trim, FINE);
        place(0, 11.3, 0.6, Material.Cool, FINE);
    } else if (shape === 'racer') {
        // the hood's flares, a wing on posts over the top, pedals on the floor
        for (const a of [-1, 1] as const) for (let y = 3; y < 5.6; y += FINE) place(a * (half + 0.2), y, -0.4, Material.Metal, FINE);
        for (const a of [-1, 1] as const) for (let y = 8; y < 9.4; y += FINE) place(a * (half - 0.4), y, 2.4, Material.Metal, FINE / 2);
        for (let a = -half; a < half; a += FINE / 2) place(a, 9.5, 2.4, Material.Neon, FINE / 2);
        for (const a of [-0.4, 0.4]) place(a, 0.4, -1.1, Material.Metal, FINE / 2);
    } else if (shape === 'stack') {
        // a speaker each side, ringed in light, and a second small screen over the marquee
        for (const a of [-1, 1] as const) {
            for (let y = 4.4; y < 7.4; y += FINE) for (let d = 0.5; d < 1.7; d += FINE) place(a * (half + 0.4), y, d, Material.Metal, FINE);
            place(a * (half + 0.4), 5.9, 0.2, Material.Neon, FINE / 2);
        }
        for (let a = -0.75; a <= 0.75; a += FINE) for (let y = 8.5; y < 9.8; y += FINE / 2) place(a, y, 0.5, Material.Cool, FINE / 2);
    } else if (shape === 'gunner') {
        // a ring of light round the sight, and a lamp on each shoulder
        for (let t = 0; t < Math.PI * 2; t += Math.PI / 5) place(Math.cos(t) * 1.1, 9.4 + Math.sin(t) * 1.1, 0.4, Material.Neon, FINE / 2);
        for (const a of [-1, 1] as const) place(a * half, 8.4, 0.1, Material.Cool, FINE / 2);
    } else {
        // a dance pad laid out before it, its tiles lit in turn
        for (let a = -1.5; a < 1.5; a += FINE)
            for (let d = -3.5; d < -0.5; d += FINE)
                place(a + FINE / 2, FINE / 2, d + FINE / 2, (Math.round(a / FINE) + Math.round(d / FINE)) % 2 ? Material.Neon : Material.Trim, FINE);
    }
};

/** A cabinet: a tall dark box, art down its sides, a screen, a marquee, controls and a crown, each style its own. */
export const cabinet = (blocks: Blocks, at: [number, number], facing: 'front' | 'left' | 'right', hue: number, dead = false, style: Style = STYLES[0]) => {
    const put = putter(blocks, hue, 10);
    const [cx, cz] = at;
    // in its own terms: `a` across its face, `d` back from it
    const place = (a: number, y: number, d: number, m: MaterialId, size = FINE) => {
        if (facing === 'front') put(cx + a, y, cz + d, m, size);
        else if (facing === 'left') put(cx + d, y, cz - a, m, size);
        else put(cx - d, y, cz + a, m, size);
    };
    const { half } = style;
    for (let a = -half + FINE / 2; a < half; a += FINE)
        for (let y = FINE / 2; y < 8; y += FINE)
            for (let d = FINE / 2; d < 3; d += FINE) {
                const side = Math.abs(a) > 1.1;
                const face = d < FINE;
                const screen = face && y > 3.8 && y < 6.2 && Math.abs(a) < 1.1;
                const lit = marqueeLit(style, a, y);
                const panel = y > 3 && y < 3.8 && d < 2;
                const art =
                    style.art === 'stripes'
                        ? Math.round(y / FINE) % 6 === 0
                            ? Material.Neon
                            : Material.Awning
                        : style.art === 'checks'
                          ? (Math.round(y / FINE) + Math.round(d / FINE)) % 4
                              ? Material.Awning
                              : Material.Neon
                          : Material.Trim;
                if (screen) place(a, y, d + FINE, dead ? Material.Glass : Material.Screen);
                else if (face && y > 6.8 && lit) place(a, y, d, dead ? Material.Trim : Material.Neon);
                else if (panel && face) place(a, y, d - FINE, Material.Stone);
                else if (side && y > 1 && y < 7) place(a, y, d, style.art === 'glow' && d > 0.5 && d < 2.2 ? Material.Trim : art);
                else if (face || side || y > 7.5) place(a, y, d, y > 3.8 && y < 6.2 && face ? style.bezel : Material.Trim);
            }
    if (dead) return;
    extras(place, style, half);
    // the marquee's extra: an arch rising in the middle, steps down each side
    if (style.marquee === 'arch') for (let a = -0.6; a <= 0.6; a += FINE) for (let y = 8; y < 8.9 - Math.abs(a) * 0.9; y += FINE) place(a, y, 0.3, Material.Neon);
    // the controls on the panel
    const buttons = [-0.6, 0, 0.6];
    if (style.controls === 'stick') {
        for (let y = 4; y < 5; y += FINE / 2) place(-0.45, y, 0.9, Material.Metal, FINE / 2);
        place(-0.45, 5.15, 0.9, Material.Neon, FINE);
        for (const a of [0.2, 0.7]) place(a, 3.95, 0.1, Material.Neon, FINE / 2);
    } else if (style.controls === 'wheel') {
        for (let t = 0; t < Math.PI * 2; t += Math.PI / 4) place(Math.cos(t) * 0.75, 4.7 + Math.sin(t) * 0.75, -0.55, Material.Neon, FINE / 2);
        place(0, 4.7, -0.55, Material.Metal, FINE / 2);
    } else if (style.controls === 'ball') {
        place(0, 4.1, 0.6, Material.Neon, FINE * 1.2);
        for (const a of [-0.9, 0.9]) place(a, 3.95, 0.1, Material.Neon, FINE / 2);
    } else {
        // a gun to each hand, on its cord
        for (const a of [-0.85, 0.85]) {
            place(a, 4.2, 0.1, Material.Metal, FINE / 2);
            place(a, 3.9, 0.55, Material.Metal, FINE / 2);
            place(a + Math.sign(a) * 0.3, 3.6, 0.2, Material.Neon, FINE / 2);
        }
    }
    void buttons;
    // the crown: a bar of light across the top, or a dome of it
    if (style.crown === 'bar') for (let a = -half; a < half; a += FINE / 2) place(a, 8.3, 0.3, Material.Cool, FINE / 2);
    else if (style.crown === 'dome')
        for (const [a, y, s] of [
            [0, 8.4, 1.1],
            [0, 9.1, 0.7]
        ] as const)
            place(a, y, 1.3, Material.Cool, s);
};

/** Where a style's marquee is lit: all of it, or only the middle, or a stepped crest. */
const marqueeLit = (style: Style, a: number, y: number) =>
    style.marquee === 'flat' ? true : style.marquee === 'arch' ? Math.abs(a) < 1.1 || y < 7.4 : Math.abs(a) < 0.9 || y < 7.4;

/**
 * A pinball machine, seen from its player's end: legs, a sloped playfield with bumpers and a pair of
 * flippers, a glass top (a pane, laid on by the page: `panes.ts`), and a tall backbox with its
 * own lit screen. Its front is toward `facing`; the back stands against the wall.
 */
export const pinball = (blocks: Blocks, at: [number, number], facing: 'left' | 'right', hue: number, variant = 0) => {
    const put = putter(blocks, hue, 11);
    const [cx, cz] = at;
    // `a` across it, `d` back from the player's end
    const place = (a: number, y: number, d: number, m: MaterialId, size = FINE) => (facing === 'left' ? put(cx + d, y, cz - a, m, size) : put(cx - d, y, cz + a, m, size));
    const { width, length } = PINBALL;
    // the legs, and the apron under the playfield
    for (const a of [-width / 2 + 0.2, width / 2 - 0.2]) for (const d of [0.4, length - 1.2]) for (let y = FINE / 2; y < 2.6; y += FINE) place(a, y, d, Material.Metal);
    for (let a = -width / 2; a < width / 2; a += FINE)
        for (let d = 0; d < length; d += FINE) {
            // the playfield climbs from the player's end to the backbox
            const y = 2.6 + (d / length) * 1.6;
            const edge = Math.abs(a) > width / 2 - FINE || d < FINE;
            place(a + FINE / 2, y, d + FINE / 2, edge && d < FINE ? Material.Neon : Material.Trim);
            if (edge && d > FINE) place(a + FINE / 2, y + FINE, d + FINE / 2, Material.Awning);
        }
    // bumpers, lit, and the pair of flippers near the player
    for (const [a, d] of [
        [-0.6, 3.2],
        [0.5, 3.6],
        [0, 2.5]
    ])
        place(a, 2.6 + (d / length) * 1.6 + 0.6, d, Material.Neon, FINE);
    for (const a of [-0.55, 0.55]) place(a, 3.0, 0.7, Material.Cool, FINE / 2);
    // the backbox: a tall lit head with a screen and a crest of light
    for (let a = -width / 2; a < width / 2; a += FINE)
        for (let y = 4.2; y < 9.6; y += FINE) {
            const screen = y > 5.4 && y < 8.4 && Math.abs(a) < width / 2 - FINE;
            for (let d = length - 1.2; d < length; d += FINE) place(a + FINE / 2, y, d, screen && d < length - 0.5 ? Material.Screen : Material.Trim);
        }
    for (let a = -width / 2; a < width / 2; a += FINE / 2) place(a, 9.8, length - 0.9, Material.Neon, FINE / 2);
    // each table its own: a wire ramp arching over the field, a star on the backbox, or twin spinners
    if (variant === 1) for (let t = 0; t <= Math.PI; t += Math.PI / 8) place(Math.cos(t) * (width / 2 - 0.3), 3.6 + Math.sin(t) * 1.3, 2.3, Material.Neon, FINE / 2);
    else if (variant === 2) {
        for (const [a, y] of [
            [0, 11],
            [-0.7, 10.4],
            [0.7, 10.4],
            [0, 10.4]
        ])
            place(a, y, length - 0.9, Material.Cool, FINE / 2);
    } else for (const a of [-0.8, 0.8]) for (let y = 3.5; y < 4.5; y += FINE / 2) place(a, y, 4.6, Material.Awning, FINE / 2);
};

/** What a pinball machine measures: across, and from the player's end to the backbox. */
export const PINBALL = { width: 2.8, length: 6 } as const;
/** Where the pinball machines stand along the right wall: the player's end toward the room. */
export const PINBALLS: readonly { at: [number, number]; hue: number }[] = [
    { at: [17.4, 12.5], hue: 0.05 },
    { at: [17.4, 16.5], hue: 0.55 },
    { at: [17.4, 20.5], hue: 0.8 }
];
