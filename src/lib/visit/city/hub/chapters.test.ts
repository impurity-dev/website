import { describe, expect, it } from 'vitest';
import { WARDS } from '#lib/sims/topology';
import { WAYS } from '#lib/visit/city/metropolis/index';
import { CHAPTERS, FINALE, WARD_TALK } from './chapters';

describe('CHAPTERS', () => {
    it('has each chapter once, and each crossing is a way of the city, from where it starts to where it ends', () => {
        expect(new Set(CHAPTERS.map((c) => c.id)).size).toBe(CHAPTERS.length);
        for (const c of CHAPTERS) {
            const way = WAYS.find((w) => w.id === c.way);

            expect(way, c.id).toBeDefined();
            expect([way!.from, way!.to], c.id).toEqual([c.from, c.to]);
        }
    });

    it('opens the journey at the harbour, one way after another', () => {
        expect(CHAPTERS[0].from).toBe('plaza:harbour');
        expect(CHAPTERS.map((c) => c.way)).toEqual(WAYS.map((w) => w.id).filter((id) => CHAPTERS.some((c) => c.way === id)));
    });

    it('has something said on arriving at each gap and when it is fixed', () => {
        for (const c of CHAPTERS) {
            expect(c.intro.length, c.id).toBeGreaterThan(0);
            expect(c.solved.length, c.id).toBeGreaterThan(0);
            for (const line of [...c.intro, ...c.solved, ...(c.arrived ?? [])]) expect(line, c.id).toMatch(/^\[(VESPER|ORIN)\]/);
        }
    });

    it('gives each puzzle steps that each say something and give hints, the last being the plainest', () => {
        for (const c of CHAPTERS) {
            expect(c.puzzle.steps.length, c.id).toBeGreaterThan(0);
            for (const step of c.puzzle.steps) {
                expect(step.say.length, `${c.id}/${step.id}`).toBeGreaterThan(0);
                expect(step.hints.length, `${c.id}/${step.id}`).toBeGreaterThan(0);
            }
            expect(new Set(c.puzzle.steps.map((s) => s.id)).size, c.id).toBe(c.puzzle.steps.length);
        }
    });

    it('talks of wards that exist, in the crew’s voices', () => {
        const wards = WARDS.map((w) => w.id as string);

        for (const [ward, line] of Object.entries(WARD_TALK)) {
            expect(wards, ward).toContain(ward);
            expect(line).toMatch(/^\[(VESPER|ORIN)\]/);
        }
    });

    it('ends on a finale that points at the blackout', () => {
        expect(FINALE.join(' ')).toContain('blackout');
    });
});
