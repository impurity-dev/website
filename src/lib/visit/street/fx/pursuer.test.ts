import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { BITE, GAP, GLANCE, VORTEX, mouthAt, MOUTH_TIMES, PASS, PURSUER, PURSUIT_END, ROAR, roarEvery } from './pursuit';
import { Pursuer, type Pursued } from './pursuer';

const told = (over: Partial<Pursued> = {}): Pursued => ({ phase: 'gnashing', gap: GAP.start, closing: 0, shown: true, ...over });

const make = (steady = false) => {
    const skin = { setPursuit: vi.fn() };
    const eaten = { begin: vi.fn(), step: vi.fn() };
    const placed: unknown[][] = [];
    const blasts = { place: vi.fn((chunks: readonly unknown[]) => void placed.push([...chunks])) };
    const pursuer = new Pursuer({ skin, eaten, blasts, steady });
    return { pursuer, skin, eaten, blasts, placed };
};

/** A run: you at `from`, going down the street at 20 a second for `seconds`, the pursuer updated each tenth. */
const run = (pursuer: Pursuer, from: number, seconds: number) => {
    let s = from;
    for (let t = 0; t < seconds; t += 0.1) pursuer.update(0.1, (s -= 2));
    return s;
};

describe('Pursuer, following you down the street', () => {
    it('is moved along the street by the gap behind you, never ahead of you or past where its way ends', () => {
        const { pursuer, skin } = make();
        pursuer.moved(told());
        const end = run(pursuer, 270, 11);
        const [shift, hidden] = skin.setPursuit.mock.lastCall!;
        expect(hidden).toBe(false);
        expect(PURSUER.at[2] + shift).toBeGreaterThanOrEqual(Math.min(PURSUIT_END, end + GAP.start));
        expect(PURSUER.at[2] + shift).toBeGreaterThanOrEqual(end + GAP.near);
        expect(pursuer.place(end)).toEqual(mouthAt(end, pursuer.gap));
    });

    it('closes by what the story says, never past the nearest, and is told the gap again by each move', () => {
        const { pursuer } = make();
        pursuer.moved(told({ closing: 1 }));
        run(pursuer, 270, 600);
        expect(pursuer.gap).toBe(GAP.near);
        pursuer.moved(told({ gap: 50 }));
        expect(pursuer.gap).toBe(50);
        expect(pursuer.closeness).toBeCloseTo(1 - (50 - GAP.near) / (GAP.far - GAP.near));
    });

    it('is hidden once it was seen and is out of sight, and left as the town has it before it is seen', () => {
        const { pursuer, skin } = make();
        pursuer.update(0.1, 200);
        expect(skin.setPursuit.mock.lastCall![1]).toBe(false);
        pursuer.moved(told({ phase: 'hidden', shown: false }));
        pursuer.update(0.1, 60);
        expect(skin.setPursuit.mock.lastCall![1]).toBe(true);
        expect(pursuer.shown).toBe(false);
        expect(pursuer.closeness).toBe(0);
        expect(pursuer.tracked()).toBeUndefined();
    });

    it('steps what it has eaten every frame, so a piece goes on dissolving whatever it is doing', () => {
        const { pursuer, eaten } = make();
        pursuer.moved(told({ phase: 'hidden', shown: false }));
        pursuer.update(0.1, undefined);
        expect(eaten.step).toHaveBeenCalledWith(0.1);
    });

    it('is tracked by the visor whenever it is behind you, and looked back at only in its phase', () => {
        const { pursuer } = make();
        pursuer.moved(told({ phase: 'opening' }));
        expect(pursuer.tracked()).toBeUndefined();
        pursuer.moved(told({ phase: 'gnashing' }));
        expect(pursuer.tracked()).toBeDefined();
        expect(pursuer.looking).toBe(false);
        pursuer.moved(told({ phase: 'gaining' }));
        expect(pursuer.tracked()).toBeDefined();
        pursuer.moved(told({ phase: 'lookback' }));
        expect(pursuer.tracked()).toBeDefined();
        expect(pursuer.looking).toBe(true);
    });
});

describe('Pursuer, the look back as you run', () => {
    it('turns the head back to it once, GLANCE.after seconds into the run with it gnashing behind you, and lets go after GLANCE.seconds', () => {
        const { pursuer } = make();
        const glance = vi.fn();
        pursuer.glance = glance;
        pursuer.moved(told({ running: true }));
        run(pursuer, 270, GLANCE.after - 0.5);
        expect(glance).not.toHaveBeenCalled();
        expect(pursuer.lookedAt()).toBeUndefined();
        run(pursuer, 200, 1);
        expect(glance).toHaveBeenCalledWith(GLANCE.seconds);
        expect(pursuer.lookedAt()).toBeDefined();
        run(pursuer, 200, GLANCE.seconds + 1);
        expect(pursuer.lookedAt()).toBeUndefined();
        run(pursuer, 200, 30);
        expect(glance).toHaveBeenCalledTimes(1);
    });

    it('never before the chase runs, nor under less motion, and comes again after a new visit', () => {
        const idle = make();
        idle.pursuer.glance = vi.fn();
        idle.pursuer.moved(told());
        run(idle.pursuer, 270, 20);
        expect(idle.pursuer.glance).not.toHaveBeenCalled();
        const calm = make(true);
        calm.pursuer.glance = vi.fn();
        calm.pursuer.moved(told({ running: true }));
        run(calm.pursuer, 270, 20);
        expect(calm.pursuer.glance).not.toHaveBeenCalled();
        const again = make();
        again.pursuer.glance = vi.fn();
        again.pursuer.moved(told({ running: true }));
        run(again.pursuer, 270, 10);
        again.pursuer.moved(told({ phase: 'shut', shown: false }));
        again.pursuer.moved(told({ running: true }));
        run(again.pursuer, 270, 10);
        expect(again.pursuer.glance).toHaveBeenCalledTimes(2);
    });
});

describe('Pursuer, the buildings it vortexes', () => {
    it('tears a piece of the city up for each one pulled in, once, and sends its cubes spiralling in as it bites', () => {
        const { pursuer, eaten, placed } = make();
        pursuer.moved(told());
        run(pursuer, 270, 30);
        // the dissolves of the vortex are keyed apart from the bites'
        expect(eaten.begin.mock.calls.some(([id]) => id >= 1_000_000)).toBe(true);
        const ids = eaten.begin.mock.calls.map(([id]) => id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(placed.some((chunks) => chunks.length > 30)).toBe(true);
    });

    it('draws none under less motion', () => {
        const { pursuer, eaten } = make(true);
        pursuer.moved(told());
        run(pursuer, 270, 30);
        expect(eaten.begin).not.toHaveBeenCalled();
    });
});

describe('Pursuer, what it bites', () => {
    it('blasts and eats the city near it, a piece once, and never more blasts than the cap', () => {
        const { pursuer, eaten, placed } = make();
        pursuer.moved(told({ phase: 'gaining' }));
        run(pursuer, 270, 40);
        expect(eaten.begin).toHaveBeenCalled();
        const ids = eaten.begin.mock.calls.map(([id]) => id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(Math.max(...placed.map((chunks) => chunks.length))).toBeGreaterThan(0);
        expect(Math.max(...placed.map((chunks) => chunks.length))).toBeLessThanOrEqual(BITE.most * 10 + VORTEX.count * VORTEX.cubes);
        // (the emitter draws 96; every one of them is drawn)
        expect(BITE.most * 10 + VORTEX.count * VORTEX.cubes).toBeLessThanOrEqual(96);
    });

    it('bites nothing while it is still opening, or hidden, and nothing in front of you', () => {
        for (const phase of ['opening', 'hidden', 'shut'] as const) {
            const { pursuer, eaten } = make();
            pursuer.moved(told({ phase, shown: phase !== 'hidden' && phase !== 'shut' }));
            run(pursuer, 270, 30);
            expect(eaten.begin).not.toHaveBeenCalled();
        }
    });
});

describe('Pursuer, with less motion asked for', () => {
    it('stays over the arcade’s doors, still, and bites nothing', () => {
        const { pursuer, skin, eaten, placed } = make(true);
        pursuer.moved(told({ phase: 'gaining', closing: 1 }));
        run(pursuer, 270, 40);
        expect(skin.setPursuit.mock.calls.every(([shift]) => shift === 0)).toBe(true);
        expect(pursuer.place(100)).toEqual(PURSUER.at);
        expect(eaten.begin).not.toHaveBeenCalled();
        expect(placed.every((chunks) => chunks.length === 0)).toBe(true);
    });
});

describe('the town shader, and the mouth that is moved along the street', () => {
    const vertex = readFileSync('src/lib/engine/shaders/wgsl/town.vertex.wgsl', 'utf8');

    it('moves only the mouth over the arcade’s doors, by the burst’s third number, and hides it by its fourth', () => {
        expect(vertex).toContain('select(0.0, shaderUniforms.burst.z, i == 1u)');
        expect(vertex).toContain('i == 1u && shaderUniforms.burst.w > 0.5');
        // the city is shoved out of the way of where it is now, not where it was built
        expect(vertex).toContain('streetPlace(mouth.z + pursuedBy(i), mouth.x, mouth.y + droppedBy(i))');
    });
});

describe('Pursuer, eating past you at the turn', () => {
    it('runs on down the street from where it was, past the junction, in the look back, and the head is turned to it', () => {
        const { pursuer, skin } = make();
        pursuer.moved(told({ gap: 40 }));
        pursuer.update(0.1, 90);
        const start = PURSUER.at[2] + skin.setPursuit.mock.lastCall![0];
        pursuer.moved(told({ phase: 'lookback', gap: 40 }));
        expect(pursuer.looking).toBe(true);
        let last = start;
        for (let t = 0; t < MOUTH_TIMES.look; t += 0.1) {
            // you are off the street by now, round the corner
            pursuer.update(0.1, 90);
            const s = PURSUER.at[2] + skin.setPursuit.mock.lastCall![0];
            expect(s).toBeLessThanOrEqual(last + 1e-9);
            last = s;
        }
        expect(last).toBeLessThan(start - 40);
        expect(last).toBeLessThan(90);
        expect(last).toBeGreaterThanOrEqual(PASS.to - 1);
        expect(pursuer.lookedAt()).toBeDefined();
    });

    it('bites what lies along its way as it passes, and stays over the arcade under reduced motion', () => {
        const { pursuer, blasts } = make();
        pursuer.moved(told({ phase: 'lookback', gap: 40 }));
        for (let i = 0; i < 30; i++) pursuer.update(0.1, 90);
        expect(blasts.place).toHaveBeenCalled();
        const still = make(true);
        still.pursuer.moved(told({ phase: 'lookback', gap: 40 }));
        still.pursuer.update(0.1, 90);
        expect(still.pursuer.place(90)).toEqual([...PURSUER.at]);
    });
});

describe('Pursuer, roaring', () => {
    const roars = (pursuer: Pursuer, seconds: number) => {
        let n = 0;
        for (let t = 0; t < seconds; t += 0.1) if (pursuer.roars(0.1)) n++;
        return n;
    };

    it('roars soon after it is behind you, and oftener the nearer it is', () => {
        const { pursuer } = make();
        pursuer.moved(told({ gap: GAP.far }));
        expect(roars(pursuer, ROAR.first + 0.3)).toBe(1);
        const far = roars(pursuer, 60);
        const near = make().pursuer;
        near.moved(told({ gap: GAP.near }));
        expect(roars(near, 60)).toBeGreaterThan(far);
        expect(roarEvery(0)).toBe(ROAR.far);
        expect(roarEvery(1)).toBe(ROAR.near);
    });

    it('is silent when it is not drawn behind you, and when less motion is asked for', () => {
        const { pursuer } = make();
        pursuer.moved(told({ phase: 'hidden', shown: false }));
        expect(roars(pursuer, 30)).toBe(0);
        const still = make(true).pursuer;
        still.moved(told());
        expect(roars(still, 30)).toBe(0);
    });
});
