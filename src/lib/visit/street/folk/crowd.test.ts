import { describe, expect, it } from 'vitest';
import { figureMatrices, jointFrames } from '#lib/engine/voxels/figures/jointed-figures';
import { Material, type Block } from '#lib/engine/voxels/town';
import { DARK } from '#lib/visit/street/buildings/side-alleys';
import { Crowd, LUNGE, TURN, type Walker } from './crowd';
import { J, personFigure, type Look } from '#lib/engine/voxels/figures/person';
import { gestureAt, personStance, STRIDE } from './folk';
import { gridOf, HALF, PAVED, streetBlocks } from '#lib/visit/street/street';
import { STREET_WAY } from '#lib/visit/street/buildings/stands';
import { integration } from '#lib/_test/integration';

const STEP = 0.05;

type Seen = { w: Walker; s: number; u: number; heading: number; state: string };

/** Five minutes of the street, looked at twenty times a second. */
const watched = (() => {
    const crowd = new Crowd();
    const frames: Seen[][] = [];
    for (let i = 0; i < 6000; i++) {
        crowd.step(STEP);
        frames.push(
            crowd.walkers.map((w) => ({
                w,
                s: w.s,
                u: w.u,
                heading: w.heading,
                state: w.machine.state
            }))
        );
    }
    return { crowd, frames };
})();
const { crowd, frames } = watched;
const people = crowd.walkers.filter((w) => w.kind === 'person');
const history = (w: Walker) => {
    const i = crowd.walkers.indexOf(w);
    return frames.map((f) => f[i]);
};

describe('the crowd', () => {
    it('is a couple of dozen people, with dogs among them, two of them robots, and a bike', () => {
        expect(people.length).toBeGreaterThanOrEqual(24);
        expect(crowd.walkers.filter((w) => w.kind === 'robot')).toHaveLength(2);
        expect(crowd.walkers.filter((w) => w.kind === 'dog' && w.owner).length).toBeGreaterThan(1);
        expect(crowd.walkers.filter((w) => w.kind === 'bike')).toHaveLength(1);
    });

    it('never walks through itself: no two ever closer than their bodies allow', () => {
        let worst = 0;
        for (const frame of frames)
            for (let i = 0; i < frame.length; i++)
                for (let j = i + 1; j < frame.length; j++) {
                    const [a, b] = [frame[i], frame[j]];
                    const need = a.w.owner === b.w || b.w.owner === a.w ? 1.9 : a.w.radius + b.w.radius;
                    worst = Math.max(worst, need - Math.hypot(a.s - b.s, a.u - b.u));
                }
        expect(worst).toBeLessThan(0.35);
    });

    it('turns as a body turns, never spinning round at once', () => {
        let most = 0;
        for (let f = 1; f < frames.length; f++)
            frames[f].forEach((now, i) => {
                const d = now.heading - frames[f - 1][i].heading;
                most = Math.max(most, Math.abs(Math.atan2(Math.sin(d), Math.cos(d))));
            });
        expect(most).toBeLessThanOrEqual(TURN * STEP + 1e-6);
    });

    it('never jumps: nobody moves further in a moment than a quick step', () => {
        let most = 0;
        for (let f = 1; f < frames.length; f++)
            frames[f].forEach((now, i) => {
                const was = frames[f - 1][i];
                if (now.w.kind !== 'bike') most = Math.max(most, Math.hypot(now.s - was.s, now.u - was.u));
            });
        expect(most).toBeLessThan(1);
    });

    it('keeps everyone getting somewhere, but the dog waiting at the stall', () => {
        const stuck = crowd.walkers.filter((w) => {
            const path = history(w);
            // in some minute it went nowhere
            for (let from = 0; from + 1200 <= path.length; from += 1200) {
                const span = path.slice(from, from + 1200).map((p) => p.s);
                if (Math.max(...span) - Math.min(...span) < 6) return true;
            }
            return false;
        });
        expect(stuck.map((w) => w.cruise)).toEqual([0]);
    });

    it('stops to look about, and goes on', () => {
        const paused = people.filter((w) => history(w).some((p) => p.state === 'pausing'));
        expect(paused.length).toBeGreaterThan(8);
    });

    it('steps into the lit alleys and comes out again, and never into the dark one', () => {
        const visitors = people.filter((w) => w.errand);
        expect(visitors.length).toBeGreaterThan(0);
        for (const w of visitors) {
            const states = new Set(history(w).map((p) => p.state));
            for (const state of ['entering', 'lingering', 'leaving', 'strolling']) expect(states, state).toContain(state);
        }
        for (const w of crowd.walkers) for (const p of history(w)) if (p.s > DARK.s && p.s < DARK.s + DARK.wide) expect(p.u).toBeGreaterThan(-(HALF - 3));
    });

    it('has the robot dogs stop at the dark alley and stare into it', () => {
        const stares = crowd.walkers
            .filter((w) => w.kind === 'robot')
            .flatMap((w) => history(w))
            .filter((p) => p.state === 'pausing' && Math.abs(p.s - (DARK.s + DARK.wide / 2)) < 4);
        // turned toward its side of the street
        expect(stares.some((p) => Math.sin(p.heading) < -0.95)).toBe(true);
    });

    it('never comes into your face: well clear of every stand and the walk between them', () => {
        const walk = Array.from({ length: 500 }, (_, i) => gridOf(STREET_WAY.pointOn(STREET_WAY.distanceTo('mouth') + i * 0.5).at));
        let nearest = Infinity;
        for (const frame of frames.filter((_, i) => i % 10 === 0)) for (const p of frame) for (const [u, , s] of walk) nearest = Math.min(nearest, Math.hypot(p.u - u, p.s - s));
        expect(nearest).toBeGreaterThan(4.6);
    });

    integration('walks through nothing that is built', () => {
        const solid = new Map<string, Block[]>();
        for (const b of streetBlocks()) {
            if (
                b.material === Material.Gloom ||
                b.material === Material.Tendril ||
                // (up only once the city has woken, and its walkers are gone from over the holes)
                b.material === Material.Grasp ||
                b.at[1] < PAVED + 0.5 ||
                b.at[1] > PAVED + 4
            )
                continue;
            const key = `${Math.floor(b.at[0] / 3)},${Math.floor(b.at[2] / 3)}`;
            solid.set(key, [...(solid.get(key) ?? []), b]);
        }
        const hits = new Set<string>();
        for (const frame of frames.filter((_, i) => i % 5 === 0))
            for (const { w, s, u } of frame) {
                if (!w.cruise) continue;
                for (const du of [-1, 0, 1])
                    for (const ds of [-1, 0, 1])
                        for (const b of solid.get(`${Math.floor(u / 3) + du},${Math.floor(s / 3) + ds}`) ?? [])
                            if (Math.abs(b.at[0] - u) < b.size / 2 + 0.5 && Math.abs(b.at[2] - s) < b.size / 2 + 0.5)
                                hits.add(`${w.kind} ${w.zone} ${u.toFixed(0)},${s.toFixed(0)}`);
            }
        expect([...hits].slice(0, 8)).toEqual([]);
    });

    it('is drawn as one cube a part, and none of those hidden', () => {
        const stances = crowd.stances();
        expect(stances).toHaveLength(crowd.figures.length);
        const gone = figureMatrices(
            crowd.figures,
            crowd.stances(() => true)
        );
        expect(gone.every((v) => v === 0)).toBe(true);
    });
});

describe('a person, jointed', () => {
    const look: Look = { seed: 0, height: 1, head: 'hair', umbrella: false, lit: false };
    const figure = personFigure(look);
    const at = (walked: number, speed: number) => personStance(look, { walked, speed, time: 0, glance: 0 });

    it('stands straight when still, and swings its legs against each other when walking', () => {
        const still = at(3, 0);
        for (const j of [J.hipL, J.kneeL, J.hipR, J.kneeR]) expect(still.angles[j]).toBeCloseTo(0);
        const stride = at(STRIDE / 4, 4);
        expect(stride.angles[J.hipL]).toBeCloseTo(-stride.angles[J.hipR]);
        expect(Math.abs(stride.angles[J.hipL])).toBeGreaterThan(0.3);
        // a knee only ever bends one way
        for (let walked = 0; walked < STRIDE; walked += 0.2) expect(at(walked, 4).angles[J.kneeL]).toBeLessThanOrEqual(1e-9);
    });

    it('finds things to do with a hand while standing about, but not while walking', () => {
        const done = new Set<number>();
        let moved = 0;
        for (let time = 0; time < 60; time += 0.25) {
            const gesture = gestureAt(look.seed, time);
            if (gesture.into === 1) done.add(gesture.which);
            const still = personStance(look, { walked: 3, speed: 0, time, glance: 0 });
            const going = personStance(look, { walked: 3, speed: 4, time, glance: 0 });
            if (Math.abs(still.angles[J.elbowR]) > 0.8) moved++;
            expect(Math.abs(going.angles[J.elbowR])).toBeLessThan(0.6);
        }
        expect(done.size).toBeGreaterThanOrEqual(2);
        expect(moved).toBeGreaterThan(10);
    });

    it('turns a whole leg at the hip: nothing of it comes apart', () => {
        const frames = jointFrames(figure.joints, at(STRIDE / 4, 4).angles);
        const shin = figure.parts.filter((p) => p.joint === J.kneeL);
        const placed = shin.map(({ at: [a, u, r], joint }) => {
            const f = frames[joint!];
            return [0, 1, 2].map((k) => f.at[k] + f.x[k] * a + f.y[k] * u + f.z[k] * r);
        });
        for (let i = 1; i < shin.length; i++)
            expect(Math.hypot(...placed[i].map((v, k) => v - placed[0][k]))).toBeCloseTo(Math.hypot(...shin[i].at.map((v, k) => v - shin[0].at[k])));
    });
});

describe('the crowd noticing you', () => {
    const you = { s: 178, u: 0, lunge: false };
    const people = (crowd: Crowd) => crowd.walkers.filter((w) => w.kind === 'person');
    const stepped = (crowd: Crowd, seconds: number) => {
        for (let t = 0; t < seconds; t += 0.1) crowd.step(0.1);
    };

    it('stops everyone, turned to you head and body, then lets them walk on', () => {
        const crowd = new Crowd();
        stepped(crowd, 20);
        crowd.watch(you);
        stepped(crowd, 4);
        for (const w of people(crowd)) {
            expect(w.machine.state).toBe('staring');
            expect(w.speed).toBeCloseTo(0);
            const off = Math.atan2(you.u - w.u, you.s - w.s) - w.heading;
            expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off)))).toBeLessThan(0.1);
        }
        crowd.watch(undefined);
        stepped(crowd, 1);
        expect(people(crowd).some((w) => w.machine.state === 'staring')).toBe(false);
    });

    it('comes at you as you pass, once turned, but never onto your way', () => {
        const crowd = new Crowd();
        const from = new Map(people(crowd).map((w) => [w, Math.abs(w.u)]));
        const near = people(crowd).find((w) => w.zone === 'left' && Math.abs(w.u) > 8)!;
        crowd.watch({ s: near.s - 6, u: 0, lunge: true });
        stepped(crowd, 6);
        expect(Math.abs(near.u)).toBeLessThan(LUNGE.clear + 1);
        // (someone staring at you leans in a little off their lane's edge, never onto the way)
        for (const [w, was] of from) expect(Math.abs(w.u)).toBeGreaterThanOrEqual(Math.min(was, LUNGE.clear) - 0.75);
    });
});
