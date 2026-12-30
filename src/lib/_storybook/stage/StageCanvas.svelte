<script lang="ts">
    import { getBrowser } from '#lib/core/runtime/browser-context';
    import { GameLoop } from '#lib/core/machine/game-loop';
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

    const browserService = getBrowser();
    let canvas = $state<HTMLCanvasElement>();
    let failed = $state<string>();
    let stage = $state.raw<Stage>();
    /**
     * Whether it is on screen. A Docs page shows every story of a file at once (the city has over a hundred), and
     * each stage holds a GPU device: the driver gives out long before that, so only what is seen holds one.
     */
    let visible = $state(typeof IntersectionObserver === 'undefined');

    $effect(() => {
        if (!canvas || typeof IntersectionObserver === 'undefined') return;
        const watch = new IntersectionObserver((entries) => (visible = entries.some((e) => e.isIntersecting)), { rootMargin: '200px' });
        watch.observe(canvas);
        return () => watch.disconnect();
    });

    $effect(() => {
        if (!canvas || !visible) return;

        const made = new Stage({ canvas, loop: new GameLoop() });
        stage = made;
        const resize = () => made.resize();
        const offResize = browserService.events.on('browser.resized', resize, 'StageCanvas');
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
