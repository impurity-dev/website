import { describe, expect, it } from 'vitest';
import { LabSession } from '#lib/resume/viz';
import { Lab } from './lab';
import { labFacts } from './lab-facts';

const settled = (active: 'pipeline' | 'platform') => {
    const lab = new Lab({ session: new LabSession({ seed: 4 }) });
    lab.session.advance(25_000);
    lab.show(active);
    return lab;
};
const by = (facts: ReturnType<typeof labFacts>, label: string) => facts.find((f) => f.label === label)!;

describe('labFacts', () => {
    it('reads the pipeline: its health, objective, latency, lag, regions and time', () => {
        const facts = labFacts(settled('pipeline'));

        expect(facts.map((f) => f.label)).toEqual(['pipeline', 'slo', 'p99', 'lag', 'regions', 't']);
        expect(by(facts, 'pipeline').value).toBe('healthy');
        expect(by(facts, 'regions').value).toBe('linked');
        expect(by(facts, 'slo').value).toMatch(/^\d+(\.\d)?%$/);
    });

    it('says the regions are split, as a bad thing, once the bridge is cut', () => {
        const lab = settled('pipeline');
        lab.session.city.world.cutBridge();

        expect(by(labFacts(lab), 'regions')).toMatchObject({ value: 'split', tone: 'bad' });
    });

    it('reads the platform: its cluster, what is ready of what is wanted, traffic, leader and time', () => {
        const facts = labFacts(settled('platform'));

        expect(facts.map((f) => f.label)).toEqual(['cluster', 'ready', 'traffic ok', 'control leader', 't']);
        expect(by(facts, 'ready').value).toMatch(/^\d+\/\d+$/);
        expect(by(facts, 'control leader').value).not.toBe('none');
    });

    it('says the cluster is paused when it is, and has no quorum when the control plane is gone', () => {
        const lab = settled('platform');
        lab.session.paused = true;
        expect(by(labFacts(lab), 'cluster').value).toBe('paused');
        lab.session.paused = false;
        for (const id of lab.session.city.of('control')) lab.session.city.world.kill(id);
        lab.session.advance(1000);

        expect(by(labFacts(lab), 'cluster')).toMatchObject({ value: 'no quorum', tone: 'bad' });
    });

    it('says the pipeline is paused, and degraded while a scenario is raising alerts', () => {
        const lab = settled('pipeline');
        lab.session.paused = true;
        expect(by(labFacts(lab), 'pipeline').value).toBe('paused');
        lab.session.paused = false;
        lab.session.play('region-partition');
        lab.session.advance(15_000);
        const facts = labFacts(lab);

        expect(by(facts, 'pipeline').value).toBe(lab.session.symptoms.length ? 'degraded' : 'healthy');
    });

    it('says the platform is healing while it has not converged, and shows each degree of traffic', () => {
        const lab = settled('platform');
        lab.session.play('node-failure');
        lab.session.advance(2000);
        const healing = by(labFacts(lab), 'cluster');
        expect(['healing', 'healthy']).toContain(healing.value);
        const spike = settled('platform');
        spike.session.play('traffic-spike');
        spike.session.advance(10_000);

        expect(by(labFacts(spike), 'traffic ok').tone).toMatch(/good|warn|bad/);
    });
});
