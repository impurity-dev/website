import { describe, expect, it, vi } from 'vitest';
import * as lite from '@babylonjs/lite';
import { ShaderManager } from '$lib/engine/shaders/manager';
import type { HostEye } from '$lib/engine/scene/realm';
import { createFakeScene } from '$lib/test/lite-mock';
import { WatcherEye } from './eye';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

const host = (drawn: boolean): HostEye => ({
	placement: {
		centre: [0, 100, 0],
		size: 20,
		right: [0, 0, -1],
		up: [0, 1, 0],
		normal: [-1, 0, 0]
	},
	screen: [0, 0],
	drawn
});
const view = {
	pose: { position: [-200, 20, 0], target: [0, 100, 0] },
	aspect: 1.7,
	fov: 1
} as never;

const shown = (eye: WatcherEye, h: HostEye | undefined) => {
	vi.mocked(lite.setThinInstanceCount).mockClear();
	eye.update(0.5, { snapshot: undefined, view, host: h });
	return vi.mocked(lite.setThinInstanceCount).mock.calls.at(-1)?.[1];
};

describe('the Watcher’s eye', () => {
	const make = () =>
		new WatcherEye({ scene: createFakeScene() as never, shaders: new ShaderManager() as never });

	it('hangs in the world all the time where a realm gives it a drawn eye, and not otherwise', () => {
		expect(shown(make(), host(true))).toBeGreaterThan(0);
		// a host eye that the realm draws itself, and nothing hunting: nothing of ours to show
		expect(shown(make(), host(false))).toBeUndefined();
	});
});
