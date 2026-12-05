import { describe, expect, it, vi } from 'vitest';
import { BUILD_SECONDS } from '$lib/engine/effects/build';
import type { Realm } from '$lib/engine/scene/realm';
import { Builder } from './builder';

describe('the build on arrival', () => {
	it('builds round the feet, from nothing to whole, then lets the realm be', () => {
		const build = vi.fn();
		const realm = { build } as unknown as Realm;
		const builder = new Builder();
		builder.step(realm, 1);
		expect(build).not.toHaveBeenCalled();
		// feet up on a train's floor: everything under them is the ground, and comes first
		builder.begin(realm, [4, 17, 9]);
		expect(build).toHaveBeenLastCalledWith(0, [4, 17, 9]);
		for (let t = 0; t < BUILD_SECONDS + 1; t += 0.05) builder.step(realm, 0.05);
		expect(build).toHaveBeenLastCalledWith(undefined, [4, 17, 9]);
		const calls = build.mock.calls.length;
		builder.step(realm, 1);
		expect(build).toHaveBeenCalledTimes(calls);
		// never under the floor of the world
		builder.begin(realm, [4, -3, 9]);
		expect(build).toHaveBeenLastCalledWith(0, [4, 0, 9]);
	});
});
