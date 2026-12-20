import type { SceneContext } from '@babylonjs/lite';
import { token } from '#lib/core/lifecycle/scope';
import { FramePerf, LiteTiming } from '#lib/engine/perf/frame-perf';
import { Renderer } from '#lib/engine/scene/renderer';
import { Player } from '#lib/player/world';
import { ArcadeSet } from '#lib/visit/arcade/world';
import { CityRealm } from '#lib/visit/city/metropolis/world';
import { StreetSet, type StreetSetProps } from '#lib/visit/street/world';
import { Beam } from '#lib/engine/effects/light/beam';
import { DroneFlock, WatcherEye } from '#lib/kit/watcher/world';
import { EYE_LIGHT, HuntRig, type HuntRigBuild } from './hunt-rig';
import { Warp } from '#lib/app/host/arrival/arrival-warp';
import { BuildIn } from './build-in';
import { FrameSystems } from './frame-systems';
import { Hud } from '#lib/app/host/visor/hud';
import { Intro } from '#lib/app/host/arrival/arrival-intro';

/**
 * Makes the 3D parts the world host puts in its scene. The host asks for each, so a test hands
 * it a `WorldParts` of fakes and the host's own rules are all that run (`app/game/services.ts` makes
 * the real one, once per world).
 */
export class WorldParts {
    perf = (scene: SceneContext) => new FramePerf({ timing: new LiteTiming({ engine: scene.surface.engine }) });

    renderer = (props: ConstructorParameters<typeof Renderer>[0]) => new Renderer(props);

    street = (props: StreetSetProps) => new StreetSet(props);

    arcade = (props: ConstructorParameters<typeof ArcadeSet>[0]) => new ArcadeSet(props);

    city = (props: Parameters<typeof CityRealm.assemble>[0]) => CityRealm.assemble(props);

    huntRig = ({ scene, shaders, fleet, onNear }: HuntRigBuild) =>
        new HuntRig({
            eye: new WatcherEye({ scene, shaders }),
            beam: new Beam({ scene, shaders, name: 'eye-beam', tint: EYE_LIGHT }),
            drones: new DroneFlock({ scene, shaders, fleet }),
            onNear
        });

    warp = (props: ConstructorParameters<typeof Warp>[0]) => new Warp(props);

    frames = (props: ConstructorParameters<typeof FrameSystems>[0]) => new FrameSystems(props);

    intro = (props: ConstructorParameters<typeof Intro>[0]) => new Intro(props);

    hud = (props: ConstructorParameters<typeof Hud>[0]) => new Hud(props);

    buildIn = () => new BuildIn();

    player = (props: ConstructorParameters<typeof Player>[0]) => new Player(props);
}

export const WORLD_PARTS = token<WorldParts>('world-parts');
