import { describe, expect, it } from 'vitest';
import { Alerts, FRITZ } from './visor-alerts';

describe('Alerts', () => {
    it('keeps an alert for its seconds and then lets it go', () => {
        const alerts = new Alerts();
        alerts.raise({ kind: 'warning', at: [1, 2, 3], seconds: 1 });
        alerts.step(0.6);
        expect(alerts.active()).toHaveLength(1);
        alerts.step(0.6);

        expect(alerts.active()).toHaveLength(0);
    });

    it('lasts each kind for a while of its own unless told', () => {
        const alerts = new Alerts();
        alerts.raise({ kind: 'hit' });
        alerts.raise({ kind: 'warning' });
        alerts.step(0.6);

        expect(alerts.active().map((a) => a.kind)).toEqual(['warning']);
    });

    it('rattles the visor while it glitches, fading in and out, and rests when it is over', () => {
        const alerts = new Alerts();
        alerts.raise({ kind: 'glitch', seconds: 2 });
        alerts.step(1);
        const middle = alerts.glitch;
        alerts.step(0.9);
        const end = alerts.glitch;
        alerts.step(0.2);

        expect(middle).toBeGreaterThan(0.9);
        expect(end).toBeLessThan(middle);
        expect(alerts.glitch).toBe(0);
    });

    it('is on the fritz whenever it is locked on the mouth, worse than for anything else it cannot lock, and clear once it lets go', () => {
        const alerts = new Alerts();
        alerts.track([4, 5, 6]);
        const other = alerts.glitch;
        alerts.track([4, 5, 6], undefined, undefined, true);
        expect(alerts.glitch).toBe(FRITZ);
        expect(FRITZ).toBeGreaterThan(other);
        alerts.step(0.3);
        expect(alerts.glitch).toBe(0);
    });

    it('is part wrong while trying to lock on something, and lets go when it is no longer told', () => {
        const alerts = new Alerts();
        alerts.track([4, 5, 6]);
        expect(alerts.tracking).toEqual([4, 5, 6]);
        expect(alerts.glitch).toBeGreaterThan(0.5);
        alerts.step(0.3);

        expect(alerts.tracking).toBeUndefined();
        alerts.track([1, 1, 1]);
        alerts.track(undefined);
        expect(alerts.tracking).toBeUndefined();
    });

    it('locks on a process coming at you without going wrong, and says which it is', () => {
        const alerts = new Alerts();
        alerts.track([4, 5, 6], undefined, 4021);

        expect(alerts.trackedPid).toBe(4021);
        expect(alerts.glitch).toBe(0);
        alerts.track([4, 5, 6]);
        expect(alerts.trackedPid).toBeUndefined();
        expect(alerts.glitch).toBeGreaterThan(0.5);
    });
});
