import { GameLoop } from '#lib/core/machine/game-loop';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEngine, createSceneContext, disposeEngine, disposeScene, registerScene, startEngine } from '@babylonjs/lite';
import { Stage, type StagePart } from './stage';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

const canvas = () =>
    ({
        style: {},
        addEventListener: vi.fn(),
        removeEventListener: vi.fn()
    }) as unknown as HTMLCanvasElement;

const part = (): StagePart => ({ update: vi.fn(), dispose: vi.fn(), build: vi.fn() });

describe('Stage', () => {
    beforeEach(() => vi.clearAllMocks());

    it('builds the part, registers the scene and starts the engine', async () => {
        const made = part();
        const stage = new Stage({ canvas: canvas(), loop: new GameLoop() });
        await stage.mount(() => made);
        expect(createEngine).toHaveBeenCalledTimes(1);
        expect(registerScene).toHaveBeenCalledTimes(1);
        expect(startEngine).toHaveBeenCalledTimes(1);
        // whole, built round the origin
        expect(made.build).toHaveBeenCalledWith(undefined, [0, 0, 0]);
    });

    it('rebuilds on a new scene and lets the old part go, keeping the engine', async () => {
        const first = part();
        const second = part();
        const stage = new Stage({ canvas: canvas(), loop: new GameLoop() });
        await stage.mount(() => first);
        await stage.rebuild(() => second);
        expect(first.dispose).toHaveBeenCalledTimes(1);
        expect(second.dispose).not.toHaveBeenCalled();
        expect(createEngine).toHaveBeenCalledTimes(1);
        expect(createSceneContext).toHaveBeenCalledTimes(2);
        expect(disposeScene).toHaveBeenCalledTimes(1);
        expect(disposeEngine).not.toHaveBeenCalled();
    });

    it('carries the build-in to the time set', async () => {
        const made = part();
        const stage = new Stage({ canvas: canvas(), loop: new GameLoop() });
        await stage.mount(() => made, { time: 0.5, focus: [1, 0, 2] });
        stage.setTime(1.5);
        expect(made.build).toHaveBeenLastCalledWith(1.5, [1, 0, 2]);
    });

    it('lets everything go once, however often it is asked', async () => {
        const made = part();
        const stage = new Stage({ canvas: canvas(), loop: new GameLoop() });
        await stage.mount(() => made);
        stage.dispose();
        stage.dispose();
        expect(made.dispose).toHaveBeenCalledTimes(1);
        expect(disposeEngine).toHaveBeenCalledTimes(1);
    });

    it('drops a mount that another overtook, and makes one engine', async () => {
        const slow = vi.fn(part);
        const fast = part();
        const stage = new Stage({ canvas: canvas(), loop: new GameLoop() });
        const first = stage.mount(slow);
        const second = stage.mount(() => fast);
        await Promise.all([first, second]);
        expect(slow).not.toHaveBeenCalled();
        expect(createEngine).toHaveBeenCalledTimes(1);
        expect(fast.dispose).not.toHaveBeenCalled();
        expect(registerScene).toHaveBeenCalledTimes(1);
    });
});

describe('Stage teardown', () => {
    beforeEach(() => vi.clearAllMocks());

    it('lets the engine go when the stage goes while it is still being made', async () => {
        const stage = new Stage({ canvas: canvas(), loop: new GameLoop() });
        const mounting = stage.mount(() => part());
        stage.dispose();
        await mounting;
        await Promise.resolve();
        expect(disposeEngine).toHaveBeenCalledTimes(1);
    });

    it('lets a mount go that finishes after the stage is gone, and shows nothing', async () => {
        const made = part();
        const stage = new Stage({ canvas: canvas(), loop: new GameLoop() });
        const mounting = stage.mount(() => made);
        stage.dispose();
        await mounting;
        expect(startEngine).not.toHaveBeenCalled();
    });
});
