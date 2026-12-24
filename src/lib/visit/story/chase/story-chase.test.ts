import { describe, expect, it, vi } from 'vitest';
import { hurlsOf, LEG_SECONDS, legOf, Processes, STRUCK_SECONDS, type Prize } from '#lib/visit/street';
import { QUICK } from '#lib/visit/street';
import { Chase } from './story-chase';
import { ChaseDodges } from './chase-hurls';

/** Nothing thrown: the tests of the fights and legs (what is thrown is tested in `story.test.ts`). */
class Unthrown extends ChaseDodges {
    override start = () => undefined;
}
import { BOUGHT } from '#lib/visit/story/script/lines';
import { BEATS, type Beat } from '#lib/visit/story/script/story-script';
import type { StoryFact, StorySnapshot } from '#lib/visit/story/story';

const beatOf = (id: string) => BEATS.find((b) => b.id === id)!;

const setup = (carried: Prize[] = [], { clocked = true, thrown = false } = {}) => {
    const husks = new Processes();
    husks.start();
    let snap = { choices: undefined, advice: {}, serial: 0, quick: undefined, command: undefined } as unknown as StorySnapshot;
    let elapsed = 0;
    let rate = 1;
    let current: Beat | undefined;
    const facts: StoryFact[] = [];
    const said: { lines: string[]; error?: string }[] = [];
    const paces: number[] = [];
    const host = {
        snapshot: () => snap,
        set: vi.fn((patch: Partial<StorySnapshot>) => void (snap = { ...snap, ...patch })),
        emit: (fact: StoryFact) => void facts.push(fact),
        say: (lines: string[], error?: string) => void said.push({ lines, error }),
        pace: (r: number) => void ((rate = r), paces.push(r)),
        tell: vi.fn(),
        holds: (p: Prize) => carried.includes(p),
        beat: () => current,
        husks,
        elapsed: () => elapsed,
        setElapsed: (s: number) => void (elapsed = s),
        rate: () => rate,
        clocked: () => clocked
    };
    const chase = new Chase({ host, dodges: thrown ? undefined : new Unthrown() });
    chase.begin();
    /** A beat begins, and `seconds` of the wall pass (and the husks with them). */
    const arrive = (beat: Beat) => {
        current = beat;
        elapsed = 0;
        chase.arrive(beat);
    };
    const pass = (beat: Beat, seconds: number, next: () => void = () => {}) => {
        let result: unknown;
        for (let t = 0; t < seconds - 1e-9 && !result; t += 0.1) {
            elapsed += 0.1;
            husks.step(0.1 * rate, 0.1);
            result = chase.tick(beat, 'next' as never, 0.1);
        }
        if (result) next();
        return result;
    };
    return {
        chase,
        host,
        husks,
        facts,
        said,
        paces,
        arrive,
        pass,
        snap: () => snap,
        elapsed: () => elapsed,
        setSnap: (p: Partial<StorySnapshot>) => void (snap = { ...snap, ...p })
    };
};

const kinds = (facts: StoryFact[]) => facts.map((f) => f.type);

describe('Chase, a leg of the run', () => {
    it('offers the leg’s ways once its fights are over, slowing the world to choose', () => {
        const beat = beatOf('chase6');
        const s = setup();
        s.arrive(beat);
        s.pass(beat, 2);

        expect(s.snap().choices).toEqual(beat.ways!.map((w) => `cd ${w}`));
        expect(s.paces.at(-1)).toBeLessThan(1);
    });

    it('waits on a leg’s fights before offering its ways', () => {
        const beat = beatOf('chase1');
        const s = setup();
        s.arrive(beat);
        s.pass(beat, 0.5);

        expect(s.chase.fights).toHaveLength(beat.fights!.length);
        expect(s.snap().choices).toBeUndefined();
    });

    it('runs the way typed, says so, and ends the run on the next leg', () => {
        const beat = beatOf('chase6');
        const s = setup();
        s.arrive(beat);
        s.pass(beat, 2);
        const way = beat.ways![0];
        s.chase.run(beat, way);

        expect(s.chase.ran).toBe(way);
        expect(s.chase.running).toBeGreaterThan(0);
        expect(s.snap().choices).toBeUndefined();
        expect(s.facts).toContainEqual({ type: 'stood', place: 'hub', station: `run:${way}` });
        expect(s.pass(beat, 120)).toBe('next');
    });

    it('lets the shot cook: a cd typed while the deck is on its target goes once the body is gone', () => {
        const beat = beatOf('chase6');
        const s = setup();
        s.arrive(beat);
        s.chase.killing(beat, 'kill', []);
        const phase = () => s.facts.filter((f) => f.type === 'shot').at(-1) as { phase: string };
        let guard = 0;
        while (phase().phase !== 'dissolving' && guard++ < 100) s.pass(beat, 0.05);
        s.chase.run(beat, beat.ways![0]);
        expect(s.chase.running).toBeUndefined();
        expect(s.said.at(-1)!.lines[0]).toContain('still on it');
        s.pass(beat, 0.5);
        expect(s.chase.running).toBeUndefined();
        s.pass(beat, 1);

        expect(s.chase.ran).toBe(beat.ways![0]);
    });

    it('will not run twice, nor before there are ways, nor a way that is not offered', () => {
        const beat = beatOf('chase6');
        const s = setup();
        s.arrive(beat);
        s.chase.run(beat, 'fence');
        expect(s.said.at(-1)!.lines).toEqual(['not yet.']);
        s.pass(beat, 2);
        s.chase.run(beat, 'nowhere');
        expect(s.said.at(-1)!.error).toBe('no way to nowhere from here.');
        s.chase.run(beat, '');
        expect(s.said.at(-1)!.error).toBe('cd where?');
        s.chase.run(beat, beat.ways![0]);
        s.chase.run(beat, beat.ways![0]);

        expect(s.said.at(-1)!.lines).toEqual(['you are already running.']);
    });

    it('opens a way a prize in the pocket allows, and says what is seen', () => {
        const leg = [legOf('chase2'), legOf('chase3'), legOf('chase4'), legOf('chase5'), legOf('chase6'), legOf('chase7')].find((l) => l?.tools)!;
        const [word, tool] = Object.entries(leg.tools!)[0];
        const beat = beatOf(leg.id);
        const without = setup();
        without.arrive(beat);
        without.chase.offer(beat);
        const s = setup([tool!.needs]);
        s.arrive(beat);
        s.chase.offer(beat);

        expect(without.snap().choices).not.toContain(`cd ${word}`);
        expect(s.snap().choices).toContain(`cd ${word}`);
        expect(s.facts).toContainEqual(expect.objectContaining({ type: 'said', lines: expect.arrayContaining([tool!.offer]) }));
        s.chase.run(beat, word);
        expect(s.facts).toContainEqual({ type: 'said', lines: [tool!.used], show: true });
    });

    it('has the city take you if you dawdle, then throws you down the first way', () => {
        const beat = beatOf('chase6');
        const s = setup();
        s.arrive(beat);
        s.pass(beat, 2);
        s.setSnap({ choices: beat.ways!.map((w) => `cd ${w}`) });
        const waits = legOf(beat.id)!.waits ?? 0;
        for (let t = 0; t < LEG_SECONDS + waits + 1 && !s.chase.ran; t += 0.1) {
            s.husks.start();
            s.pass(beat, 0.1);
        }

        expect(s.facts).toContainEqual({ type: 'advanced', what: 'struck' });
        s.pass(beat, STRUCK_SECONDS + 0.5);
        expect(s.chase.ran).toBe(beat.ways![0]);
    });

    it('does not let it catch you under reduced motion', () => {
        const beat = beatOf('chase6');
        const s = setup([], { clocked: false });
        s.arrive(beat);
        s.pass(beat, LEG_SECONDS + 5);

        expect(s.facts.some((f) => f.type === 'advanced')).toBe(false);
    });

    it('spares you the first strike when the snow globe is in the pocket, and only the first', () => {
        const beat = beatOf('chase6');
        const s = setup(['globe']);
        s.arrive(beat);
        s.setSnap({ choices: [] });
        s.pass(beat, LEG_SECONDS + 3);
        expect(s.said[0].lines[0]).toContain('snow globe');
        s.arrive({ ...beatOf('fall'), quick: QUICK } as Beat);
        s.chase.resolve(0, 'hit');
        s.chase.resolve(1, 'hit');

        // the globe went on the first strike: the two hits after it both land
        expect(s.facts.filter((f) => f.type === 'advanced')).toHaveLength(2);
    });

    it('takes a lure as you go over, or at once', () => {
        const beat = beatOf('chase2');
        const s = setup();
        s.arrive(beat);
        const [first] = beat.ways!;
        s.setSnap({ choices: beat.ways!.map((w) => `cd ${w}`), advice: { [first]: ['watcher'] } as never });
        s.chase.run(beat, first);
        s.pass(beat, 60);

        expect(s.said.some((m) => m.error === 'it was a lure.')).toBe(true);
    });

    it('lets the voice you did not follow say a word', () => {
        const beat = { ...beatOf('chase6'), replies: { [beatOf('chase6').ways![0]]: { who: 'watcher', text: 'hm' } } } as unknown as Beat;
        const s = setup();
        s.arrive(beat);
        s.setSnap({ choices: [`cd ${beat.ways![0]}`] });
        s.chase.run(beat, beat.ways![0]);

        expect(s.snap().message).toEqual({ who: 'watcher', text: 'hm' });
        expect(s.snap().serial).toBe(1);
    });

    it('glances back at the pack on the leg that looks back, when the clock runs', () => {
        const beat = beatOf('chase2');
        const s = setup();
        s.arrive(beat);
        s.chase.offer(beat);

        expect(s.facts).toContainEqual({ type: 'acted', deed: { verb: 'glance', thing: 'pack' } });
    });
});

describe('Chase, the pack coming for you', () => {
    it('picks the first of those behind, never one already coming for you', () => {
        const s = setup();
        s.arrive(beatOf('chase3'));
        const one = s.chase.pick()!;

        expect(one).toMatchObject({ slot: 0 });
        expect(s.husks.list().find((h) => h.slot === one.slot)!.pid).toBe(one.pid);
    });

    it('makes a pounce come, says so, and has you if nothing is done', () => {
        const beat = beatOf('chase1');
        const s = setup();
        s.arrive(beat);
        s.pass(beat, 3);
        const coming = beat.fights![0].coming;
        expect(s.facts).toContainEqual({ type: 'said', lines: [coming], show: true });
        expect(s.snap().command).toMatch(/sudo kill/);
        s.pass(beat, 4);

        expect(s.facts).toContainEqual({ type: 'advanced', what: 'struck' });
        expect(kinds(s.facts)).toContain('acted');
    });

    it('is put down by killing it in time, buying seconds back on the clock', () => {
        const beat = beatOf('chase1');
        const s = setup();
        s.arrive(beat);
        s.pass(beat, 3);
        const word = s.snap().command!;
        const before = s.elapsed();
        s.chase.killing(beat, 'kill', word.split(' ').slice(2));
        // the beam lands once the charge is full
        expect(s.said.some((m) => /terminated/.test(m.lines[0]))).toBe(false);
        s.pass(beat, 2);

        expect(s.said.some((m) => /terminated/.test(m.lines[0]))).toBe(true);
        expect(s.facts).toContainEqual(expect.objectContaining({ type: 'acted', deed: expect.objectContaining({ verb: 'zap' }) }));
        // a second of the wall passed, and the kill bought its seconds back
        expect(s.elapsed()).toBeLessThan(before + 3);
        expect(s.host.tell).toHaveBeenCalled();
    });

    it('takes a bare kill of the husks and a pkill of all of them, once, then waits for sudo to cool', () => {
        const beat = beatOf('chase6');
        const s = setup();
        s.arrive(beat);
        s.chase.killing(beat, 'kill', ['husk']);
        s.pass(beat, 4.8);
        expect(s.said.at(-1)!.lines[0]).toMatch(/^husk \(\d+\) terminated/);
        s.chase.killing(beat, 'pkill', ['husk']);
        s.pass(beat, 4.8);
        expect(s.said.at(-1)!.lines[0]).toMatch(/husks terminated/);
        s.chase.killing(beat, 'pkill', ['husk']);

        expect(s.said.at(-2)!.error).toMatch(/./);
        expect(s.said.at(-1)!.lines[0]).toContain('one at a time');
    });

    it('says what is wrong with a kill that has no target, a wrong one, or a missing process', () => {
        const beat = beatOf('chase6');
        const s = setup();
        s.arrive(beat);
        s.chase.killing(beat, 'pkill', []);
        expect(s.said.at(-1)!.lines[0]).toContain('usage: sudo pkill husk');
        s.chase.killing(beat, 'pkill', ['cats']);
        expect(s.said.at(-1)!.error).toBe('pkill: cats: no process found');
        s.chase.killing(beat, 'kill', ['99999']);

        expect(s.said.at(-1)!.error).toContain('no such process');
    });

    it('takes a bare kill at what is nearest, once the charge is full, and loses a second typed while it is busy', () => {
        const beat = beatOf('chase6');
        const s = setup();
        s.arrive(beat);
        s.chase.killing(beat, 'kill', []);
        s.chase.killing(beat, 'kill', []);
        expect(s.said.at(-1)!.lines[0]).toContain('still charging');
        expect(s.facts).toContainEqual(expect.objectContaining({ type: 'shot', phase: 'charging' }));
        s.pass(beat, 4.8);

        expect(s.said.filter((m) => /terminated/.test(m.lines[0]))).toHaveLength(1);
        expect(s.facts).toContainEqual(expect.objectContaining({ type: 'shot', phase: 'dissolving' }));
        expect(s.facts.at(-1)).toEqual(expect.objectContaining({ type: 'shot', phase: 'idle' }));
    });

    it('takes a bare kill at one of the pack already running, never one still spawning', () => {
        const beat = beatOf('chase6');
        const s = setup();
        s.arrive(beat);
        const running = s.husks.list().filter((h) => h.state === 'running');
        expect(running.length).toBeGreaterThan(0);
        s.chase.killing(beat, 'kill', []);
        const shot = s.facts.find((f) => f.type === 'shot') as { slots: readonly number[] };

        expect(shot.slots).toHaveLength(1);
        expect(running.map((h) => h.slot)).toContain(shot.slots[0]);
    });

    it('lets the shot go if what it holds on is taken before it fires', () => {
        const beat = beatOf('chase6');
        const s = setup();
        s.arrive(beat);
        s.chase.killing(beat, 'kill', []);
        const phases = () => s.facts.filter((f) => f.type === 'shot').map((f) => (f as { phase: string }).phase);
        for (let i = 0; i < 60 && phases().at(-1) !== 'holding'; i++) s.pass(beat, 0.1);
        expect(phases().at(-1)).toBe('holding');
        const slot = (s.facts.find((f) => f.type === 'shot') as { slots: readonly number[] }).slots[0];
        s.husks.kill(s.husks.list().find((h) => h.slot === slot)!.pid);
        s.pass(beat, 0.1);

        expect(phases().at(-1)).toBe('idle');
        expect(phases()).not.toContain('firing');
    });

    it('still takes a kill under reduced motion: the same one word, the same shot, nothing against a clock', () => {
        const beat = beatOf('chase6');
        const s = setup([], { clocked: false });
        s.arrive(beat);
        s.chase.killing(beat, 'kill', []);
        s.pass(beat, 4.8);

        expect(s.said.filter((m) => /terminated/.test(m.lines[0]))).toHaveLength(1);
        expect(s.facts.filter((f) => f.type === 'shot').map((f) => (f as { phase: string }).phase)).toContain('dissolving');
    });

    it('tells the visor what is coming and when it is over, and the deck arm when to gather and refill', () => {
        const beat = beatOf('chase1');
        const s = setup();
        s.arrive(beat);
        s.pass(beat, 3);
        const incoming = s.facts.filter((f) => f.type === 'incoming');
        expect(incoming[0]).toMatchObject({ kind: 'attacking', slots: [expect.any(Number)] });
        s.chase.killing(beat, 'kill', []);
        s.pass(beat, 4.8);

        expect(s.facts.filter((f) => f.type === 'incoming').at(-1)).toMatchObject({ slots: [] });
        const verbs = s.facts.flatMap((f) => (f.type === 'acted' && f.deed ? [f.deed.verb] : []));
        expect(verbs.indexOf('charge')).toBeLessThan(verbs.indexOf('zap'));
        expect(verbs.indexOf('zap')).toBeLessThan(verbs.indexOf('recharge'));
    });

    it('throws a punch with the right arm: a wind-up as it begins, the hit as it lands, and no deck charge to show', () => {
        const beat = beatOf('chase2');
        const s = setup();
        s.arrive(beat);
        s.pass(beat, 4);
        s.chase.striking(beat);
        s.pass(beat, 1);

        const verbs = s.facts.flatMap((f) => (f.type === 'acted' && f.deed ? [f.deed.verb] : []));
        expect(verbs.indexOf('wind')).toBeGreaterThanOrEqual(0);
        expect(verbs.indexOf('wind')).toBeLessThan(verbs.indexOf('punch'));
        expect(verbs).not.toContain('charge');
        expect(verbs).not.toContain('recharge');
        const shots = s.facts.filter((f) => f.type === 'shot' && f.phase !== 'idle');
        expect(shots.length).toBeGreaterThan(0);
        expect(shots.every((f) => f.type === 'shot' && f.punch)).toBe(true);
    });

    it('refuses to run from one that is on you', () => {
        const beat = beatOf('chase1');
        const s = setup();
        s.arrive(beat);
        s.pass(beat, 3);
        s.setSnap({ choices: ['cd awnings'] });
        s.chase.run(beat, 'awnings');

        expect(s.said.at(-1)!.lines[0]).toMatch(/^it is on you/);
    });

    it('strikes one in reach with the right hand, or says there is none', () => {
        const beat = beatOf('chase2');
        const s = setup();
        s.arrive(beat);
        s.chase.striking(beat);
        expect(s.said.at(-1)!.error).toBe('strike: nothing in reach.');
        s.pass(beat, 4);
        s.chase.striking(beat);

        const fight = s.chase.fights[0];
        expect(s.facts.some((f) => f.type === 'acted' && f.deed?.verb === 'punch') || fight.machine.is('open', 'struck')).toBe(true);
    });

    it('puts the pack’s fights away when a beat begins and leaves them evaded', () => {
        const beat = beatOf('chase1');
        const s = setup();
        s.arrive(beat);
        s.pass(beat, 3);
        const [fight] = s.chase.fights;
        s.arrive(beatOf('chase6'));

        expect(fight.machine.is('evaded')).toBe(true);
        expect(s.chase.fights).toEqual([]);
    });

    it('slows the world to what the live fight wants, and a block puts a fight in the way of a run', () => {
        const beat = beatOf('chase2');
        expect(beat.block).toBeTruthy();
        const s = setup();
        s.arrive(beat);
        s.pass(beat, 12);
        s.setSnap({ choices: beat.ways!.map((w) => `cd ${w}`) });
        for (const f of s.chase.fights) f.send({ type: 'left' });
        const blocked = beat.ways!.find((w) => w === 'stall') ?? beat.ways![0];
        s.chase.run(beat, blocked);
        s.pass(beat, 60);

        expect(s.chase.fights.some((f) => f.spec.kind === 'block')).toBe(true);
    });
});

describe('Chase, the fall', () => {
    const fall = () => ({ ...beatOf('fall'), quick: QUICK }) as Beat;

    it('opens each quick-time event at its moment, saying what comes and the word to type', () => {
        const beat = fall();
        const s = setup();
        s.arrive(beat);
        (s.host as { elapsed: () => number }).elapsed = () => QUICK[0].at + 0.5;
        s.chase.quickTick();

        expect(s.chase.quickOpen).toBe(0);
        expect(s.facts).toContainEqual({ type: 'said', lines: [QUICK[0].coming], show: true });
        expect(s.facts).toContainEqual({ type: 'threatened', attack: QUICK[0].attack, seconds: QUICK[0].seconds });
        expect(s.snap().command).toBe(QUICK[0].word);
        expect(s.snap().quick).toMatchObject({ word: QUICK[0].word });
    });

    it('hits if it runs out, and dodges when nothing runs against a clock', () => {
        const hit = setup();
        hit.arrive(fall());
        (hit.host as { elapsed: () => number }).elapsed = () => QUICK[0].at + 0.1;
        hit.chase.quickTick();
        (hit.host as { elapsed: () => number }).elapsed = () => QUICK[0].at + QUICK[0].seconds + 1;
        hit.chase.quickTick();
        expect(hit.facts).toContainEqual({ type: 'advanced', what: 'struck' });
        expect(hit.said.at(-1)!.error).toBe('it hit you.');
        const calm = setup([], { clocked: false });
        calm.arrive(fall());
        (calm.host as { elapsed: () => number }).elapsed = () => QUICK[0].at + QUICK[0].seconds + 1;
        calm.chase.quickTick();

        expect(calm.facts.some((f) => f.type === 'advanced')).toBe(false);
        expect(calm.said.at(-1)!.lines[0]).toContain('twist clear');
    });

    it('is twisted clear when typed in time, and the globe takes one hit', () => {
        const s = setup(['globe']);
        s.arrive(fall());
        s.chase.resolve(0, 'dodge');
        expect(s.facts).toContainEqual(expect.objectContaining({ type: 'acted', gesture: 'dodge' }));
        s.chase.resolve(1, 'hit');
        expect(s.said.at(-1)!.lines[0]).toContain('snow globe');
        s.chase.resolve(2, 'hit');

        expect(s.said.at(-1)!.error).toBe('it hit you.');
    });

    it('does nothing when none is due', () => {
        const s = setup();
        s.arrive(fall());
        s.chase.quickTick();

        expect(s.chase.quickOpen).toBeUndefined();
        expect(BOUGHT).toBeGreaterThan(0);
    });
});

describe('Chase, what is thrown on a run', () => {
    it('slows the world while it comes, and does not end the run till it is done with', () => {
        const beat = beatOf('chase1');
        const s = setup([], { thrown: true });
        s.arrive(beat);
        // the first thing, thrown where the street turned: let it land
        s.pass(beat, 5);
        for (let i = 0; i < 100 && !s.snap().choices; i++) s.pass(beat, 0.1, () => {});
        s.setSnap({ choices: ['cd crossing'] });
        s.chase.run(beat, 'crossing');
        // on: the world slows, and the run holds short of its end until it lands
        let slowed = false;
        let result: unknown;
        for (let t = 0; t < 30 && !result; t += 0.1) {
            result = s.pass(beat, 0.1);
            if (s.chase.throwing) {
                slowed ||= s.paces.at(-1) === 0.15;
                expect(s.chase.running).toBeGreaterThan(0);
            }
        }
        expect(slowed).toBe(true);
        expect(result).toBe('next');
        expect(s.facts.filter((f) => f.type === 'hurled' && f.phase === 'hit' && f.way === 'crossing')).toHaveLength(hurlsOf('crossing').length);
    });

    it('throws nothing where nothing runs against a clock', () => {
        const beat = beatOf('chase1');
        const s = setup([], { thrown: true, clocked: false });
        s.arrive(beat);
        s.pass(beat, 5);
        expect(s.chase.dodges).toEqual([]);
        expect(s.facts.some((f) => f.type === 'hurled')).toBe(false);
    });
});
