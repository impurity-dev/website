import { describe, expect, it } from 'vitest';
import { Blocks, Material } from '#lib/engine/voxels/town';
import { approachBlocks, TOWN } from '#lib/visit/street/rail/rail-approach';
import { held, LANDMARKS, landmarks, lifted, MESSAGE, messageBits, overlooks, REGISTERS, taken, type Keep } from './landmarks';
import { FLOOR, RAIL } from '#lib/visit/street/layout';
import { ROADS } from '#lib/visit/street/ways/traffic';

const alone = new Blocks({ origin: [0, FLOOR, 0] });
landmarks(alone);
const out = (s: number) => RAIL.s - s;
const inside = ({ u, d }: Keep) => alone.out.filter((b) => b.at[0] > u[0] && b.at[0] < u[1] && out(b.at[2]) > d[0] && out(b.at[2]) < d[1]);

describe('the pieces of a computer hidden in the town', () => {
    it('each have ground of their own, off the roads, with something on it', () => {
        for (const [name, keep] of Object.entries(LANDMARKS)) {
            expect(inside(keep).length, name).toBeGreaterThan(20);
            for (const road of ROADS.from) expect(keep.d[1] < road - ROADS.lane || keep.d[0] > road + ROADS.lane, name).toBe(true);
            expect(taken(keep.u[0], keep.u[0] + 1, keep.d[0], keep.d[0] + 1)).toBe(true);
        }
    });

    it('are each tipped up toward the line, on a bed rimmed in light', () => {
        for (const [name, keep] of Object.entries(LANDMARKS)) {
            const rim = inside(keep).filter((b) => b.material === Material.Neon);
            const heights = rim.map((b) => b.at[1]);
            expect(rim.length, name).toBeGreaterThan(6);
            expect(Math.max(...heights) - Math.min(...heights), name).toBeGreaterThan(1);
            expect(lifted(keep, keep.d[1]), name).toBeGreaterThan(lifted(keep, keep.d[0]));
        }
    });

    it('have only flat things between them and the train', () => {
        const { u, d } = LANDMARKS.clocktree;
        expect(overlooks(u[0], u[0] + 9, 13)).toBe(true);
        // further back along the line, where the eyes are coming from
        expect(overlooks(u[1] + 20, u[1] + 29, 13)).toBe(true);
        // not behind it, and not past it
        expect(overlooks(u[0], u[0] + 9, d[1] + 20)).toBe(false);
        expect(overlooks(u[1] + 200, u[1] + 209, 13)).toBe(false);
        const tall = approachBlocks().filter((b) => {
            const [x, y, s] = b.at;
            const away = out(s);
            return x > u[0] + 3 && x < u[1] - 3 && away > 18 && away < d[0] - 3 && y > FLOOR + 8;
        });
        expect(tall).toEqual([]);
    });

    it('keep register zero at zero, and no other', () => {
        expect(held(0)).toBe(0);
        for (let n = 1; n < REGISTERS.count; n++) expect(held(n), `x${n}`).toBeGreaterThan(0);
        const { u, d } = LANDMARKS.registers;
        // over its bed
        const first = inside({ u: [u[0], u[0] + 2], d: [d[0], d[0] + 2] }).filter((b) => b.at[1] > FLOOR);
        expect(first.length).toBeGreaterThan(0);
        expect(first.every((b) => b.material === Material.Chip)).toBe(true);
    });

    it('light the five stages of the pipeline each in its own turn', () => {
        const turns = new Set(
            inside(LANDMARKS.pipeline)
                .filter((b) => b.material === Material.Clock)
                .map((b) => b.seed)
        );
        expect(turns.size).toBe(5);
    });

    it('spell in ASCII along the quay', () => {
        const bits = messageBits();
        let said = '';
        for (let i = 0; i < bits.length; i += 8) said += String.fromCharCode(bits.slice(i, i + 8).reduce((code, b) => code * 2 + (b.on ? 1 : 0), 0));
        expect(said).toBe(MESSAGE);
        const lamps = approachBlocks().filter((b) => b.at[1] > FLOOR + 3 && b.at[1] < FLOOR + 7 && b.material === Material.Warm);
        expect(lamps.length).toBeGreaterThan(100);
        expect(TOWN.coast).toBeGreaterThan(LANDMARKS.clocktree.d[1]);
    });
});
