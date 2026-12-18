import { describe, expect, it } from 'vitest';
import { quicknessOf, TIGHTER } from '#lib/visit/street';
import { ChaseFight, FIGHT_SECONDS, type ChaseFightSpec } from './chase-fight';

const SPEC: ChaseFightSpec = { kind: 'pounce', at: 2, coming: 'one leaps.' };
const { coming, open } = FIGHT_SECONDS.pounce;

const setup = ({ clocked = true, fighter = true } = {}) => {
    const fight = new ChaseFight({
        spec: SPEC,
        world: {
            pick: () => (fighter ? { slot: 3, pid: 4242 } : undefined),
            get clocked() {
                return clocked;
            }
        }
    });
    const states: string[] = [];
    fight.machine.onChange(({ to }) => states.push(to));
    /** `seconds` passing, on the wall's clock and (slowed `rate`) the world's. */
    const pass = (seconds: number, rate = 1) => {
        for (let t = 0; t < seconds - 1e-9; t += 0.05) fight.send({ type: 'tick', dt: 0.05 * rate, wall: 0.05 });
    };
    return { fight, states, pass };
};

describe('a fight in the chase', () => {
    it('waits for its moment on the wall’s clock, even with the world slowed', () => {
        const { fight, pass } = setup();
        pass(SPEC.at - 0.1, 0.1);
        expect(fight.machine.is('waiting')).toBe(true);
        pass(0.2, 0.1);
        expect(fight.machine.is('coming')).toBe(true);
        expect(fight.word).toBe('sudo kill 4242');
    });

    it('comes, opens its window, and has you if nothing is done in it', () => {
        const { fight, states, pass } = setup();
        pass(SPEC.at + coming + 0.1);
        expect(fight.machine.is('open')).toBe(true);
        expect(fight.window!.seconds).toBe(open);
        expect(fight.window!.left).toBeLessThan(open);
        pass(open);
        expect(states).toEqual(['coming', 'open', 'struck']);
        expect(fight.live).toBe(false);
        expect(fight.window).toBeUndefined();
    });

    it('is over once the one coming is killed, in the window or before it opens', () => {
        const late = setup();
        late.pass(SPEC.at + coming + 0.5);
        // another of them killed changes nothing
        late.fight.send({ type: 'killed', slot: 1 });
        expect(late.fight.machine.is('open')).toBe(true);
        late.fight.send({ type: 'killed', slot: 3 });
        expect(late.states.at(-1)).toBe('killed');
        const early = setup();
        early.pass(SPEC.at + 0.1);
        early.fight.send({ type: 'killed', slot: 3 });
        expect(early.states).toEqual(['coming', 'killed']);
    });

    it('is evaded by running on, at any moment, and never locks', () => {
        for (const at of [0.5, SPEC.at + 0.1, SPEC.at + coming + 0.5]) {
            const { fight, pass } = setup();
            pass(at);
            fight.send({ type: 'left' });
            expect(fight.machine.is('evaded')).toBe(true);
        }
    });

    it('never runs against a clock under reduced motion: evaded as it begins', () => {
        const { states, pass } = setup({ clocked: false });
        pass(SPEC.at + 10);
        expect(states).toEqual(['evaded']);
    });

    it('waits on while none of them can come for you', () => {
        const { fight, pass } = setup({ fighter: false });
        pass(SPEC.at + 10);
        expect(fight.machine.is('waiting')).toBe(true);
    });

    it('throws back one in reach only once it is there, and takes a swarm only all at once', () => {
        const strike = new ChaseFight({
            spec: { kind: 'strike', at: 0, coming: '' },
            world: { pick: () => ({ slot: 2, pid: 7 }), clocked: true }
        });
        strike.send({ type: 'tick', dt: 0.05, wall: 0.05 });
        expect(strike.word).toBe('strike');
        // still coming in: nothing to hit yet
        strike.send({ type: 'smote', slot: 2 });
        expect(strike.machine.is('coming')).toBe(true);
        for (let t = 0; t < FIGHT_SECONDS.strike.coming + 0.1; t += 0.05) strike.send({ type: 'tick', dt: 0.05, wall: 0.05 });
        strike.send({ type: 'smote', slot: 2 });
        expect(strike.machine.is('killed')).toBe(true);
        const swarm = new ChaseFight({
            spec: { kind: 'swarm', at: 0, coming: '' },
            world: { pick: () => ({ slot: 0, pid: 9 }), clocked: true }
        });
        swarm.send({ type: 'tick', dt: 0.05, wall: 0.05 });
        expect(swarm.word).toBe('sudo pkill husk');
        swarm.send({ type: 'killed', slot: 0 });
        expect(swarm.live).toBe(true);
        swarm.send({ type: 'killed', slot: 4, many: true });
        expect(swarm.machine.is('killed')).toBe(true);
    });

    it('times a block on the wall’s clock, the world standing still, and takes either hand', () => {
        const block = () => {
            const fight = new ChaseFight({
                spec: { kind: 'block', at: 0, coming: '' },
                world: { pick: () => ({ slot: 1, pid: 5 }), clocked: true }
            });
            const pass = (seconds: number) => {
                for (let t = 0; t < seconds - 1e-9; t += 0.05) fight.send({ type: 'tick', dt: 0, wall: 0.05 });
            };
            pass(0.05 + FIGHT_SECONDS.block.coming + 0.05);
            expect(fight.machine.is('open')).toBe(true);
            return { fight, pass };
        };
        const left = block();
        expect(left.fight.word).toBe('sudo kill 5');
        left.pass(FIGHT_SECONDS.block.open);
        expect(left.fight.machine.is('struck')).toBe(true);
        const hit = block();
        hit.fight.send({ type: 'smote', slot: 1 });
        expect(hit.fight.machine.is('killed')).toBe(true);
    });

    it('is quicker later in the chase: every part, the window too', () => {
        expect(quicknessOf(0)).toBe(1);
        expect(quicknessOf(1)).toBeCloseTo(1 - TIGHTER);
        const late = new ChaseFight({
            spec: SPEC,
            world: { pick: () => ({ slot: 3, pid: 4242 }), clocked: true },
            quickness: quicknessOf(1)
        });
        const states: string[] = [];
        late.machine.onChange(({ to }) => states.push(to));
        const tick = (seconds: number) => {
            for (let t = 0; t < seconds - 1e-9; t += 0.05) late.send({ type: 'tick', dt: 0.05, wall: 0.05 });
        };
        tick(SPEC.at + coming * quicknessOf(1) + 0.1);
        expect(late.window!.seconds).toBeCloseTo(open * quicknessOf(1));
        tick(open * quicknessOf(1));
        expect(states).toEqual(['coming', 'open', 'struck']);
    });
});

describe('one sliding in the wrecked car', () => {
    const slide = () => {
        const fight = new ChaseFight({
            spec: { kind: 'slide', at: 0, coming: 'it slides.' },
            world: { pick: () => ({ slot: 2, pid: 77 }), clocked: true }
        });
        const pass = (seconds: number) => {
            for (let t = 0; t < seconds - 1e-9; t += 0.05) fight.send({ type: 'tick', dt: 0.05, wall: 0.05 });
        };
        return { fight, pass };
    };

    it('can be shot only while it is in reach, and one shot puts it down', () => {
        const { fight, pass } = slide();
        pass(FIGHT_SECONDS.slide.coming + 0.2);
        expect(fight.machine.is('open')).toBe(true);
        const shots: string[] = [];
        // over several passes of it, taking a shot every tenth of a second
        for (let t = 0; t < 12 && shots.at(-1) !== 'hit'; t += 0.1) {
            pass(0.1);
            shots.push(fight.shoot());
        }
        // shot out of reach, lost; in reach, it is hit
        expect(shots).toContain('miss');
        expect(shots.at(-1)).toBe('hit');
        expect(fight.inReach).toBe(true);
    });

    it('is out of reach as it comes, and only a kill of the last ends it', () => {
        const { fight, pass } = slide();
        pass(0.1);
        expect(fight.shoot()).toBe('miss');
        fight.send({ type: 'killed', slot: 2 });
        expect(fight.live).toBe(false);
    });
});
