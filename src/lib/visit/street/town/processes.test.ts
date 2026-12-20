import { describe, expect, it } from 'vitest';
import { Crowd } from '#lib/visit/street/folk/crowd';
import { HUSKS, isChaser, Processes } from './processes';

const started = () => {
    const husks = new Processes();
    husks.start();
    return husks;
};
const pass = (husks: Processes, seconds: number) => {
    for (let t = 0; t < seconds; t += 0.1) husks.step(0.1);
};

describe('the turned, as processes', () => {
    it('has a slot for everyone who turns', () => {
        expect(new Crowd().walkers.filter((w) => w.kind === 'person')).toHaveLength(HUSKS.walkers);
    });

    it('starts with a few behind you, and keeps spawning till the pack is whole', () => {
        const husks = started();
        expect(husks.chasing()).toBe(HUSKS.opening);
        pass(husks, HUSKS.every * HUSKS.chasers);
        expect(husks.chasing()).toBe(HUSKS.chasers);
    });

    it('gives each a PID of its own', () => {
        const pids = started()
            .list()
            .map((h) => h.pid);
        expect(new Set(pids).size).toBe(pids.length);
        expect(Math.min(...pids)).toBe(HUSKS.first);
    });

    it('kills one by its PID: it glitches apart, and another comes under a new one', () => {
        const husks = started();
        const { pid, slot } = husks.list()[0];
        expect(husks.kill(pid)).toBe(slot);
        expect(husks.list().find((h) => h.slot === slot)?.state).toBe('dying');
        expect(husks.chasing()).toBe(HUSKS.opening - 1);
        expect(husks.kill(pid)).toBeUndefined();
        pass(husks, HUSKS.dying + 0.2);
        expect(husks.list().some((h) => h.slot === slot)).toBe(false);
        pass(husks, HUSKS.again[1] + HUSKS.forming + 0.2);
        const back = husks.list().find((h) => h.slot === slot)!;
        expect(back.state).toBe('running');
        expect(back.pid).toBeGreaterThan(pid);
    });

    it('kills them all with killall, but not twice running', () => {
        const husks = started();
        const many = husks.list().length;
        expect(husks.killAll()).toHaveLength(many);
        expect(husks.chasing()).toBe(0);
        expect(husks.killAll()).toBeUndefined();
        pass(husks, HUSKS.cooldown + 0.2);
        expect(husks.killAll()!.length).toBeGreaterThan(0);
    });

    it('has none once stopped', () => {
        const husks = started();
        husks.stop();
        expect(husks.active).toBe(false);
        expect(husks.list()).toEqual([]);
        expect(husks.step(1)).toBe(false);
        expect(isChaser(HUSKS.chasers - 1) && !isChaser(HUSKS.chasers)).toBe(true);
    });
});
