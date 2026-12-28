import { describe, expect, it } from 'vitest';
import { Cinema, CINEMA_MOVES, type CinemaMove } from './index';

/** Every state the machine passes through playing a move, at 60 fps. */
const played = (move: CinemaMove, seconds: number) => {
    const cinema = new Cinema();
    cinema.play(move, seconds);
    const seen: string[] = [];
    const frames: ReturnType<Cinema['step']>[] = [];
    for (let i = 0; i < Math.ceil(seconds * 60) + 30; i++) {
        const beat = cinema.beat;
        if (seen.at(-1) !== beat) seen.push(beat);
        frames.push(cinema.step(1 / 60));
    }
    return { seen, frames, cinema };
};

describe('a move played as a machine', () => {
    it.each([
        ['slide', ['plant', 'drop', 'skid', 'rise', 'settle']],
        ['vault', ['crouch', 'launch', 'apex', 'land', 'settle']],
        ['duck', ['flinch', 'fold', 'pass', 'rise', 'settle']],
        ['aim', ['brace', 'hold', 'kick', 'stay', 'recoil', 'settle']],
        ['look', ['flinch', 'stare', 'wrench', 'settle']]
    ] as const)('%s goes through its beats in order, then is idle', (move, beats) => {
        const { seen, cinema } = played(move, 1.5);
        expect(seen).toEqual([...beats, 'idle']);
        expect(cinema.move).toBeUndefined();
    });

    it('has the transitions in the machine: each beat may go on to the next or be cut off, and no other', () => {
        const cinema = new Cinema();
        for (const move of CINEMA_MOVES) {
            const graph = (cinema.machine(move) as unknown as { graph: () => Record<string, readonly string[]> }).graph();
            const names = Object.keys(graph);
            expect(graph.idle, move).toHaveLength(1);
            const beats = names.filter((n) => n !== 'idle');
            // every beat but the last goes on to another and may be cut off; the last only ends the move
            expect(
                beats.filter((n) => graph[n].length === 1 && graph[n][0] === 'idle'),
                move
            ).toEqual(['settle']);
            for (const name of beats.filter((n) => n !== 'settle')) expect(graph[name], `${move} ${name}`).toContain('idle');
            // and every beat is reached from one before it
            for (const name of beats) expect(Object.values(graph).flat(), `${move} ${name}`).toContain(name);
        }
    });

    it('takes the seconds it is given, and begins and ends at rest', () => {
        for (const move of CINEMA_MOVES) {
            const { frames } = played(move, 1);
            const last = frames.findLastIndex((f) => f.lift !== 0 || f.pitch !== 0);
            expect(last, move).toBeGreaterThan(40);
            expect(last, move).toBeLessThanOrEqual(62);
            expect(frames[0].lift, move).toBeCloseTo(0, 1);
            expect(frames.at(-1)!.lift).toBe(0);
        }
    });

    it('moves the eyes and both hands together: a slide goes low, a vault rises, a duck folds, none of them ever rolls', () => {
        const slide = played('slide', 1.3).frames;
        expect(Math.min(...slide.map((f) => f.lift))).toBeLessThan(-4);
        expect(slide.every((f) => f.roll === 0)).toBe(true);
        expect(Math.min(...slide.map((f) => f.left.shift[1]))).toBeLessThan(-0.15);
        expect(slide.filter((f) => f.lift !== 0).every((f) => f.hands)).toBe(true);
        const vault = played('vault', 1.3).frames;
        expect(Math.max(...vault.map((f) => f.lift))).toBeGreaterThan(2.5);
        expect(vault.every((f) => f.roll === 0)).toBe(true);
        expect(Math.min(...vault.map((f) => f.pitch))).toBeLessThan(-8);
        expect(Math.max(...vault.map((f) => f.lens))).toBeGreaterThan(0.03);
        const duck = played('duck', 1.3).frames;
        expect(Math.min(...duck.map((f) => f.lift))).toBeLessThan(-3);
        expect(Math.max(...duck.map((f) => f.left.shift[1]))).toBeGreaterThan(0.2);
        expect(duck.every((f) => f.roll === 0)).toBe(true);
    });

    it('a slide is Mirror’s Edge: low and forward, both hands mirrored, the lens opening, never to one side', () => {
        const { frames } = played('slide', 1.3);
        for (const f of frames) {
            expect(f.left.shift[0] + f.right.shift[0]).toBeCloseTo(0, 5);
            expect(f.left.shift[1]).toBeCloseTo(f.right.shift[1], 5);
            expect(f.left.shift[2]).toBeCloseTo(f.right.shift[2], 5);
            expect(f.left.turn[0] + f.right.turn[0]).toBeCloseTo(0, 5);
        }
        expect(Math.max(...frames.map((f) => f.lens))).toBeGreaterThan(0.03);
    });

    it('the jump is straight up: both hands rise together, mirrored, none to one side', () => {
        const { frames } = played('vault', 1.3);
        const high = frames.filter((f) => f.lift > 1.5);
        expect(high.length).toBeGreaterThan(5);
        for (const f of high) expect(f.left.shift[0] + f.right.shift[0]).toBeCloseTo(0, 5);
        expect(frames.every((f) => f.roll === 0)).toBe(true);
    });

    it('is continuous: no jump between one frame and the next', () => {
        for (const move of CINEMA_MOVES) {
            const { frames } = played(move, 1.3);
            frames.slice(1).forEach((f, i) => {
                expect(Math.abs(f.lift - frames[i].lift), move).toBeLessThan(0.5);
                expect(Math.abs(f.pitch - frames[i].pitch), move).toBeLessThan(1.5);
            });
        }
    });

    it('the shot and the look back move the eyes only: the arms keep their own acts', () => {
        const { frames } = played('aim', 3);
        expect(frames.every((f) => !f.hands)).toBe(true);
        expect(played('look', 2).frames.every((f) => !f.hands)).toBe(true);
        expect(Math.max(...frames.map((f) => f.pitch))).toBeGreaterThan(4);
    });

    it('the shot pushes the lens in as it charges, kicks it out as it fires, and rests it after', () => {
        const { frames } = played('aim', 3);
        expect(Math.min(...frames.map((f) => f.lens))).toBeLessThan(-0.03);
        expect(Math.max(...frames.map((f) => f.lens))).toBeGreaterThan(0);
        expect(frames.at(-1)!.lens).toBe(0);
        expect(played('duck', 1.3).frames.every((f) => f.lens === 0)).toBe(true);
    });

    it('starts over when played again, and is cut off by clear', () => {
        const cinema = new Cinema();
        cinema.play('vault', 1);
        cinema.step(0.5);
        cinema.play('duck', 1);
        expect(cinema.beat).toBe('flinch');
        cinema.clear();
        expect(cinema.beat).toBe('idle');
        expect(cinema.step(0.1).lift).toBe(0);
    });
});
