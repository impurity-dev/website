import { describe, expect, it } from 'vitest';
import { SCENARIOS } from '#lib/sims/system';
import { MACHINES } from '#lib/sims/topology';
import { pipelineLook, platformLook } from './platform-draw';
import { nodeAt, PIPELINE, PLATFORM, type Layout } from './platform-layout';
import { LabSession } from './platform-session';
import { wireKey } from './wires';
import { describeIntegration, integration } from '#lib/_test/integration';

const inFrame = (layout: Layout) => {
    const boxes = [...layout.places.values()];
    boxes.forEach((a, i) => {
        expect(a.x - a.w).toBeGreaterThanOrEqual(0);
        expect(a.x + a.w).toBeLessThanOrEqual(1);
        expect(a.y - a.h).toBeGreaterThanOrEqual(0);
        expect(a.y + a.h).toBeLessThan(0.99);
        for (const b of boxes.slice(i + 1)) {
            const apart = Math.abs(a.x - b.x) > a.w + b.w || Math.abs(a.y - b.y) > a.h + b.h;
            expect(apart).toBe(true);
        }
    });
};

describe('the pictures', () => {
    it('give every machine of the pipeline a box of its own, inside the frame', () => {
        const wanted = MACHINES.filter((m) => !['ingress', 'registry', 'gateway', 'platform', 'cache', 'control'].includes(m.service)).map((m) => m.id);
        expect([...PIPELINE.places.names()].sort()).toEqual(wanted.sort());
        inFrame(PIPELINE);
    });

    it('give the control plane, the edge and the workers a box each, inside the frame', () => {
        const wanted = MACHINES.filter((m) => ['control', 'ingress', 'consumers', 'batch'].includes(m.service)).map((m) => m.id);
        expect([...PLATFORM.places.names()].sort()).toEqual(wanted.sort());
        inFrame(PLATFORM);
    });

    it('find the box under a point, and nothing in open space', () => {
        const { x, y } = PLATFORM.places.get('batch-b')!;
        expect(nodeAt(PLATFORM, x * 900 + 20, y * 500 - 30, 900, 500)).toBe('batch-b');
        expect(nodeAt(PLATFORM, 2, 2, 900, 500)).toBeUndefined();
    });
});

describeIntegration('traffic', () => {
    const views = [
        ['pipeline', PIPELINE, pipelineLook],
        ['platform', PLATFORM, platformLook]
    ] as const;
    for (const [lab, layout, look] of views)
        integration(`in the ${lab} view only ever travels between machines that have a line drawn between them`, () => {
            const strays = new Set<string>();
            let seen = 0;
            for (const [i, scenario] of SCENARIOS.filter((s) => s.lab === lab).entries()) {
                const session = new LabSession({ seed: i + 1 });
                session.play(scenario.id);
                for (let t = 0; t < 20_000; t += 100) {
                    session.advance(100);
                    for (const f of session.flights) {
                        if (!look(f) || f.from === f.to) continue;
                        if (!layout.places.has(f.from) || !layout.places.has(f.to)) continue;
                        seen++;
                        if (!layout.wires.has(wireKey(f.from, f.to))) strays.add(`${f.from} -> ${f.to}`);
                    }
                }
            }
            expect(seen).toBeGreaterThan(2000);
            expect([...strays]).toEqual([]);
        });
});
