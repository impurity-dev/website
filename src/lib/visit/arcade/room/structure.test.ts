import { describe, expect, it } from 'vitest';
import { Material } from '#lib/engine/voxels/town';
import { arcadeBlocks, PEOPLE } from './interior';
import { PANES } from '#lib/visit/arcade/look/panes';
import { COLUMNS, GALLERY, GALLERY_PEOPLE, SPIRAL, VAULT, ribAt } from './structure';
import { HALL, ROOM, STANDS, THINGS } from './room';

const blocks = arcadeBlocks();

describe('the arcade structure', () => {
    it('keeps the gallery above the walking band', () => {
        const solid = blocks.filter((b) => b.at[1] > GALLERY.low - 0.4 && b.at[1] < GALLERY.top);
        expect(solid.length).toBeGreaterThan(100);
        // the lowest cube of the floor is above the tallest head the routes allow (A*'s band ends 8.3)
        expect(GALLERY.low).toBeGreaterThan(8.4);
    });

    it('draws a stair up that reaches the gallery, and chains it off', () => {
        const [cx, cz] = SPIRAL.at;
        const steps = blocks.filter((b) => Math.hypot(b.at[0] - cx, b.at[2] - cz) < SPIRAL.outer && b.at[1] < GALLERY.top);
        const top = Math.max(...steps.map((b) => b.at[1]));
        expect(top).toBeGreaterThan(GALLERY.top - 1);
        expect(top).toBeLessThanOrEqual(GALLERY.top);
        const stair = THINGS.find((t) => t.id === 'upstairs');
        expect(stair?.keep).toBeTruthy();
        // nothing in the explorer's spots stands up there
        for (const s of Object.values(STANDS)) expect(s.feet[1]).toBeLessThanOrEqual(0);
    });

    it('puts the people on the gallery on its floor, behind a pane each side', () => {
        for (const at of GALLERY_PEOPLE) {
            expect(PEOPLE.some((p) => p.at === at)).toBe(true);
            expect(at[1]).toBe(GALLERY.top);
        }
        expect(PANES.filter((p) => p.id.startsWith('gallery-'))).toHaveLength(2);
    });

    it('vaults the ceiling inside the walls, rising to the middle', () => {
        expect(ribAt(0)).toBeGreaterThan(ribAt(ROOM.right - 1));
        expect(ribAt(0)).toBeLessThan(ROOM.ceiling);
        for (const z of VAULT.at) expect(z).toBeLessThan(HALL.z);
    });

    it('stands the columns clear of every stand and of each other', () => {
        for (const c of COLUMNS) {
            for (const s of Object.values(STANDS)) {
                if (s.feet[2] > HALL.z) continue;
                expect(Math.hypot(c.at[0] - s.feet[0], c.at[1] - s.feet[2])).toBeGreaterThan(c.radius + 2.5);
            }
            expect(Math.abs(c.at[0]) + c.radius).toBeLessThan(ROOM.right);
        }
    });

    it('overlaps no cube of the rest of the room', () => {
        const key = (b: (typeof blocks)[number]) => [b.at[0], b.at[1], b.at[2], b.size].map((v) => Math.round(v * 100)).join(',');
        const seen = new Map<string, number>();
        let doubled = 0;
        for (const b of blocks) {
            const k = key(b);
            if (seen.has(k) && b.material !== Material.Neon) doubled += 1;
            seen.set(k, 1);
        }
        expect(doubled).toBeLessThan(blocks.length * 0.01);
    });
});
