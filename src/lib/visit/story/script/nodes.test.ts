import { describe, expect, it } from 'vitest';
import { BEATS } from './story-script';
import { FALL_LEGS, LEGS } from '#lib/visit/street';
import { legNode, NODES, nodeAt } from './nodes';

describe('the chase, node by node', () => {
    it('names every beat from leaving FOUR NINES to the portal once, every leg’s run and intersection once, every leg of the fall once', () => {
        const ids = BEATS.map((b) => b.id);
        const span = ids.slice(ids.indexOf('leave'), ids.indexOf('through') + 1);
        const legs = LEGS.map((l) => l.id as string);
        for (const beat of span) {
            const here = NODES.filter((n) => n.beat === beat);
            if (legs.includes(beat)) {
                expect(
                    here.filter((n) => n.kind === 'run'),
                    beat
                ).toHaveLength(1);
                expect(
                    here.filter((n) => n.kind === 'intersection'),
                    beat
                ).toHaveLength(1);
            } else if (beat === 'fall')
                for (const leg of FALL_LEGS)
                    expect(
                        here.filter((n) => n.leg === leg.id),
                        leg.id
                    ).toHaveLength(1);
            else expect(here, beat).toHaveLength(1);
        }
        expect(new Set(NODES.map((n) => n.id)).size).toBe(NODES.length);
        expect(NODES.every((n) => span.includes(n.beat))).toBe(true);
    });

    it('has the names the plans use', () => {
        expect(LEGS.map((l) => legNode(l.id, 'intersection'))).toEqual(['X1-CROSSING', 'X2-STALL', 'X3-SPLIT', 'X4-CLIMB', 'X5-GAP', 'X6-TRAIN', 'X7-STAIRS']);
        expect(LEGS.map((l) => legNode(l.id, 'run'))).toEqual(['RUN-1', 'RUN-2', 'RUN-3', 'RUN-4', 'RUN-5', 'RUN-6', 'RUN-7']);
    });

    it('says where the chase is: a run, then its intersection, then off down a way into the next run', () => {
        expect(nodeAt('chase1', { offered: false, running: false })).toBe('RUN-1');
        expect(nodeAt('chase1', { offered: true, running: false })).toBe('X1-CROSSING');
        expect(nodeAt('chase1', { offered: false, running: true })).toBe('RUN-2');
        expect(nodeAt('chase7', { offered: false, running: true })).toBe('SHUTTER-DOWN');
        expect(nodeAt('seen', { offered: false, running: false })).toBe('SEEN');
        expect(nodeAt('safe', { offered: false, running: false })).toBeUndefined();
    });
});
