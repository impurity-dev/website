import { describe, expect, it } from 'vitest';
import { seededRandom } from '#lib/_test/random';
import { getLocation } from '#lib/content/locations';
import { CONTACT_THEME, signalLayout } from './contact';

describe('the Contact place', () => {
    const layout = signalLayout(seededRandom(1));

    it('takes the colour of its place in the city', () => {
        expect(CONTACT_THEME.accent).toEqual(getLocation('contact')!.accent);
    });

    it('is the directory contact, a beacon for each file standing in a row across the way', () => {
        expect(layout.root).toBe('/home/tyler/contact');
        expect(layout.props.length).toBeGreaterThan(0);
        expect(new Set(layout.props.map((p) => p.at[0])).size).toBe(1);
        expect(new Set(layout.props.map((p) => p.at[2])).size).toBe(layout.props.length);
    });

    it('looks into it from the way in', () => {
        expect(layout.overview.position[0]).toBeLessThan(layout.overview.target[0]);
    });

    it('is the same for the same seed and not for another', () => {
        expect(signalLayout(seededRandom(1)).scenery).toEqual(layout.scenery);
        expect(signalLayout(seededRandom(2)).scenery).not.toEqual(layout.scenery);
    });
});
