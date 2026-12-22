import { describe, expect, it } from 'vitest';
import type { Stance } from '#lib/engine/voxels/figures/jointed-figures';
import { J } from '#lib/engine/voxels/figures/person';
import { ARCADE_FOLK, PEOPLE } from '#lib/visit/street/folk/people';
import type { LookView } from '#lib/visit/street/folk/looks';
import { streetPoint } from './layout';
import { StreetPeople } from './street-people';
import type { StreetSet } from './street-set';

const NONE: LookView = { person: undefined, turn: 0, yellow: false, tear: 0 };

const peopleOf = (look: LookView, extra: Record<string, unknown> = {}) => {
    const host = {
        looks: { view: () => look },
        eye: streetPoint(262, 0, 7),
        stared: undefined,
        at: 'roam',
        alive: undefined,
        turning: undefined,
        time: 4,
        steadyLight: false,
        idle: () => 4,
        fallen: () => false,
        fightFx: { process: (stance: Stance) => stance },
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
