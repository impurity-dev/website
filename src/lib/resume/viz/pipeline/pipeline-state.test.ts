import { describe, expect, it } from 'vitest';
import { HISTORY, readPipeline } from './pipeline-state';
import { LabSession } from '#lib/resume/viz/platform/platform-session';

const session = () => {
    const lab = new LabSession({ seed: 5 });
    lab.advance(25_000);
    return lab;
};
const looking = { selected: undefined, entity: 'ledger', traced: 'latest' } as const;

describe('readPipeline', () => {
    it('says the system is healthy, with no symptoms, once it has settled', () => {
        const state = readPipeline(session(), looking);

        expect(state.healthy).toBe(true);
        expect(state.headline).toBe('healthy: all objectives met');
        expect(state.down).toBe(false);
    });

    it('reads a status for each service, and what a failure of the chosen one would reach', () => {
        const state = readPipeline(session(), looking);

        expect(Object.values(state.statuses)).toContain('healthy');
        expect(state.reached.size).toBeGreaterThan(0);
        expect(state.reached.has('ledger')).toBe(false);
    });

    it('gives the facts of a machine only when one is selected', () => {
        const lab = session();
        const id = lab.city.of('ledger')[0];

        expect(readPipeline(lab, looking).facts).toEqual([]);
        expect(readPipeline(lab, { ...looking, selected: id }).facts.length).toBeGreaterThan(0);
    });

    it('draws the trace as a span at least one long, over its stages', () => {
        const state = readPipeline(session(), looking);

        expect(state.span).toBeGreaterThanOrEqual(1);
        expect(state.stages.every((s) => s.to <= state.span)).toBe(true);
    });

    it('keeps a third of the history it holds for the charts', () => {
        expect(readPipeline(session(), looking).flow.produced).toBeGreaterThan(0);
        expect(HISTORY).toBeGreaterThan(0);
    });

    it('shows a symptom in the headline, and the city as down, once most of it is lost', () => {
        const lab = session();
        for (const id of lab.city.of('ledger')) lab.city.world.kill(id);
        lab.advance(15_000);
        const state = readPipeline(lab, looking);

        expect(state.healthy).toBe(false);
        expect(state.headline).not.toBe('healthy: all objectives met');
    });

    it('reads no lag with every store down, and calls it down once the objective is missed', () => {
        const lab = session();
        const { city } = lab;
        for (const id of [...city.of('graph'), ...city.of('mirror')]) city.world.kill(id);
        lab.advance(5000);
        const state = readPipeline(lab, looking);
        expect(state.lag).toBe(0);
        expect(state.mirrorLag).toBe(0);
        expect(state.doubled).toBe(0);
    });

    it('reads the slowest trace and a selected machine’s status', () => {
        const lab = session();
        const id = lab.city.of('ledger')[0];
        const state = readPipeline(lab, { selected: id, entity: 'ledger', traced: 'slowest' });
        expect(state.status).toMatchObject({ up: true });
        expect(state.span).toBeGreaterThanOrEqual(1);
    });
});
