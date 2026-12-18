<!--
	Cells of the honeycomb flicker on at random and a ring of light spreads from each. Put it first
	inside a box that has `isolation: isolate`; it paints over that box's background and under its
	content. The static hexes are the box's own CSS, so without script or with reduced motion the
	page is just the still honeycomb.
-->
<script lang="ts">
    import { getWindow } from '#lib/core/window-context';
    import type { Settings } from '#lib/core/settings';
    import { paintCells, type PaintCell } from './draw';
    import { HexRipples, cellAt, hexCentre, viewCells, type Touch } from './ripples';

    /** Any colour at all, for the flickers. */
    const RAINBOW = ['#ff2a3c', '#ff9a1f', '#ffd63a', '#2dff6e', '#2ad9ff', '#3a8bff', '#c04aff'];
    /** How far a cell rises at the crest of the wave, in px. */
    const LIFT = 7;

    /**
     * `tint`: the light's colour, as `#rrggbb`, where a ripple has none of its own. `colours`: what the
     * flickers pick from at random; `clickColours`: what a click picks from; without it a click is a true
     * red, green and blue ripple (a page with a theme passes its own). */
    let {
        tint = '#4af2a1',
        colours = RAINBOW,
        clickColours,
        settings
    }: {
        settings: Settings;
        tint?: string;
        colours?: readonly string[];
        clickColours?: readonly string[];
    } = $props();

    let canvas = $state<HTMLCanvasElement>();
    const windowService = getWindow();

    $effect(() => {
        const el = canvas;
        const parent = el?.parentElement;
        const ctx = el?.getContext('2d');
        if (!el || !parent || !ctx) return;
        if (settings.reducedMotion) return;

        // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
        const ripples = new HexRipples({ seed: Date.now(), colours });
        const start = performance.now();
        let frame = 0;

        /** Whether the pointer is over an element marked `data-hex-edge`. */
        const onMarked = (e: PointerEvent) => e.target instanceof Element && e.target.closest('[data-hex-edge]') !== null;
        const touch = (x: number, y: number, at: number, how: Touch) => {
            const box = parent.getBoundingClientRect();
            ripples.touch(at, cellAt(x - box.left, y - box.top), how);
        };
        const pick = () => (clickColours ? { tint: clickColours[Math.floor(Math.random() * clickColours.length)] } : { rgb: true });
        const clock = () => (performance.now() - start) / 1000;
        // a click on the bare background (the box itself, not its content) sets off an rgb ripple; a
        // click on a marked element makes none: the page plays its own animation
        const click = (e: PointerEvent) => {
            if (e.button !== 0) return;
            if (!onMarked(e) && e.target === parent) touch(e.clientX, e.clientY, clock(), pick());
        };
        parent.addEventListener('pointerdown', click);

        const draw = (ms: number) => {
            frame = requestAnimationFrame(draw);
            const now = (ms - start) / 1000;
            const dpr = windowService.pixelRatio;
            const { width: w, height: h } = windowService.size;
            if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
                el.width = Math.round(w * dpr);
                el.height = Math.round(h * dpr);
            }
            // the box scrolls and the canvas stays: draw in the box's own pixels
            const box = parent.getBoundingClientRect();
            ripples.update(now, viewCells(box.left, box.top, w, h));
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalAlpha = 1;
            ctx.clearRect(0, 0, el.width, el.height);
            ctx.setTransform(dpr, 0, 0, dpr, box.left * dpr, box.top * dpr);
            const cells: PaintCell[] = ripples.lit(now).map(({ glow, height, rise, tint: own, rgb, ...cell }) => {
                // an rgb cell is the light of its three bands, the brightest at full
                const top = rgb && Math.max(...rgb);
                return {
                    ...hexCentre(cell),
                    glow,
                    lift: LIFT * rise * height,
                    colour: rgb ? `rgb(${rgb.map((c) => Math.round((c / (top || 1)) * 255)).join(' ')})` : (own ?? tint)
                };
            });
            paintCells(ctx, cells);
        };
        frame = requestAnimationFrame(draw);
        return () => {
            cancelAnimationFrame(frame);
            parent.removeEventListener('pointerdown', click);
        };
    });
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>

<style>
    canvas {
        position: fixed;
        inset: 0;
        z-index: -1;
        width: 100vw;
        height: 100vh;
        pointer-events: none;
    }
</style>
