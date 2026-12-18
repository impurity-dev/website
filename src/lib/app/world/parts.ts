/* eslint-disable no-restricted-syntax -- a factory: it makes the parts others ask for */
import type { SceneContext } from '@babylonjs/lite';
import { token } from '#lib/core/scope';
import { CameraRig } from '#lib/engine/cameras/camera-rig';
import { FramePerf, LiteTiming } from '#lib/engine/perf/frame-perf';
import { Renderer } from '#lib/engine/scene/renderer';
import { ViewModel } from '#lib/engine/viewmodel/body';
import { ArcadeSet } from '#lib/visit/arcade/world';
import { CityRealm } from '#lib/visit/city/metropolis/world';
import { StreetSet } from '#lib/visit/street/world';
import { HuntRig } from './hunt-rig';
import { Warp } from './warp';

/**
 * Makes the 3D parts the world host puts in its scene. The host asks for each, so a test hands
 * it a `WorldParts` of fakes and the host's own rules are all that run (`app/services.ts` makes
 * the real one, once per world).
 */
export class WorldParts {
    perf = (scene: SceneContext) => new FramePerf({ timing: new LiteTiming({ engine: scene.surface.engine }) });

    renderer = (props: ConstructorParameters<typeof Renderer>[0]) => new Renderer(props);

    street = (props: Parameters<typeof StreetSet.create>[0]) => StreetSet.create(props);

    arcade = (props: ConstructorParameters<typeof ArcadeSet>[0]) => new ArcadeSet(props);

    city = (props: Parameters<typeof CityRealm.create>[0]) => CityRealm.create(props);

    huntRig = (props: ConstructorParameters<typeof HuntRig>[0]) => new HuntRig(props);

    viewModel = (props: ConstructorParameters<typeof ViewModel>[0]) => new ViewModel(props);

    warp = (props: ConstructorParameters<typeof Warp>[0]) => new Warp(props);

    camera = (props: ConstructorParameters<typeof CameraRig>[0]) => new CameraRig(props);
}

export const WORLD_PARTS = token<WorldParts>('world-parts');
