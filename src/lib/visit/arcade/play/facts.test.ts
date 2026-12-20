import { describe, expect, it } from 'vitest';
import { RESUME } from '#lib/content/resume';
import { MIGRATING, ON_CALL, RUNBOOK, TICKET_FACTS, ticketLine } from './facts';
import { LESSON_IDS } from '#lib/visit/arcade/cabinets/lessons';

describe('what FOUR NINES leaks of the résumé', () => {
    it('has a fact for every lesson, the distributed-systems expert among them', () => {
        expect(Object.keys(TICKET_FACTS).sort()).toEqual([...LESSON_IDS].sort());
        expect(Object.values(TICKET_FACTS)).toContain(RESUME.profile.focus);
        expect(RESUME.profile.focus).toMatch(/distributed/i);
        expect(ticketLine(2, 'x')).toBe('FOUR NINES · TICKET #2 · x');
    });

    it('pins up notices whose résumé words are the résumé’s', () => {
        const recovery = RESUME.metrics.find((m) => /recovery/i.test(m.label))!;
        expect(ON_CALL).toContain(`${recovery.value} ${recovery.label}`);
        const replay = RESUME.distributed.find((d) => /replay/i.test(d.title))!;
        expect(RUNBOOK).toContain(replay.detail);
        const monolith = RESUME.distributed.find((d) => /monolith/i.test(d.title))!;
        expect(MIGRATING).toContain(monolith.title.toUpperCase());
    });
});
