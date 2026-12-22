import { describe, expect, it } from 'vitest';
import { seededRandom } from '#lib/_test/random';
import { DECOY_CALL, DECOY_LINE, FLICKER_MAX, flickerAt, TURN_LAG, HOLDING, LAMPS_AFTER, LAMPS_BEFORE, timesOf, Walk, WALK_LOOKS, type WalkView } from './walk';

const FRAME = 1 / 30;

const walkOf = (reduced = false, seed = 3) => {
    const walk = new Walk({ seed, reduced });
    walk.at('roam');
    return walk;
};

/** Down the road toward the door, passing each stand in turn. */
const goToDoor = (walk: Walk, stands = ['stall', 'cafe', 'lane1']) => stands.forEach((s) => walk.passed(s, 'door'));

/** Runs until `stop`, a frame at a time, handing back every view. */
const run = (walk: Walk, seconds: number, typing = false, each?: (view: WalkView) => void) => {
    const views: WalkView[] = [];
    for (let t = 0; t < seconds; t += FRAME) {
        walk.tick(FRAME, typing);
        const view = walk.view();
        views.push(view);
        each?.(view);
    }
    return views;
};

/** The whole walk, to the second alley's end, and the views of every frame of it. */
const wholeWalk = (reduced: boolean, seed = 3) => {
    const walk = walkOf(reduced, seed);
    goToDoor(walk);
    const views = run(walk, 30);
    walk.passed('lane2', 'door');
    return { walk, views: [...views, ...run(walk, 30)] };
};

describe('the first walk: its places', () => {
    it('begins waiting, and goes by the stall and the espresso bar to the first alley', () => {
        const walk = walkOf();
        expect(walk.node).toBe('start');
        walk.passed('stall', 'door');
        expect(walk.node).toBe('shops');
        walk.passed('cafe', 'door');
        expect(walk.node).toBe('shops');
        walk.passed('lane1', 'door');
        expect(walk.node).toBe('firstStop');
        expect(walk.view().holding).toBe(true);
    });

    it('halts at the first alley, flickers, shows the eyes, lets go, halts at the second, and ends', () => {
        const walk = walkOf();
        goToDoor(walk);
        const seen: string[] = [walk.node];
        const note = () => walk.node !== seen.at(-1) && seen.push(walk.node);
        run(walk, 20, false, note);
        expect(seen).toEqual(['firstStop', 'firstFlicker', 'firstEyes', 'firstRelease']);
        walk.passed('lane2', 'door');
        run(walk, 30, false, note);
        expect(seen.slice(4)).toEqual(['secondStop', 'secondFlash', 'secondJump', 'secondDecoy', 'secondLookback', 'secondGone', 'done']);
    });

    it('lets the walker go the moment each stop is over, and not before', () => {
        const { views } = wholeWalk(false);
        const held = views.map((v) => v.holding);
        expect(held.includes(true) && held.includes(false)).toBe(true);
        // never held once the end is reached
        expect(views.at(-1)!.holding).toBe(false);
        expect(HOLDING).not.toContain('firstRelease');
        expect(HOLDING).not.toContain('secondGone');
    });

    it('never plays going back up the road, or from a stand that is not bound down it', () => {
        const walk = walkOf();
        walk.passed('lane1', 'mouth');
        walk.passed('lane1', undefined);
        walk.passed('lane1', 'carriage');
        expect(walk.node).toBe('start');
        walk.passed('lane2', 'cafe');
        expect(walk.node).toBe('start');
    });

    it('plays the second alone when the first was never passed, and once only', () => {
        const walk = walkOf();
        walk.passed('lane2', 'door');
        expect(walk.node).toBe('secondStop');
        run(walk, 30);
        expect(walk.node).toBe('done');
        goToDoor(walk);
        walk.passed('lane2', 'door');
        expect(walk.node).toBe('done');
        expect(walk.view().holding).toBe(false);
    });

    it('does not run before the street’s own beat, and is used up by the arcade', () => {
        const walk = new Walk({ seed: 3, reduced: false });
        walk.at('platform');
        goToDoor(walk);
        expect(walk.node).toBe('start');
        walk.at('roam');
        goToDoor(walk);
        expect(walk.node).toBe('firstStop');
        walk.at('arcade');
        expect(walk.node).toBe('done');
        expect(walk.view().holding).toBe(false);
        walk.at('roam');
        goToDoor(walk);
        expect(walk.node).toBe('done');
    });

    it('is used up by leaving the arcade before it was ever walked', () => {
        const walk = walkOf();
        walk.at('leave');
        expect(walk.node).toBe('done');
        walk.at('roam');
        goToDoor(walk);
        expect(walk.node).toBe('done');
    });

    it('can be walked again by a new visit', () => {
        const walk = walkOf();
        goToDoor(walk);
        run(walk, 30);
        walk.reset();
        expect(walk.node).toBe('start');
        goToDoor(walk);
        expect(walk.node).toBe('firstStop');
    });
});

describe('the first walk: nothing locks', () => {
    it.each(['firstStop', 'firstFlicker', 'firstEyes'] as const)('lets any typed word end the first stop from %s', (stop) => {
        const walk = walkOf();
        goToDoor(walk);
        for (let guard = 0; walk.node !== stop && guard < 1000; guard++) walk.tick(FRAME, false);
        expect(walk.node).toBe(stop);
        walk.typed();
        expect(walk.node).toBe('firstRelease');
        expect(walk.view().holding).toBe(false);
    });

    it.each(['secondStop', 'secondFlash', 'secondJump', 'secondDecoy', 'secondLookback'] as const)('lets any typed word end the second from %s', (stop) => {
        const walk = walkOf();
        walk.passed('lane2', 'door');
        for (let guard = 0; walk.node !== stop && guard < 1000; guard++) walk.tick(FRAME, false);
        expect(walk.node).toBe(stop);
        walk.typed();
        expect(HOLDING.includes(walk.node) && walk.node === stop).toBe(false);
        for (let guard = 0; walk.node !== 'done' && guard < 1000; guard++) walk.tick(FRAME, false);
        expect(walk.node).toBe('done');
        expect(walk.view().holding).toBe(false);
    });

    it('lets go on its own, whatever is typed or not, within a minute of any place', () => {
        const walk = walkOf();
        goToDoor(walk);
        walk.passed('lane2', 'door');
        run(walk, 60, true);
        expect(walk.view().holding).toBe(false);
    });

    it('does nothing with a word before the first alley', () => {
        const walk = walkOf();
        walk.typed();
        expect(walk.node).toBe('start');
    });
});

describe('the first walk: its timing is seeded', () => {
    it('gives the same times for a seed and others for another', () => {
        expect(timesOf(7)).toEqual(timesOf(7));
        expect(timesOf(7)).not.toEqual(timesOf(8));
    });

    it('keeps every time to its bounds, whatever the seed', () => {
        const random = seededRandom(5);
        for (let i = 0; i < 60; i++) {
            const t = timesOf(Math.floor(random() * 1e6));
            expect(t.firstFlicker).toBeLessThanOrEqual(FLICKER_MAX);
            expect(t.firstFlicker).toBeGreaterThanOrEqual(3);
            for (const seconds of Object.values(t)) expect(seconds).toBeGreaterThan(0);
            // the whole of both stops, and the line, is a short wait, never a lock
            expect(t.firstStop + t.firstFlicker + t.firstEyes + t.secondStop + t.secondFlash + t.secondJump + t.secondDecoy + t.secondLookback).toBeLessThan(35);
        }
    });

    it('flickers the same each time and lit about as often as it says', () => {
        expect(flickerAt(4, 1.234)).toBe(flickerAt(4, 1.234));
        const lit = Array.from({ length: 2000 }, (_, i) => flickerAt(4, i * 0.09)).filter((v) => v === 1).length / 2000;
        expect(lit).toBeGreaterThan(0.38);
        expect(lit).toBeLessThan(0.52);
    });

    it('plays the same walk, frame for frame, for the same seed', () => {
        expect(wholeWalk(false, 11).views).toEqual(wholeWalk(false, 11).views);
        expect(wholeWalk(false, 11).views).not.toEqual(wholeWalk(false, 12).views);
    });
});

describe('the first walk: the figure and the light', () => {
    const { views } = wholeWalk(false);

    it('is dark in the first alley before, steady and lit in the second, and settled after', () => {
        expect(views[0].lamps[0]).toBe(0);
        expect(LAMPS_BEFORE).toEqual([0, 0.85]);
        expect(views.at(-1)!.lamps).toEqual(LAMPS_AFTER);
    });

    it('shows the figure only in light, never in two places, and never red (it has no red in it)', () => {
        for (const v of views) {
            v.seen.forEach((s, i) => {
                const lamp = i === 0 ? v.lamps[0] : v.lamps[1];
                if (s > 0) expect(lamp).toBeGreaterThanOrEqual(1);
            });
            expect(v.seen[1] + v.seen[2]).toBeLessThanOrEqual(1);
            expect(v.seen[0] + v.seen[1] + v.seen[2]).toBeLessThanOrEqual(1);
        }
    });

    it('is seen in all three of its places, the third torn and the others not', () => {
        for (const i of [0, 1, 2]) expect(views.some((v) => v.seen[i] > 0)).toBe(true);
        expect(views.some((v) => v.seen[2] > 0 && v.tear > 0)).toBe(true);
        expect(views.filter((v) => v.tear > 0).every((v) => v.seen[2] > 0)).toBe(true);
    });

    it('moves only in the dark: nearer after a frame with nothing seen, never while seen and lit', () => {
        let last = [0, 0, 0];
        let gap = true;
        for (const v of views) {
            const now = v.seen;
            const sum = now[0] + now[1] + now[2];
            if (sum === 0) gap = true;
            else {
                // a place not seen the frame before is entered from nothing seen at all
                const placed = now.findIndex((s) => s > 0);
                if (last[placed] === 0) expect(gap).toBe(true);
                gap = false;
            }
            last = [...now];
        }
    });

    it('is out of sight, the light steady, when the head comes back to the second alley', () => {
        const walk = walkOf();
        walk.passed('lane2', 'door');
        for (let guard = 0; walk.node !== 'secondLookback' && guard < 2000; guard++) walk.tick(FRAME, false);
        const view = walk.view();
        expect(view.look).toBe(WALK_LOOKS.second);
        expect(view.seen).toEqual([0, 0, 0]);
        expect(view.lamps[1]).toBe(LAMPS_AFTER[1]);
        expect(view.tear).toBe(0);
    });

    it('turns the head to each alley, and holds it there through the decoy (the glance is the line’s)', () => {
        const looks: (string | undefined)[] = [];
        for (const v of views) if (v.look !== looks.at(-1)) looks.push(v.look);
        expect(looks).toEqual([WALK_LOOKS.first, undefined, WALK_LOOKS.second, undefined]);
    });

    it('lets go of the head whenever the walk is not holding', () => {
        for (const v of views.filter((w) => !w.holding)) expect(v.look).toBeUndefined();
    });
});

describe('the first walk: WINSLOW’s line', () => {
    it('is said once, on the decoy, in his own words', () => {
        const walk = walkOf();
        walk.passed('lane2', 'door');
        const said: unknown[] = [];
        for (let t = 0; t < 30; t += FRAME) {
            walk.tick(FRAME, false);
            const line = walk.takeLine();
            if (line) said.push(line);
        }
        expect(said).toEqual([{ text: DECOY_LINE, call: DECOY_CALL }]);
        expect(DECOY_LINE).not.toMatch(/@|\d{3}|\bNinja\b/);
    });

    it('never plays over a line being typed: it waits, and its time counts from the saying', () => {
        const walk = walkOf();
        walk.passed('lane2', 'door');
        for (let guard = 0; walk.node !== 'secondDecoy' && guard < 2000; guard++) walk.tick(FRAME, false);
        run(walk, 20, true);
        expect(walk.node).toBe('secondDecoy');
        expect(walk.takeLine()).toBeUndefined();
        walk.tick(FRAME, false);
        expect(walk.takeLine()?.text).toBe(DECOY_LINE);
        run(walk, timesOf(3).secondDecoy + 1);
        expect(walk.node).not.toBe('secondDecoy');
    });

    it('is not said at all if a word is typed before it', () => {
        const walk = walkOf();
        walk.passed('lane2', 'door');
        for (let guard = 0; walk.node !== 'secondDecoy' && guard < 2000; guard++) walk.tick(FRAME, true);
        walk.typed();
        expect(walk.takeLine()).toBeUndefined();
        expect(walk.node).toBe('secondLookback');
    });

    it('keeps the head on the alley the whole decoy, so the glance it is called by ends back on it', () => {
        const walk = walkOf();
        walk.passed('lane2', 'door');
        for (let guard = 0; walk.node !== 'secondDecoy' && guard < 2000; guard++) walk.tick(FRAME, false);
        while (walk.node === 'secondDecoy') {
            expect(walk.view().look).toBe(WALK_LOOKS.second);
            walk.tick(FRAME, false);
        }
        expect(walk.node).toBe('secondLookback');
        expect(walk.view().look).toBe(WALK_LOOKS.second);
    });

    it('is as long as the head holds a glance, whatever the seed', () => {
        for (const seed of [1, 2, 3, 4, 5]) expect(Math.abs(timesOf(seed).secondDecoy - 3.5)).toBeLessThanOrEqual(0.1);
    });
});

describe('the first walk: under reduced motion', () => {
    const { views } = wholeWalk(true);

    it('has no flicker, flash or tear: the lamp steady and dim, in only a few values', () => {
        expect(views.every((v) => v.tear === 0)).toBe(true);
        const values = new Set(views.flatMap((v) => v.lamps));
        expect([...values].sort()).toEqual([0.3, 0.35, 0.85, 0.9]);
    });

    it('has the figure simply there once the head has come round, and gone only once the walk is on and the head turned', () => {
        for (let i = 1; i < views.length; i++) {
            const [was, now] = [views[i - 1], views[i]];
            for (const k of [0, 1, 2]) {
                // it comes while the head is still coming round, or goes with the head already turned away
                if (was.seen[k] === 0 && now.seen[k] > 0) expect(now.holding).toBe(true);
                if (was.seen[k] > 0 && now.seen[k] === 0) expect(now.look).toBeUndefined();
            }
        }
        expect(views.some((v) => v.seen[0] > 0)).toBe(true);
        expect(views.some((v) => v.seen[1] > 0)).toBe(true);
    });

    it('says the line but does not call the head from the second alley', () => {
        const walk = walkOf(true);
        walk.passed('lane2', 'door');
        let said: ReturnType<Walk['takeLine']>;
        for (let t = 0; t < 30; t += FRAME) {
            walk.tick(FRAME, false);
            said ??= walk.takeLine();
        }
        expect(said).toEqual({ text: DECOY_LINE, call: undefined });
    });

    it('keeps the figure for the time it takes the head to turn from it', () => {
        const walk = walkOf(true);
        goToDoor(walk);
        for (let guard = 0; walk.node !== 'firstRelease' && guard < 2000; guard++) walk.tick(FRAME, false);
        expect(walk.view().seen[0]).toBe(1);
        run(walk, TURN_LAG + 0.2);
        expect(walk.view().seen[0]).toBe(0);
    });
});
