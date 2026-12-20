import { fakeVoxels } from '#lib/_test/voxels';
import { describe, expect, it, vi } from 'vitest';
import { createFakeScene } from '#lib/_test/lite-mock';
import { seededRandom } from '#lib/_test/random';
import { ShaderLibrary } from '#lib/engine/shaders/library';
import { createExperienceRealm } from '#lib/visit/city/places/layouts/archive';
import { createAboutRealm } from '#lib/visit/city/places/layouts/about';
import { createContactRealm } from '#lib/visit/city/places/layouts/contact';
import { createProjectsRealm } from '#lib/visit/city/places/layouts/projects';
import { createSkillsRealm } from '#lib/visit/city/places/layouts/skills';
import { PlaceFight, FIGHT, PlaceHunt, HUNT, MOVES } from './place-hunt';
import { finaleOf, type PlaceFightResult } from './place-realm';
import { archiveLayout } from '#lib/visit/city/places/layouts/archive';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

describe('the Watcher hunting in a place', () => {
    it('starts quiet, senses what is listed, and hunts what is read', () => {
        const placeHunt = new PlaceHunt();
        expect(placeHunt.phase).toBe('quiet');
        placeHunt.read();
        expect(placeHunt.phase).toBe('quiet');
        placeHunt.listed();
        expect(placeHunt.phase).toBe('sensed');
        placeHunt.read();
        expect(placeHunt.phase).toBe('hunting');
    });

    it('is thrown off by hiding, and loses you if you give it no cause', () => {
        const placeHunt = new PlaceHunt();
        placeHunt.listed();
        placeHunt.read();
        placeHunt.hid();
        expect(placeHunt.phase).toBe('sensed');
        placeHunt.tick(HUNT.lull + 1);
        expect(placeHunt.phase).toBe('quiet');
        placeHunt.listed();
        placeHunt.read();
        placeHunt.tick(HUNT.lull * 2 + 1);
        expect(placeHunt.phase).toBe('sensed');
    });

    it('corners you at the end, and lets go when it is over or you leave', () => {
        const placeHunt = new PlaceHunt();
        placeHunt.cornered();
        expect(placeHunt.phase).toBe('quiet');
        placeHunt.listed();
        placeHunt.cornered();
        expect(placeHunt.phase).toBe('cornered');
        placeHunt.over();
        expect(placeHunt.phase).toBe('sensed');
        placeHunt.cornered();
        placeHunt.left();
        expect(placeHunt.phase).toBe('quiet');
    });
});

describe('the fight', () => {
    const begun = () => {
        const fight = new PlaceFight();
        fight.begin();
        return fight;
    };

    it('is won by typing its three words in turn, the eye turning each time', () => {
        const fight = begun();
        expect(MOVES.map((m) => m.word)).toEqual(['cat', 'cd', 'ls']);
        for (const { word } of MOVES) fight.typed(word);
        expect(fight.state).toBe('won');
        expect(fight.strikes).toBe(0);
    });

    it('is lost by a third strike, wrong words and slow ones alike', () => {
        const fight = begun();
        fight.typed('ls');
        fight.tick(FIGHT.window + 0.1);
        expect(fight.strikes).toBe(2);
        expect(fight.state).toBe('parry');
        fight.typed('rm');
        expect(fight.state).toBe('lost');
    });

    it('forgives a strike, and is ready for the next time once over', () => {
        const fight = begun();
        fight.typed('x');
        for (const { word } of MOVES) fight.typed(word);
        expect(fight.state).toBe('won');
        fight.reset();
        expect(fight.state).toBe('idle');
        expect(fight.strikes).toBe(0);
    });
});

describe.each([
    ['about', createAboutRealm],
    ['experience', createExperienceRealm],
    ['projects', createProjectsRealm],
    ['skills', createSkillsRealm],
    ['contact', createContactRealm]
] as const)('the end of %s', (_, create) => {
    const setup = () => {
        const results: PlaceFightResult[] = [];
        const r = create(createFakeScene(), new ShaderLibrary(), fakeVoxels(), seededRandom(3), (x) => results.push(x));
        r.setActive(true);
        const end = finaleOf(r.layout)!;
        const file = r.layout.props.find((p) => p.path.startsWith(`${end}/`))?.path;
        return { r, results, end, file };
    };
    /** Sense it, then read, then walk to the end. */
    const cornered = () => {
        const s = setup();
        s.r.ping([s.end]);
        s.r.focus(s.r.layout.root, s.file ?? s.end);
        s.r.focus(s.end);
        return s;
    };

    it('has an end to reach, and corners you there once it has found you', () => {
        const { r, end } = cornered();
        expect(end).toBeTruthy();
        expect(r.hunted).toBe('cornered');
        expect(r.fighting).toBe('parry');
    });

    it('can be won with the three words, costing and giving nothing', () => {
        const { r, results, end } = cornered();
        const root = r.layout.root;
        // `cat` a file, `cd` to another place, `ls` the core
        r.focus(root, r.layout.props.find((p) => p.path.startsWith(`${root}/`) && p.path !== root)!.path);
        r.focus(end);
        r.ping([root]);
        r.update(0.1);
        expect(results).toEqual([{ won: true, signal: 0, landmarks: 0 }]);
        expect(r.hunted).toBe('sensed');
        expect(r.fighting).toBe('idle');
    });

    it('is lost to silence, which costs signal and one landmark, and locks nothing', () => {
        const { r, results, end } = cornered();
        for (let i = 0; i < 40; i++) r.update(0.5);
        expect(results).toEqual([{ won: false, ...FIGHT.loss }]);
        expect(r.landmarksLost).toBe(1);
        // every file is still there to read and every command to run
        expect(r.locate(end)).toBeDefined();
        expect(() => r.focus(r.layout.root)).not.toThrow();
        r.setActive(false);
        r.setActive(true);
        expect(r.landmarksLost).toBe(0);
    });
});

describe('the Archive’s end', () => {
    it('is its oldest vault, by the sealed core', () => {
        const layout = archiveLayout(seededRandom(1));
        expect(finaleOf(layout)).toBe(layout.vaults.at(-1)!.path);
    });
});
