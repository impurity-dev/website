/**
 * A stage: one part of the world (a realm, a voxel model, a shader) on its own, built the way
 * the game builds it (`app/world/Viewport.svelte`, `manager.ts`), without the director, the
 * buses or the rest of the world. Storybook mounts it; so can anything else.
 *
 * The engine (the WebGPU device) is made once. A rebuild swaps only the scene: pipelines must
 * exist when a scene is registered, so a part is never patched in place.
 */
import {
    createEngine,
    createSceneContext,
    disposeEngine,
    disposeScene,
    onBeforeRender,
    registerScene,
    resizeEngine,
    startEngine,
    stopEngine,
    type EngineContext,
    type SceneContext
} from '@babylonjs/lite';
import type { GameLoop } from '#lib/core/game-loop';
import { CameraRig } from '#lib/engine/cameras/camera-rig';
import type { Pose } from '#lib/engine/cameras/director';
import { applyTheme, type Realm, type RealmTheme } from '#lib/engine/scene/realm';
import { Renderer } from '#lib/engine/scene/renderer';
import { ShaderLibrary } from '#lib/engine/shaders/library';
import { VoxelFactory } from '#lib/engine/voxels/factory';
import { Lifecycle } from '#lib/core/lifecycle';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import type { Values } from './controls';

/** What a stage needs of a part: a realm is one, so is a lone model that can update and let go. */
export type StagePart = Pick<Realm, 'update' | 'dispose'> & Partial<Pick<Realm, 'rig' | 'theme' | 'build' | 'setActive' | 'ceiling' | 'fov'>>;

export type StageWorld = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    voxels: VoxelFactory;
};

/** What a scene is drawn with, made once the engine exists: injected so a test can hand in its own. */
export type GpuFactory = (engine: EngineContext) => Pick<StageWorld, 'shaders' | 'voxels'>;

const createGpu: GpuFactory = (engine) => ({
    // eslint-disable-next-line no-restricted-syntax -- a factory: it makes the parts others ask for
    shaders: new ShaderLibrary(),
    // eslint-disable-next-line no-restricted-syntax -- a factory: it makes the parts others ask for
    voxels: new VoxelFactory({ engine })
});

/** Makes the part; the same `(scene, shaders)` the realm factories already take. */
/** `values`: what the story's controls are now (a part reads them as it runs; see `controls.ts`). */
export type StageBuild = (world: StageWorld, values?: Values) => StagePart | Promise<StagePart>;

export type StageOptions = {
    /** Sky, fog and clear colour when the part has no theme of its own. */
    theme?: RealmTheme;
    /** Where the camera rests when not on the part's own rig. */
    pose?: Pose;
    /** Rest the camera on the part's `rig(t)`, as in the game, when it has one. */
    gameRig?: boolean;
    /** Seconds into the build-in (`Realm.build`); nothing: whole. */
    time?: number;
    /** Where the build-in is carried from (the feet). */
    focus?: Vec3Tuple;
};

const DEFAULT_POSE: Pose = { position: [0, 12, -30], target: [0, 4, 0] };
const DEFAULT_FOCUS: Vec3Tuple = [0, 0, 0];

/** What one mount shows: its scene, part and camera, let go together (the renderer first). */
type SessionProps = { engine: EngineContext; scene: SceneContext; renderer: Renderer; part: StagePart };

class Session extends Lifecycle {
    readonly scene: SceneContext;
    readonly part: StagePart;
    camera: CameraRig | undefined;

    constructor(props: SessionProps) {
        super();
        this.scene = props.scene;
        // the frame stops first, the scene goes last (`seal`)
        this.ownSubscriber(() => stopEngine(props.engine));
        this.own(props.renderer);
        this.part = this.own(props.part);
    }

    /** The camera is made once the part is known to be wanted. */
    adopt = (camera: CameraRig) => (this.camera = this.own(camera));

    /** Called once the session has all its parts: the scene is let go after them. */
    seal = () => this.ownSubscriber(() => disposeScene(this.scene));
}

export type StageProps = {
    canvas: HTMLCanvasElement;
    /** The preview's frame: the stage registers its systems on it, whoever made it. */
    loop: GameLoop;
    /** Makes the shaders and the voxel maker of each engine; the default makes one of each. */
    gpu?: GpuFactory;
};

export class Stage extends Lifecycle {
    private engine: EngineContext | undefined;
    /** The engine while it is being made, so two mounts never make two. */
    private making: Promise<EngineContext> | undefined;
    private session: Session | undefined;
    /** Counts mounts, so a slow one that was overtaken lets itself go. */
    private generation = 0;
    private gone = false;
    private options: StageOptions = {};
    private rigTime = 0;

    private readonly canvas: HTMLCanvasElement;
    private readonly loop: GameLoop;

    private readonly gpu: GpuFactory;

    constructor(props: StageProps) {
        super();
        this.canvas = props.canvas;
        this.loop = props.loop;
        this.gpu = props.gpu ?? createGpu;
        this.registerSystems(props.loop);
    }

    /** Show `build`, replacing what was shown. */
    mount = async (build: StageBuild, options: StageOptions = {}) => {
        const mine = ++this.generation;
        this.options = options;
        this.rigTime = 0;
        this.release();
        if (!this.making) {
            const making = createEngine(this.canvas, { msaaSamples: 4 });
            this.making = making;
            // however far the engine has got when the stage goes, it is let go
            this.ownSubscriber(() => (this.engine ? this.disposeEngine(this.engine) : void making.then(this.disposeEngine)));
        }
        const engine = await this.making;
        this.engine = engine;
        if (this.gone || mine !== this.generation) return;
        // the rendering manager owns the frame graph, so Lite's default render task is skipped
        const scene = createSceneContext(engine, { defaultRenderTask: false });
        const { shaders, voxels } = this.gpu(engine);
        // eslint-disable-next-line no-restricted-syntax -- a factory: it makes the parts others ask for
        const renderer = new Renderer({ scene, shaders });
        // eslint-disable-next-line no-restricted-syntax -- a factory: it makes the parts others ask for
        const session = new Session({
            engine,
            scene,
            renderer,
            part: await build({ scene, shaders, voxels })
        });
        const { part } = session;
        if (this.gone || mine !== this.generation) {
            session.seal();
            session.dispose();
            return;
        }
        part.setActive?.(true);
        const theme = part.theme ?? options.theme;
        if (theme) applyTheme(scene, theme);
        // eslint-disable-next-line no-restricted-syntax -- a factory: it makes the parts others ask for
        const camera = new CameraRig({ scene, initial: this.pose(part) });
        camera.ceiling = part.ceiling ?? Infinity;
        camera.attach(this.canvas);
        session.adopt(camera);
        session.seal();
        this.session = session;
        this.applyTime(part);

        onBeforeRender(scene, (deltaMs) => this.loop.advance(deltaMs / 1_000));
        await registerScene(scene);
        if (this.gone || mine !== this.generation) return;
        renderer.onRegistered();
        await startEngine(engine);
    };

    /** The same part again from its (changed) source: the engine stays, the scene is new. */
    rebuild = (build: StageBuild, options: StageOptions = this.options) => this.mount(build, options);

    /** Seconds into the build-in, or nothing for whole. */
    setTime = (time: number | undefined) => {
        this.options = { ...this.options, time };
        if (this.session) this.applyTime(this.session.part);
    };

    /** Rest the camera on the part's own rig, or on the fixed pose. */
    setGameRig = (gameRig: boolean) => {
        this.options = { ...this.options, gameRig };
    };

    resize = () => {
        if (this.engine && !this.gone) resizeEngine(this.engine);
    };

    dispose = () => {
        if (this.gone) return;
        this.gone = true;
        this.generation++;
        this.release();
        this.disposeOwned();
    };

    private pose = (part: StagePart): Pose => (this.options.gameRig && part.rig ? part.rig(this.rigTime) : (this.options.pose ?? DEFAULT_POSE));

    private applyTime = (part: StagePart) => {
        part.build?.(this.options.time, this.options.focus ?? DEFAULT_FOCUS);
    };

    /** A lone preview's frame: the same contract as the world's, with a short list of systems. */
    private registerSystems(loop: GameLoop) {
        const live = () => !!this.session;
        loop.frame.add('rig', (dt) => (this.rigTime += dt), 0, live);
        loop.frame.add('camera', (dt) => this.session!.camera!.update(dt), 10, live);
        loop.frame.add('part', (dt) => this.session!.part.update(dt), 20, live);
        loop.frame.add('pose', () => this.session!.camera!.setPose(this.pose(this.session!.part)), 30, live);
    }

    /** Let go of the scene shown, keeping the engine. */
    private release = () => {
        const session = this.session;
        if (!session) return;
        this.session = undefined;
        session.dispose();
    };

    private disposeEngine = (engine: EngineContext) => {
        disposeEngine(engine);
        this.engine = undefined;
        this.making = undefined;
    };
}
