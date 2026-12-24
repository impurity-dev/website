import { describe, expect, it } from 'vitest';
import { seededRandom } from '#lib/_test/random';
import { POSTS } from '#lib/visit/street/buildings/lanes';
import { RESCAN, STEPS, DECOY_CALL, DECOY_LINE, FLICKER_MAX, flickerAt, HOLDING, LAMPS_AFTER, LAMPS_BEFORE, timesOf, Walk, WALK_LOOKS, type WalkCue, type WalkView } from './walk';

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

describe('the glitch outside the arcade', () => {
    it('scans him again, flickering, and only then draws the head off', () => {
        const walk = walkOf();
        goToDoor(walk);
        const cues: WalkCue[] = [];
        const views = run(walk, 30, false, () => cues.push(...walk.takeCues()));
        const away = views.filter((v) => v.node === 'firstAway');
        const rescans = away.filter((v) => v.rescan);
        expect(rescans.length).toBeGreaterThan(RESCAN * 20);
        expect(new Set(rescans.map((v) => v.rescan))).toEqual(new Set(['lit', 'dark']));
        expect(away.filter((v) => !v.rescan).length).toBeGreaterThan(0);
        // the head is called away once, and not before the scan is done
        expect(cues.filter((c) => c.kind === 'away')).toHaveLength(1);
        expect(views.filter((v) => v.node !== 'firstAway').every((v) => !v.rescan)).toBe(true);
    });

    it('is steady under reduced motion', () => {
        const walk = walkOf(true);
        goToDoor(walk);
        const views = run(walk, 30);
        expect(views.filter((v) => v.rescan).every((v) => v.rescan === 'lit')).toBe(true);
    });
});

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
        expect(seen).toEqual(['firstStop', 'firstKnock', 'firstFlicker', 'firstEyes', 'firstAway', 'firstBack', 'firstRelease']);
        walk.passed('lane2', 'door');
        run(walk, 30, false, note);
        expect(seen.slice(7)).toEqual(['secondStop', 'secondDown', 'secondFlash', 'secondJump', 'secondDecoy', 'secondLookback', 'secondGone', 'done']);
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
            expect(t.firstFlicker).toBeGreaterThanOrEqual(1);
            // the lamp is out and he looks round soon: within four seconds of the halt
            expect(t.firstStop + t.firstFlicker).toBeLessThan(4);
            // the steps down the second alley are the same each time, each quicker than the last
            expect(t.secondFlash).toBeCloseTo(
                STEPS.slice(0, 3).reduce((a, b) => a + b, 0),
                6
            );
            for (const seconds of Object.values(t)) expect(seconds).toBeGreaterThan(0);
            // the whole of both stops, and the line, is a short wait, never a lock
            expect(
                t.firstStop + t.firstFlicker + t.firstEyes + t.firstAway + t.firstBack + t.secondStop + t.secondFlash + t.secondJump + t.secondDecoy + t.secondLookback
            ).toBeLessThan(40);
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

describe('the first walk: the man and the light', () => {
    const { views } = wholeWalk(false);
    const posts = POSTS.length;

    it('has the first alley’s lamp lit over him before, low after, and the second alley dark and empty all the way', () => {
        expect(views[0].lamps).toEqual(LAMPS_BEFORE);
        expect(LAMPS_BEFORE[0]).toBeGreaterThan(LAMPS_AFTER[0]);
        expect(LAMPS_BEFORE.slice(1).every((l) => l === 0)).toBe(true);
        expect(views.at(-1)!.lamps).toEqual(LAMPS_AFTER);
        expect(LAMPS_AFTER.slice(1).every((l) => l === 0)).toBe(true);
        expect(views[0].lamps).toHaveLength(1 + posts);
    });

    it('has him smoking under the lamp, the lamp flickering out, then in the dark him looking round, then the zoom, then being drawn off, then smoking again', () => {
        const walk = walkOf(false, 3);
        goToDoor(walk);
        const seenAt: Record<string, WalkView[]> = {};
        run(walk, 30, false, (v) => (seenAt[v.node] ??= []).push(v));
        // lit and smoking at the halt; the lamp goes out in the flicker
        expect(seenAt.firstStop.every((v) => v.lamps[0] > 0 && v.seen[0] === 0 && v.zoom === 0)).toBe(true);
        expect(seenAt.firstFlicker.at(-1)!.lamps[0]).toBe(0);
        expect(new Set(seenAt.firstFlicker.map((v) => v.lamps[0])).size).toBeGreaterThan(1);
        // in the dark he looks round sharply (a step, 0 then 1), and the zoom comes after it, never before
        const eyes = seenAt.firstEyes;
        expect(eyes.every((v) => v.lamps[0] === 0)).toBe(true);
        expect(eyes[0].seen[0]).toBe(0);
        expect(eyes.at(-1)!.seen[0]).toBe(1);
        expect(new Set(eyes.map((v) => v.seen[0]))).toEqual(new Set([0, 1]));
        const glared = eyes.findIndex((v) => v.seen[0] > 0);
        const zoomed = eyes.findIndex((v) => v.zoom > 0);
        expect(zoomed).toBeGreaterThan(glared);
        expect(eyes.at(-1)!.zoom).toBeGreaterThan(0.5);
        // drawn off: no longer looking round, the zoom let go, and the lamp back on over him; then he is smoking when the head is back
        for (const v of [...seenAt.firstAway, ...seenAt.firstBack, ...seenAt.firstRelease]) expect(v.seen[0]).toBe(0);
        expect(seenAt.firstAway.every((v) => v.zoom === 0)).toBe(true);
        expect(seenAt.firstAway.at(-1)!.lamps[0]).toBeGreaterThan(0);
        expect(seenAt.firstBack.every((v) => v.lamps[0] === LAMPS_AFTER[0])).toBe(true);
        // he is seen glaring only in the eyes
        for (const v of views.filter((w) => w.seen[0] > 0)) expect(v.node).toBe('firstEyes');
    });

    it('is not in the second alley while its light flickers off, then under the farthest post, then each nearer one in turn, one at a time', () => {
        const walk = walkOf(false, 3);
        goToDoor(walk);
        run(walk, 40);
        walk.passed('lane2', 'door');
        const stop: WalkView[] = [];
        run(walk, timesOf(3).secondStop - 0.1, false, (v) => stop.push(v));
        expect(stop.every((v) => v.seen.every((s) => s === 0))).toBe(true);
        // the light by the mouth flickers, and is out at the end
        expect(new Set(stop.map((v) => v.lamps[posts])).size).toBeGreaterThan(1);
        expect(stop.at(-1)!.lamps[posts]).toBe(0);
        const steps: WalkView[] = [];
        run(walk, timesOf(3).secondDown + timesOf(3).secondFlash + timesOf(3).secondJump, false, (v) => steps.push(v));
        const order = steps.filter((v) => v.seen.slice(1).some(Boolean)).map((v) => v.seen.slice(1).indexOf(1));
        expect([...new Set(order)]).toEqual([0, 1, 2, 3, 4, 5]);
        for (const v of steps) {
            // never two of him, and he is under a light that is on, the only one on
            expect(v.seen.slice(1).filter(Boolean).length).toBeLessThanOrEqual(1);
            v.seen.slice(1).forEach((s, i) => s > 0 && expect(v.lamps[i + 1]).toBeGreaterThan(0));
            expect(v.lamps.slice(1).filter((l, i) => l > 0 && !v.seen[i + 1]).length).toBe(0);
        }
        expect(walk.takeLine()).toBeUndefined();
    });

    it('comes faster and faster: each post’s time under it shorter than the last, and he is far away at first', () => {
        const walk = walkOf(false, 3);
        goToDoor(walk);
        run(walk, 40);
        walk.passed('lane2', 'door');
        const frames = new Array<number>(posts).fill(0);
        run(walk, 40, false, (v) => v.seen.slice(1).forEach((s, i) => s > 0 && frames[i]++));
        for (let i = 1; i < posts; i++) expect(frames[i]).toBeLessThan(frames[i - 1]);
        expect(frames[0] * FRAME).toBeGreaterThan(1.2);
        expect(frames.at(-1)! * FRAME).toBeLessThan(0.4);
        for (let i = 1; i < STEPS.length; i++) expect(STEPS[i]).toBeLessThan(STEPS[i - 1]);
    });

    it('tears him as he comes closest, and not before', () => {
        expect(views.some((v) => v.seen[posts] > 0 && v.tear > 0)).toBe(true);
        expect(views.filter((v) => v.tear > 0).every((v) => v.seen[posts] > 0 || v.seen[posts - 1] > 0)).toBe(true);
        expect(views.filter((v) => v.seen[1] > 0).every((v) => v.tear === 0)).toBe(true);
    });

    it('is out of sight and the alley dark when the head comes back to it', () => {
        const walk = walkOf();
        walk.passed('lane2', 'door');
        for (let guard = 0; walk.node !== 'secondLookback' && guard < 2000; guard++) walk.tick(FRAME, false);
        const view = walk.view();
        expect(view.look).toBe(WALK_LOOKS.second);
        expect(view.seen.every((s) => s === 0)).toBe(true);
        expect(view.lamps.slice(1).every((l) => l === 0)).toBe(true);
        expect(view.tear).toBe(0);
    });

    it('zooms the visor in only once he has looked round at you in the first, and most on him far off in the second, letting go when pulled away', () => {
        expect(views.find((v) => v.node === 'firstStop')!.zoom).toBe(0);
        expect(views.find((v) => v.node === 'firstFlicker')!.zoom).toBe(0);
        expect(Math.max(...views.filter((v) => v.node === 'firstEyes').map((v) => v.zoom))).toBeGreaterThan(0.5);
        const zooms = views.filter((v) => v.node === 'secondFlash' || v.node === 'secondJump').map((v) => v.zoom);
        expect(new Set(zooms).size).toBeGreaterThanOrEqual(6);
        expect(zooms[0]).toBeGreaterThan(zooms.at(-1)!);
        expect(Math.max(...views.map((v) => v.zoom))).toBeLessThanOrEqual(1);
        for (const node of ['firstAway', 'firstBack', 'firstRelease', 'secondDecoy', 'secondLookback', 'done']) expect(views.find((v) => v.node === node)!.zoom).toBe(0);
        for (const v of views.filter((w) => !w.holding)) expect(v.zoom).toBe(0);
    });

    it('tells what was seen and felt, once each: he looks round, you are drawn off, he is nearer six times, he tears', () => {
        const walk = walkOf(false, 3);
        goToDoor(walk);
        const cues: WalkCue[] = [];
        run(walk, 20, false, () => cues.push(...walk.takeCues()));
        walk.passed('lane2', 'door');
        run(walk, 30, false, () => cues.push(...walk.takeCues()));
        expect(cues.filter((c) => c.kind === 'glare')).toHaveLength(1);
        expect(cues.filter((c) => c.kind === 'away')).toHaveLength(1);
        expect(cues.flatMap((c) => (c.kind === 'step' ? [c.n] : []))).toEqual([0, 1, 2, 3, 4, 5]);
        expect(cues.filter((c) => c.kind === 'tear').length).toBeGreaterThanOrEqual(1);
        // in order: the look, the draw, then the steps
        const kinds = cues.map((c) => c.kind);
        expect(kinds.indexOf('glare')).toBeLessThan(kinds.indexOf('away'));
        expect(kinds.indexOf('away')).toBeLessThan(kinds.indexOf('step'));
        expect(walk.takeCues()).toEqual([]);
    });

    it('turns the head to each alley, and holds it there through being drawn off and the decoy (the glances are the cues’)', () => {
        const looks: (string | undefined)[] = [];
        for (const v of views) if (v.look !== looks.at(-1)) looks.push(v.look);
        expect(looks).toEqual([WALK_LOOKS.first, undefined, WALK_LOOKS.sign, WALK_LOOKS.second, undefined]);
    });

    it('lets go of the head whenever the walk is not holding', () => {
        for (const v of views.filter((w) => !w.holding)) expect(v.look).toBeUndefined();
    });
});

describe('the first walk: the rat and the bin, the sign', () => {
    it('holds still and looks at nothing while a rat runs to the bin, and then the bin falls with a cue and the head turns to it', () => {
        const walk = walkOf(false, 3);
        goToDoor(walk);
        const stop = run(walk, timesOf(3).firstStop - 0.1);
        expect(stop.every((v) => v.holding && v.look === undefined && v.rat && !v.knocked)).toBe(true);
        // the visor's warning is why the walk stops: it comes as it does, before anything else
        expect(walk.takeCues()).toEqual([{ kind: 'notice', lane: 1 }]);
        const next = run(walk, 0.3);
        expect(walk.takeCues()).toEqual([{ kind: 'knock' }]);
        expect(next.at(-1)).toMatchObject({ node: 'firstKnock', look: WALK_LOOKS.first, rat: true, knocked: true });
    });

    it('lets the rat go, and the bin lie, once the lamp has failed; none under reduced motion, the bin still falls', () => {
        const { views } = wholeWalk(false);
        const last = views.findLastIndex((v) => v.rat);
        expect(views[last + 1].node).toBe('firstEyes');
        expect(views.at(-1)!.knocked).toBe(true);
        const calm = wholeWalk(true).views;
        expect(calm.some((v) => v.rat)).toBe(false);
        expect(calm.some((v) => v.knocked)).toBe(true);
    });

    it('does not knock the bin when the first alley is hurried past, but the second still looks at its sign first, then down it', () => {
        const walk = walkOf();
        walk.passed('lane2', 'door');
        const sign = run(walk, 0.1).at(-1)!;
        expect(sign).toMatchObject({ node: 'secondStop', look: WALK_LOOKS.sign });
        run(walk, timesOf(3).secondStop);
        expect(walk.view()).toMatchObject({ node: 'secondDown', look: WALK_LOOKS.second });
        expect(walk.view().knocked).toBe(false);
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

    it('has no flicker, stutter or tear: the lamps steady and dim, in only a few values', () => {
        expect(views.every((v) => v.tear === 0)).toBe(true);
        const values = new Set(views.flatMap((v) => v.lamps));
        expect([...values].sort()).toEqual([0, 0.2, 0.4, 0.6]);
    });

    it('still shows him, glaring in the first alley and under each post of the second, cut in and out', () => {
        expect(views.some((v) => v.seen[0] > 0)).toBe(true);
        for (let i = 1; i <= POSTS.length; i++) expect(views.some((v) => v.seen[i] > 0)).toBe(true);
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
});

describe('the first alley, looking back', () => {
    it('lets you look back at him a good while, and the head rest, before the walk goes on', () => {
        const { firstBack, firstRelease } = timesOf(3);

        expect(firstBack).toBeGreaterThanOrEqual(3);
        expect(firstRelease).toBeGreaterThanOrEqual(1);
    });
});

describe('the visor scanning the empty place at the end of the second alley', () => {
    it('scans for a while, then says it has no target, and keeps saying so before it lets the line and the head go', () => {
        const walk = walkOf();
        walk.passed('lane2', 'door');
        for (let guard = 0; walk.node !== 'secondDecoy' && guard < 2000; guard++) walk.tick(FRAME, false);
        const seen: (string | undefined)[] = [];
        for (let t = 0; t < 40; t += FRAME) {
            walk.tick(FRAME, false);
            const v = walk.view();
            if (v.node === 'secondDecoy' || v.node === 'secondLookback') seen.push(v.scanning);
        }

        expect(seen[0]).toBe('scan');
        expect(seen).toContain('null');
        // (a good while of scanning before it says so)
        expect(seen.indexOf('null') * FRAME).toBeGreaterThan(1.5);
        expect(seen.slice(seen.indexOf('null')).every((x) => x === 'null')).toBe(true);
    });
});
