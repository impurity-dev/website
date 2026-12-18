import { describe, expect, it, vi } from 'vitest';
import { BUILD_SECONDS } from '#lib/engine/effects/build';
import type { Realm } from '#lib/engine/scene/realm';
import { BuildIn } from './build-in';

describe('the build on arrival', () => {
    it('builds round the feet, from nothing to whole, then lets the realm be', () => {
        const build = vi.fn();
        const realm = { build } as unknown as Realm;
        const buildIn = new BuildIn();
        buildIn.step(realm, 1);
        expect(build).not.toHaveBeenCalled();
        // feet up on a train's floor: everything under them is the ground, and comes first
        buildIn.begin(realm, [4, 17, 9]);
        expect(build).toHaveBeenLastCalledWith(0, [4, 17, 9]);
        for (let t = 0; t < BUILD_SECONDS + 1; t += 0.05) buildIn.step(realm, 0.05);
        expect(build).toHaveBeenLastCalledWith(undefined, [4, 17, 9]);
        const calls = build.mock.calls.length;
        buildIn.step(realm, 1);
        expect(build).toHaveBeenCalledTimes(calls);
        // never under the floor of the world
        buildIn.begin(realm, [4, -3, 9]);
        expect(build).toHaveBeenLastCalledWith(0, [4, 0, 9]);
    });
});
