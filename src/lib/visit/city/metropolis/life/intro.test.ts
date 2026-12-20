import { describe, expect, it, vi } from 'vitest';
import { DESTINATIONS } from '#lib/content/locations';
import { BUILDINGS } from '#lib/visit/city/metropolis/nav/plan';
import { INTRO, PORTAL_COUNT, sampleIntro } from './intro';
import { EYE_HEIGHT, GROUND, landmark } from '#lib/visit/city/metropolis/nav/nav';
import { bearing, level } from '#lib/engine/cameras/head';

/** The first thing seen after the arrival: the harbour through the visitor's eyes. */
const harbour = () => {
    const { at, look } = landmark('plaza:harbour');
    return level([at[0], at[1] + EYE_HEIGHT, at[2]], look);
};

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

const frames = Array.from({ length: Math.ceil(INTRO.duration * 30) + 1 }, (_, i) => sampleIntro(i / 30));

describe('sampleIntro', () => {
    it('opens in the dark and ends exactly on the hub view', () => {
        expect(frames[0].veil).toBeCloseTo(1);
        const last = sampleIntro(INTRO.duration);
        expect(last.done).toBe(true);
        expect(last.veil).toBe(0);
        harbour().position.forEach((v, i) => expect(last.pose.position[i]).toBeCloseTo(v));
        harbour().target.forEach((v, i) => expect(last.pose.target[i]).toBeCloseTo(v));
    });

    it('keeps the camera above the waves, under the clouds and clear of every building', () => {
        for (const { pose } of frames) {
            const [x, y, z] = pose.position;
            expect(y).toBeGreaterThanOrEqual(8);
            expect(y).toBeLessThan(50);
            // never through a building
            for (const b of BUILDINGS) {
                const inside = Math.abs(x - b.at[0]) < b.size / 2 + 2 && Math.abs(z - b.at[2]) < b.size / 2 + 2;
                if (inside) expect(y, b.machine).toBeGreaterThan(b.height);
            }
        }
    });

    it('is one walk, with no cut in it: the feet never jump, nor the head', () => {
        for (let i = 1; i < frames.length; i++) {
            const [a, b] = [frames[i - 1].pose, frames[i].pose];
            const step = Math.hypot(...b.position.map((v, k) => v - a.position[k]));
            expect(step, `${i / 30}s`).toBeLessThan(6);
            const turn = Math.atan2(Math.sin(bearing(b).yaw - bearing(a).yaw), Math.cos(bearing(b).yaw - bearing(a).yaw));
            expect(Math.abs(turn) + Math.abs(bearing(b).pitch - bearing(a).pitch)).toBeLessThan(0.15);
        }
    });

    it('is seen from the height of your own eyes, ducked only behind the wave', () => {
        const eyes = GROUND + EYE_HEIGHT;
        for (const [i, { pose }] of frames.entries()) {
            const t = i / 30;
            if (t > INTRO.duck && t < INTRO.duration - 0.5) continue;
            expect(Math.abs(pose.position[1] - eyes), `${t}s`).toBeLessThan(0.7);
        }
        expect(sampleIntro(INTRO.duck + 0.8).pose.position[1]).toBeLessThan(eyes - 2);
    });

    it('looks up at the tower’s eye as it opens', () => {
        expect(bearing(sampleIntro(INTRO.eyeFinds[0]).pose).pitch).toBeGreaterThan(0.35);
    });

    it('lights every portal once, in order, after the eye has lost you', () => {
        expect(PORTAL_COUNT).toBe(DESTINATIONS.length);
        const counts = frames.map((f) => f.stage.portals);
        counts.forEach((n, i) => expect(n).toBeGreaterThanOrEqual(counts[i - 1] ?? 0));
        expect(counts.at(-1)).toBe(PORTAL_COUNT);
        expect(INTRO.firstPortal).toBeGreaterThan(INTRO.eyeLoses);
    });

    it('shows the eye shut, then open and staring, then idle again', () => {
        expect(sampleIntro(INTRO.eyeOpens - 0.1).stage.lid).toBe(0);
        expect(sampleIntro(INTRO.eyeFinds[1] - 0.1).stage).toMatchObject({ lid: 1, stare: 1 });
        expect(sampleIntro(INTRO.duration).stage).toMatchObject({ lid: 1, stare: 0 });
    });

    it('is only a short fade with reduced motion', () => {
        expect(sampleIntro(0, true).veil).toBe(1);
        expect(sampleIntro(0.5, true).pose).toEqual(harbour());
        expect(sampleIntro(INTRO.reducedDuration, true)).toMatchObject({ done: true, veil: 0 });
    });
});

describe('the pacing of the arrival', () => {
    it('never goes longer than a few seconds without something new to see or read', () => {
        const MAX_DEAD = 3;
        const moments = [0, ...INTRO.beats, INTRO.eyeOpens, ...INTRO.eyeFinds, INTRO.eyeLoses, INTRO.duck, INTRO.firstPortal, INTRO.duration].sort((a, b) => a - b);
        const gaps = moments.slice(1).map((m, i) => m - moments[i]);
        expect(Math.max(...gaps)).toBeLessThanOrEqual(MAX_DEAD);
    });
});
