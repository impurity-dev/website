import { describe, expect, it } from 'vitest';
import { WORLD_FRAME } from '#lib/engine/voxels/town';
import { BOARD, boardLines, Board, NAMES } from './scoreboard';
import { Track } from './track';

describe('the scoreboard', () => {
    it('says each kart’s laps, who leads, and the laps the cluster has agreed', () => {
        const t = new Track();
        for (let i = 0; i < 80; i++) t.tick(0.25);
        const lines = boardLines(t.snapshot());
        expect(lines.rows).toHaveLength(NAMES.length);
        expect(lines.committed).toMatch(/^AGREED \d{3}$/);
        expect(lines.rows.find((r) => r.tag === 'LEADER')?.kart).toBe(0);
        expect(lines.rows.every((r) => r.laps >= 2)).toBe(true);
        expect(lines.state).toBe('STEADY');
    });

    it('shows a kart down, one cut off, and what the cluster is doing', () => {
        const t = new Track();
        t.partition();
        t.kill(2);
        const lines = boardLines(t.snapshot());
        expect(lines.state).toBe('PARTITIONED');
        expect(lines.rows[2].tag).toBe('DOWN');
        expect(lines.rows.some((r) => r.tag === 'CUT OFF')).toBe(true);
    });

    it('hangs over the course, facing the deck, the right way round to read', () => {
        const m = new Float32Array(16);
        new Board({ frame: WORLD_FRAME }).writeMatrix(m, 0);
        expect(m[0]).toBeCloseTo(BOARD.width);
        expect(m[5]).toBeCloseTo(BOARD.height);
        // across is the room’s x, out is down the hall
        expect(m[10]).toBeCloseTo(BOARD.thick);
        expect(m[13]).toBeCloseTo(BOARD.at[1]);
    });
});
