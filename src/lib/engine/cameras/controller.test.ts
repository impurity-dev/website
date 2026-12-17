import { framed, LENS } from './head';
import { describe, expect, it, vi } from 'vitest';
import { createBankedFreeCamera } from '@babylonjs/lite';
import { createFakeScene } from '#lib/test/lite-mock';
import {
	CAMERA_FAR,
	CAMERA_NEAR,
	CameraController,
	MAX_ZOOM,
	MIN_ZOOM,
	PARALLAX
} from './controller';
import type { Pose } from './director';

vi.mock('@babylonjs/lite', () => import('#lib/test/lite-mock'));

const START: Pose = { position: [0, 10, -40], target: [0, 10, 0] };

type Listener = (e: unknown) => void;

/** A canvas stand-in that records listeners and reports a 200×100 box. */
const fakeCanvas = () => {
	const listeners = new Map<string, Listener>();
	return Object.assign(
		{
			style: {} as Record<string, string>,
			addEventListener: vi.fn((type: string, fn: Listener) => listeners.set(type, fn)),
			removeEventListener: vi.fn((type: string) => listeners.delete(type)),
			setPointerCapture: vi.fn(),
			releasePointerCapture: vi.fn(),
			getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 100 })
		},
		{ listeners }
	) as unknown as HTMLCanvasElement & { listeners: Map<string, Listener> };
};

const expectPoseClose = (actual: Pose, expected: Pose) => {
	for (let i = 0; i < 3; i++) {
		expect(actual.position[i]).toBeCloseTo(expected.position[i]);
		expect(actual.target[i]).toBeCloseTo(expected.target[i]);
	}
};

const setup = () => {
	const canvas = fakeCanvas();
	const controller = new CameraController({ scene: createFakeScene(), initial: START });
	controller.attach(canvas);
	const fire = (type: string, event: object = {}) => canvas.listeners.get(type)!(event);
	return { canvas, controller, fire };
};

describe('CameraController', () => {
	it('creates a stationary camera at the initial pose as the scene camera', () => {
		const scene = createFakeScene();
		const { camera } = new CameraController({ scene, initial: START });

		expect(createBankedFreeCamera).toHaveBeenCalledWith(
			{ x: 0, y: 10, z: -40 },
			{ x: 0, y: 10, z: 0 }
		);
		expect(camera.speed).toBe(0);
		expect(camera.nearPlane).toBe(CAMERA_NEAR);
		expect(camera.farPlane).toBe(CAMERA_FAR);
		expect(scene.camera).toBe(camera);
	});

	it('reports and sets its pose', () => {
		const controller = new CameraController({ scene: createFakeScene(), initial: START });
		const next: Pose = { position: [1, 2, 3], target: [4, 5, 6] };
		controller.setPose(next);
		expectPoseClose(controller.pose(), next);
	});

	it('sets the field of view', () => {
		const controller = new CameraController({ scene: createFakeScene(), initial: START });
		controller.setFov(1.3);
		expect(controller.camera.fov).toBe(1.3);
	});

	describe('as the visitor’s eyes', () => {
		const eyes = () => {
			const made = setup();
			made.controller.firstPerson = true;
			made.controller.setFov(LENS.wide);
			return made;
		};

		it('never leans or zooms, and is tipped the same whatever the pointer does', () => {
			const { controller, fire } = eyes();
			fire('pointermove', { clientX: 200, clientY: 0, pointerId: 1 });
			fire('wheel', { deltaY: -500, preventDefault: () => {} });
			controller.update(10);
			controller.setPose(START);
			expectPoseClose(controller.pose(), framed(START, LENS.wide));
			expect(controller.lookedAway).toBe(false);
		});

		it('says where the head is before the tip, for a flight to start from', () => {
			const { controller } = eyes();
			controller.setPose(START);
			controller.head().target.forEach((v, i) => expect(v).toBeCloseTo(START.target[i]));
			// flown from there, the first frame of a flight is what was already seen
			const seen = controller.pose();
			controller.setPose(controller.head(), 0);
			expectPoseClose(controller.pose(), seen);
		});

		it('turns by what is asked, and comes back to face ahead', () => {
			const { controller } = eyes();
			controller.turn(Math.PI / 2);
			expect(controller.lookedAway).toBe(true);
			controller.update(10);
			controller.setPose(START);
			expectPoseClose(controller.pose(), framed(START, LENS.wide, Math.PI / 2));
			controller.faceAhead();
			controller.update(10);
			controller.setPose(START);
			expectPoseClose(controller.pose(), framed(START, LENS.wide));
		});
	});

	it('leans toward the pointer once it has caught up', () => {
		const { controller, fire } = setup();
		fire('pointermove', { clientX: 200, clientY: 50, pointerId: 1 });
		controller.update(10);
		controller.setPose(START);
		// Looking down +Z, "right" is +X.
		expect(controller.pose().target[0]).toBeCloseTo(PARALLAX);
	});

	it('drag-orbits around the target, keeping its distance', () => {
		const { controller, fire, canvas } = setup();
		fire('pointerdown', { button: 0, clientX: 100, clientY: 50, pointerId: 7 });
		expect(controller.dragging).toBe(true);
		expect(canvas.style.cursor).toBe('grabbing');
		fire('pointermove', { clientX: 40, clientY: 50, pointerId: 7 });
		fire('pointerup', { pointerId: 7 });
		controller.update(10);
		controller.setPose(START);

		const { position, target } = controller.pose();
		expect(position[0]).not.toBeCloseTo(0);
		expect(Math.hypot(position[0] - target[0], position[2] - target[2])).toBeCloseTo(40, 0);
		expect(controller.dragging).toBe(false);
	});

	it('ignores drags from other buttons and pointers', () => {
		const { controller, fire } = setup();
		fire('pointerdown', { button: 2, clientX: 0, clientY: 0, pointerId: 1 });
		expect(controller.dragging).toBe(false);
	});

	it('zooms with the wheel within limits', () => {
		const { controller, fire } = setup();
		for (let i = 0; i < 50; i++) fire('wheel', { deltaY: 400, preventDefault: vi.fn() });
		controller.update(10);
		controller.setPose(START, 0);
		controller.setPose(START);
		const far = Math.abs(controller.pose().position[2]);
		expect(far).toBeCloseTo(40 * MAX_ZOOM, 0);

		for (let i = 0; i < 100; i++) fire('wheel', { deltaY: -400, preventDefault: vi.fn() });
		controller.update(10);
		controller.setPose(START);
		expect(Math.abs(controller.pose().position[2])).toBeCloseTo(40 * MIN_ZOOM, 0);
	});

	it('control 0 ignores orbit and lean (used during jumps)', () => {
		const { controller, fire } = setup();
		fire('pointerdown', { button: 0, clientX: 100, clientY: 50, pointerId: 1 });
		fire('pointermove', { clientX: 0, clientY: 0, pointerId: 1 });
		controller.update(10);
		controller.setPose(START, 0);
		expectPoseClose(controller.pose(), START);
	});

	it('resetOrbit snaps back to the base pose', () => {
		const { controller, fire } = setup();
		fire('pointerdown', { button: 0, clientX: 100, clientY: 50, pointerId: 1 });
		fire('pointermove', { clientX: 0, clientY: 50, pointerId: 1 });
		fire('pointerup', { pointerId: 1 });
		controller.update(10);
		controller.resetOrbit();
		fire('pointerleave');
		controller.update(10);
		controller.setPose(START);
		expectPoseClose(controller.pose(), START);
	});

	it('removes every listener on dispose', () => {
		const { controller, canvas } = setup();
		controller.dispose();
		for (const type of [
			'pointerdown',
			'pointermove',
			'pointerup',
			'pointercancel',
			'pointerleave',
			'wheel'
		]) {
			expect(canvas.removeEventListener).toHaveBeenCalledWith(type, expect.any(Function));
		}
	});
});

describe('the view rolled', () => {
	it('keeps up straight up with no roll, and tips it to the right of the way ahead', async () => {
		const { rolledUp } = await import('./controller');
		expect(rolledUp([0, 0, 0], [0, 0, 10], 0)).toEqual([0, 1, 0]);
		// looking along +z, +x is to the right
		const [x, y, z] = rolledUp([0, 0, 0], [0, 0, 10], 0.1);
		expect(x).toBeGreaterThan(0);
		expect(y).toBeCloseTo(Math.cos(0.1));
		expect(z).toBeCloseTo(0);
		expect(Math.hypot(x, y, z)).toBeCloseTo(1);
		expect(rolledUp([0, 0, 0], [0, 0, 10], -0.1)[0]).toBeLessThan(0);
	});
});
