/**
 * What the app loads, as machines (`LoadableMachine`, `core/machine/loadable.ts`): the chooser's loading
 * state waits on the page font and the GPU's answer and warms the rest; the scan's loading state
 * waits on the game's code and what the street and the city are made from, and hands them to the
 * scan, which hands them to the world.
 */
import { LoadableMachine, LoadWork } from '#lib/core/machine/loadable';
import { token } from '#lib/core/lifecycle/scope';
import { SIGN_FONT, signFace } from '#lib/engine/effects/light/neon';
import { CITADEL_STONE, SCENERY } from '#lib/visit/city/metropolis';
import { STREET_CUBES } from '#lib/visit/street';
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
    cubes: STREET_CUBES,
    scenery: SCENERY,
    stone: CITADEL_STONE,
    face: signFace(SIGN_FONT)
});

export type AppLoads = ReturnType<typeof createAppLoads>;

export const APP_LOADS = token<AppLoads>('app-loads');
