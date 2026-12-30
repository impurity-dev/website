import { describe, expect, it } from 'vitest';
import { Dice } from '#lib/core/data/rng';
import { CHALLENGES, RULES, shouldIntercept, timeLimit } from '#lib/kit/watcher/hunt/rules';
import { Watcher, type WatcherEvent, type WatcherProps } from './watcher';
import { WatcherRepository } from './watcher-repository';
import { MemoryStore } from '#lib/core/data/storage';
import { Settings } from '#lib/core/runtime/settings';

const repo = (initial?: string) => {
    const storage = new MemoryStore();
    if (initial !== undefined) storage.setItem('site.watcher.standing', initial);
    return new WatcherRepository({ storage });
};

const setup = (props: Partial<WatcherProps> = {}) => {
    const watcher = new Watcher({ dice: new Dice({ seed: 4 }), repository: repo(), ...props });
    const events: WatcherEvent[] = [];
    watcher.on((event) => events.push(event));
    const run = (seconds: number, step = 0.1) => {
        for (let t = 0; t < seconds - 1e-9; t += step) watcher.tick(step);
    };
    const trip = () => {
        const intercepted = watcher.travel();
        if (!intercepted) watcher.arrive();
        return intercepted;
    };
    /** Travel until the Watcher intercepts. */
    const provoke = () => {
        for (let i = 0; i < 10; i++) {
            if (trip()) return;
        }
        throw new Error('never intercepted');
    };
    const miss = () => {
        provoke();
        run(30);
        watcher.arrive();
    };
    return { watcher, events, run, trip, provoke, miss };
};

describe('rules', () => {
    it('never intercepts the first trip or two running, and always the fourth', () => {
        expect(shouldIntercept(0, () => 0)).toBe(false);
        expect(shouldIntercept(1, () => 0.99)).toBe(false);
        expect(shouldIntercept(1, () => 0)).toBe(true);
        expect(shouldIntercept(RULES.guaranteeEvery - 1, () => 0.99)).toBe(true);
    });

    it('allows more time for longer phrases', () => {
        expect(timeLimit('go dark')).toBeCloseTo(2.5 + 0.35 * 7);
        expect(timeLimit('mask --signature')).toBeGreaterThan(timeLimit('go dark'));
    });

    it('never asks for the escape hatch itself', () => {
        expect(CHALLENGES).not.toContain('ghost');
    });
});

describe('Watcher encounters', () => {
    it('spaces interceptions out over many trips', () => {
        const { watcher, trip } = setup();
        const hits: boolean[] = [];
        for (let i = 0; i < 40; i++) {
            const hit = trip();
            hits.push(hit);
            if (hit) watcher.answer(watcher.snapshot().encounter!.phrase);
            watcher.arrive();
        }
        expect(hits[0]).toBe(false);
        expect(hits.some((hit, i) => hit && hits[i + 1])).toBe(false);
        const gaps = hits.map((h) => (h ? 'X' : '.')).join('');
        expect(gaps).not.toContain('....');
    });

    it('does not intercept a trip queued behind another', () => {
        const { watcher } = setup({ dice: { next: () => 0 } });
        expect(watcher.travel()).toBe(false);
        expect(watcher.travel()).toBe(false);
    });

    it('rewards a correct answer, forgiving case and spacing', () => {
        const { watcher, provoke, events } = setup();
        provoke();
        const { phrase } = watcher.snapshot().encounter!;
        expect(watcher.answer('nope')).toBe('rejected');
        expect(watcher.snapshot().encounter).toBeDefined();
        expect(watcher.answer(`  ${phrase.toUpperCase().replace(' ', '   ')} `)).toBe('evaded');
        expect(watcher.snapshot()).toMatchObject({ phase: 'withdrawing', integrity: 100 });
        expect(events).toEqual(['intercept', 'evaded']);
    });

    it('holds the clock during the lead-in, then damages on timeout', () => {
        const { watcher, provoke, run, events } = setup();
        provoke();
        const { limit } = watcher.snapshot().encounter!;
        run(RULES.lead);
        expect(watcher.snapshot().encounter!.remaining).toBeCloseTo(limit);
        run(limit + 0.2);
        expect(watcher.snapshot()).toMatchObject({
            encounter: undefined,
            phase: 'locked',
            integrity: 100 - RULES.damage,
            traced: false
        });
        expect(events).toContain('seen');
    });

    it('traces you on the third quick failure, and restores with a safe period', () => {
        const { watcher, miss, events, run, trip } = setup();
        for (let i = 0; i < 3; i++) {
            expect(watcher.snapshot().traced).toBe(false);
            miss();
        }
        expect(watcher.snapshot()).toMatchObject({ traced: true, integrity: 0, phase: 'locked' });
        expect(events).toContain('traced');
        run(60);
        expect(watcher.snapshot().integrity).toBe(0);

        watcher.restore();
        expect(watcher.snapshot()).toMatchObject({
            traced: false,
            integrity: 100,
            phase: 'dormant'
        });
        for (let i = 0; i < 12; i++) expect(trip()).toBe(false);
    });

    it('does not heal straight after being seen', () => {
        const { watcher, miss, run } = setup();
        miss();
        const hurt = watcher.snapshot().integrity;
        run(10);
        expect(watcher.snapshot().integrity).toBe(hurt);
    });

    it('heals slowly while quiet', () => {
        const { watcher, run } = setup({
            repository: repo('{"integrity":50,"ghost":false,"since":0}')
        });
        run(9);
        expect(watcher.snapshot().integrity).toBeCloseTo(53, 0);
    });

    it('can be switched off, even in the middle of an encounter', () => {
        const { watcher, provoke, trip, run } = setup();
        provoke();
        expect(watcher.answer('ghost')).toBe('ghosted');
        expect(watcher.snapshot()).toMatchObject({ ghost: true, encounter: undefined });
        run(30);
        watcher.arrive();
        expect(watcher.snapshot().integrity).toBe(100);
        for (let i = 0; i < 12; i++) expect(trip()).toBe(false);
    });

    it('never challenges where typing against the clock is unfair', () => {
        const { trip } = setup({
            settings: new Settings({ matches: (q) => q.includes('coarse') })
        });
        for (let i = 0; i < 12; i++) expect(trip()).toBe(false);
    });
});

describe('Watcher idle sightings', () => {
    it('stirs, searches and leaves without doing damage', () => {
        const { watcher, run, events } = setup();
        run(RULES.firstQuiet[1] + 1);
        expect(events[0]).toBe('stirring');
        run(RULES.phases.stirring + RULES.phases.searching + RULES.phases.withdrawing);
        expect(events).toEqual(['stirring', 'searching', 'gone']);
        expect(watcher.snapshot()).toMatchObject({ phase: 'dormant', integrity: 100 });
    });

    it('loses you when you move', () => {
        const { watcher, run } = setup();
        run(RULES.firstQuiet[1] + 1);
        watcher.travel();
        expect(watcher.snapshot().phase).toBe('dormant');
    });
});

describe('Watcher persistence', () => {
    it('remembers integrity and ghost mode, and ignores bad saves', () => {
        const repository = repo();
        const { watcher } = setup({ repository });
        watcher.setGhost(true);
        expect(new Watcher({ repository }).snapshot().ghost).toBe(true);
        const broken = new Watcher({ repository: repo('nonsense') });
        expect(broken.snapshot()).toMatchObject({ integrity: 100, ghost: false });
    });

    describe('as machines', () => {
        /** Trips until one is caught, each landing before the next. */
        const lockedOn = () => {
            const watcher = new Watcher({ repository: repo(), dice: { next: () => 0.01 } });
            for (let i = 0; i < 8; i++) {
                if (watcher.travel()) return watcher;
                watcher.arrive();
            }
            throw new Error('never caught');
        };

        it('runs its challenge inside being locked on, and only then', () => {
            const watcher = lockedOn();
            expect(watcher.phases.path()).toEqual(['watcher:locked', 'trial:lead']);

            watcher.tick(RULES.lead + 0.1);
            expect(watcher.phases.path()).toEqual(['watcher:locked', 'trial:timed']);

            watcher.answer(watcher.snapshot().encounter!.phrase);
            expect(watcher.phases.path()).toEqual(['watcher:withdrawing']);
            expect(watcher.snapshot().encounter).toBeUndefined();
        });

        it('cannot be sent away, acted upon or provoked while it has you', () => {
            const watcher = lockedOn();

            watcher.dismiss();
            watcher.provoke();
            expect(watcher.phases.state).toBe('locked');
            expect(watcher.snapshot().encounter).toBeDefined();
        });

        it('ends a challenge when a stage takes over, whichever part it acts', () => {
            const watcher = lockedOn();

            watcher.script('locked');

            expect(watcher.snapshot()).toMatchObject({ phase: 'locked', encounter: undefined });
            expect(watcher.phases.path()).toEqual(['watcher:locked', 'trial:free']);
        });

        it('shows a stage’s part in the same update as its phase', () => {
            const watcher = new Watcher({ repository: repo(), dice: { next: () => 0.5 } });
            const seen: string[] = [];
            watcher.subscribe(({ phase, kind, appearance }) => seen.push(`${phase}/${kind}/${appearance}`));
            seen.length = 0;

            watcher.script('searching');
            watcher.script('searching');

            expect(seen).toEqual(['searching/idle/1', 'searching/idle/1']);
        });

        it('holds a trace until the alias is replaced, whatever is done meanwhile', () => {
            const watcher = lockedOn();
            for (let n = 0; n < 3; n++) {
                watcher.tick(RULES.lead + 0.1);
                watcher.tick(timeLimit(watcher.snapshot().encounter?.phrase ?? 'go dark') + 1);
                if (watcher.snapshot().traced) break;
                // seen, so not traced yet: another interception comes
                watcher.script('dormant');
                for (let i = 0; i < 8 && !watcher.travel(); i++) watcher.arrive();
            }
            expect(watcher.snapshot().traced).toBe(true);
            expect(watcher.phases.path()).toEqual(['watcher:locked', 'trial:traced']);

            watcher.dismiss();
            watcher.script('dormant');
            watcher.tick(60);
            expect(watcher.answer('anything')).toBeUndefined();
            expect(watcher.phases.path()).toEqual(['watcher:locked', 'trial:traced']);

            watcher.restore();
            expect(watcher.snapshot()).toMatchObject({ traced: false, phase: 'dormant' });
            expect(watcher.phases.path()).toEqual(['watcher:dormant']);
        });

        it('keeps ghost mode as a machine of its own, beside the round', () => {
            const watcher = new Watcher({ repository: repo(), dice: { next: () => 0.5 } });
            watcher.setGhost(true);
            expect(watcher.presence.state).toBe('ghost');
            expect(watcher.snapshot().ghost).toBe(true);

            watcher.provoke();
            expect(watcher.phases.state).toBe('stirring');
            watcher.setGhost(false);
            expect(watcher.presence.state).toBe('visible');
        });
    });
});

describe('an ambush on the way', () => {
    const eye = { source: 'eye', phrases: ['go dark'], also: ['skip'] } as const;

    it('challenges with no trip about it, from its own phrases', () => {
        const { watcher, events, run } = setup();
        expect(watcher.ambush(eye)).toBe(true);
        const { encounter } = watcher.snapshot();
        expect(encounter).toMatchObject({ source: 'eye', phrase: 'go dark', also: ['skip'] });
        expect(encounter!.limit).toBe(timeLimit('go dark'));
        expect(events).toContain('intercept');
        run(30);
        expect(events).toContain('seen');
        expect(watcher.snapshot().integrity).toBeLessThan(RULES.maxIntegrity - RULES.damage + 1);
    });

    it('lets the other words out of it, for no reward and no cost', () => {
        const { watcher, events, run } = setup();
        watcher.ambush(eye);
        run(1);
        watcher.scare(20, 0);
        const before = watcher.snapshot().integrity;
        expect(watcher.answer('  SKIP ')).toBe('escaped');
        expect(watcher.snapshot().encounter).toBeUndefined();
        expect(watcher.snapshot().integrity).toBe(before);
        expect(events).toContain('escaped');
    });

    it('takes the phrase like any other, and nothing it did not offer', () => {
        const { watcher } = setup();
        watcher.ambush({ ...eye, also: [] });
        expect(watcher.answer('hide')).toBe('rejected');
        expect(watcher.answer('go dark')).toBe('evaded');
    });

    it('waits for as long as it takes where there is no clock', () => {
        const { watcher, run } = setup();
        watcher.ambush({ ...eye, timed: false });
        run(600, 0.5);
        expect(watcher.snapshot().encounter?.phrase).toBe('go dark');
        expect(watcher.snapshot().integrity).toBe(RULES.maxIntegrity);
    });

    it('asks nothing in the safe spell, and says that it is in it', () => {
        const { watcher, run } = setup();
        watcher.restore();
        expect(watcher.sheltered).toBe(true);
        expect(watcher.ambush(eye)).toBe(false);
        run(RULES.grace + 1, 0.5);
        expect(watcher.sheltered).toBe(false);
        expect(watcher.ambush(eye)).toBe(true);
    });

    it('asks nothing of a ghost, nor twice at once', () => {
        const { watcher } = setup();
        expect(watcher.ambush(eye)).toBe(true);
        expect(watcher.ambush(eye)).toBe(false);
        watcher.setGhost(true);
        expect(watcher.ambush(eye)).toBe(false);
    });

    it('is asked on a screen with no keyboard too: its answers can be tapped', () => {
        const { watcher } = setup({
            settings: new Settings({ matches: (q) => q.includes('coarse') })
        });
        expect(watcher.ambush(eye)).toBe(true);
    });
});
