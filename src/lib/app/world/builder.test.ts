import { describe, expect, it, vi } from 'vitest';
import { BUILD_SECONDS } from '$lib/engine/effects/build';
import type { Realm } from '$lib/engine/scene/realm';
import { Builder } from './builder';

describe('the build on arrival', () => {
	it('builds round the feet on the floor, from nothing to whole, then lets the realm be', () => {
		const build = vi.fn();
		const realm = { build } as unknown as Realm;
		const builder = new Builder();
		builder.step(realm, 1);
		expect(build).not.toHaveBeenCalled();
		builder.begin(realm, [4, 7, 9]);
		expect(build).toHaveBeenLastCalledWith(0, [4, 0, 9]);
		for (let t = 0; t < BUILD_SECONDS + 1; t += 0.05) builder.step(realm, 0.05);
		expect(build).toHaveBeenLastCalledWith(undefined, [4, 0, 9]);
		const calls = build.mock.calls.length;
		builder.step(realm, 1);
		expect(build).toHaveBeenCalledTimes(calls);
	});
});
