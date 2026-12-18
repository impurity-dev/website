import { describe, expect, it } from 'vitest';
import { fromSite, siteAxis, STREET_SITE } from './index';

/** A point of the street's site in the world: `along` its way, `across` it (to its right). */
const at = (along: number, across: number) => {
    const [ax, az] = siteAxis(STREET_SITE);
    return [STREET_SITE.origin[0] + ax * along - az * across, STREET_SITE.origin[2] + az * along + ax * across] as const;
};

describe('the street’s ground in the one world', () => {
    it('takes its circle, and the corridor its line comes in along from far off', () => {
        const lane = STREET_SITE.corridor!;
        // in its circle
        expect(fromSite(STREET_SITE, ...at(STREET_SITE.clearing.along, 0))).toBeLessThan(0);
        // far out along the line, inside the corridor; off to the side of it, not
        expect(fromSite(STREET_SITE, ...at(lane.along, 1200))).toBeLessThan(0);
        expect(fromSite(STREET_SITE, ...at(lane.along + lane.half - 5, 900))).toBeLessThan(0);
        expect(fromSite(STREET_SITE, ...at(lane.along + lane.half + 200, 1200))).toBeGreaterThan(150);
        // and past its far end, nothing taken
        expect(fromSite(STREET_SITE, ...at(lane.along, lane.to + 300))).toBeGreaterThan(250);
    });
});
