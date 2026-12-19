import { describe, expect, it } from 'vitest';
import { createFakeScene } from '#lib/_test/lite-mock';
import { applyTheme, defaultEntry, defaultExit, pushPose } from './realm';
import type { Pose } from '../cameras/director';

const pose: Pose = { position: [0, 0, -10], target: [0, 0, 0] };

describe('realm helpers', () => {
    it('pushPose moves the whole pose along its view direction', () => {
        expect(pushPose(pose, 5)).toEqual({ position: [0, 0, -5], target: [0, 0, 5] });
        expect(pushPose(pose, -5)).toEqual({ position: [0, 0, -15], target: [0, 0, -5] });
    });

    it('enters from behind the rest pose and exits forward through the view', () => {
        expect(defaultEntry(pose).position[2]).toBeLessThan(pose.position[2]);
        expect(defaultExit(pose).position[2]).toBeGreaterThan(pose.position[2]);
    });

    it('applyTheme re-skins clear colour and fog in place', () => {
        const scene = createFakeScene();
        const clear = scene.clearColor;
        const fog = {
            mode: 2 as const,
            density: 0.02,
            start: 0,
            end: 0,
            color: [0, 0, 0] as [number, number, number]
        };
        scene.fog = fog;

        applyTheme(scene, {
            accent: [1, 0, 0],
            fogColor: [0.1, 0.2, 0.3],
            fogDensity: 0.01,
            clearColor: [0.4, 0.5, 0.6]
        });

        expect(scene.clearColor).toBe(clear);
        expect(scene.clearColor).toEqual({ r: 0.4, g: 0.5, b: 0.6, a: 1 });
        expect(scene.fog).toBe(fog);
        expect(fog).toMatchObject({ density: 0.01, color: [0.1, 0.2, 0.3], end: 0 });
        applyTheme(scene, {
            accent: [1, 0, 0],
            fogColor: [0.1, 0.2, 0.3],
            fogDensity: 0.01,
            clearColor: [0.4, 0.5, 0.6],
            banks: 1
        });
        expect(fog.end).toBe(1);
    });
});
