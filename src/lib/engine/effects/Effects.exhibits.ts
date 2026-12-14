/** Each effect alone on a plinth: the owning class, used as the game uses it. */
import { onPlinth, type Exhibit } from '../stage/plinth';
import { Beam } from './beam';
import { FallDebris, type Chunk } from './debris';
import { PaneGlass } from './glass';
import { Holograms } from './holograms';
import { NeonSigns, type NeonState } from './neon';
import { Screens } from './screens';
import { SteamPlume } from './steam';

/** Seconds a looping demonstration runs before it starts again. */
const LOOP = 6;

const beam = onPlinth('beam', 'Beam', ({ scene, shaders }) => {
	const light = new Beam({ scene, shaders, name: 'exhibit-beam', tint: [0.55, 0.72, 1] });
	let time = 0;
	return {
		update: (dt) => {
			time += dt;
			const sway = Math.sin(time * 0.8) * 3;
			light.set({ apex: [0, 14, 0], tip: [sway, 0, 0], radius: 3.5, power: 1 }, dt);
		},
		dispose: light.dispose
	};
});

const steam = onPlinth('steam', 'Steam', ({ scene, shaders }) => {
	const plume = new SteamPlume({
		scene,
		shaders,
		name: 'exhibit-steam',
		options: {
			at: [0, 0, 0],
			drift: [0.6, 0],
			puffs: 40,
			life: 4,
			rise: 7,
			size: 2.5,
			strength: 0.8
		}
	});
	plume.setActive(true);
	return { update: plume.update, dispose: plume.dispose };
});

const glass = onPlinth('glass', 'Window glass', ({ scene, shaders }) => {
	const panes = new PaneGlass({ scene, shaders, name: 'exhibit-glass', count: 1 });
	panes.setActive(true);
	// across it, up it, out of it, then its middle
	panes.place(new Float32Array([5, 0, 0, 0, 0, 3.5, 0, 0, 0, 0, 0.05, 0, 0, 3, 0, 1]));
	return { update: panes.update, dispose: panes.dispose };
});

const holograms = onPlinth('holograms', 'Holograms', ({ scene, shaders }) => {
	const field = new Holograms({
		scene,
		shaders,
		name: 'exhibit-holograms',
		holograms: [
			{ at: [-4, 3, 0], facing: [0, -1], wide: 3, high: 4, tint: [0.3, 0.8, 1] },
			{ at: [4, 3, 0], facing: [0, -1], wide: 3, high: 4, tint: [1, 0.3, 0.4] }
		]
	});
	let time = 0;
	// they switch on again every few seconds, so the ignition can be watched
	return {
		update: (dt) => {
			time += dt;
			field.power((i) => (time % LOOP) - 0.5 - i * 0.6);
			field.update(dt);
		},
		setActive: field.setActive,
		dispose: field.dispose
	};
});

const screens = onPlinth('screens', 'Screens', ({ scene, shaders }) => {
	const wall = new Screens({
		scene,
		shaders,
		name: 'exhibit-screens',
		screens: [
			{ at: [-4, 3, 0], facing: [0, -1], wide: 4, high: 3, shows: 'talker', seed: 0.2 },
			{ at: [4, 3, 0], facing: [0, -1], wide: 4, high: 3, shows: 'eye', seed: 0.7 }
		]
	});
	let time = 0;
	return {
		update: (dt) => {
			time += dt;
			// they come on, turn to look, and go angry, one after the other
			const phase = (time % LOOP) / LOOP;
			wall.set(() => ({ on: Math.min(1, phase * 4), look: phase, anger: phase * phase }));
			wall.update(dt);
		},
		setActive: wall.setActive,
		dispose: wall.dispose
	};
});

const neon = onPlinth('neon', 'Neon signs', ({ scene, shaders }) => {
	const signs = new NeonSigns({
		scene,
		shaders,
		name: 'exhibit-neon',
		signs: [
			{ id: 'open', text: 'OPEN ALL NIGHT', vertical: false, size: 1.4 },
			{ id: 'noodles', text: 'NOODLES', vertical: true, size: 1.2 },
			{ id: 'jp', text: 'ラーメン', vertical: true, size: 1.2 }
		],
		font: { family: 'Noto Sans JP Signs', url: '/fonts/noto-sans-jp-subset.woff2' }
	});
	const state = (id: string, x: number, colour: NeonState['colour'], flicker: 0 | 1 | 2) => ({
		id,
		at: [x, 4, 0] as [number, number, number],
		across: [1, 0] as const,
		out: [0, 1] as const,
		colour,
		lit: 1,
		flicker
	});
	signs.show([
		state('open', 0, [1, 0.2, 0.45], 1),
		state('noodles', -6, [0.2, 0.9, 1], 0),
		state('jp', 6, [1, 0.6, 0.2], 2)
	]);
	signs.setActive(true);
	return { update: signs.update, dispose: signs.dispose };
});

const debris = onPlinth('debris', 'Falling debris', ({ scene, shaders }) => {
	const rubble = new FallDebris(scene, shaders, 24);
	let time = 0;
	return {
		update: (dt) => {
			time += dt;
			const fall = (time % 3) / 3;
			const chunks: Chunk[] = Array.from({ length: 24 }, (_, i) => ({
				at: [Math.sin(i * 2.4) * 4, 12 - fall * 12 * (0.6 + (i % 5) * 0.1), Math.cos(i * 1.7) * 4],
				spin: time * (1 + (i % 4)),
				size: 0.5 + (i % 3) * 0.25
			}));
			rubble.place(chunks);
		},
		dispose: rubble.dispose
	};
});

export const effectExhibits: readonly Exhibit[] = [
	beam,
	steam,
	glass,
	holograms,
	screens,
	neon,
	debris
];
