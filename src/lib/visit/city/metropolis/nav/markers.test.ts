import { describe, expect, it } from 'vitest';
import type { View } from '#lib/engine/scene/framing';
import { BUILDINGS as SECTION_BUILDINGS } from '#lib/sims/topology';
import { createAvatar } from '#lib/visit/city/metropolis/life/avatar';
import { CityView } from '#lib/visit/city/metropolis/life/cityrig';
import { CityMarkers } from './markers';
import { BUILDINGS } from './plan';
import { doorMouth, DOORS } from './portals';
import type { District } from '#lib/visit/city/metropolis/build/district';

const make = (districts: Partial<District>[] = []) => {
    const body = createAvatar();
    const view = new CityView();
    const markers = new CityMarkers({ districts: districts as District[], body, view });
    return { markers, body, view };
};

describe('CityMarkers, what can be pointed at', () => {
    it('finds a door by its section, and a place by its name', () => {
        const { markers } = make();

        expect(markers.locate(DOORS[0])).toEqual(doorMouth(DOORS[0]));
        expect(markers.locate('tower')).toHaveLength(3);
        expect(markers.locate('nowhere')).toBeUndefined();
    });

    it('does not point to where the visitor already stands', () => {
        const { markers, body } = make();
        body.place('plaza:edge');

        expect(markers.locate('edge')).toBeUndefined();
    });

    it('takes a district’s own word for where something is first', () => {
        const { markers } = make([{ locate: () => undefined }, { locate: (what: string) => (what === 'x' ? [1, 2, 3] : undefined) }]);

        expect(markers.locate('x')).toEqual([1, 2, 3]);
    });

    it('offers the plazas and doors on foot near here, each a `go` away, none for where you are', () => {
        const { markers, view } = make();
        const sights = markers.sights();

        expect(sights.length).toBeGreaterThan(0);
        expect(sights.every((s) => s.command === `go ${s.label}`)).toBe(true);
        expect(sights.map((s) => s.label)).not.toContain('harbour');
        view.looking = 'tower';
        expect(markers.sights().map((s) => s.label)).not.toEqual(sights.map((s) => s.label));
    });

    it('offers only a district’s sights when it has any', () => {
        const own = { key: 'k', at: [0, 0, 0] as [number, number, number], label: 'l', command: 'c' };
        const { markers } = make([{ sights: () => [own] }]);

        expect(markers.sights()).toEqual([own]);
    });

    it('falls back to its own when a district has none to offer', () => {
        expect(make([{ sights: () => [] }]).markers.sights().length).toBeGreaterThan(0);
    });
});

describe('CityMarkers, the labels of the megaliths', () => {
    it('labels the sections of this ward and the next only, as folders', () => {
        const { markers, view } = make();
        view.looking = 'harbour';
        const labels = markers.markers();

        expect(labels.length).toBeGreaterThan(0);
        expect(labels.length).toBeLessThan(Object.keys(SECTION_BUILDINGS).length);
        for (const m of labels) {
            expect(m.label).toBe(`${m.path.slice(1)}/`);
            expect(m).toMatchObject({ kind: 'dir', hidden: false, listOnly: false, state: 'idle' });
        }
    });

    it('marks the one aimed at as focused', () => {
        const { markers, view } = make();
        const [section] = Object.keys(SECTION_BUILDINGS);
        const bay = BUILDINGS.find((b) => b.machine === SECTION_BUILDINGS[section as keyof typeof SECTION_BUILDINGS].machine)!;
        view.looking = bay.ward;
        view.aimed = { to: section } as never;

        expect(markers.markers().find((m) => m.path === `/${section}`)!.state).toBe('focused');
    });
});

describe('CityMarkers, the bay under a click', () => {
    const face = (point: [number, number, number]): View => ({
        pose: { position: [point[0] - 60, point[1], point[2]], target: point },
        fov: 1,
        aspect: 1.6
    });

    it('picks the section whose bay is under a click on it', () => {
        const { markers } = make();
        const [section, b] = Object.entries(SECTION_BUILDINGS)[0];
        const bay = BUILDINGS.find((x) => x.machine === b.machine)!;

        expect(markers.pick(face(bay.at), [0, 0])).toBe(section);
    });

    it('picks nothing when the click is far from every bay, or the bays are behind', () => {
        const { markers } = make();
        const bay = BUILDINGS[0];
        const behind: View = { pose: { position: [bay.at[0] - 60, bay.at[1], bay.at[2]], target: [bay.at[0] - 120, bay.at[1], bay.at[2]] }, fov: 1, aspect: 1.6 };

        expect(markers.pick(behind, [0, 0])).toBeUndefined();
        expect(markers.pick(face([-5000, 5000, 5000]), [0.95, 0.95])).toBeUndefined();
    });
});
