import { describe, expect, it } from 'vitest';
import { GAP, MOUTH_TIMES } from '#lib/visit/street';
import type { StoryFact } from '#lib/visit/story/story-types';
import { Pursuit } from './chase-mouth';

const make = (clocked = true) => {
    const told: Extract<StoryFact, { type: 'pursued' }>[] = [];
    const pursuit = new Pursuit({
        emit: (fact) => fact.type === 'pursued' && told.push(fact),
        story: {
            get clocked() {
                return clocked;
            }
        }
    });
    return { pursuit, told, last: () => told.at(-1)! };
};

/** Run `seconds` in steps of a tenth. */
const run = (pursuit: Pursuit, seconds: number) => {
    for (let t = 0; t < seconds - 1e-9; t += 0.1) pursuit.tick(0.1);
};

describe('the mouth that pursues', () => {
    it('is shut until the street sees it, then opens at SEEN and gnashes after you', () => {
        const { pursuit, last } = make();
        expect(pursuit.phase).toBe('shut');
        for (const beat of ['leave', 'stare', 'stir', 'notice']) pursuit.enter(beat);
        expect(pursuit.phase).toBe('shut');
        pursuit.enter('seen');
        expect(pursuit.phase).toBe('opening');
        expect(last()).toMatchObject({ phase: 'opening', shown: true });
        run(pursuit, MOUTH_TIMES.opening + 0.2);
        expect(pursuit.phase).toBe('gnashing');
        pursuit.enter('turned');
        expect(pursuit.phase).toBe('gnashing');
    });

    it('closes on a run, never past the nearest, and holds still between runs', () => {
        const { pursuit } = make();
        pursuit.enter('seen');
        run(pursuit, MOUTH_TIMES.opening + 0.2);
        pursuit.enter('chase1');
        expect(pursuit.phase).toBe('gaining');
        const before = pursuit.gap;
        run(pursuit, 3);
        expect(pursuit.gap).toBeLessThan(before);
        run(pursuit, 600);
        expect(pursuit.gap).toBe(GAP.near);
        // gnashing closes too, but more slowly than one gaining on you
        const gnashing = make();
        gnashing.pursuit.enter('seen');
        run(gnashing.pursuit, MOUTH_TIMES.opening + 0.2);
        gnashing.pursuit.enter('turned');
        const [from, rushed] = [gnashing.pursuit.gap, make()];
        rushed.pursuit.enter('seen');
        run(rushed.pursuit, MOUTH_TIMES.opening + 0.2);
        rushed.pursuit.enter('turned');
        rushed.pursuit.hit();
        run(gnashing.pursuit, 2);
        run(rushed.pursuit, 2);
        expect(from - gnashing.pursuit.gap).toBeGreaterThan(0);
        expect(from - GAP.hit - rushed.pursuit.gap).toBeGreaterThan(from - gnashing.pursuit.gap);
    });

    it('is closed on by a hit, opened by a kill or a clean dodge, and a kill or a dodge lets it gnash again', () => {
        const { pursuit, last } = make();
        pursuit.enter('seen');
        run(pursuit, MOUTH_TIMES.opening + 0.05);
        pursuit.enter('turned');
        const base = pursuit.gap;
        pursuit.hit();
        expect(pursuit.phase).toBe('gaining');
        expect(pursuit.gap).toBe(base - GAP.hit);
        expect(last().gap).toBe(base - GAP.hit);
        pursuit.win('kill');
        expect(pursuit.phase).toBe('gnashing');
        expect(pursuit.gap).toBe(base - GAP.hit + GAP.kill);
        pursuit.hit();
        pursuit.win('clean');
        expect(pursuit.gap).toBe(base - GAP.hit + GAP.kill - GAP.hit + GAP.clean);
    });

    it('never gets nearer than the least gap however often it hits, nor further than the most', () => {
        const { pursuit } = make();
        pursuit.enter('seen');
        for (let i = 0; i < 50; i++) pursuit.hit();
        expect(pursuit.gap).toBe(GAP.near);
        for (let i = 0; i < 50; i++) pursuit.win('kill');
        expect(pursuit.gap).toBe(GAP.far);
    });

    it('chases to the first turn, looks back there once to see itself eat past, is gone from sight, and returns on the roofs', () => {
        const { pursuit, last } = make();
        pursuit.enter('seen');
        run(pursuit, MOUTH_TIMES.opening + 0.2);
        pursuit.enter('chase1');
        run(pursuit, 20);
        pursuit.enter('chase2');
        run(pursuit, 20);
        // the whole of the main street, never a look back before the turn
        expect(['gnashing', 'gaining']).toContain(pursuit.phase);
        expect(last().shown).toBe(true);
        // the turn into the alley
        pursuit.enter('chase3');
        expect(pursuit.phase).toBe('lookback');
        expect(last()).toMatchObject({ phase: 'lookback', shown: true });
        run(pursuit, MOUTH_TIMES.look - 0.5);
        expect(pursuit.phase).toBe('lookback');
        run(pursuit, 1);
        expect(pursuit.phase).toBe('hidden');
        expect(last().shown).toBe(false);
        // not again
        run(pursuit, 30);
        expect(pursuit.phase).toBe('hidden');
        pursuit.enter('chase4');
        expect(pursuit.phase).toBe('hidden');
        pursuit.enter('chase5');
        expect(pursuit.phase).toBe('returning');
        run(pursuit, MOUTH_TIMES.returning + 0.2);
        expect(pursuit.phase).toBe('gnashing');
    });

    it('is out of sight from the turn on once it has passed, returns on the roofs and bites again, and is gone at the fall', () => {
        const { pursuit, last } = make();
        pursuit.enter('seen');
        pursuit.enter('chase3');
        run(pursuit, MOUTH_TIMES.look + 0.5);
        expect(pursuit.phase).toBe('hidden');
        expect(last().shown).toBe(false);
        // the gap still counts while it is hidden
        pursuit.hit();
        expect(pursuit.gap).toBe(GAP.start - GAP.hit);
        pursuit.enter('chase5');
        expect(pursuit.phase).toBe('returning');
        run(pursuit, MOUTH_TIMES.returning + 0.2);
        expect(pursuit.phase).toBe('gnashing');
        expect(last().shown).toBe(false);
        pursuit.enter('cliff');
        expect(pursuit.phase).toBe('gone');
    });

    it('is told where to be from a leg jumped to, and shut again by a new visit', () => {
        const { pursuit } = make();
        pursuit.enter('chase4');
        expect(pursuit.phase).toBe('hidden');
        pursuit.begin();
        expect(pursuit.phase).toBe('shut');
        expect(pursuit.gap).toBe(GAP.start);
        pursuit.enter('leave');
        expect(pursuit.phase).toBe('shut');
    });

    it('runs on no clock under reduced motion: it does not close, and does not look back', () => {
        const { pursuit, last } = make(false);
        pursuit.enter('seen');
        pursuit.enter('chase1');
        run(pursuit, 60);
        expect(pursuit.gap).toBe(GAP.start);
        expect(pursuit.phase).not.toBe('lookback');
        expect(last().closing).toBe(0);
        // at the turn there is no look back: it is simply out of sight
        pursuit.enter('chase3');
        expect(pursuit.phase).toBe('hidden');
        expect(last().shown).toBe(false);
    });

    it('tells the world how fast it closes only while it does, and what it told last is what a world built late is given', () => {
        const { pursuit, last } = make();
        pursuit.enter('seen');
        run(pursuit, MOUTH_TIMES.opening + 0.2);
        pursuit.enter('chase1');
        expect(last().closing).toBe(GAP.closing * GAP.rush);
        pursuit.win('clean');
        expect(last().closing).toBe(GAP.closing);
        pursuit.enter('chase4');
        expect(last().closing).toBe(0);
        expect(pursuit.told).toEqual(last());
    });
});
