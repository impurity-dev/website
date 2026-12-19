/**
 * The people in the world as pixel art on a 64 × 64 grid: a lit and shaded head, hair, clothes
 * and a quirk each, with the face (eyes, brows, mouth) drawn fresh every frame from how they feel.
 * Pure: `characterFrame` returns a grid; `Avatar.svelte` shows it. Never met: a "?" in their colour.
 */
import type { Speaker } from '#lib/content/speakers';
import { Memo } from '#lib/core/memo';
import { designOf, type Design } from './characters';
import type { Emotion, Look } from './expression';
import type { Gaze } from './gaze';
import { PixelGrid, H, mix, rgba as c, W } from './pixels';

export type Pose = {
    emotion: Emotion;
    look: Look;
    gaze: Gaze;
    clock: number;
    /** 0 to 1: how far something else has hold of them (the picture tears, red flickers). */
    corruption?: number;
    /** 0 to 1: how far they have come apart (the picture falls to pieces, then a flat line). */
    dying?: number;
};

const CX = W / 2;
const EYE_Y = 29;
const EYES = [CX - 5, CX + 5] as const;
const MOUTH_Y = 38;
const INK = '#07060c';
const WHITE = '#f3f1ee';
const GOLD = '#d9b45a';

/** A stateless sine hash of one number, not a seeded sequence: `rng` cannot stand in for it. */
const hash = (n: number) => Math.abs(Math.sin(n * 127.1) * 43758.5453) % 1;
const inside = (cx: number, cy: number, rx: number, ry: number, x: number, y: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

/** What never moves: body, head, hair, clothes. Built once per character. */
const bases = new Memo<Speaker, PixelGrid>({
    make: (who) => {
        const d = designOf(who);
        const g = d.trait === 'robot' ? robotBase(d) : humanBase(d);
        g.outline(c(INK));
        return g;
    }
});
const base = (who: Speaker): PixelGrid => bases.get(who);

const humanBase = (d: Design): PixelGrid => {
    const g = new PixelGrid();
    const skin = c(d.skin);
    const shade = c(d.shade);
    const cloth = c(d.cloth);
    const dark = c(mix(d.cloth, '#000000', 0.4));
    const accent = c(d.accent);

    if (d.trait === 'hood') {
        g.ellipse(CX, 31, 19, 24, cloth);
        for (let y = 7; y < 38; y++) for (let x = 0; x < W; x++) if (inside(CX, 31, 19, 24, x, y) && !inside(CX, 31, 18, 23, x, y)) g.set(x, y, accent);
    }
    g.poly(
        [
            [CX - 30, 64],
            [CX - 28, 55],
            [CX - 20, 50],
            [CX + 20, 50],
            [CX + 28, 55],
            [CX + 30, 64]
        ],
        cloth
    );
    g.poly(
        [
            [CX + 2, 50],
            [CX + 20, 50],
            [CX + 28, 55],
            [CX + 30, 64],
            [CX + 2, 64]
        ],
        dark
    );
    g.rect(CX - 3, 42, 7, 9, shade);
    g.rect(CX - 12, 29, 2, 5, shade);
    g.rect(CX + 11, 29, 2, 5, shade);
    // the head: lit from the left, the right in shade with a dithered edge between
    g.ellipse(CX, 30, 11, 14, (x, y) => {
        const dx = x - CX;
        return dx >= 4 || (dx === 3 && (x + y) % 2 === 0) ? shade : skin;
    });
    g.set(CX - 7, 33, c(mix(d.skin, '#ffffff', 0.3)));
    g.set(CX - 6, 33, c(mix(d.skin, '#ffffff', 0.3)));
    for (const [x, y] of [
        [CX, 32],
        [CX, 33],
        [CX - 1, 34],
        [CX, 34]
    ])
        g.set(x, y, shade);

    if (d.trait === 'hood') {
        g.poly(
            [
                [CX - 11, 25],
                [CX - 10, 19],
                [CX - 5, 16],
                [CX + 5, 16],
                [CX + 10, 19],
                [CX + 11, 25],
                [CX + 7, 22],
                [CX + 1, 21],
                [CX - 6, 23]
            ],
            c(d.hair)
        );
        g.line(CX - 3, 17, CX + 8, 21, c(d.streak));
        g.line(CX - 3, 18, CX + 7, 22, c(d.streak));
        g.line(CX - 5, 50, CX, 55, accent);
        g.line(CX, 55, CX + 5, 50, accent);
    } else if (d.trait === 'headphones') {
        g.poly(
            [
                [CX - 11, 26],
                [CX - 10, 19],
                [CX - 5, 16],
                [CX + 5, 16],
                [CX + 10, 19],
                [CX + 11, 26],
                [CX + 8, 22],
                [CX, 21],
                [CX - 8, 22]
            ],
            c(d.hair)
        );
        for (let t = Math.PI; t <= 2 * Math.PI; t += 0.02) {
            const x = CX + 15 * Math.cos(t);
            const y = 30 + 19 * Math.sin(t);
            g.set(x, y, c(d.streak));
            g.set(x, y + 1, c(d.streak));
        }
        for (const x of [CX - 15, CX + 11]) {
            g.rect(x, 27, 4, 10, c(d.streak));
            g.rect(x + 1, 29, 2, 6, accent);
        }
        // stubble along the jaw
        const stubble = c(mix(d.skin, '#000000', 0.35));
        for (let y = 39; y <= 43; y++)
            for (let x = CX - 10; x <= CX + 10; x++) if (Math.abs(x - CX) >= 5 && (x + y) % 3 === 0 && inside(CX, 30, 11, 14, x, y)) g.set(x, y, stubble);
        g.line(CX - 5, 50, CX, 55, accent);
        g.line(CX, 55, CX + 5, 50, accent);
    } else if (d.trait === 'conductor') {
        // short hair under the cap, a high uniform collar, brass buttons down the front
        g.poly(
            [
                [CX - 11, 27],
                [CX - 11, 21],
                [CX + 11, 21],
                [CX + 11, 27],
                [CX + 8, 24],
                [CX - 8, 24]
            ],
            c(d.hair)
        );
        g.rect(CX - 6, 47, 13, 4, cloth);
        g.rect(CX - 6, 47, 13, 1, c(d.streak));
        for (const y of [54, 58, 62]) g.set(CX, y, c(d.streak));
        g.line(CX - 20, 52, CX - 26, 58, c(d.streak));
    } else {
        // slicked hair under the hat, a white shirt, lapels and a bow tie
        g.poly(
            [
                [CX - 11, 27],
                [CX - 11, 19],
                [CX - 5, 17],
                [CX + 5, 17],
                [CX + 11, 19],
                [CX + 11, 27],
                [CX + 8, 23],
                [CX, 21],
                [CX - 8, 23]
            ],
            c(d.hair)
        );
        g.line(CX - 4, 18, CX - 6, 22, shade);
        g.poly(
            [
                [CX - 6, 50],
                [CX, 61],
                [CX + 6, 50]
            ],
            c('#e9eef0')
        );
        g.line(CX - 9, 51, CX - 2, 63, c(INK));
        g.line(CX + 9, 51, CX + 2, 63, c(INK));
        const tie = c(d.streak);
        g.poly(
            [
                [CX - 9, 48],
                [CX, 51],
                [CX, 54],
                [CX - 9, 56]
            ],
            tie
        );
        g.poly(
            [
                [CX + 9, 48],
                [CX, 51],
                [CX, 54],
                [CX + 9, 56]
            ],
            tie
        );
        g.rect(CX - 1, 50, 3, 5, c(mix(d.streak, '#000000', 0.35)));
    }
    return g;
};

const robotBase = (d: Design): PixelGrid => {
    const g = new PixelGrid();
    const skin = c(d.skin);
    const shade = c(d.shade);
    g.poly(
        [
            [CX - 30, 64],
            [CX - 28, 55],
            [CX - 20, 50],
            [CX + 20, 50],
            [CX + 28, 55],
            [CX + 30, 64]
        ],
        c(d.cloth)
    );
    g.rect(CX - 3, 44, 7, 7, shade);
    g.poly(
        [
            [CX - 14, 16],
            [CX - 12, 14],
            [CX + 12, 14],
            [CX + 14, 16],
            [CX + 14, 44],
            [CX + 12, 46],
            [CX - 12, 46],
            [CX - 14, 44]
        ],
        skin
    );
    g.rect(CX + 11, 16, 3, 28, shade);
    g.rect(CX - 11, 18, 22, 20, c('#05090a'));
    g.line(CX, 7, CX, 14, shade);
    g.set(CX - 12, 44, c(d.streak));
    g.set(CX + 12, 44, c(d.accent));
    return g;
};

/** Eyes, brows, mouth and the rest of what the face does: drawn over the base each frame. */
const face = (g: PixelGrid, d: Design, p: Pose) => {
    const { look, gaze, clock, emotion } = p;
    const lid = Math.max(0.06, look.lids * gaze.blink);
    const ink = c(INK);

    if (d.trait === 'robot') {
        const wash = Math.floor((clock * 8) % 20);
        g.rect(CX - 11, 18 + wash, 22, 1, c(mix('#05090a', d.accent, 0.14)));
        const h = Math.max(1, Math.round(4 * lid));
        for (const ex of [CX - 6, CX + 6]) {
            g.rect(ex - 2 + Math.round(gaze.x * 2), 27 - Math.floor(h / 2), 4, h, c(d.eye));
            const inner = ex < CX ? 1 : -1;
            const lift = Math.round(look.tilt / 8);
            g.line(ex - 2, 23 - Math.round(look.lift / 3) + inner * lift, ex + 2, 23 - Math.round(look.lift / 3) - inner * lift, c(d.eye));
        }
        const grille = c(mix(d.skin, '#ffffff', 0.4));
        for (let i = 0; i < 5; i++) {
            const bar = 1 + Math.round(gaze.mouth * 4 * (0.5 + 0.5 * Math.abs(Math.sin(clock * 14 + i * 1.7))));
            g.rect(CX - 6 + i * 3, 42 - Math.floor(bar / 2), 2, bar, grille);
        }
        return;
    }

    // eyes
    const rows = lid >= 1.05 ? 4 : lid >= 0.8 ? 3 : lid >= 0.5 ? 2 : 1;
    EYES.forEach((ex) => {
        if (rows === 1) return g.rect(ex - 2, EYE_Y + 2, 5, 1, ink);
        const y0 = EYE_Y - 1 + (4 - rows);
        g.rect(ex - 2, y0, 5, rows, c(WHITE));
        g.rect(ex - 2, y0 - 1, 5, 1, ink);
        const ih = Math.min(rows, 3);
        const ix = ex - 1 + Math.max(-1, Math.min(1, Math.round(gaze.x * 1.5)));
        const iy = y0 + (rows - ih);
        g.rect(ix, iy, 3, ih, c(emotion === 'glitch' ? '#ff2a3c' : d.eye));
        if (look.pupil > 0) {
            const wide = look.pupil >= 4 ? 2 : 1;
            const ph = ih >= 2 ? wide : 1;
            g.rect(ix + 1, iy + Math.floor((ih - ph) / 2), wide, ph, ink);
        }
        if (ih >= 3 && emotion !== 'glitch') g.set(ix, iy, c(WHITE));
    });

    // brows: the inner end down for anger, up for worry
    const by = 25 + Math.round(look.lift / 3);
    const off = Math.round(look.tilt / 8);
    const brow = c(d.trait === 'butler' ? mix(d.hair, '#000000', 0.15) : d.hair);
    const thick = emotion === 'angry' || emotion === 'determined';
    const odd = emotion === 'curious' ? -2 : 0;
    for (const [outer, inner, extra] of [
        [CX - 10, CX - 3, odd],
        [CX + 10, CX + 3, 0]
    ] as const) {
        g.line(outer, by - off + extra, inner, by + off + extra, brow);
        if (thick) g.line(outer, by - off + extra + 1, inner, by + off + extra + 1, brow);
    }

    // mouth
    const lip = c(mix(d.skin, '#7a2a2a', 0.65));
    if (gaze.mouth > 0.15) {
        const h = 1 + Math.round(gaze.mouth * 3);
        g.rect(CX - 3, MOUTH_Y, 7, 1, lip);
        g.rect(CX - 2, MOUTH_Y + 1, 5, h, c('#2a0c12'));
        if (h >= 3) g.rect(CX - 2, MOUTH_Y + 1, 5, 1, c(WHITE));
        if (h >= 4) g.rect(CX - 1, MOUTH_Y + h, 3, 1, c('#b8424e'));
    } else {
        g.rect(CX - 2, MOUTH_Y + 1, 5, 1, lip);
        const lift = look.smile > 0.3 ? -1 : look.smile < -0.3 ? 1 : 0;
        g.set(CX - 3, MOUTH_Y + 1 + lift, lip);
        g.set(CX + 3, MOUTH_Y + 1 + lift, lip);
        if (look.smile > 0.6) {
            g.set(CX - 4, MOUTH_Y + lift, lip);
            g.set(CX + 4, MOUTH_Y + lift, lip);
        }
    }

    if (emotion === 'relieved' || emotion === 'angry') {
        const tint = c(emotion === 'angry' ? '#d8353a' : '#ff8fa3');
        g.rect(CX - 10, 34, 3, 1, tint);
        g.rect(CX + 8, 34, 3, 1, tint);
    }
    if (emotion === 'afraid') {
        const drop = c('#8fdcff');
        const y = 20 + Math.floor((clock * 6) % 10);
        g.rect(CX + 12, y, 2, 3, drop);
    }
};

/** What goes over the face: glasses, visor, moustache, monocle, hat, lights. */
const front = (d: Design, who: Speaker, p: Pose): PixelGrid => {
    const g = new PixelGrid();
    const accent = c(d.accent);
    const { clock, gaze } = p;
    if (d.trait === 'hood') {
        // a visor over the right eye with a glint that sweeps across now and then
        const x0 = CX + 1;
        g.rect(x0, 26, 11, 1, accent);
        g.rect(x0, 32, 11, 1, accent);
        g.rect(x0, 27, 1, 5, accent);
        g.rect(x0 + 10, 27, 1, 5, accent);
        g.line(x0 + 10, 29, x0 + 12, 28, accent);
        const sweep = (clock * 0.8) % 3;
        if (sweep < 0.5) g.rect(x0 + 1 + Math.floor((sweep / 0.5) * 8), 27, 1, 5, c('#fff1c9'));
    } else if (d.trait === 'headphones') {
        for (const ex of EYES) {
            g.rect(ex - 4, 26, 9, 1, accent);
            g.rect(ex - 4, 32, 9, 1, accent);
            g.rect(ex - 4, 27, 1, 5, accent);
            g.rect(ex + 4, 27, 1, 5, accent);
        }
        g.set(CX, 28, accent);
        if (Math.sin(clock * 3) > 0) g.set(CX + 13, 28, c('#ffffff'));
    } else if (d.trait === 'butler') {
        const lift = gaze.mouth > 0.5 ? 1 : 0;
        const hair = c(d.hair);
        g.rect(CX - 6, 35 + lift, 13, 1, hair);
        g.rect(CX - 5, 34 + lift, 4, 1, hair);
        g.rect(CX + 2, 34 + lift, 4, 1, hair);
        g.rect(CX - 7, 36 + lift, 2, 1, hair);
        g.rect(CX + 6, 36 + lift, 2, 1, hair);
        // the monocle and its chain
        const ring = c(who === 'overrun' ? '#ff2a3c' : GOLD);
        const x0 = CX + 1;
        g.rect(x0, 26, 9, 1, ring);
        g.rect(x0, 32, 9, 1, ring);
        g.rect(x0, 27, 1, 5, ring);
        g.rect(x0 + 8, 27, 1, 5, ring);
        g.line(x0 + 8, 31, x0 + 10, 44, ring);
        if (Math.sin(clock * 1.1) > 0.7) g.set(x0 + 2, 27, c('#ffffff'));
        // the top hat
        const hat = c('#15171c');
        const lit = c('#3a3f47');
        g.rect(CX - 9, 3, 19, 14, hat);
        g.rect(CX + 5, 3, 5, 14, c('#0b0c10'));
        g.rect(CX - 7, 5, 1, 7, lit);
        g.ellipse(CX, 17, 17, 2, hat);
        g.rect(CX - 9, 12, 19, 3, c(d.streak));
        g.rect(CX - 2, 12, 5, 3, c(who === 'overrun' ? '#ff2a3c' : GOLD));
        g.rect(CX - 1, 13, 3, 1, c(INK));
    } else if (d.trait === 'conductor') {
        // the peaked cap: crown, band, a shining peak, and its badge a ring round a dot, lit
        const cap = c(d.cloth);
        g.ellipse(CX, 16, 13, 6, cap);
        g.rect(CX - 12, 16, 25, 5, cap);
        g.rect(CX - 12, 19, 25, 2, c(d.streak));
        g.poly(
            [
                [CX - 13, 21],
                [CX + 13, 21],
                [CX + 10, 24],
                [CX - 10, 24]
            ],
            c('#0b0e18')
        );
        g.rect(CX - 8, 21, 5, 1, c('#3a4566'));
        const ring = c(d.accent);
        for (const [x, y] of [
            [CX - 1, 12],
            [CX, 12],
            [CX + 1, 12],
            [CX - 2, 13],
            [CX + 2, 13],
            [CX - 2, 14],
            [CX + 2, 14],
            [CX - 1, 15],
            [CX, 15],
            [CX + 1, 15]
        ])
            g.set(x, y, ring);
        // the dot: steady, but now and then it is not where it was
        const looks = Math.sin(clock * 0.7) > 0.93 ? 1 : 0;
        g.set(CX + looks, 13, ring);
        g.set(CX + looks, 14, ring);
    } else {
        // the robots' bulb on its antenna
        const on = Math.sin(clock * 4) > -0.2;
        g.rect(CX - 1, 4, 3, 3, c(on ? d.accent : mix(d.accent, '#000000', 0.6)));
    }
    g.outline(c(INK));
    return g;
};

const BAYER = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5]
];

/** Soft light round some pixels, in three steps and dithered, over empty and dark pixels. */
const glow = (g: PixelGrid, from: readonly (readonly [number, number])[], tone: string, radius: number) => {
    const steps = [c(mix(tone, '#000000', 0.82)), c(mix(tone, '#000000', 0.6)), c(mix(tone, '#000000', 0.35))];
    for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
            let near = radius;
            for (const [px, py] of from) near = Math.min(near, Math.hypot(px - x, py - y));
            const t = 1 - near / radius;
            if (t <= 0 || t * 16 <= BAYER[y % 4][x % 4]) continue;
            g.set(x, y, steps[Math.min(2, Math.floor(t * 3))]);
        }
};

/**
 * A caller not yet met: a figure in a hoodie, as Anonymous is drawn, against the dark, lit along
 * one edge in their colour. No face: a question mark burns where it would be, big enough to be
 * the face itself. Embers rise, and now and then the picture tears. Mysterious, not alarming:
 * nobody knows yet whether this is a friend.
 */
const stranger = (d: Design, clock: number): PixelGrid => {
    const g = new PixelGrid();
    const tone = d.accent;
    // the fog they stand in, thickening toward the bottom
    for (let y = 46; y < H; y++) for (let x = 0; x < W; x++) if (((y - 46) / 18) * 16 > BAYER[y % 4][x % 4]) g.set(x, y, c(mix(tone, '#000000', 0.78)));
    // the hoodie: a round hood, and shoulders
    const cloak = new PixelGrid();
    const cloth = c('#0a0710');
    cloak.ellipse(CX, 30, 19, 24, cloth);
    cloak.poly(
        [
            [CX - 30, 64],
            [CX - 28, 55],
            [CX - 19, 47],
            [CX + 19, 47],
            [CX + 28, 55],
            [CX + 30, 64]
        ],
        cloth
    );
    // folds, and the drawstrings
    for (const [x0, y0, x1, y1] of [
        [CX - 20, 54, CX - 25, 64],
        [CX + 20, 54, CX + 25, 64],
        [CX - 12, 50, CX - 14, 64],
        [CX + 12, 50, CX + 14, 64]
    ] as const)
        cloak.line(x0, y0, x1, y1, c('#16101f'));
    g.blit(cloak);
    for (let y = 0; y < H; y++)
        for (let x = 1; x < W - 1; x++) {
            if (!cloak.get(x, y)) continue;
            if (!cloak.get(x - 1, y)) g.set(x, y, c(mix(tone, '#000000', 0.35)));
            else if (!cloak.get(x - 2, y) && y % 2 === 0) g.set(x, y, c(mix(tone, '#000000', 0.7)));
            else if (!cloak.get(x + 1, y)) g.set(x, y, c(mix(tone, '#000000', 0.7)));
        }
    for (const dx of [-6, 6]) {
        g.line(CX + dx, 47, CX + dx + Math.sign(dx), 57, c('#2a2038'));
        g.rect(CX + dx + Math.sign(dx) - 1, 57, 2, 2, c(mix(tone, '#000000', 0.45)));
    }
    // the hood's opening, its edge catching the light on the left
    g.ellipse(CX, 31, 11, 15, c('#020106'));
    for (let y = 12; y <= 50; y++)
        for (let x = CX - 13; x <= CX + 13; x++)
            if (inside(CX, 31, 12, 16, x, y) && !inside(CX, 31, 11, 15, x, y)) g.set(x, y, x < CX ? c(mix(tone, '#000000', 0.55)) : c('#1b1426'));
    // the question mark is the face: big, burning, with its glow, and a flicker through it now and then
    const GLYPH = ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'];
    const points: [number, number][] = [];
    GLYPH.forEach((row, j) =>
        [...row].forEach((cell, i) => {
            if (cell === '#') for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) points.push([CX - 7 + i * 3 + dx, 21 + j * 3 + dy]);
        })
    );
    glow(g, points, tone, 10);
    const flicker = Math.sin(clock * 9) > 0.92;
    for (const [x, y] of points) g.set(x, y, c(flicker ? mix(tone, '#000000', 0.5) : mix(tone, '#ffffff', y < 31 ? 0.55 : 0.3)));
    // embers rising out of the dark
    for (let i = 0; i < 7; i++) {
        const rise = (clock * (3 + hash(i) * 3) + hash(i + 9) * 40) % 40;
        const x = CX + (hash(i + 3) * 30 - 15) + Math.sin(clock * 1.4 + i) * 2;
        g.set(x, 58 - rise, c(mix(tone, '#000000', rise > 28 ? 0.7 : hash(i) > 0.5 ? 0.1 : 0.4)));
    }
    // and sometimes the picture tears
    const step = Math.floor(clock * 12);
    if (hash(step * 3.1) > 0.94) g.shiftRows(20, 42, hash(step) > 0.5 ? 2 : -2);
    return g;
};

/**
 * The Watcher: a mass of dark and writhing arms, one great eye that has found you and will not
 * look away, smaller eyes that all turn to you, and a grin of too many teeth that opens as it
 * speaks. It does not feel as the others do: it only looks.
 */
const creature = (d: Design, p: Pose): PixelGrid => {
    const { clock, gaze, look } = p;
    const g = new PixelGrid();
    const red = d.accent;
    // rain, falling past it
    for (let i = 0; i < 14; i++) {
        const x = Math.floor(hash(i) * W);
        const y = (clock * 34 + hash(i + 11) * H) % H;
        g.line(x, y, x - 1, y + 3, c('#3a1a3c'));
    }
    // its arms, writhing out of the bottom and the sides
    for (let i = 0; i < 9; i++) {
        const angle = (10 + i * 20) * (Math.PI / 180);
        const dirX = Math.cos(angle);
        const dirY = Math.sin(angle);
        const length = 22 + (i % 3) * 5;
        for (let t = 0; t <= 1; t += 0.03) {
            const sway = Math.sin(t * 5 + clock * 2.2 + i * 1.3) * 4 * t;
            const x = CX + dirX * (18 + t * length) - dirY * sway;
            const y = 38 + dirY * (14 + t * length) + dirX * sway;
            g.ellipse(x, y, 3.2 * (1 - t) + 0.7, 3.2 * (1 - t) + 0.7, c(t > 0.7 ? '#1c0c26' : '#0f0716'));
        }
    }
    // the body, a little unsteady, its edge eaten with dither
    const breath = Math.sin(clock * 1.5) * 1;
    g.ellipse(CX, 34, 25, 25 + breath, (x, y) => {
        const r = Math.hypot((x - CX) / 25, (y - 34) / (25 + breath));
        return r > 0.88 && (x + y) % 2 === 0 ? c('#1c0c26') : c('#0b0610');
    });
    // the many eyes, all turned to you
    const MANY = [
        [13, 25],
        [51, 25],
        [11, 39],
        [53, 39],
        [24, 13],
        [40, 13]
    ] as const;
    MANY.forEach(([x, y], i) => {
        const open = Math.sin(clock * 1.3 + i * 2.1) > -0.85;
        if (!open) return g.rect(x - 2, y, 5, 1, c('#5a0818'));
        g.ellipse(x, y, 3, 2, c('#dccf9e'));
        g.rect(x - 1 + Math.sign(CX - x), y - 1, 2, 2, c(d.eye));
        g.set(x + Math.sign(CX - x), y, c('#0b0610'));
    });
    // the great eye: its glow, its white with the veins in it, its iris, and the slit
    const EY = 26;
    const open = Math.min(1, look.lids * 1.15) * (gaze.blink < 1 ? 0.12 : 1);
    const ry = Math.max(1, 9.5 * open);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inside(CX, EY, 20, 14, x, y) && !inside(CX, EY, 16, 10.5, x, y) && (x + y) % 2 === 0) g.set(x, y, c('#4a0a1c'));
    g.ellipse(CX, EY, 15, ry, (x, y) => {
        const r = Math.hypot((x - CX) / 15, (y - EY) / ry);
        return c(r > 0.85 ? '#a98a4e' : r > 0.6 ? '#d3bf88' : '#e6d7a8');
    });
    for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + 0.3;
        for (let t = 0.95; t > 0.45; t -= 0.05) {
            const x = CX + Math.cos(a) * 15 * t;
            const y = EY + Math.sin(a) * ry * t;
            if (inside(CX, EY, 15, ry, x, y)) g.set(x, y, c('#b3202f'));
        }
    }
    // it stares at you, and now and then its eye darts and snaps back
    const dart = hash(Math.floor(clock * 2.4)) > 0.82 ? (hash(Math.floor(clock * 2.4) + 5) > 0.5 ? 3 : -3) : 0;
    const ix = CX + dart + Math.round(gaze.x * 1.5);
    const iris = Math.min(7, Math.max(2, Math.round(ry * 0.75)));
    g.ellipse(ix, EY, iris, iris, c('#6a0614'));
    g.ellipse(ix, EY, iris - 1, iris - 1, c(d.eye));
    g.ellipse(ix, EY, Math.max(1, iris - 4), Math.max(1, iris - 4), c('#ff4a3a'));
    const slit = 1 + (gaze.mouth > 0.4 ? 1 : 0);
    g.rect(ix - Math.floor(slit / 2), EY - Math.floor(Math.min(ry - 1, 6)), slit, Math.floor(Math.min(ry - 1, 6)) * 2, c('#05020a'));
    if (ry > 4) g.set(ix - 2, EY - 2, c('#ffffff'));
    // the lid, heavy and jagged
    for (let x = CX - 15; x <= CX + 15; x++) {
        const lift = Math.sqrt(Math.max(0, 1 - ((x - CX) / 15) ** 2)) * ry;
        g.set(x, EY - Math.round(lift) - 1, c('#05020a'));
        g.set(x, EY + Math.round(lift) + 1, c('#05020a'));
        if (x % 3 === 0) g.set(x, EY - Math.round(lift) - 2, c('#05020a'));
    }
    // the grin: too wide, too many teeth, it opens to speak
    const MY = 48;
    const h = 1 + Math.round(gaze.mouth * 8);
    for (let x = CX - 17; x <= CX + 17; x++) {
        const curve = Math.round(((x - CX) / 17) ** 2 * 4);
        const top = MY - curve;
        for (let y = top; y <= top + h + 1; y++) g.set(x, y, c('#3a0510'));
        const i = x - (CX - 17);
        if (i % 3 !== 1) {
            const tooth = c('#e9e2cf');
            const len = 3 + (i % 2 === 0 ? 1 : 0);
            for (let k = 0; k < len; k++) g.set(x, top + 1 + k, tooth);
            for (let k = 0; k < 2 + (i % 2); k++) g.set(x, top + h + 1 - k, tooth);
        }
    }
    g.outline(c('#5a0818'));
    // static, red, now and then
    const step = Math.floor(clock * 12);
    for (let i = 0; i < 6; i++) if (hash(step * 13 + i) > 0.7) g.set(hash(step + i * 5) * W, hash(step * 3 + i) * H, c(red));
    return g;
};

/** One frame of `who`: a square grid. `unknown`: not met yet. */
export const characterFrame = (who: Speaker, pose: Pose, unknown = false): PixelGrid => {
    const d = designOf(who);
    if (unknown) return stranger(d, pose.clock);
    if (d.trait === 'creature') return creature(d, pose);
    const g = base(who).clone();
    face(g, d, pose);
    g.blit(front(d, who, pose));
    // something else has hold: bands of the picture slip sideways, red runs across it
    const torn = pose.emotion === 'glitch' ? 1 : (pose.corruption ?? 0);
    const step = Math.floor(pose.clock * 12);
    if (torn > 0 && hash(step * 1.7) < 0.2 + 0.75 * torn) {
        const bands = 1 + Math.round(torn * 3);
        for (let i = 0; i < bands; i++) {
            const y = Math.floor(hash(step + i * 7) * (H - 8));
            g.shiftRows(y, y + 2 + Math.floor(hash(step * 3 + i) * 5), (hash(step + i) > 0.5 ? 1 : -1) * (2 + i));
        }
        if (hash(step * 5.3) < torn * 0.6) {
            const y = Math.floor(hash(step * 2.9) * H);
            for (let x = 0; x < W; x++) if (g.get(x, y)) g.set(x, y, c('#ff2a3c'));
        }
    }
    const dying = pose.dying ?? 0;
    if (dying > 0) return fallApart(g, dying);
    return g;
};

/** Falling to pieces: pixels drop away and sink, a flash of red, then a flat line. */
const fallApart = (g: PixelGrid, dying: number): PixelGrid => {
    const out = new PixelGrid();
    for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
            const v = g.get(x, y);
            if (!v) continue;
            const h = hash(x * 64 + y + 1);
            if (h < dying) continue;
            const drop = dying > 0.25 ? Math.floor((dying - 0.25) * h * 22) : 0;
            out.set(x, y + drop, dying < 0.2 ? c('#ff2a3c') : v);
        }
    if (dying > 0.8) out.rect(0, 32, W, 1, c('#ff2a3c'));
    return out;
};
