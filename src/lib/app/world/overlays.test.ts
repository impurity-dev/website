import { describe, expect, it, vi } from 'vitest';
import type { View } from '$lib/engine/scene/framing';
import { GLANCE, hangSigns, Overlays, placeMarkers } from './overlays';

const view: View = { pose: { position: [0, 0, 0], target: [0, 0, 10] }, fov: 1, aspect: 1 };
const sign = (z: number, size = 1) => ({
	id: 's',
	text: 'BAR',
	vertical: false,
	tone: 'cyan' as const,
	at: [0, 0, z] as [number, number, number],
	size,
	anger: 0
});

describe('what is laid over the world', () => {
	it('puts markers where their things are on screen, and hides those behind', () => {
		const [ahead, behind] = placeMarkers(
			[
				{ id: 'a', label: 'a', at: [0, 0, 20] },
				{ id: 'b', label: 'b', at: [0, 0, -20] }
			] as never,
			view
		);
		expect(ahead).toMatchObject({ shown: true, x: 50, y: 50 });
		expect(behind).toMatchObject({ shown: false });
	});

	it('hangs signs as large as they look, never too large, and drops the far and the tiny', () => {
		const near = hangSigns([sign(2, 5)], view, 900)[0];
		expect(near.px).toBe(Math.round(900 * 0.05));
		const far = hangSigns([sign(40)], view, 900)[0];
		expect(far.px).toBeLessThan(near.px);
		expect(hangSigns([sign(400)], view, 900)).toEqual([]);
		expect(hangSigns([sign(300, 0.01)], view, 900)).toEqual([]);
		expect(hangSigns([sign(-10)], view, 900)).toEqual([]);
	});

	it('locks on what is held, or offers the command for what is looked at, telling only changes', () => {
		const emit = vi.fn();
		const visor = vi.fn();
		const overlays = new Overlays({ emit } as never, {
			markers: vi.fn(),
			signs: vi.fn(),
			visor
		});
		const regard = vi.fn();
		const sights = [
			{
				key: 'claw',
				at: [0, 0, 10] as [number, number, number],
				label: 'claw',
				command: 'look claw'
			}
		];
		overlays.regard({ view, held: undefined, sights, looking: true, regard });
		expect(regard).toHaveBeenLastCalledWith('claw', GLANCE);
		expect(emit).toHaveBeenLastCalledWith('world.regarded', { command: 'look claw' });
		expect(visor.mock.calls.at(-1)![0].lock).toMatchObject({ label: 'claw' });
		overlays.regard({ view, held: undefined, sights, looking: true, regard });
		expect(emit).toHaveBeenCalledTimes(1);
		expect(visor).toHaveBeenCalledTimes(1);
		overlays.regard({
			view,
			held: { what: 'arcade:bell', at: [0, 0, 10], amount: 0.8 },
			sights,
			looking: false,
			regard
		});
		expect(regard).toHaveBeenLastCalledWith('arcade:bell', 0.8);
		expect(emit).toHaveBeenLastCalledWith('world.regarded', { command: undefined });
		expect(visor.mock.calls.at(-1)![0].lock).toMatchObject({ label: 'arcade:bell', strength: 0.8 });
	});
});
