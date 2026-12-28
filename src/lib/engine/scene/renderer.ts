import {
    AcesToneMapping,
    addTask,
    addTaskAtStart,
    addToScene,
    createBloomPostProcessTask,
    createBox,
    createDirectionalLight,
    createHemisphericLight,
    createImageProcessingTask,
    createRenderTarget,
    createRenderTask,
    createShaderMaterial,
    removeFromScene,
    setFog,
    type BloomPostProcessTask,
    type DirectionalLight,
    type FogConfig,
    type HemisphericLight,
    setShaderFloat,
    setShaderUniform,
    type Mesh,
    type SceneContext,
    type ShaderMaterial
} from '@babylonjs/lite';
import { strikeAt, struckBetween } from '#lib/engine/effects/light/lightning';
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import type { ShaderLibrary } from '#lib/engine/shaders/library';

/** Babylon's `Scene.FOGMODE_EXP2`. */
const FOGMODE_EXP2 = 2;

export const CLEAR_COLOR = { r: 0.02, g: 0.01, b: 0.014, a: 1 } as const;

export const FOG: FogConfig = {
    mode: FOGMODE_EXP2,
    density: 0.017,
    start: 0,
    end: 0,
    // wine-dark smog
    color: [0.035, 0.012, 0.02]
};

export const BLOOM = {
    threshold: 0.85,
    weight: 0.25,
    kernel: 32,
    bloomScale: 0.5
} as const;

export const IMAGE_PROCESSING = {
    toneMappingEnabled: true,
    toneMapping: AcesToneMapping,
    exposure: 1.1,
    contrast: 1.2
} as const;

export const SKYBOX_SIZE = 1000;

/** HDR intermediate format so bloom sees values above 1 before tone mapping. */
const HDR_FORMAT: GPUTextureFormat = 'rgba16float';

export type RendererProps = { scene: SceneContext; shaders: ShaderLibrary };

export class Renderer extends Lifecycle {
    private readonly skyMaterial: ShaderMaterial;
    private readonly skybox: Mesh;
    private readonly hemisphericalLight: HemisphericLight;
    private readonly directionalLight: DirectionalLight;
    private readonly bloom: BloomPostProcessTask;
    private readonly scene: SceneContext;
    /** How long the banks of fog have been rolling. */
    private bankTime = 0;

    /**
     * Expects a scene created with `{ defaultRenderTask: false }`: this manager owns the
     * frame graph (scene → bloom → image processing → swapchain), replacing Babylon's
     * `DefaultRenderingPipeline`.
     */
    constructor(props: RendererProps) {
        super();
        const { scene, shaders } = props;
        const engine = scene.surface.engine;
        this.scene = scene;

        // -----------------------------
        // BASE ATMOSPHERE (cinematic fog)
        // -----------------------------
        scene.clearColor = { ...CLEAR_COLOR };
        setFog(scene, { ...FOG, color: [...FOG.color] });

        // -----------------------------
        // RENDER PIPELINE
        // -----------------------------
        // MSAA scene pass resolved into a single-sample HDR target for post-processing.
        const sceneTarget = createRenderTarget({
            lbl: 'scene-msaa',
            format: HDR_FORMAT,
            dFormat: 'depth24plus-stencil8',
            samples: 4,
            size: engine
        });
        const resolveTarget = createRenderTarget({
            lbl: 'scene-resolve',
            format: HDR_FORMAT,
            samples: 1,
            size: engine
        });
        const bloomTarget = createRenderTarget({
            lbl: 'bloom',
            format: HDR_FORMAT,
            samples: 1,
            size: engine
        });

        const sceneTask = createRenderTask(
            {
                name: 'scene',
                rt: sceneTarget,
                rst: resolveTarget,
                clrColor: scene.clearColor,
                clr: true
            },
            engine,
            scene
        );

        // BLOOM (ONLY highlights, not fog washout)
        this.bloom = createBloomPostProcessTask(
            {
                name: 'bloom',
                sourceTexture: resolveTarget,
                targetTexture: bloomTarget,
                sourceSamplingMode: 'linear',
                ...BLOOM
            },
            engine,
            scene
        );

        // Image processing / tone mapping, drawn to the swapchain.
        Object.assign(scene.imageProcessing, IMAGE_PROCESSING);
        const imageProcessing = createImageProcessingTask({ source: bloomTarget }, engine, scene);

        addTaskAtStart(scene, sceneTask);
        addTask(scene, this.bloom);
        addTask(scene, imageProcessing);

        // -----------------------------
        // LIGHTING (cinematic balance)
        // -----------------------------

        // Ambient fill (kept very low)
        this.hemisphericalLight = createHemisphericLight([0, 1, 0], 0.15);
        this.hemisphericalLight.groundColor = [0.02, 0.02, 0.03];
        this.hemisphericalLight.diffuseColor = [0.2, 0.2, 0.25];

        // Key light (cinematic sun direction)
        this.directionalLight = createDirectionalLight([-0.4, -1, 0.2], 1.2);
        this.directionalLight.diffuse = [1.0, 0.95, 0.9];
        this.directionalLight.specular = [0.2, 0.2, 0.25];

        // -----------------------------
        // SKYBOX
        // -----------------------------
        this.skybox = createBox(engine, { size: SKYBOX_SIZE });
        this.skybox.name = 'skyBox';
        this.skybox.pickable = false;
        this.skyMaterial = createShaderMaterial({
            name: 'skyMaterial',
            ...shaders.get('sky'),
            attributes: ['position'],
            uniforms: [
                'viewProjection',
                'cameraPosition',
                { name: 'sunPosition', type: 'vec3<f32>', defaultValue: [0, 100, 0] },
                { name: 'turbidity', type: 'f32', defaultValue: 8 },
                { name: 'luminance', type: 'f32', defaultValue: 1 },
                { name: 'skyDistance', type: 'f32', defaultValue: SKYBOX_SIZE / 2 },
                { name: 'calm', type: 'f32', defaultValue: 0 },
                { name: 'time', type: 'f32', defaultValue: 0 },
                // lightning now: which way (x, z), how bright, and what shapes its fork
                { name: 'strike', type: 'vec4<f32>', defaultValue: [1, 0, 0, 0] },
                // the chasm under the horizon: how much of it shows (0 none), and 1 if it may flicker
                { name: 'chasm', type: 'f32', defaultValue: 0 },
                { name: 'jitter', type: 'f32', defaultValue: 1 }
            ],
            backFaceCulling: false,
            depthWrite: false
        });
        this.skybox.material = this.skyMaterial;
        this.skybox.renderOrder = 0;

        for (const entity of [this.hemisphericalLight, this.directionalLight, this.skybox]) {
            addToScene(scene, entity);
            this.ownSubscriber(() => removeFromScene(scene, entity));
        }
    }

    /** Whether the skybox is in the scene (it is taken out for a fall, so only the dark is behind you). */
    private skyOn = true;

    /** The sky in the scene or out of it. */
    setSky = (on: boolean) => {
        if (on === this.skyOn) return;
        this.skyOn = on;
        if (on) addToScene(this.scene, this.skybox);
        else removeFromScene(this.scene, this.skybox);
    };

    /** How much of the chasm shows under the horizon, eased. */
    private chasmShown = 0;

    /** How long the sky has been drifting. */
    private skyTime = 0;

    /**
     * How calm the sky is (0 the angry smog, 1 the rainy overcast), `dt` seconds on. `still`:
     * no lightning (reduced motion). True as a strike begins in a rainy sky.
     */
    setCalm = (calm: number, dt = 0, still = false, chasm = false): boolean => {
        const before = this.skyTime;
        this.skyTime += dt;
        const { bearing, bright, seed } = strikeAt(this.skyTime);
        setShaderUniform(this.skyMaterial, 'strike', [Math.cos(bearing), Math.sin(bearing), still ? 0 : bright, seed]);
        this.chasmShown += (Number(chasm) - this.chasmShown) * Math.min(1, dt * 1.5);
        setShaderFloat(this.skyMaterial, 'chasm', this.chasmShown);
        setShaderFloat(this.skyMaterial, 'jitter', still ? 0 : 1);
        setShaderFloat(this.skyMaterial, 'calm', calm);
        setShaderFloat(this.skyMaterial, 'time', this.skyTime);
        this.roll(still ? 0 : dt);
        return !still && calm > 0.5 && struckBetween(before, this.skyTime);
    };

    /**
     * Roll the banks of fog on. Their clock rides in the fog's `start`; Lite sends the fog again
     * only when the object is another one or the eyes move, so it is replaced, not changed.
     */
    private roll = (dt: number) => {
        if (!this.scene.fog || !dt) return;
        this.bankTime += dt;
        this.scene.fog = { ...this.scene.fog, start: this.bankTime };
        this.shape();
    };

    /** Whether the banks are drawn: only the frame profiler switches them off, to see what they cost. */
    private banksOn = true;
    /** The thickness the theme gave them while they are off. */
    private held = 0;

    /** The banks of fog on or off; on again they are as thick as the place's theme says. */
    setBanks = (on: boolean) => {
        this.banksOn = on;
        this.shape();
    };

    private shape = () => {
        const fog = this.scene.fog;
        if (!fog) return;
        if (this.banksOn) {
            if (fog.end === 0 && this.held) this.scene.fog = { ...fog, end: this.held };
            this.held = 0;
            return;
        }
        if (fog.end > 0) this.held = fog.end;
        this.scene.fog = { ...fog, end: 0 };
    };

    /** Push bloom settings to the GPU; call once after `registerScene`. */
    onRegistered = () => this.bloom.updateUniforms();
}
