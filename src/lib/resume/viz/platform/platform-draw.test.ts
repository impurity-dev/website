import { describe, expect, it } from 'vitest';
import { drawPipeline, drawPlatform } from './platform-draw';
import { LabSession } from './platform-session';

/** A canvas that records what is drawn, so a frame can be checked without a browser. */
const canvas = () => {
    const calls: string[] = [];
    const g = new Proxy(
        {},
        {
            get: (_t, name: string) =>
                name === 'measureText' ? () => ({ width: 10 }) : (...args: unknown[]) => void calls.push(`${name}${typeof args[0] === 'string' ? `:${args[0]}` : ''}`),
            set: () => true
        }
    ) as unknown as CanvasRenderingContext2D;
    return { g, calls };
};

describe('one frame of each view', () => {
    it('draws every machine of the pipeline, and says so when the bridge is cut', () => {
        const session = new LabSession({ seed: 7 });
        session.city.splitRegions(true);
        session.advance(2000);
        const { g, calls } = canvas();
        drawPipeline(g, session, 900, 600, 'log-a');
        expect(calls.filter((c) => c.startsWith('fillText:ledger-')).length).toBeGreaterThan(8);
        expect(calls.some((c) => c.includes('BRIDGE CUT'))).toBe(true);
    });

    it('draws the control plane, the edge and the workers with their instances', () => {
        const session = new LabSession({ seed: 7 });
        const { g, calls } = canvas();
        drawPlatform(g, session, 390, 780, undefined);
        expect(calls.filter((c) => c.startsWith('fillText:')).length).toBeGreaterThan(20);
        expect(calls.filter((c) => c === 'fillRect').length).toBeGreaterThan(9);
    });

    it('draws machines that are down, slow, cordoned or hung, and the traffic that cannot reach them', () => {
        const session = new LabSession({ seed: 7 });
        session.advance(20_000);
        const { world } = session.city;
        const [a, b, c, d] = world.machines;
        world.kill(a);
        world.slow(b, true);
        session.city.cordon(c, true);
        session.city.hang(d);
        session.advance(4000);
        const { g, calls } = canvas();
        drawPlatform(g, session, 900, 600, a);
        drawPipeline(g, session, 390, 780, b);

        expect(calls.some((x) => x.includes('down'))).toBe(true);
    });

    it('draws every failure the lab can play, wide and narrow, with and without a machine picked', () => {
        const frames = [] as number[];
        for (const id of ['node-failure', 'bad-rollout', 'region-partition']) {
            const session = new LabSession({ seed: 3 });
            session.advance(8000);
            session.play(id);
            for (const [width, height, pick] of [
                [900, 600, undefined],
                [390, 780, session.city.world.machines[2]]
            ] as const) {
                session.advance(3000);
                const { g, calls } = canvas();
                drawPlatform(g, session, width, height, pick);
                drawPipeline(g, session, width, height, pick);
                frames.push(calls.length);
            }
        }

        expect(frames.every((n) => n > 50)).toBe(true);
    });

    it('draws a worker by how it is: not ready, draining, cordoned, slow or down, and the instances on it by how they are', () => {
        const session = new LabSession({ seed: 7 });
        session.advance(20_000);
        const { city } = session;
        const workers = [...city.of('consumers'), ...city.of('batch')];
        const [down, drain, cordon, slow, quiet] = workers;
        const named = [...city.fleet!.instances.names()];
        city.hang(named[0]);
        city.world.kill(down);
        city.drain(drain);
        city.cordon(cordon, true);
        city.world.slow(slow, true);
        session.advance(3000);
        const { g, calls } = canvas();
        drawPlatform(g, session, 900, 600, quiet);
        const said = calls.filter((c) => c.startsWith('fillText:')).join('|');
        for (const word of ['down', 'draining', 'cordoned', 'slow']) expect(said).toContain(word);
        expect(said).toMatch(/leader|follower/);
    });

    it('draws machines of a bare, narrow canvas with short names, and the control plane without a leader', () => {
        const session = new LabSession({ seed: 7 });
        for (const id of session.city.of('control')) session.city.world.kill(id);
        session.advance(5000);
        const { g, calls } = canvas();
        drawPlatform(g, session, 120, 200, undefined);
        drawPipeline(g, session, 120, 200, undefined);
        for (const width of [200, 260, 320, 420]) drawPlatform(g, session, width, 500, undefined);
        expect(calls.some((c) => c === 'fillText:down')).toBe(true);
    });

    it('draws the pipeline with its stores down, a dead letter and a cut bridge', () => {
        const session = new LabSession({ seed: 7 });
        session.advance(10_000);
        for (const id of [...session.city.of('graph'), ...session.city.of('search'), ...session.city.of('mirror')]) session.city.world.kill(id);
        session.city.workload.poison = 0.5;
        session.city.splitRegions(true);
        session.advance(6000);
        const { g, calls } = canvas();
        drawPipeline(g, session, 900, 600, session.city.of('graph')[0]);
        expect(calls.some((c) => c.includes('down'))).toBe(true);
    });
});
