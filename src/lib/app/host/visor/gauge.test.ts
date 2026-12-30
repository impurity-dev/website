import { describe, expect, it } from 'vitest';
import { arcPath, clockOf, signalGauge, timeGauge, TONE, RING } from './gauge';

describe('the cursor rings', () => {
    it('draws a left arc from the bottom-left up to the top-left, and a right one top to bottom', () => {
        const half = Math.sin((RING.span / 2) * (Math.PI / 180)) * RING.radius;
        const left = arcPath(180);
        const right = arcPath(0);
        expect(left.startsWith(`M ${-18} ${Math.round(half * 100) / 100}`)).toBe(true);
        expect(left).toContain(`${-18} ${-Math.round(half * 100) / 100}`);
        expect(right.startsWith(`M 18 ${-Math.round(half * 100) / 100}`)).toBe(true);
    });

    it('colours signal by how much is left, and shows no loss in ghost mode', () => {
        expect(signalGauge(100, 100, false)).toMatchObject({
            fill: 1,
            tone: TONE.fine,
            text: '100'
        });
        expect(signalGauge(50, 100, false).tone).toBe(TONE.warn);
        expect(signalGauge(20, 100, false).tone).toBe(TONE.bad);
        expect(signalGauge(10, 100, true)).toEqual({ fill: 1, tone: TONE.ghost, text: '--' });
        expect(signalGauge(-5, 100, false).fill).toBe(0);
    });

    it('drains an event clock from full to empty and reddens it as it runs out', () => {
        expect(timeGauge(16, 16)).toMatchObject({ fill: 1, tone: TONE.time, text: '16.0' });
        expect(timeGauge(6, 16).tone).toBe(TONE.warn);
        expect(timeGauge(2, 16).tone).toBe(TONE.bad);
        expect(timeGauge(-1, 16)).toMatchObject({ fill: 0, text: '0.0' });
        expect(timeGauge(3, 0)).toMatchObject({ fill: 0, tone: TONE.bad });
    });

    it('prefers a timed challenge to the story, and has none when neither is open', () => {
        const quick = { left: 3, seconds: 4 };
        expect(clockOf(quick, { remaining: 2, limit: 5 })).toEqual({ left: 2, seconds: 5 });
        expect(clockOf(quick, { remaining: 9, limit: Infinity })).toEqual(quick);
        expect(clockOf(undefined, undefined)).toBeUndefined();
    });
});
