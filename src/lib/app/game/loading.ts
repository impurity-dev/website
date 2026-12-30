/**
 * What the app loads, as machines (`LoadableMachine`, `core/machine/loadable.ts`): the chooser's loading
 * state waits on the page font and the GPU's answer and warms the rest; the scan's loading state
 * waits on the game's code and what the street and the city are made from, and hands them to the
 * scan, which hands them to the world.
 */
import { LoadableMachine, LoadWork } from '#lib/core/machine/loadable';
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import { token } from '#lib/core/lifecycle/scope';
import type { CommandBus } from '#lib/core/messaging/command-bus';
import type { CommandSender } from '#lib/core/messaging/sender';
import type { None } from '#lib/core/messaging/channels';
import { FaceWork, SIGN_FONT } from '#lib/engine/effects/light/neon';
import { CitadelStoneWork, SceneryWork, type Scenery } from '#lib/visit/city/metropolis';
import type { CityRealmProps } from '#lib/visit/city/metropolis/world';
import { StreetCubesWork, type StreetCubes } from '#lib/visit/street';
import { gpuStatus, type Gpu } from '#lib/app/screens/chooser/gpu/gpu';

/** The page's face, both weights the chooser uses. */
const pageFonts = () => Promise.all([document.fonts.load('400 1em "JetBrains Mono"'), document.fonts.load('700 1em "JetBrains Mono"')]);

/** The browser's GPU entry point, if it has one. */
const browserGpu = (): Gpu | undefined => (navigator as Navigator & { gpu?: Gpu }).gpu;

class FontsWork extends LoadWork<Awaited<ReturnType<typeof pageFonts>>> {
    readonly id = 'fonts';
    run = pageFonts;
}

class GpuWork extends LoadWork<Awaited<ReturnType<typeof gpuStatus>>> {
    readonly id = 'gpu';
    run = () => gpuStatus(browserGpu());
}

/** The 3D viewport's code. */
class ViewportCodeWork extends LoadWork<typeof import('#lib/app/host/Viewport.svelte')> {
    readonly id = 'viewport-code';
    run = () => import('#lib/app/host/Viewport.svelte');
}

export const createAppLoads = () => ({
    fonts: new LoadableMachine({ work: new FontsWork() }),
    gpu: new LoadableMachine({ work: new GpuWork() }),
    /** The 3D viewport's code: the plain résumé never loads it, only the page that plays. */
    code: new LoadableMachine({ work: new ViewportCodeWork() }),
    cubes: new LoadableMachine({ work: new StreetCubesWork() }),
    scenery: new LoadableMachine({ work: new SceneryWork() }),
    stone: new LoadableMachine({ work: new CitadelStoneWork() }),
    face: new LoadableMachine({ work: new FaceWork({ font: SIGN_FONT }) })
});

export type AppLoads = ReturnType<typeof createAppLoads>;

export const APP_LOADS = token<AppLoads>('app-loads');

/** What anything may ask of the app, whichever visit it is in: the world asks for what it is built from. */
export type AppCommands = {
    'load.cubes': None;
    'load.scenery': None;
    'load.stone': None;
    /** The face the signs are lettered in, on the page. */
    'load.face': None;
};

export type AppReplies = {
    'load.face': Promise<void>;
    'load.cubes': Promise<StreetCubes>;
    'load.scenery': Promise<Scenery>;
    'load.stone': Promise<CityRealmProps['stone']>;
};

/** The app's own bus, in the app scope: it outlives each visit's. `APP_BUS` is the bus itself, for what answers on it; ask through `APP_MESSAGES`, which has them all up. */
export type AppBus = CommandBus<AppCommands, AppReplies>;
export const APP_BUS = token<AppBus>('app-bus');
export const APP_MESSAGES = token<AppBus>('app-messages');

type AssetLoaderProps = { loads: AppLoads; commands: CommandSender<AppCommands, AppReplies> };

/** Answers `load.*`: starts the work if it has not been (once, whoever asks) and replies with the value. */
export class AssetLoader extends Lifecycle {
    constructor(props: AssetLoaderProps) {
        super();
        const { loads, commands } = props;
        this.handle(commands, 'load.cubes', () => loads.cubes.load());
        this.handle(commands, 'load.scenery', () => loads.scenery.load());
        this.handle(commands, 'load.stone', () => loads.stone.load());
        this.handle(commands, 'load.face', () => loads.face.load());
    }
}

export const ASSET_LOADER = token<AssetLoader>('asset-loader');
