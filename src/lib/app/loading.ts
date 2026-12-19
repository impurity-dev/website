/**
 * What the app loads, as machines (`LoadableMachine`, `core/loadable.ts`): the chooser's loading
 * state waits on the page font and the GPU's answer and warms the rest; the scan's loading state
 * waits on the game's code and what the street and the city are made from, and hands them to the
 * scan, which hands them to the world.
 */
import { LoadableMachine } from '#lib/core/loadable';
import { token } from '#lib/core/scope';
import { SIGN_FONT, signFace } from '#lib/engine/effects/neon';
import { CITADEL_STONE, SCENERY } from '#lib/visit/city/metropolis';
import { STREET_CUBES } from '#lib/visit/street';
import { gpuStatus, type Gpu } from './screens/chooser/gpu';

/** The page's face, both weights the chooser uses. */
const pageFonts = () => Promise.all([document.fonts.load('400 1em "JetBrains Mono"'), document.fonts.load('700 1em "JetBrains Mono"')]);

/** The browser's GPU entry point, if it has one. */
const browserGpu = (): Gpu | undefined => (navigator as Navigator & { gpu?: Gpu }).gpu;

export const createAppLoads = () => ({
    fonts: new LoadableMachine({ id: 'fonts', run: pageFonts }),
    gpu: new LoadableMachine({ id: 'gpu', run: () => gpuStatus(browserGpu()) }),
    /** The 3D viewport's code: the plain résumé never loads it, only the page that plays. */
    code: new LoadableMachine({ id: 'viewport-code', run: () => import('#lib/app/world/Viewport.svelte') }),
    cubes: STREET_CUBES,
    scenery: SCENERY,
    stone: CITADEL_STONE,
    face: signFace(SIGN_FONT)
});

export type AppLoads = ReturnType<typeof createAppLoads>;

export const APP_LOADS = token<AppLoads>('app-loads');
