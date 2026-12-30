import { describe, expect, it } from 'vitest';
import { Material, WORLD_FRAME } from '#lib/engine/voxels/town';
import { arcadeBlocks, PINBALL, PINBALLS, STYLES } from '#lib/visit/arcade/room/interior';
import { BRIDGE, nearestGround, WIDTH } from '#lib/visit/arcade/cabinets/course';
import { arcadePaneMatrices as paneMatrices } from '#lib/_test/pane-matrices';
import { PANES } from '#lib/visit/arcade/look/panes';
import { HALL, ROOM, STANDS, THINGS } from '#lib/visit/arcade/room/room';
import { neonSigns, SIGNS, signStates } from '#lib/visit/arcade/look/arcade-signs';

describe('what there is to look at', () => {
    it('hangs a sign over each place, in words the room can read, each inside the walls', () => {
        const labels = SIGNS.map((s) => s.text);
        for (const word of ['HIGH SCORES', 'PINBALL', 'PHOTO', 'GO KARTS', 'STAFF ONLY', 'PRIZES']) expect(labels, word).toContain(word);
        expect(new Set(SIGNS.map((s) => s.id)).size).toBe(SIGNS.length);
        for (const s of SIGNS) {
            expect(s.text).toMatch(/^[A-Z. ]+$/);
            expect(s.at[0]).toBeGreaterThan(ROOM.left);
            expect(s.at[0]).toBeLessThan(ROOM.right);
            expect(s.at[1]).toBeLessThan(ROOM.ceiling);
            expect(Math.hypot(...s.toward)).toBeCloseTo(1);
        }
        expect(neonSigns()).toHaveLength(SIGNS.length);
    });

    it('turns each sign to be read from the room: across to the viewer’s right, out away from them', () => {
        for (const [i, state] of signStates(WORLD_FRAME).entries()) {
            const { toward } = SIGNS[i];
            expect(state.out[0]).toBeCloseTo(toward[0]);
            expect(state.out[1]).toBeCloseTo(toward[1]);
            // across is out turned a quarter to the right: the dot of the two is nothing
            expect(state.across[0] * state.out[0] + state.across[1] * state.out[1]).toBeCloseTo(0);
        }
        // walking in (looking in along z), the sign across the room reads left to right along x
        const staff = signStates(WORLD_FRAME).find((s) => s.id === 'staff')!;
        expect(staff.across[0]).toBeCloseTo(1);
        expect(staff.across[1]).toBeCloseTo(0);
    });

    it('puts a pane of glass over every screen, case and playfield, each a real pane', () => {
        const ids = PANES.map((p) => p.id);
        for (const id of ['rail', 'claw', 'scores', 'screen-packet-run', 'screen-deep-stack', 'pinball-0']) expect(ids, id).toContain(id);
        const m = paneMatrices(WORLD_FRAME);
        expect(m).toHaveLength(PANES.length * 16);
        PANES.forEach((p, i) => {
            expect(p.size[0], p.id).toBeGreaterThan(0.5);
            expect(p.size[1], p.id).toBeGreaterThan(0.5);
            expect(m[i * 16 + 15]).toBe(1);
        });
    });

    it('makes the machines differ: five styles of upright, and three pinball tables', () => {
        expect(new Set(STYLES.map((s) => `${s.art}${s.marquee}${s.controls}${s.crown}`)).size).toBe(STYLES.length);
        expect(new Set(STYLES.map((s) => s.controls)).size).toBeGreaterThanOrEqual(4);
        expect(PINBALLS).toHaveLength(3);
        for (const p of PINBALLS) {
            expect(p.at[0] + PINBALL.length).toBeLessThanOrEqual(ROOM.right);
            expect(arcadeBlocks().some((b) => Math.abs(b.at[2] - p.at[1]) < 0.5 && b.at[0] > p.at[0])).toBe(true);
        }
    });

    it('has the pinball spot, with its tables to look at and a way to stand before them', () => {
        expect(THINGS.some((t) => t.spot === 'pinball')).toBe(true);
        expect(STANDS.pinball.feet[0]).toBeLessThan(PINBALLS[0].at[0]);
        expect(STANDS.gokarts.feet[2]).toBeGreaterThan(56);
    });

    it('lights the room with lamps, not cubes: lit cubes are a tenth of it at most', () => {
        const blocks = arcadeBlocks();
        const lit = blocks.filter((b) => b.material === Material.Neon || b.material === Material.Cool);
        expect(lit.length / blocks.length).toBeLessThan(0.1);
    });

    it('lays the road dark and the ground round it pale, and under the bridge there is one road', () => {
        const floor = arcadeBlocks().filter((b) => b.at[2] > HALL.z + 6 && b.at[1] < -HALL.pit - 0.5);
        const road = floor.filter((b) => b.material === Material.Asphalt);
        const pale = floor.filter((b) => b.material === Material.Stone || b.material === Material.Concrete);
        expect(road.length).toBeGreaterThan(1000);
        expect(pale.length).toBeGreaterThan(road.length * 0.5);
        // every cube of road is on the road that lies on the ground, none on the shadow of the bridge's
        for (const b of road) expect(nearestGround(b.at[0], b.at[2]).away).toBeLessThan(WIDTH / 2 + 0.01);
        // and the way over is a road of its own, up on the deck
        const deck = arcadeBlocks().filter((b) => b.material === Material.Asphalt && b.at[1] > -HALL.pit + BRIDGE.height - 1);
        expect(deck.length).toBeGreaterThan(100);
    });

    it('has more on the walls: ribs, banners, posters, boards, a gantry over the line', () => {
        const high = arcadeBlocks().filter((b) => Math.abs(b.at[0]) > ROOM.right - 2 || b.at[2] > ROOM.back - 3);
        expect(high.filter((b) => b.material === Material.Awning).length).toBeGreaterThan(200);
        expect(high.filter((b) => b.material === Material.Paint).length).toBeGreaterThan(100);
    });
});
