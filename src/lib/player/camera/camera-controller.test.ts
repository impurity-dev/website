import { describe, expect, it, vi } from 'vitest';
import type { Pose } from '#lib/engine/cameras/director';
import type { Part } from '#lib/core/machine/state-machine';
import { CameraController } from './camera-controller';

const pose: Pose = { position: [0, 1, 0], target: [0, 1, 1] };

const make = () => {
    const rig = {
        ceiling: 0,
        firstPerson: true,
        fov: 1.1,
        dragging: false,
        lookedAway: false,
        attach: vi.fn(),
        update: vi.fn(),
        dispose: vi.fn(),
        head: vi.fn(() => pose),
        pose: vi.fn(() => pose),
        setPose: vi.fn(),
        setFov: vi.fn(),
        setRoll: vi.fn(),
        resetOrbit: vi.fn(),
        turn: vi.fn(),
        faceAhead: vi.fn()
    };
    const hooks = { stand: vi.fn(), left: vi.fn() };
    const stance = { start: vi.fn(), stop: vi.fn(), path: () => [] } as unknown as Part;
    const canvas = {} as HTMLCanvasElement;
    const controller = new CameraController({ parts: { rig: () => rig as never }, stance, hooks, canvas });
    return { controller, rig, hooks, canvas };
};

describe('CameraController', () => {
    it('does nothing to a camera it has not got yet, and says it is not ready', () => {
        const { controller } = make();

        expect(controller.ready).toBe(false);
        expect(controller.dragging).toBe(false);
        expect(() => controller.update(0.1)).not.toThrow();
        expect(() => controller.setPose(pose)).not.toThrow();
    });

    it('puts the camera in the scene looked at as the realm says, on the canvas', () => {
        const { controller, rig, canvas } = make();
        controller.enter({} as never, pose, { ceiling: 40, firstPerson: false });

        expect(controller.ready).toBe(true);
        expect(rig.ceiling).toBe(40);
        expect(rig.firstPerson).toBe(false);
        expect(rig.attach).toHaveBeenCalledWith(canvas);
    });

    it('takes a realm with no ceiling as an open sky, and no first person as the realm’s own view', () => {
        const { controller, rig } = make();
        controller.enter({} as never, pose, {});
        controller.setRealm({});

        expect(rig.ceiling).toBe(Infinity);
        expect(rig.firstPerson).toBe(false);
    });

    it('passes the camera’s moves to the one camera it hosts', () => {
        const { controller, rig } = make();
        controller.enter({} as never, pose, {});
        controller.setPose(pose, 0);
        controller.setFov(0.9);
        controller.setRoll(0.1);
        controller.resetOrbit();
        controller.turn(1);
        controller.faceAhead();
        controller.update(0.2);

        expect(rig.setPose).toHaveBeenCalledWith(pose, 0);
        expect(rig.setFov).toHaveBeenCalledWith(0.9);
        expect(rig.setRoll).toHaveBeenCalledWith(0.1);
        expect(rig.resetOrbit).toHaveBeenCalled();
        expect(rig.turn).toHaveBeenCalledWith(1);
        expect(rig.faceAhead).toHaveBeenCalled();
        expect(rig.update).toHaveBeenCalledWith(0.2);
        expect(controller.head()).toBe(pose);
        expect(controller.fov).toBe(1.1);
    });

    it('lets go of the camera on exit, back to resting, and disposes it with itself', () => {
        const { controller, rig } = make();
        controller.machine.start();
        controller.enter({} as never, pose, {});
        controller.machine.go('jumping');
        controller.exit();

        expect(controller.ready).toBe(false);
        expect(controller.machine.state).toBe('resting');
        controller.dispose();
        expect(rig.dispose).toHaveBeenCalledOnce();
    });
});
