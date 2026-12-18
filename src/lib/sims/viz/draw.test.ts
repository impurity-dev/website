import { describe, expect, it } from 'vitest';
import { drawPipeline, drawPlatform } from './draw';
import { LabSession } from './session';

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
});
