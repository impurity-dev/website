import { fakeVoxels } from '#lib/_test/voxels';
import { framed, LENS } from '#lib/engine/cameras/head';
import { describe, expect, it, vi } from 'vitest';
import { setThinInstanceCount, updateStorageBuffer } from '@babylonjs/lite';
import { createFakeScene } from '#lib/_test/lite-mock';
import { seededRandom } from '#lib/_test/random';
import { jobSlugs, lookup, parentPath, walk } from '#lib/content/fs';
import { DESTINATIONS, getLocation } from '#lib/content/locations';
import { RESUME } from '#lib/content/resume';
import { ShaderLibrary } from '#lib/engine/shaders/library';
import { PLACE_SCALE } from '#lib/engine/voxels/lattice/latticed';
import { worldToScreen } from '#lib/engine/scene/framing';
import { ABOUT_THEME, aboutLayout, brainSdf, createAboutRealm } from '#lib/visit/city/places/layouts/about';
import {
    archiveLayout,
    createExperienceRealm,
    EXPERIENCE_THEME,
    fileVoxels,
    HALL,
    landmarkFor,
    LANDMARKS,
    tenure,
    vaultPlaces,
    vaultVoxels
} from '#lib/visit/city/places/layouts/archive';
import { CONTACT_THEME, createContactRealm, signalLayout } from '#lib/visit/city/places/layouts/contact';
import { clearingOf, EYE, PING_SECONDS, placeMarkers, placeView, READING, ROAM, STEP, type PlaceLayout } from './place-realm';
import { CONSTRUCTS, createProjectsRealm, foundryLayout, PROJECTS_THEME } from '#lib/visit/city/places/layouts/projects';
import { createSkillsRealm, helixLayout, podVoxels, SKILLS_THEME } from '#lib/visit/city/places/layouts/skills';
import { arcSlots } from './place-slots';
import { integration } from '#lib/_test/integration';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

const PLACES = {
    about: { theme: ABOUT_THEME, layout: aboutLayout, create: createAboutRealm },
    experience: { theme: EXPERIENCE_THEME, layout: archiveLayout, create: createExperienceRealm },
    projects: { theme: PROJECTS_THEME, layout: foundryLayout, create: createProjectsRealm },
    skills: { theme: SKILLS_THEME, layout: helixLayout, create: createSkillsRealm },
    contact: { theme: CONTACT_THEME, layout: signalLayout, create: createContactRealm }
};
const layouts = Object.fromEntries(Object.entries(PLACES).map(([id, p]) => [id, p.layout(seededRandom(1))])) as Record<keyof typeof PLACES, PlaceLayout>;

/** Every directory of a place: its root, and those inside it. */
const directories = Object.values(layouts).flatMap((layout) =>
    [
        layout.root,
        ...walk(layout.root, false)
            .filter((e) => e.node.kind === 'dir')
            .map((e) => e.path)
    ].map((dir) => [dir, layout] as const)
);

describe('every destination is a place', () => {
    it('has one for each', () => {
        expect(Object.keys(PLACES).sort()).toEqual(DESTINATIONS.map((d) => d.id).sort());
    });

    it.each(Object.entries(PLACES))('%s is themed by its location colour', (id, { theme }) => {
        expect(theme.accent).toEqual(getLocation(id)!.accent);
    });

    it.each(Object.values(layouts).map((l) => [l.root, l] as const))('%s has an object for every file and directory, hidden ones too', (root, layout) => {
        const objects = layout.props.filter((p) => p.voxels.length).map((p) => p.path);
        for (const { path } of walk(root, true)) expect(objects, path).toContain(path);
    });

    it.each(Object.values(layouts).map((l) => [l.root, l] as const))('%s is a whole scene the GPU takes lightly', (_, layout) => {
        const all = [...layout.scenery, ...layout.props.flatMap((p) => p.voxels)];
        expect(layout.scenery.length).toBeGreaterThan(3000);
        expect(all.length).toBeLessThan(45_000);
        expect(all.every((v) => v.p.every(Number.isFinite))).toBe(true);
        // no more lettering built from blocks: the words are the page's
        expect(all.some((v) => v.rigid)).toBe(false);
    });
});

describe.each(directories)('looking round %s', (dir, layout) => {
    const aspect = 16 / 9;
    // through the one lens, tipped as the head always is
    const view = { pose: framed(placeView(layout, dir), LENS.wide), fov: LENS.wide, aspect };
    const here = placeMarkers(layout, { dir, pinged: new Set(), found: new Set() });
    const placed = here
        .filter((m) => m.path !== dir)
        .map((marker) => {
            const { at, depth } = worldToScreen(view, marker.at);
            return { marker, x: at[0], y: at[1], depth };
        });

    it('labels everything in it', () => {
        const inside = walk(dir, false).filter((e) => parentPath(e.path) === dir);
        expect(placed.map((p) => p.marker.path).sort()).toEqual(inside.map((e) => e.path).sort());
    });

    it('has them all in shot, clear of the terminal and the corner panels', () => {
        for (const { marker, x, y, depth } of placed) {
            expect(depth, marker.label).toBeGreaterThan(5);
            expect(Math.abs(x), marker.label).toBeLessThan(0.86);
            expect(y, marker.label).toBeGreaterThan(-0.72);
            expect(y, marker.label).toBeLessThan(0.82);
            // the crew channel and the HUD live in the top corners
            expect(Math.abs(x) > 0.45 && y > 0.6, `${marker.label} ${x},${y}`).toBe(false);
        }
    });

    it('keeps their names from covering one another', () => {
        /** A label's box on a 1600x900 screen, in screen units. */
        const boxes = placed.map(({ marker, x, y }) => ({
            label: marker.label,
            x,
            y,
            halfWidth: (Math.max(marker.label.length * 7.4, (marker.note?.length ?? 0) * 6.4) + 20) / 1600,
            height: (marker.note ? 38 : 24) / 450
        }));
        expect(boxes.length).toBeGreaterThan(0);
        boxes.forEach((a, i) => {
            for (const b of boxes.slice(i + 1)) {
                const across = Math.abs(a.x - b.x) < a.halfWidth + b.halfWidth;
                const down = a.y < b.y + b.height && b.y < a.y + a.height;
                expect(across && down, `${a.label} over ${b.label}`).toBe(false);
            }
        });
    });
});

describe('reading a file', () => {
    const layout = layouts.experience;
    const dir = '/home/tyler/experience/oracle';
    const file = `${dir}/role.txt`;
    const object = layout.props.find((p) => p.path === file)!;

    it('leans in on it', () => {
        const near = (pose: { position: number[] }) => Math.hypot(...pose.position.map((v, i) => v - object.at[i]));
        expect(near(placeView(layout, dir, file))).toBeLessThan(near(placeView(layout, dir)));
    });

    it('puts it left of the middle, out from under the record, on a wide screen only', () => {
        const at = (aspect: number) => worldToScreen({ pose: placeView(layout, dir, file, aspect), fov: 0.8, aspect }, object.at).at;
        expect(at(16 / 9)[0]).toBeLessThan(-0.1);
        expect(at(0.5)[0]).toBeCloseTo(0, 0);
    });
});

describe('what stands where', () => {
    it('spreads a flat set across two rows, first on the left', () => {
        const slots = arcSlots(9);
        slots.slice(1).forEach((s, i) => expect(s.z).toBeLessThan(slots[i].z));
        expect(new Set(slots.map((s) => s.base)).size).toBe(2);
        expect(arcSlots(1)[0].z).toBe(0);
    });

    it('gives each job its own landmark, and a newer job never moves the older ones', () => {
        const count = RESUME.experience.length;
        const names = Array.from({ length: count }, (_, i) => landmarkFor(i, count).name);
        expect(new Set(names).size).toBe(Math.min(count, LANDMARKS.length));
        expect(landmarkFor(1, count + 1)).toBe(landmarkFor(0, count));
        const vault = vaultPlaces()[0];
        const shapes = LANDMARKS.map((l) => vaultVoxels(vault, 2, l, seededRandom(1)).length);
        expect(new Set(shapes).size).toBe(LANDMARKS.length);
    });

    it('has a vault for every job, newest nearest, opening from alternate sides', () => {
        const vaults = vaultPlaces();
        expect(vaults.map((v) => v.path)).toEqual(jobSlugs(RESUME.experience).map((s) => `/home/tyler/experience/${s}`));
        vaults.slice(1).forEach((v, i) => {
            expect(v.x).toBeGreaterThan(vaults[i].x);
            expect(v.side).toBe(-vaults[i].side);
        });
        for (const p of layouts.experience.props.filter((p) => p.path.split('/').length > 3)) expect(Math.abs(p.at[2])).toBeLessThan(HALL.wall);
    });

    it('counts the years served, and stands a tablet for each highlight', () => {
        expect(tenure('2021 - 2024')).toBe(3);
        expect(tenure('2024 - NOW')).toBe(2);
        expect(tenure('2018')).toBe(1);
        const vaults = vaultPlaces();
        const tablets = (n: number) => fileVoxels('/home/tyler/experience/oracle/highlights.log', vaults, n).length;
        expect(tablets(3) - tablets(2)).toBe(21);
    });

    it('forges something different in each project bay', () => {
        const shapes = CONSTRUCTS.map((c) => c.build([0, 0, 0]).length);
        expect(new Set(shapes).size).toBe(CONSTRUCTS.length);
    });

    it('puts a bead in a pod for every skill', () => {
        expect(podVoxels([0, 0, 0], 9).length - podVoxels([0, 0, 0], 4).length).toBe(5);
    });

    it('grows the mind as two hemispheres on a stem', () => {
        expect(brainSdf(0, 0, 8)).toBeLessThan(0);
        expect(brainSdf(0, 0, -8)).toBeLessThan(0);
        expect(brainSdf(0, 3, 0)).toBeGreaterThan(0);
        expect(brainSdf(-2, -14, 0)).toBeLessThan(0);
    });
});

describe('PlaceRealm', () => {
    const realm = () => {
        const r = createExperienceRealm(createFakeScene(), new ShaderLibrary(), fakeVoxels(), seededRandom(3));
        r.setActive(true);
        return r;
    };
    const wait = (r: ReturnType<typeof realm>, seconds: number) => {
        for (let t = 0; t < seconds; t += 0.1) r.update(0.1);
    };
    const labels = (r: ReturnType<typeof realm>) => r.markers().map((m) => m.label);
    const ORACLE = '/home/tyler/experience/oracle';

    integration('is made larger on the lattice, and everything it says of itself with it', () => {
        const r = realm();
        const pose = r.rig(0);
        const own = layouts.experience;
        pose.target.forEach((v, i) => expect(v).toBeCloseTo(own.overview.target[i] * PLACE_SCALE, 0));
        const vault = r.markers().find((m) => m.path === ORACLE)!;
        const prop = own.props.find((p) => p.path === ORACLE)!;
        expect(vault.at).toEqual([prop.at[0], prop.top, prop.at[2]].map((v) => v * PLACE_SCALE));
        expect(r.theme.fogDensity).toBeLessThan(EXPERIENCE_THEME.fogDensity / 2);
        expect(r.patrol.floor).toBeCloseTo(0);
        expect(r.ceiling).toBeCloseTo((HALL.height - 4) * PLACE_SCALE);
    });

    it.each(Object.values(layouts).map((l) => [l.root, l] as const))('%s keeps what grows round it clear of every stand and object', (_, layout) => {
        const { x, z, radius } = clearingOf(layout);
        const stands = [layout.overview, ...(layout.dirView ? layout.props.map((p) => layout.dirView!(p)) : [])].map((s) => s.position);
        for (const at of [...stands, ...layout.props.map((p) => p.at)]) expect(Math.hypot(at[0] * PLACE_SCALE - x, at[2] * PLACE_SCALE - z)).toBeLessThan(radius - 20);
    });

    integration('takes a hidden thing’s cells away until it is turned up, and heats what is read', () => {
        const r = realm();
        const group = (path: string) => layouts.experience.props.findIndex((p) => p.path === path) + 1;
        const last = () => vi.mocked(updateStorageBuffer).mock.calls.at(-1)![2] as unknown as Float32Array;
        vi.mocked(updateStorageBuffer).mockClear();
        r.focus(ORACLE, `${ORACLE}/role.txt`);
        wait(r, 2);
        const note = group('/home/tyler/experience/.note') * 4;
        expect(last()[note + 1]).toBe(0);
        expect(last()[group(`${ORACLE}/role.txt`) * 4]).toBeGreaterThan(0.6);
        expect(last()[group(`${ORACLE}/details.log`) * 4]).toBeLessThan(0.1);
        r.ping(['/home/tyler/experience/.note']);
        wait(r, 0.2);
        expect(last()[note + 1]).toBe(1);
    });

    it.each(Object.entries(PLACES))('%s builds and labels itself', (id, { create }) => {
        const r = create(createFakeScene(), new ShaderLibrary(), fakeVoxels(), seededRandom(2));
        expect(r.id).toBe(id);
        expect(r.markers().length).toBeGreaterThan(0);
    });

    integration('labels the vaults from the way in, and the files once inside one', () => {
        const r = realm();
        expect(labels(r)).toContain('oracle/');
        expect(labels(r)).not.toContain('highlights.log');
        r.focus(ORACLE);
        expect(labels(r)).toEqual(['oracle/', 'role.txt', 'highlights.log', 'details.log']);
        expect(r.markers()[0].state).toBe('focused');
    });

    integration('walks the view over to where the shell goes', () => {
        const r = realm();
        const before = r.rig(0).target;
        r.focus('/home/tyler/experience/liberty-mutual-2018');
        wait(r, 6);
        expect(r.rig(0).target[0]).toBeGreaterThan(before[0] + 20);
    });

    integration('keeps hidden things out of the world until they are turned up', () => {
        const r = realm();
        expect(labels(r)).not.toContain('.note');
        r.ping(['/home/tyler/experience/.note']);
        wait(r, PING_SECONDS + 1);
        // found once, it stays found
        expect(labels(r)).toContain('.note');
    });

    integration('lights what is pinged for a while, and ignores what belongs elsewhere', () => {
        const r = realm();
        r.focus(ORACLE);
        const far = '/home/tyler/experience/liberty-mutual/highlights.log';
        r.ping([far, '/home/tyler/skills/languages.txt']);
        expect(r.markers().find((m) => m.path === far)?.state).toBe('pinged');
        expect(r.markers().some((m) => m.path.startsWith('/home/tyler/skills'))).toBe(false);
        wait(r, PING_SECONDS + 1);
        expect(r.markers().some((m) => m.path === far)).toBe(false);
    });

    integration('hides everything when it is not the place you are in', () => {
        const r = realm();
        vi.mocked(setThinInstanceCount).mockClear();
        r.setActive(false);
        const counts = vi.mocked(setThinInstanceCount).mock.calls.map(([, n]) => n);
        // the place's cells, and what grows round it
        expect(counts).toHaveLength(2);
        expect(counts.every((n) => n === 0)).toBe(true);
    });
});

describe('on your own feet in a place', () => {
    const all = () =>
        Object.values({
            about: aboutLayout(seededRandom(1)),
            experience: archiveLayout(seededRandom(1)),
            projects: foundryLayout(seededRandom(1)),
            skills: helixLayout(seededRandom(1)),
            contact: signalLayout(seededRandom(1))
        }) as PlaceLayout[];

    it('has your eyes at one height wherever you stand, and nothing in them', () => {
        for (const layout of all()) {
            const solid = [...layout.scenery, ...layout.props.flatMap((p) => p.voxels)].filter((v) => !v.m && (typeof v.s !== 'number' || v.s > 0.4));
            for (const prop of [undefined, ...layout.props]) {
                const folder = prop ? parentPath(prop.path) : layout.root;
                const file = prop && lookup(prop.path)?.kind === 'file' ? prop.path : undefined;
                const { position } = placeView(layout, file ? folder : (prop?.path ?? folder), file);
                expect(position[1], prop?.path).toBe(EYE);
                const inside = solid.filter((v) => Math.hypot(...v.p.map((c, i) => c - position[i])) < 1.2);
                expect(inside.length, `${layout.root} ${prop?.path}`).toBe(0);
            }
        }
    });

    it('walks up to what is read, at reading distance', () => {
        const layout = signalLayout(seededRandom(1));
        const file = layout.props[0];
        const { position } = placeView(layout, layout.root, file.path);
        expect(Math.hypot(position[0] - file.at[0], position[2] - file.at[2])).toBeLessThanOrEqual(READING + 0.01);
    });

    it('takes short steps as it faces, only so far, and starts again at the next thing', () => {
        const r = createAboutRealm(createFakeScene(), new ShaderLibrary(), fakeVoxels(), seededRandom(2));
        r.setActive(true);
        const at = () => {
            for (let t = 0; t < 6; t += 0.05) r.update(0.05);
            return r.rig(0).position;
        };
        const start = at();
        expect(r.step('forward')).toBe(true);
        // the first view of the Cortex faces east
        expect(at()[0] - start[0]).toBeCloseTo(STEP * 3.5, 0);
        r.step('right');
        expect(at()[2]).toBeLessThan(start[2] - 5);
        let taken = 0;
        while (r.step('forward') && taken < 20) taken++;
        expect(taken).toBe(ROAM / STEP - 1);
        r.focus('/home/tyler/about', '/home/tyler/about/profile.txt');
        r.focus('/home/tyler/about');
        at().forEach((v, i) => expect(v).toBeCloseTo(start[i], 0));
    });

    it('walks to what is read, never jumping there', () => {
        const r = createAboutRealm(createFakeScene(), new ShaderLibrary(), fakeVoxels(), seededRandom(2));
        r.setActive(true);
        let last = r.rig(0).position;
        r.focus('/home/tyler/about', '/home/tyler/about/awards.txt');
        for (let t = 0; t < 4; t += 1 / 60) {
            r.update(1 / 60);
            const now = r.rig(t).position;
            expect(Math.hypot(...now.map((v, i) => v - last[i]))).toBeLessThan(2.5);
            last = now;
        }
    });

    integration('can find what is named, light it when faced, and offer it when looked at', () => {
        const r = createExperienceRealm(createFakeScene(), new ShaderLibrary(), fakeVoxels(), seededRandom(3));
        r.setActive(true);
        expect(r.firstPerson).toBe(true);
        expect(r.locate('/home/tyler/experience/oracle')).toBeDefined();
        expect(r.locate('/home/tyler/experience/.note')).toBeUndefined();
        expect(r.locate('/home/tyler/skills')).toBeUndefined();
        const sight = r.sights().find((s) => s.key === '/home/tyler/experience/oracle')!;
        expect(sight.command).toBe('cd /home/tyler/experience/oracle');
        expect(sight.at).toEqual(r.locate('/home/tyler/experience/oracle'));
        const heat = () => {
            const table = vi.mocked(updateStorageBuffer).mock.calls.at(-1)![2] as unknown as Float32Array;
            const n = archiveLayout(seededRandom(3)).props.findIndex((p) => p.path === '/home/tyler/experience/oracle');
            return table[(n + 1) * 4];
        };
        r.regard('/home/tyler/experience/oracle', 1);
        for (let t = 0; t < 2; t += 0.1) r.update(0.1);
        expect(heat()).toBeGreaterThan(0.6);
        r.regard(undefined, 0);
        for (let t = 0; t < 2; t += 0.1) r.update(0.1);
        expect(heat()).toBeLessThan(0.1);
    });
});
