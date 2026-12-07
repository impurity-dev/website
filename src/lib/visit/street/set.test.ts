import { describe, expect, it, vi } from 'vitest';
import { shotengaiRoof, SHOTENGAI } from './quarter';
import { streetPoint } from './layout';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

import {
	createFakeScene,
	setShaderFloat,
	setShaderUniform,
	setThinInstanceCount
} from '$lib/test/lite-mock';
import { Turn } from '$lib/engine/effects/turn';
import { BUILD } from '$lib/engine/effects/build';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import type { District } from '$lib/visit/city/realm/metropolis';
import { StreetSet } from './set';
import { SIGNS, TRAIN } from './street';
import { LONG_AGO, SPAN, STRETCHES } from './alive';
import { TRAIN_FLOOR, WRECK, WRECKED } from './train';
import { attackAt, QUICK, RIFT, riftAt } from './fall';
import { AXIS } from './layout';
import { LEGS } from './chase';
import { RIDE_SECONDS } from './train';

const shaders = { get: () => ({ vertex: '', fragment: '' }) } as unknown as ShaderManager;

describe('the street as it is drawn', () => {
	it('is a district the city can be handed: one skin, its ward, where its air is', async () => {
		const street: District = await StreetSet.create({ scene: createFakeScene() as never, shaders });
		expect(street.ward).toBe('harbour');
		expect(street.skins()).toHaveLength(1);
		street.setActive(false);
		expect(
			vi.mocked(setThinInstanceCount).mock.calls.filter(([, n]) => n === 0).length
		).toBeGreaterThanOrEqual(2);
	}, 60_000);

	it('runs its train by its own clock', async () => {
		const street = await StreetSet.create({ scene: createFakeScene() as never, shaders });
		const train = () =>
			vi
				.mocked(setShaderFloat)
				.mock.calls.filter(([, name]) => name === 'train')
				.at(-1)?.[2];
		street.update(1);
		expect(train()).toBe(1e6);
		street.update(TRAIN.first);
		expect(train()).toBeLessThan(1e5);
	}, 60_000);

	it('lights its signs as the build reaches them, red as far as the change has', async () => {
		const street = await StreetSet.create({ scene: createFakeScene() as never, shaders });
		const calm = new Turn([0, 0, 0]);
		calm.set('calm');
		const all = street.signs(calm, undefined);
		// the screen over the train's door is only there while you ride it
		const outside = SIGNS.filter((s) => s.on !== 'train');
		expect(all).toHaveLength(outside.length);
		expect(all.every((s) => s.anger === 0)).toBe(true);
		const focus = SIGNS[0].at;
		expect(street.signs(calm, { elapsed: 0, focus })).toEqual([]);
		expect(street.signs(calm, { elapsed: 60, focus })).toHaveLength(outside.length);
		expect(street.signs(calm, { elapsed: BUILD.pop, focus }).length).toBeLessThan(outside.length);
		const angry = new Turn([0, 0, 0]);
		expect(street.signs(angry, undefined).every((s) => s.anger === 1)).toBe(true);
	}, 60_000);
});

describe('the street coming alive, as it is drawn', () => {
	const last = (name: string) =>
		vi
			.mocked(setShaderUniform)
			.mock.calls.filter(([, n]) => n === name)
			.at(-1)?.[2] as number[];

	it('sleeps until the eye has seen you, then wakes at its own pace', async () => {
		const street = await StreetSet.create({ scene: createFakeScene() as never, shaders });
		street.mood('calm');
		street.beat('notice');
		street.update(1);
		expect(last('marks')[2]).toBe(-1);
		street.beat('seen');
		street.update(1);
		expect(last('marks')[2]).toBeCloseTo(1);
		// the stretch before IRIS falls as it wakes, on its clock (the shader is told the rest)
		expect(last('fall')).toEqual([-1, -1, -1, -1]);
		// the next beat does not hurry a city already waking; the next stretch goes as you leave
		street.beat('chase1');
		street.update(0.5);
		expect(last('marks')[2]).toBeCloseTo(1.5);
		street.beat('chase2');
		street.update(0.5);
		expect(last('fall')).toEqual([expect.closeTo(0.5), -1, -1, -1]);
	}, 60_000);

	it('lets each stretch fall as you leave it, and the shutter give way at the cliff', async () => {
		const street = await StreetSet.create({ scene: createFakeScene() as never, shaders });
		street.mood('angry');
		for (const leg of LEGS) {
			street.beat(leg.id);
			street.update(1);
		}
		expect(
			last('fall')
				.slice(0, 3)
				.every((f) => f > 0)
		).toBe(true);
		expect(last('fall')[3]).toBe(-1);
		expect(last('marks')[3]).toBe(-1);
		street.beat('cliff');
		street.update(0.25);
		expect(last('fall')[3]).toBeCloseTo(0.25);
		expect(last('marks')[3]).toBeCloseTo(0.25);
		expect(STRETCHES[4].at).toBe('cliff');
	}, 60_000);

	it('built late, finds it all as far on as it should be', async () => {
		const street = await StreetSet.create({ scene: createFakeScene() as never, shaders });
		street.mood('angry');
		street.beat('chase3');
		street.update(0.1);
		expect(last('marks')[2]).toBeGreaterThan(LONG_AGO - 1);
		expect(last('fall')).toEqual([expect.closeTo(LONG_AGO + 0.1), expect.closeTo(0.1), -1, -1]);
		expect(LEGS[2].id).toBe('chase3');
	}, 60_000);

	it('lets the arches give way under the train in leg 4, and its front car come down', async () => {
		const street = await StreetSet.create({ scene: createFakeScene() as never, shaders });
		street.mood('angry');
		street.beat('chase3');
		street.update(0.5);
		expect(last('wreck')[0]).toBe(-1);
		expect(last('wreck')[1]).toBe(0);
		street.beat('chase4');
		street.update(SPAN.after + 0.5);
		expect(last('wreck')[0]).toBeCloseTo(0.5);
		street.update(WRECKED);
		expect(last('wreck')[1]).toBeCloseTo(WRECK.angle);
		expect(last('wreck').slice(2)).toEqual([WRECK.pivot, TRAIN_FLOOR]);
		// its doors burst open
		expect(last('strike')[1]).toBe(1);
		// it lies there through the rest of the chase
		street.beat('cliff');
		street.update(0.1);
		expect(last('wreck')[1]).toBeCloseTo(WRECK.angle);
	}, 60_000);

	it('lashes at you where you stand when the city catches you, and draws it back', async () => {
		const street = await StreetSet.create({ scene: createFakeScene() as never, shaders });
		street.mood('angry');
		street.beat('chase2');
		street.update(0.1);
		expect(last('strike')[0]).toBe(-1);
		street.acted({ verb: 'strike', thing: 'lash', detail: 84 });
		street.update(0.5);
		expect(last('strike')[0]).toBe(0.5);
		// carried along the street to where you stand
		expect(last('lashAt').slice(0, 3)).toEqual([
			expect.closeTo(AXIS[0] * 84),
			0,
			expect.closeTo(AXIS[1] * 84)
		]);
		street.update(2);
		expect(last('strike')[0]).toBe(-1);
	}, 60_000);

	it('throws the street at you in the fall, as each attack goes, and opens the portal under you', async () => {
		const street = await StreetSet.create({ scene: createFakeScene() as never, shaders });
		street.mood('angry');
		street.beat('cliff');
		street.beat('fall');
		street.update(QUICK[0].at - 0.1);
		expect(last('strike')[2]).toBe(0);
		street.update(1);
		// the slab, coming at you
		expect(last('strike')[2]).toBe(1);
		const coming = attackAt(0, QUICK[0].at + 0.9, undefined).at;
		expect(last('hurl').slice(0, 3)).toEqual(coming.map((v) => expect.closeTo(v, 1)));
		// dodged, it goes past
		street.acted({ verb: 'dodge', thing: 'slab', detail: 0 });
		street.update(0.5);
		expect(last('hurl')[0]).not.toBeCloseTo(coming[0], 0);
		street.update(1);
		expect(last('strike')[2]).toBe(0);
		// the lash, reaching for you
		street.update(QUICK[1].at - (QUICK[0].at + 2.4) + 1);
		expect(last('strike')[0]).toBeGreaterThanOrEqual(0);
		// the block, from above, bigger
		street.update(QUICK[2].at - QUICK[1].at + 0.5);
		expect(last('strike')[2]).toBeGreaterThan(1);
		// nothing of the portal yet; then it opens, and lights the world green
		expect(last('rift')[0]).toBe(-1);
		expect(last('glow')[3]).toBe(0);
		street.beat('through');
		street.update(RIFT.forms);
		expect(last('rift')[0]).toBeCloseTo(RIFT.forms);
		expect(last('rift').slice(1)).toEqual(riftAt().map((v) => expect.closeTo(v)));
		expect(last('glow')[3]).toBeGreaterThan(1);
		// and closes behind you once you are through
		street.update(5);
		expect(last('rift')[0]).toBe(-1);
	}, 60_000);

	it('has gone once the opening is over in an angry world, and stands again for a new visit', async () => {
		const street = await StreetSet.create({ scene: createFakeScene() as never, shaders });
		street.mood('turning');
		street.beat('seen');
		street.beat(undefined);
		street.mood('angry');
		street.update(0.1);
		expect(last('marks')[2]).toBeGreaterThanOrEqual(LONG_AGO);
		expect(last('fall').every((f) => f >= LONG_AGO)).toBe(true);
		expect(last('marks')[3]).toBeGreaterThanOrEqual(LONG_AGO);
		street.mood('calm');
		street.update(0.1);
		expect(last('marks')[2]).toBe(-1);
		expect(last('fall')).toEqual([-1, -1, -1, -1]);
	}, 60_000);

	it('keeps the city’s sea from under it while it is drawn, and only then', async () => {
		const street = await StreetSet.create({ scene: createFakeScene() as never, shaders });
		expect(street.hole()).toBeDefined();
		street.setActive(false);
		expect(street.hole()).toBeUndefined();
	}, 60_000);

	it('takes down a sign hung in a stretch that has fallen, and keeps the ones on the walls', async () => {
		const street = await StreetSet.create({ scene: createFakeScene() as never, shaders });
		const calm = new Turn([0, 0, 0]);
		street.mood('angry');
		street.beat('seen');
		const before = street.signs(calm, undefined).map((s) => s.id);
		for (const beat of ['chase1', 'chase2', 'chase3', 'cliff']) street.beat(beat);
		street.update(2);
		const after = street.signs(calm, undefined).map((s) => s.id);
		expect(before).toContain('station');
		expect(after).not.toContain('station');
		expect(after).toContain('iris');
		// behind the street, in the quarter and the wrecked train, none are in sight
		street.beat('chase4');
		expect(street.signs(calm, undefined)).toEqual([]);
		street.beat('cliff');
		// the shutter's own signs went with its building
		expect(before).toContain('no-exit');
		expect(after).not.toContain('no-exit');
	}, 60_000);
});

describe('riding in through the tunnel', () => {
	it('goes dark, the lamps flashing by, and is lit again once out at the platform', async () => {
		const street = await StreetSet.create({ scene: createFakeScene() as never, shaders });
		const light = () =>
			vi
				.mocked(setShaderFloat)
				.mock.calls.filter(([, n]) => n === 'tunnel')
				.map(([, , v]) => v as number);
		street.beat('ride');
		vi.mocked(setShaderFloat).mockClear();
		for (let t = 0; t < RIDE_SECONDS; t += 0.05) street.update(0.05);
		const seen = light();
		// out in the open: none; in the tunnel: dark, and bright as each lamp goes by
		expect(seen[0]).toBe(-1);
		expect(seen.some((v) => v === 0)).toBe(true);
		expect(seen.some((v) => v > 0.5)).toBe(true);
		expect(seen.at(-1)).toBe(-1);
	}, 60_000);
});

describe('the signs from the train', () => {
	it('shows the screen over your door while you ride, and the street only once you are over it', async () => {
		const street = await StreetSet.create({ scene: createFakeScene() as never, shaders });
		const calm = new Turn([0, 0, 0]);
		calm.set('calm');
		street.beat('ride');
		street.update(1);
		const ids = () => street.signs(calm, undefined).map((s) => s.id);
		// out past the city: only the train's own screen
		expect(ids()).toEqual(['next']);
		for (let t = 0; t < RIDE_SECONDS + 1; t += 0.5) street.update(0.5);
		expect(ids()).toContain('next');
		expect(ids()).toContain('station-jp');
		expect(ids()).toContain('iris');
		street.beat('platform');
		street.beat('roam');
		street.update(0.1);
		expect(ids()).not.toContain('next');
	}, 60_000);
});

describe('the shopping street’s roof', () => {
	it('keeps the rain off its whole floor, and no further than its rows', () => {
		const roof = shotengaiRoof();
		const [x, , z] = streetPoint(
			(SHOTENGAI.s0 + SHOTENGAI.s1) / 2,
			(SHOTENGAI.u0 + SHOTENGAI.u1) / 2,
			0
		);
		expect(roof.at).toEqual([x, z]);
		expect(roof.along * 2).toBe(SHOTENGAI.s1 - SHOTENGAI.s0);
		expect(roof.across * 2).toBe(SHOTENGAI.u1 - SHOTENGAI.u0);
		expect(roof.top).toBeGreaterThan(SHOTENGAI.roof);
	});
});
