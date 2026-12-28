import { describe, expect, it } from 'vitest';
import type { Stance } from '#lib/engine/voxels/figures/jointed-figures';
import { J } from '#lib/engine/voxels/figures/person';
import { ARCADE_FOLK, MAN, PEOPLE } from '#lib/visit/street/folk/people';
import type { LookView } from '#lib/visit/street/folk/looks';
import { streetPoint } from './layout';
import { StreetPeople } from './street-people';
import type { StreetSet } from './street-set';

const NONE: LookView = { person: undefined, turn: 0, yellow: false, tear: 0 };

const peopleOf = (look: LookView, extra: Record<string, unknown> = {}) => {
    const host = {
        looks: { view: () => look },
        walk: { seen: [0, 0, 0, 0, 0, 0, 0], tear: 0 },
        eye: streetPoint(262, 0, 7),
        stared: undefined,
        at: 'roam',
        alive: undefined,
        turning: undefined,
        time: 4,
        steadyLight: false,
        idle: () => 4,
        fallen: () => false,
        fightFx: { process: (stance: Stance) => stance, isHusk: () => false },
        ...extra
    };
    return new StreetPeople({ host: host as unknown as StreetSet });
};

describe('the arcade people who look', () => {
    const by = ARCADE_FOLK[0];

    it('has several waiting by the arcade’s front, near enough to be seen from where you walk', () => {
        expect(ARCADE_FOLK.length).toBeGreaterThanOrEqual(4);
        for (const i of ARCADE_FOLK) expect(PEOPLE[i].at[2]).toBeGreaterThan(260);
    });

    it('stands everyone as they were when nobody is looking', () => {
        const stances = peopleOf(NONE).regularStances();
        expect(stances).toHaveLength(PEOPLE.length);
        for (const s of stances) expect(s.turn).toBeUndefined();
        for (const s of stances) expect(s.glare).toBeUndefined();
    });

    describe('the people about, for the radar', () => {
        it('counts those drawn about their business, not the processes, and not the walk’s man', () => {
            const people = peopleOf(NONE);
            people.regularStances();
            const about = people.npcs();

            expect(about.length).toBeGreaterThan(5);
            expect(about.length).toBeLessThan(PEOPLE.length);
        });
    });

    describe('the man of the first walk', () => {
        const man = (seen: number[], tear = 0) => peopleOf(NONE, { walk: { seen, tear } }).regularStances();
        const zeros = [0, 0, 0, 0, 0, 0, 0];

        it('says where he is while the walk holds you at an alley: the leaning man in the first, the post he is under or was last under in the second', () => {
            const at = (node: string, holding: boolean, seen: number[]) => {
                const people = peopleOf(NONE, { walk: { node, holding, seen, tear: 0 } });
                people.regularStances();
                return people.manAt();
            };
            const first = at('firstEyes', true, zeros);
            const farthest = at('secondStop', true, zeros);
            const nearer = at('secondFlash', true, [0, 0, 1, 0, 0, 0, 0]);

            expect(first).toBeDefined();
            expect(farthest).toBeDefined();
            expect(nearer).toBeDefined();
            expect(nearer).not.toEqual(farthest);
            // not while walking, and not before a post has been lit
            expect(at('start', false, zeros)).toBeUndefined();
        });

        it('has his own body as cubes, a little puffed out, for the scan to lie over, only while the walk holds you at him', () => {
            const body = (holding: boolean) => {
                const people = peopleOf(NONE, { walk: { node: 'firstEyes', holding, seen: [1, 0, 0, 0, 0, 0, 0], tear: 0 } });
                people.regularStances();
                return people.manBody();
            };
            const held = body(true);

            expect(held).toBeDefined();
            expect(held!.matrices.length).toBeGreaterThan(16 * 5);
            expect(body(false)).toBeUndefined();
        });

        it('leans on the wall smoking, seen, his head about its own business, till the walk has him look round', () => {
            const stance = man(zeros)[MAN.leaning];
            expect(stance.hidden).toBeFalsy();
            expect(stance.turn).toBeUndefined();
            expect(stance.glare).toBeUndefined();
        });

        it('looks round at you, sharply, his eyes lit, as the walk says', () => {
            const idle = man(zeros)[MAN.leaning];
            const glaring = man([1, 0, 0, 0, 0, 0, 0])[MAN.leaning];
            expect(glaring.glare).toBe(true);
            expect(glaring.turn).toBe(0);
            expect(glaring.angles![J.neck]).not.toBe(idle.angles?.[J.neck] ?? 0);
            expect(glaring.hidden).toBeFalsy();
        });

        it('is under no post until the walk puts him there, then under one at a time, eyes lit, torn as it says', () => {
            for (const post of MAN.posts) expect(man(zeros)[post].hidden).toBe(true);
            MAN.posts.forEach((post, i) => {
                const seen = zeros.map((_, k) => (k === 1 + i ? 1 : 0));
                const stances = man(seen, 0.6);
                expect(stances[post].hidden).toBeFalsy();
                expect(stances[post].glare).toBe(true);
                expect(stances[post].glitch).toBe(0.6);
                for (const other of MAN.posts.filter((o) => o !== post)) expect(stances[other].hidden).toBe(true);
            });
        });
    });

    it('turns the head of the one looking, lights their eyes when it says, and tears them as it says', () => {
        const idle = peopleOf(NONE).regularStances()[by];
        const round = peopleOf({ person: by, turn: 1, yellow: false, tear: 0 }).regularStances()[by];
        expect(round.angles![J.neck]).not.toBe(idle.angles?.[J.neck] ?? 0);
        // pale while turning (turned, the stare parts hidden), then lit, then torn
        expect(round.turn).toBe(0);
        expect(round.glare).toBe(false);
        expect(round.glitch).toBe(0);
        const lit = peopleOf({ person: by, turn: 1, yellow: true, tear: 0 }).regularStances()[by];
        expect(lit.glare).toBe(true);
        expect(lit.glitch).toBe(0);
        const torn = peopleOf({ person: by, turn: 1, yellow: true, tear: 1 }).regularStances()[by];
        expect(torn.glitch).toBe(1);
        expect(torn.glare).toBe(true);
    });

    it('does not move them: only the one looking is changed, and where they stand and face is not', () => {
        const idle = peopleOf(NONE).regularStances();
        const looking = peopleOf({ person: by, turn: 1, yellow: true, tear: 0 }).regularStances();
        looking.forEach((s, i) => {
            expect(s.at).toEqual(idle[i].at);
            if (i !== by) expect(s).toEqual(idle[i]);
        });
        // the body turns with the head, in place: it does not walk
        expect(looking[by].lift).toBeCloseTo(idle[by].lift ?? 0, 6);
    });

    it('lets the city’s staring take them over once everyone stares', () => {
        const stares = peopleOf({ person: by, turn: 1, yellow: true, tear: 0 }, { stared: 5, at: 'stare', turning: 0 }).regularStances()[by];
        expect(stares.glare).toBeUndefined();
    });
});

describe('the pack over ground that has fallen', () => {
    const chaser = { at: [0, 0, 100], facing: [0, 1], walked: 3, glitch: 0 };

    it('drops and is gone, never walking on nothing', () => {
        let time = 4;
        let fallen = false;
        const host = {
            pack: { chasers: () => [chaser] },
            fallen: () => fallen,
            fightFx: { process: (stance: Stance) => stance, isHusk: () => false, bodies: new Map() },
            get time() {
                return time;
            },
            steadyLight: false
        };
        const people = new StreetPeople({ host: host as unknown as StreetSet });
        const first = people.chaserStances()[0];
        expect(first.hidden).toBeFalsy();
        fallen = true;
        people.chaserStances();
        time += 0.4;
        const dropping = people.chaserStances()[0];
        expect(dropping.hidden).toBeFalsy();
        expect(dropping.lift ?? 0).toBeLessThan((first.lift ?? 0) - 1);
        time += 1;
        expect(people.chaserStances()[0].hidden).toBe(true);
        // ground that holds shows them again
        fallen = false;
        expect(people.chaserStances()[0].hidden).toBeFalsy();
    });
});
