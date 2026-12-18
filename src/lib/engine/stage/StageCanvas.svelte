<script lang="ts">
    import { getWindow } from '#lib/core/window-context';
    import { GameLoop } from '#lib/core/game-loop';
    import { untrack } from 'svelte';
    import { Stage, type StageBuild, type StageOptions } from './stage';

    type Props = {
        /** Makes the part; a new one (an edit, a control) rebuilds the scene, not the engine. */
        build: StageBuild;
        options?: StageOptions;
        /** Set if the part could not be shown (no WebGPU). */
        onfail?: (error: unknown) => void;
    };

    let { build, options = {}, onfail }: Props = $props();

    const windowService = getWindow();
    let canvas = $state<HTMLCanvasElement>();
    let failed = $state<string>();
    let stage: Stage | undefined;

    $effect(() => {
        if (!canvas) return;
        // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
        const made = new Stage({ canvas, loop: new GameLoop() });
        stage = made;
        const resize = () => made.resize();
        const offResize = windowService.listen('resize', resize);
        return () => {
            offResize();
            made.dispose();
            stage = undefined;
        };
    });

    // the build, or what it is built with, changing: show the part again
    $effect(() => {
        const [made, make, set] = [stage, build, { ...options }];
        if (!made) return;
        failed = undefined;
        untrack(() =>
            made.mount(make, set).catch((error) => {
                failed = error instanceof Error ? error.message : String(error);
                onfail?.(error);
            })
        );
    });
</script>

<div class="relative h-full w-full overflow-clip">
    <canvas class="block h-full w-full" bind:this={canvas}></canvas>
    {#if failed}
        <p class="absolute inset-0 grid place-items-center p-6 text-center font-mono text-red-400">
            {failed}
        </p>
    {/if}
</div>
