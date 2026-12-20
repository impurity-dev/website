/** What stands about the room: the claw machine, the photo booth, the change machine, the prize counter, the high score wall, the staff door. */
import { Blocks, Material } from '#lib/engine/voxels/town';
import { box, FINE, putter } from '#lib/visit/arcade/look/arcade-build';
import { ROOM } from './room';

/** GRAB.EXE: a glass case full of prizes on a lit base, the claw hanging inside. */
export const claw = (blocks: Blocks) => {
    const put = putter(blocks, 0.27, 10);
    const [x0, x1, z0, z1] = [17, 22, 25.5, 30.5];
    box(put, [x0, x1], [0, 3], [z0, z1], Material.Metal);
    box(put, [x0, x1], [2.25, 3], [z0, z1], Material.Neon);
    // the case: glass you see straight through, so only its frame is drawn, edged in light
    for (const x of [x0 + FINE / 2, x1 - FINE / 2]) for (const z of [z0 + FINE / 2, z1 - FINE / 2]) for (let y = 3 + FINE / 2; y < 9; y += FINE) put(x, y, z, Material.Neon);
    box(put, [x0, x1], [9, 10.5], [z0, z1], Material.Neon);
    // prizes heaped in the bottom of the case
    for (let x = x0 + 1; x < x1 - 0.5; x += FINE)
        for (let z = z0 + 1; z < z1 - 0.5; z += FINE)
            if (Math.round(x * 4 + z * 7) % 3 !== 0) put(x, 3.4 + ((Math.round(x * 5 + z) % 3) * FINE) / 2, z, Math.round(x + z) % 2 ? Material.Awning : Material.Warm, FINE);
};

/** The photo booth, its curtain, and the jukebox beside it. */
export const booth = (blocks: Blocks) => {
    const put = putter(blocks, 0.58, 10);
    box(put, [7, 13], [0, 10], [50, 55.5], Material.Concrete, FINE, true);
    box(put, [7.5, 12.5], [9, 10], [49.25, 50], Material.Neon);
    // a stepped, arched crest over it, and a strip of photo frames down its flank
    for (let a = 0; a <= Math.PI; a += 0.25) put(10 + Math.cos(a) * 3.2, 10.2 + Math.sin(a) * 1.6, 52, Material.Neon, FINE / 2);
    for (let x = 8; x < 12.5; x += FINE) put(x, 10.6, 52.2, Material.Metal);
    for (let y = 2; y < 8; y += 1.9) box(put, [13, 13.4], [y, y + 1.3], [51, 52.6], Material.Cool);
    // the curtain, half drawn, and light inside
    for (let x = 7.5; x < 10.5; x += FINE) for (let y = 1; y < 8.5; y += FINE) put(x, y, 49.6, Material.Awning);
    box(put, [10.5, 12.5], [1, 8.5], [50.75, 51.5], Material.Warm);
    // the jukebox: an arch of neon over a lit face
    const juke = putter(blocks, 0.33, 7);
    box(juke, [-0.5, 3.5], [0, 5.25], [53, 55.5], Material.Metal);
    box(juke, [0, 3], [1.5, 4.5], [52.25, 53], Material.Warm);
    for (let a = 0; a <= Math.PI; a += 0.2) juke(1.5 + Math.cos(a) * 2, 5.25 + Math.sin(a) * 1.6, 53.5, Material.Neon);
};

/** The change machine and the bench by the window. */
export const change = (blocks: Blocks) => {
    const put = putter(blocks, 0.75, 7);
    box(put, [-19, -16], [0, 6.75], [0.75, 2.25], Material.Metal);
    box(put, [-18.5, -16.5], [3.75, 5.25], [2.25, 3], Material.Screen);
    box(put, [-18, -17], [1.5, 2.25], [2.25, 3], Material.Neon);
    box(put, [-15, -8], [0, 1.5], [0.75, 2.25], Material.Stone);
    // a hopper over it, ringed in light, and a tray of coins below
    box(put, [-18.5, -16.5], [6.75, 8.25], [1.1, 2.25], Material.Trim);
    for (let t = 0; t < Math.PI * 2; t += Math.PI / 3) put(-17.5 + Math.cos(t) * 0.9, 7.5 + Math.sin(t) * 0.5, 1, Material.Neon, FINE / 2);
    for (let x = -17.9; x < -17; x += FINE / 2) put(x, 1.3, 3.2, Material.Warm, FINE / 2);
};

/** The prize counter along the front, shelves of prizes behind it, a bell. */
export const counter = (blocks: Blocks) => {
    const put = putter(blocks, 0.19, 9);
    box(put, [11, 22.5], [0, 3], [3.75, 5.25], Material.Trim);
    box(put, [11, 22.5], [0.75, 1.5], [5.25, 6], Material.Neon);
    box(put, [11, 22.5], [3, 3.75], [3.75, 5.25], Material.Stone);
    // glass on top of the counter, prizes under it
    box(put, [11, 22.5], [3.75, 5.25], [4.5, 5.25], Material.Glass);
    // shelves on the wall behind
    for (let y = 2; y < 10; y += 2.5) {
        box(put, [11, 22.5], [y, y + FINE], [0, 1.5], Material.Metal);
        for (let x = 11.5; x < 22; x += 1.5) put(x, y + FINE * 1.5, 0.75, Math.round(x + y) % 3 ? Material.Awning : Material.Warm);
    }
    // the rack of power gloves: dark plates, fingers, a lit lens in the palm
    for (const x of [18.4, 19.5, 20.6]) {
        for (const [dx, dy] of [
            [0, 0],
            [0, 1],
            [-1, 1],
            [1, 1],
            [-1, 2],
            [0, 2],
            [1, 2]
        ])
            put(x + (dx * FINE) / 2, 5.4 + (dy * FINE) / 2, 4.9, Material.Metal, FINE / 2);
        put(x, 5.4 + FINE / 2, 5.3, Material.Cool, FINE / 2);
    }
    // a scalloped canopy over the whole counter, high above the eyes, its edge lit
    for (let x = 11; x < 22.5; x += FINE) {
        const dip = Math.round(x / FINE) % 2 ? 0 : FINE;
        put(x, 8.6, 5.6 + dip, Material.Awning, FINE);
        put(x, 8.6, 4.6, Material.Awning, FINE);
        if (!dip) put(x, 8.0, 6.2, Material.Neon, FINE / 2);
    }
    // the bell
    put(13, 4.1, 4.5, Material.Metal, FINE / 2);
    put(13, 4.4, 4.5, Material.Metal, FINE / 2);
};

/** The high score wall on the left, lit from behind. */
export const scores = (blocks: Blocks) => {
    const put = putter(blocks, 0.44, 13);
    const x = ROOM.left + FINE / 2;
    // the wall: a lit frame, a dark glass ground, and ten ranked rows (rank, a name, a score)
    for (let z = 20; z < 34; z += FINE)
        for (let y = 2; y < 12; y += FINE) {
            const edge = z < 20.8 || z > 33.2 || y < 2.8 || y > 11.2;
            put(x, y, z, edge ? Material.Neon : Material.Glass);
        }
    for (let row = 0; row < 10; row++) {
        const y = 10.4 - row * 0.78;
        const rows = putter(blocks, row / 10, 13);
        // the rank
        rows(x + FINE, y, 21.6, Material.Cool);
        // the name: three letters of lit cubes, each a little different
        for (let k = 0; k < 3; k++) if ((row * 3 + k) % 4 !== 3) rows(x + FINE, y, 22.8 + k * 1.1, Material.Neon);
        // the score: a bar that shortens down the board
        for (let z = 27; z < 32.6 - row * 0.45; z += FINE) rows(x + FINE, y, z, row === 0 ? Material.Cool : Material.Neon);
    }
};

/** The back: a staff door with no handle, a corkboard of notices. */
export const back = (blocks: Blocks) => {
    const put = putter(blocks, 0.66, 13);
    box(put, [-18, -14], [0, 8], [55.25, 56], Material.Metal);
    box(put, [-18.75, -13.25], [8, 8.75], [55.25, 56], Material.Trim);
    box(put, [-12, -6], [3, 9], [55.25, 56], Material.Awning);
    for (const [x, y] of [
        [-11, 7.5],
        [-9, 6],
        [-8, 8],
        [-10.5, 4.5],
        [-7.5, 4.8]
    ])
        box(put, [x, x + 1.5], [y, y + 1.5], [54.75, 55.25], Material.Stone);
};
