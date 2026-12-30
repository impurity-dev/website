import { describe, expect, it, vi } from 'vitest';
import {
    addTask,
    addTaskAtStart,
    addToScene,
    createBloomPostProcessTask,
    createBox,
    createImageProcessingTask,
    createRenderTarget,
    createRenderTask,
    createShaderMaterial,
    removeFromScene,
    setFog,
    setShaderFloat
} from '@babylonjs/lite';
import { createFakeScene } from '#lib/_test/lite-mock';
import { declaredUniforms, referencedFields } from '#lib/_test/shader-uniforms';
import { ShaderLibrary } from '../shaders/library';
import { BLOOM, CLEAR_COLOR, FOG, IMAGE_PROCESSING, Renderer, SKYBOX_SIZE } from './renderer';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

const setup = () => {
    const scene = createFakeScene();
    const shaders = new ShaderLibrary();
    const renderer = new Renderer({ scene, shaders });
    const [msaa, resolve, bloomTarget] = vi.mocked(createRenderTarget).mock.results.map((r) => r.value);
    const sceneTask = vi.mocked(createRenderTask).mock.results[0].value;
    const bloom = vi.mocked(createBloomPostProcessTask).mock.results[0].value;
    const imageProcessing = vi.mocked(createImageProcessingTask).mock.results[0].value;
    return {
        scene,
        shaders,
        renderer,
        msaa,
        resolve,
        bloomTarget,
        sceneTask,
        bloom,
        imageProcessing
    };
};

describe('Renderer', () => {
    it('rolls the banks of fog on, as another fog object so it is sent again', () => {
        const scene = createFakeScene();
        const renderer = new Renderer({
            scene: scene as never,
            shaders: new ShaderLibrary()
        });
        const before = scene.fog as unknown as { start: number; color: number[] };
        renderer.setCalm(1, 0.5);
        const after = scene.fog as unknown as typeof before;
        expect(after).not.toBe(before);
        expect(after.start).toBe(0.5);
        expect(after.color).toBe(before.color);
        // less motion asked for: they hang where they are
        renderer.setCalm(1, 0.5, true);
        expect(scene.fog).toBe(after);
    });

    it('sets the clear colour and EXP2 fog', () => {
        const { scene } = setup();

        expect(scene.clearColor).toEqual(CLEAR_COLOR);
        expect(setFog).toHaveBeenCalledWith(scene, FOG);
        expect(scene.fog).not.toBe(FOG); // copied, so the shared constant is never mutated
    });

    it('renders the scene into an MSAA HDR target resolved for post-processing', () => {
        const { scene, sceneTask, msaa, resolve } = setup();

        expect(vi.mocked(createRenderTarget).mock.calls[0][0]).toMatchObject({
            format: 'rgba16float',
            samples: 4,
            dFormat: 'depth24plus-stencil8',
            size: scene.surface.engine
        });
        expect(vi.mocked(createRenderTarget).mock.calls[1][0]).toMatchObject({
            format: 'rgba16float',
            samples: 1
        });
        expect(sceneTask.config).toMatchObject({ rt: msaa, rst: resolve, clr: true });
        expect(sceneTask.config.clrColor).toBe(scene.clearColor);
    });

    it('chains scene → bloom → image processing in frame-graph order', () => {
        const { scene, sceneTask, bloom, imageProcessing, resolve, bloomTarget } = setup();

        expect(bloom.config).toMatchObject({
            sourceTexture: resolve,
            targetTexture: bloomTarget,
            ...BLOOM
        });
        expect(imageProcessing.config).toEqual({ source: bloomTarget });
        expect(addTaskAtStart).toHaveBeenCalledWith(scene, sceneTask);
        expect(vi.mocked(addTask).mock.calls).toEqual([
            [scene, bloom],
            [scene, imageProcessing]
        ]);
    });

    it('applies ACES tone mapping, exposure and contrast', () => {
        const { scene } = setup();
        expect(scene.imageProcessing).toMatchObject(IMAGE_PROCESSING);
    });

    it('pushes bloom uniforms once the scene is registered', () => {
        const { renderer, bloom } = setup();

        renderer.onRegistered();

        expect(bloom.updateUniforms).toHaveBeenCalledOnce();
    });

    it('adds ambient + key lights and the skybox', () => {
        const { scene } = setup();
        const added = vi.mocked(addToScene).mock.calls.map(([, entity]) => entity);

        expect(added).toContainEqual(
            expect.objectContaining({
                lightType: 'hemispheric',
                intensity: 0.15,
                groundColor: [0.02, 0.02, 0.03]
            })
        );
        expect(added).toContainEqual(
            expect.objectContaining({
                lightType: 'directional',
                intensity: 1.2,
                diffuse: [1.0, 0.95, 0.9]
            })
        );
        expect(createBox).toHaveBeenCalledWith(scene.surface.engine, { size: SKYBOX_SIZE });
        expect(added).toContain(vi.mocked(createBox).mock.results[0].value);
    });

    it('draws the sky without writing depth and declares every uniform its WGSL reads', () => {
        const { shaders } = setup();
        const options = vi.mocked(createShaderMaterial).mock.calls[0][0];
        const declared = declaredUniforms(options.uniforms);
        const { vertexSource, fragmentSource } = shaders.get('sky');

        expect(options).toMatchObject({ depthWrite: false, backFaceCulling: false });
        for (const source of [vertexSource, fragmentSource]) {
            for (const name of referencedFields(source, 'shaderUniforms')) expect(declared).toContain(name);
            for (const name of referencedFields(source, 'shaderSystem')) expect(declared).toContain(name);
        }
    });

    it('removes everything it added on dispose', () => {
        const { scene, renderer } = setup();
        const added = vi.mocked(addToScene).mock.calls.map(([, entity]) => entity);

        renderer.dispose();

        expect(vi.mocked(removeFromScene).mock.calls).toEqual(added.map((entity) => [scene, entity]));
    });

    it('takes the sky out of the scene and puts it back, once each', () => {
        const { scene, renderer } = setup();
        vi.mocked(addToScene).mockClear();
        vi.mocked(removeFromScene).mockClear();
        renderer.setSky(true);
        expect(addToScene).not.toHaveBeenCalled();
        renderer.setSky(false);
        renderer.setSky(false);
        expect(removeFromScene).toHaveBeenCalledTimes(1);
        renderer.setSky(true);
        expect(addToScene).toHaveBeenCalledTimes(1);
        expect(vi.mocked(addToScene).mock.calls[0][0]).toBe(scene);
    });

    it('eases the chasm in and out as the sky is told', () => {
        const { renderer } = setup();
        const chasm = () =>
            vi
                .mocked(setShaderFloat)
                .mock.calls.filter((c) => c[1] === 'chasm')
                .at(-1)![2] as number;
        renderer.setCalm(1, 0.2, false, true);
        const first = chasm();
        expect(first).toBeGreaterThan(0);
        renderer.setCalm(1, 0.2, false, true);
        expect(chasm()).toBeGreaterThan(first);
        renderer.setCalm(1, 1, false, false);
        expect(chasm()).toBeLessThan(first * 2);
    });

    it('puts the banks out and back as thick as the theme said', () => {
        const { scene, renderer } = setup();
        scene.fog = { ...scene.fog!, end: 90 };
        const thick = 90;
        renderer.setBanks(false);
        expect((scene.fog as unknown as { end: number }).end).toBe(0);
        renderer.setBanks(false);
        expect((scene.fog as unknown as { end: number }).end).toBe(0);
        renderer.setBanks(true);
        expect((scene.fog as unknown as { end: number }).end).toBe(thick);
    });

    it('leaves no fog alone to shape when there is none', () => {
        const { scene, renderer } = setup();
        scene.fog = null;
        renderer.setBanks(false);
        renderer.setCalm(1, 0.5);
        expect(scene.fog).toBeNull();
    });

    it('says a strike has begun only in a rainy sky, and never under less motion', () => {
        const { renderer } = setup();
        const seen = (calm: number, still: boolean) => {
            let hit = false;
            for (let t = 0; t < 300 && !hit; t++) hit = renderer.setCalm(calm, 1, still);
            return hit;
        };
        expect(seen(0, false)).toBe(false);
        expect(seen(1, true)).toBe(false);
        expect(seen(1, false)).toBe(true);
    });
});
