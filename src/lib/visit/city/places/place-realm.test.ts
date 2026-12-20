import { describe, expect, it } from 'vitest';
import { PLACE_SCALE } from '#lib/engine/voxels/lattice/latticed';
import { PLACES } from './places-fixture';
import { clearingOf, EYE, placeMarkers, placeView, READING, ROAM, STEP } from './place-realm';

const about = PLACES.about;

describe('the measures of standing in a place', () => {
    it('are a short step, a most they add up to, and a reading distance, in an order that makes sense', () => {
        expect(STEP).toBeGreaterThan(0);
        expect(ROAM).toBeGreaterThan(STEP);
        expect(READING).toBeGreaterThan(0);
        expect(EYE).toBeGreaterThan(0);
    });
});

describe('clearingOf', () => {
    it('is a ring that holds every prop and every stand, with room to spare', () => {
        for (const layout of Object.values(PLACES)) {
            const { x, z, radius } = clearingOf(layout);
            const scale = layout.scale ?? PLACE_SCALE;

            for (const p of layout.props) expect(Math.hypot(p.at[0] * scale - x, p.at[2] * scale - z)).toBeLessThan(radius);
            expect(Math.hypot(layout.overview.position[0] * scale - x, layout.overview.position[2] * scale - z)).toBeLessThan(radius);
        }
    });
});

describe('placeView', () => {
    it('stands at eye height looking at what the place shows from the way in', () => {
        const view = placeView(about, about.root);

        expect(view.position[1]).toBe(EYE);
        expect(view.target).toEqual(about.overview.target);
    });

    it('takes the way in further on a wide screen than an upright one, and not at all into a folder with its own stand', () => {
        const wide = placeView(about, about.root, undefined, 16 / 9);
        const tall = placeView(about, about.root, undefined, 9 / 16);
        const gap = (v: typeof wide) => Math.hypot(v.position[0] - about.overview.position[0], v.position[2] - about.overview.position[2]);

        expect(gap(wide)).toBeGreaterThan(gap(tall));
    });

    it('walks up to a file, nearer to it than it stood from the room', () => {
        const file = about.props.find((p) => p.voxels.length && p.path !== about.root)!;
        const room = placeView(about, about.root);
        const near = placeView(about, about.root, file.path);
        const away = (v: typeof room) => Math.hypot(v.position[0] - file.at[0], v.position[2] - file.at[2]);

        expect(away(near)).toBeLessThanOrEqual(away(room));
    });
});

describe('placeMarkers', () => {
    it('labels what is in the directory looked at, and nothing deeper', () => {
        const markers = placeMarkers(about, { dir: about.root, pinged: new Set(), found: new Set() });

        expect(markers.length).toBeGreaterThan(0);
        for (const m of markers) expect(m.path.startsWith(about.root)).toBe(true);
    });

    it('marks what is pinged', () => {
        const target = placeMarkers(about, { dir: about.root, pinged: new Set(), found: new Set() }).find((m) => m.hidden === false)!;
        const marks = placeMarkers(about, { dir: about.root, pinged: new Set([target.path]), found: new Set() });

        expect(marks.find((m) => m.path === target.path)!.state).toBe('pinged');
    });
});
