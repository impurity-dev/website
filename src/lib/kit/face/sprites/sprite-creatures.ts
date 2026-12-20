import type { Design } from '#lib/kit/face/characters';
import { PixelGrid, H, mix, rgba as c, W } from './pixels';
import { CX, glow, hash, inside, type Pose, BAYER } from './sprite-kit';

/**
 * A caller not yet met: a figure in a hoodie, as Anonymous is drawn, against the dark, lit along
 * one edge in their colour. No face: a question mark burns where it would be, big enough to be
 * the face itself. Embers rise, and now and then the picture tears. Mysterious, not alarming:
 * nobody knows yet whether this is a friend.
 */
export const stranger = (d: Design, clock: number): PixelGrid => {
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
export const creature = (d: Design, p: Pose): PixelGrid => {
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
