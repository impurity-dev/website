<!--
	The honeycomb of the box it sits in, drawn by itself while the pointer is over the box or it has
	focus: the cells appear from the middle outward, and at once a wave of raised, lit cells runs
	down them, again and again. The wave is these cells, not a layer over them. Put it first inside
	a positioned box that has `isolation: isolate`: it paints over the box's background and under its
	content. `grid` is the element whose top-left is where the honeycomb starts, so the cells line up
	with the page's own. With reduced motion it does nothing.
-->
<script lang="ts">
    import { getBrowser } from '#lib/core/runtime/browser-context';
    import type { Settings } from '#lib/core/runtime/settings';
    import { paintCells, type PaintCell } from '#lib/kit/hexfield/draw';
    import { HEX, cellLag, hexCentre, viewCells, waveHeight } from '#lib/kit/hexfield/ripples';

    let { tint, grid, settings }: { tint: string; grid?: HTMLElement; settings: Settings } = $props();
    const browserService = getBrowser();

    /** Seconds a wave takes down the box, up and down, then the next follows at once. */
    const SWEEP = 1.7;
    /** Rows from the crest to the far end of the dip behind it. */
    const TRAIL = 8;
    /** How fast the honeycomb appears outward from the middle, in px a second, and how long a cell takes to come in. */
    const APPEAR_PX_S = 700;
    const APPEAR_S = 0.08;
    /** How dim the resting honeycomb is, and how long it takes to fade once the pointer has left. */
    const REST = 0.07;
    const FADE_S = 0.3;
    /** How bright the crest gets, against the page's own ripples (which reach 1): kept low so text stays readable. */
    const CREST = 0.75;
    /** How high a cell rises at the crest of the wave, in px. */
    const RISE = 8;
    let canvas = $state<HTMLCanvasElement>();

    $effect(() => {
        const el = canvas;
        const host = el?.parentElement;
        const ctx = el?.getContext('2d');
        if (!el || !host || !ctx || !grid) return;
        if (settings.reducedMotion) return;

        let frame = 0;
        let start = 0;
        /** When the pointer left, in ms; 0 while it is over the box. */
        let left = 0;
        const dpr = browserService.pixelRatio;

        const draw = (ms: number) => {
            frame = requestAnimationFrame(draw);
            const fade = left ? 1 - (ms - left) / 1000 / FADE_S : 1;
            const [w, h] = [host.clientWidth, host.clientHeight];
            if (el.width !== Math.round(w * dpr)) {
                el.width = Math.round(w * dpr);
                el.height = Math.round(h * dpr);
            }
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, el.width, el.height);
            if (fade <= 0) return stop();
            const t = (ms - start) / 1000;
            // waves run from the first moment of the hover and follow one another without a rest; the
            // crest jumps one row at a time, so it climbs down in steps and not in a smooth slide, and
            // the dip behind it must clear the bottom before the next crest comes in at the top
            const along = t % SWEEP;
            const steps = Math.ceil(h / HEX.height) + TRAIL + 3;
            const crest = -2 * HEX.height + Math.floor((along / SWEEP) * steps) * HEX.height;
            // where the box sits on the honeycomb, so its cells are the page's own cells
            const [a, b] = [host.getBoundingClientRect(), grid.getBoundingClientRect()];
            const [ox, oy] = [a.left - b.left, a.top - b.top];
            const view = viewCells(-ox, -oy, w, h);
            const cells: PaintCell[] = [];
            for (let col = view.col0; col < view.col0 + view.cols; col++) {
                for (let row = view.row0; row < view.row0 + view.rows; row++) {
                    const c = hexCentre({ col, row });
                    const [x, y] = [c.x - ox, c.y - oy];
                    if (x < -HEX.radius || x > w + HEX.radius || y < -HEX.height || y > h + HEX.height) continue;
                    // in from the middle, then the wave's lift on top of the resting light
                    const came = Math.hypot(x - w / 2, y - h / 2) / APPEAR_PX_S;
                    // a cell pops in at half light, then full: two steps, not a fade
                    const shown = t < came ? 0 : t < came + APPEAR_S ? 0.5 : 1;
                    // by whole rows from the crest, each cell a little ahead or behind its neighbours, so the
                    // front is ragged and cells rise one by one; the light and the rise come in a few steps
                    // rows ahead of (+) or behind (-) the crest; the front is the lattice's own zigzag, and a
                    // few cells lead or lag it by a row, so the hexes move one by one
                    const r = Math.round((crest - y) / HEX.height + cellLag(col, row, 0.6)) * -1;
                    const lifted = waveHeight(r);
                    // a lifted cell is lit; one dipped below flat keeps its resting light, a little lifted
                    const glow = Math.max(REST * shown, Math.max(0, lifted) * CREST * shown);
                    if (glow < 0.02) continue;
                    cells.push({ x, y, glow, lift: RISE * lifted * shown, colour: tint });
                }
            }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            paintCells(ctx, cells, 1.2, Math.min(1, fade));
        };
        const stop = () => {
            cancelAnimationFrame(frame);
            left = 0;
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, el.width, el.height);
        };
        const on = () => {
            cancelAnimationFrame(frame);
            left = 0;
            start = performance.now();
            frame = requestAnimationFrame(draw);
        };
        const off = () => {
            if (frame) left = performance.now();
        };
        host.addEventListener('pointerenter', on);
        host.addEventListener('pointerleave', off);
        host.addEventListener('focusin', on);
        host.addEventListener('focusout', off);
        return () => {
            stop();
            host.removeEventListener('pointerenter', on);
            host.removeEventListener('pointerleave', off);
            host.removeEventListener('focusin', on);
            host.removeEventListener('focusout', off);
        };
    });
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>

<style>
    canvas {
        position: absolute;
        inset: 0;
        z-index: -1;
        width: 100%;
        height: 100%;
        pointer-events: none;
    }
</style>
