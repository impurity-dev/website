/**
 * The people in the world as pixel art on a 64 × 64 grid: a lit and shaded head, hair, clothes
 * and a quirk each, with the face (eyes, brows, mouth) drawn fresh every frame from how they feel.
 * Pure: `characterFrame` returns a grid; `Avatar.svelte` shows it. Never met: a "?" in their colour.
 */
import type { Speaker } from '#lib/content/speakers';
import { Memo } from '#lib/core/lifecycle/memo';
import { designOf, type Design } from '#lib/kit/face/characters';
import { PixelGrid, H, mix, rgba as c, W } from './pixels';
import { CX, hash, inside, type Pose, EYE_Y, EYES, MOUTH_Y, INK, WHITE, GOLD } from './sprite-kit';
import { creature, stranger } from './sprite-creatures';
export type { Pose } from './sprite-kit';

/** What never moves: body, head, hair, clothes. Built once per character. */
class Bases extends Memo<Speaker, PixelGrid> {
    protected make(who: Speaker) {
        const d = designOf(who);
        const g = d.trait === 'robot' ? robotBase(d) : humanBase(d);
        g.outline(c(INK));
        return g;
    }
}

const bases = new Bases();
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
