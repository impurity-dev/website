/**
 * Test double for `@babylonjs/lite`, which needs a WebGPU device that Node does not have.
 *
 * Usage in a test file:
 *   vi.mock('@babylonjs/lite', () => import('./lite-mock'));
 *
 * Factories return plain objects shaped like the Lite data they stand in for, so the
 * code under test can mutate them and assertions can inspect what was configured.
 */
import { vi } from 'vitest';
import type { EngineContext, SceneContext, Vec3 } from '@babylonjs/lite';

export type FakeVec3 = Vec3 & {
    set(x: number, y: number, z: number): void;
    copyFrom(v: Vec3): void;
};

export const fakeVec3 = (x = 0, y = 0, z = 0): FakeVec3 => {
    const v: FakeVec3 = {
        x,
        y,
        z,
        set(nx, ny, nz) {
            v.x = nx;
            v.y = ny;
            v.z = nz;
        },
        copyFrom(o) {
            v.set(o.x, o.y, o.z);
        }
    };
    return v;
};

export const createFakeScene = () => {
    const engine = { label: 'fake-engine' } as unknown as EngineContext;
    return {
        surface: { engine },
        clearColor: { r: 0, g: 0, b: 0, a: 1 },
        camera: null,
        imageProcessing: { exposure: 1, contrast: 1, toneMappingEnabled: false },
        fog: null
    } as unknown as SceneContext;
};

// ---- meshes / materials ----
export const createBox = vi.fn((engine: unknown, options?: unknown) => ({
    engine,
    options,
    name: '',
    position: fakeVec3(),
    material: null as unknown,
    pickable: true,
    renderOrder: undefined as number | undefined
}));
export const createCylinder = vi.fn((engine: unknown, options?: unknown) => createBox(engine, options));
export const createSphere = vi.fn((engine: unknown, options?: unknown) => createBox(engine, options));
export const createTorus = vi.fn((engine: unknown, options?: unknown) => createBox(engine, options));
export const createShaderMaterial = vi.fn((options: Record<string, unknown>) => ({ ...options }));
export const createStandardMaterial = vi.fn(() => ({
    diffuseColor: [1, 1, 1],
    specularColor: [1, 1, 1],
    emissiveColor: [0, 0, 0]
}));
export const setShaderFloat = vi.fn();
export const setShaderVector3 = vi.fn();
export const setShaderUniform = vi.fn();
export const createStorageBuffer = vi.fn(() => ({}));
export const setShaderStorageBuffer = vi.fn();
export const updateStorageBuffer = vi.fn();
export const setThinInstances = vi.fn();
export const createDynamicTexture = vi.fn(() => ({}));
export const updateDynamicTexture = vi.fn();
export const setShaderTexture = vi.fn();
export const setThinInstanceColors = vi.fn();
export const setThinInstanceCount = vi.fn();

// ---- scene membership ----
export const addToScene = vi.fn();
export const removeFromScene = vi.fn();
export const setFog = vi.fn((scene: { fog: unknown }, config: unknown) => {
    scene.fog = config;
});

// ---- lights ----
export const createHemisphericLight = vi.fn((direction: number[], intensity = 1) => ({
    lightType: 'hemispheric',
    direction,
    intensity,
    diffuseColor: [1, 1, 1],
    specularColor: [1, 1, 1],
    groundColor: [0, 0, 0]
}));
export const createDirectionalLight = vi.fn((direction: number[], intensity = 1) => ({
    lightType: 'directional',
    direction,
    intensity,
    diffuse: [1, 1, 1],
    specular: [1, 1, 1]
}));

// ---- camera ----
export const createFreeCamera = vi.fn((position: Vec3, target: Vec3) => ({
    position: fakeVec3(position.x, position.y, position.z),
    target: fakeVec3(target.x, target.y, target.z),
    speed: 2,
    nearPlane: 0.1,
    farPlane: 1000
}));
export const createBankedFreeCamera = vi.fn((position: Vec3, target: Vec3) => ({
    position: fakeVec3(position.x, position.y, position.z),
    target: fakeVec3(target.x, target.y, target.z),
    upVector: fakeVec3(0, 1, 0),
    speed: 2,
    nearPlane: 0.1,
    farPlane: 1000
}));
export const attachFreeControl = vi.fn(() => vi.fn());

// ---- frame graph ----
export const AcesToneMapping = { name: 'aces' };
export const createRenderTarget = vi.fn((descriptor: unknown) => ({ descriptor }));
export const createRenderTask = vi.fn((config: unknown) => ({ kind: 'render', config }));
export const createBloomPostProcessTask = vi.fn((config: unknown) => ({
    kind: 'bloom',
    config,
    updateUniforms: vi.fn()
}));
export const createImageProcessingTask = vi.fn((config: unknown) => ({
    kind: 'imageProcessing',
    config
}));
export const addTask = vi.fn();
export const addTaskAtStart = vi.fn();

// ---- engine lifecycle ----
export const onBeforeRender = vi.fn();
export const registerScene = vi.fn(async () => {});
export const startEngine = vi.fn(async () => {});
export const stopEngine = vi.fn();
export const resizeEngine = vi.fn();
export const disposeScene = vi.fn();
export const disposeEngine = vi.fn();

// ---- engine and scene creation (for the stage) ----
export const createEngine = vi.fn(async () => ({ label: 'fake-engine' }) as unknown as EngineContext);
export const createSceneContext = vi.fn(() => createFakeScene());
