import { describe, expect, it } from 'vitest';
import { LESSONS } from '#lib/visit/arcade';
import { partMachines } from './admin-parts';

describe('partMachines', () => {
    it('stands in a machine for each part with no handle, none of them running', () => {
        const mounts = partMachines();

        expect(mounts.length).toBeGreaterThan(5);
        for (const { machine } of mounts) expect((machine as { running?: boolean }).running ?? false).toBe(false);
        expect(mounts.some((m) => m.under === 'app:scan')).toBe(true);
    });

    it('draws a puzzle in each arcade lesson, every step reaching every other and the solved one', () => {
        const mounts = partMachines();
        for (const lesson of LESSONS) {
            const mount = mounts.find((m) => m.under.endsWith(`:${lesson.id}`))!;
            const graph = mount.machine.graph();

            expect(Object.keys(graph)).toEqual([...lesson.steps.map((s) => s.id), 'solved']);
            for (const [id, to] of Object.entries(graph)) expect(to).not.toContain(id);
        }
    });

    it('draws the city chapter’s puzzle under its investigating state, and no stand-in claims it', () => {
        const chapter = partMachines().find((m) => m.under.endsWith('chapter:investigating'))!;

        expect(chapter.standIn).toBeUndefined();
        expect(Object.keys(chapter.machine.graph())).toContain('solved');
    });
});
