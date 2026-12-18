<script lang="ts">
    import { getWindow } from '#lib/core/window-context';
    /**
     * Draws the dissolve of a click on one canvas over the page: the wave's echoing outlines and the
     * cells that cover the cards and flicker off. It draws only while there is a plan.
     */
    import type { DissolvePlan } from './dissolve';
    import { DissolvePainter } from './dissolve-painter';

    let { plan }: { plan: DissolvePlan | undefined } = $props();
    const windowService = getWindow();
    let canvas = $state<HTMLCanvasElement>();

    $effect(() => {
        const ctx = plan && canvas?.getContext('2d');
        if (!plan || !ctx || !canvas) return;
        const el = canvas;
        const dpr = windowService.pixelRatio;
        const { width, height } = windowService.size;
        el.width = Math.round(width * dpr);
        el.height = Math.round(height * dpr);
        // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
        const painter = new DissolvePainter({ plan });
        const start = performance.now();
        let frame = 0;
        const draw = (ms: number) => {
            frame = requestAnimationFrame(draw);
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, el.width, el.height);
            painter.paint(ctx, dpr, (ms - start) / 1000);
        };
        frame = requestAnimationFrame(draw);
        return () => cancelAnimationFrame(frame);
    });
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>

<style>
    canvas {
        position: fixed;
        inset: 0;
        z-index: 4;
        width: 100vw;
        height: 100vh;
        pointer-events: none;
    }
</style>
