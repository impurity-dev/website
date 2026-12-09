<!--
	Cells of the honeycomb flicker on at random and a ring of light spreads from each. Put it first
	inside a box that has `isolation: isolate`; it paints over that box's background and under its
	content. The static hexes are the box's own CSS, so without script or with reduced motion the
	page is just the still honeycomb.
-->
<script lang="ts">
	import { HEX, HexRipples, cellAt, hexCentre, viewCells } from './ripples';

	/** How far a cell rises at the crest of the wave, in px. */
	const LIFT = 1.6;

	/** The colour of the light, as `#rrggbb`: the page's accent. */
	let { tint = '#4af2a1' }: { tint?: string } = $props();

	let canvas = $state<HTMLCanvasElement>();

	$effect(() => {
		const el = canvas;
		const parent = el?.parentElement;
		const ctx = el?.getContext('2d');
		if (!el || !parent || !ctx) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

		const ripples = new HexRipples(Date.now());
		const start = performance.now();
		const half = HEX.radius / 2;
		const reach = HEX.height / 2;
		let frame = 0;

		// a click on the bare background (the box itself, not its content) sets off a ripple
		const click = (e: PointerEvent) => {
			if (e.target !== parent || e.button !== 0) return;
			const box = parent.getBoundingClientRect();
			ripples.touch(
				(performance.now() - start) / 1000,
				cellAt(e.clientX - box.left, e.clientY - box.top)
			);
		};
		parent.addEventListener('pointerdown', click);

		const draw = (ms: number) => {
			frame = requestAnimationFrame(draw);
			const now = (ms - start) / 1000;
			const dpr = window.devicePixelRatio || 1;
			const [w, h] = [window.innerWidth, window.innerHeight];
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
			ctx.lineWidth = 1;
			const lit = ripples.lit(now).map((cell) => ({ ...cell, ...hexCentre(cell) }));
			// a cell rises by up to LIFT px as the wave passes: shadows first, so no face is covered
			const outline = (x: number, y: number) => {
				ctx.beginPath();
				ctx.moveTo(x - HEX.radius, y);
				ctx.lineTo(x - half, y - reach);
				ctx.lineTo(x + half, y - reach);
				ctx.lineTo(x + HEX.radius, y);
				ctx.lineTo(x + half, y + reach);
				ctx.lineTo(x - half, y + reach);
				ctx.closePath();
			};
			for (const { x, y, glow } of lit) {
				outline(x, y + LIFT * glow);
				ctx.fillStyle = '#000000';
				ctx.globalAlpha = glow * 0.4;
				ctx.fill();
			}
			for (const { x, y, glow } of lit) {
				const top = y - LIFT * glow;
				outline(x, top);
				ctx.fillStyle = tint;
				ctx.globalAlpha = glow * 0.09;
				ctx.fill();
				ctx.strokeStyle = tint;
				ctx.globalAlpha = glow * 0.3;
				ctx.stroke();
				// the lit upper edges catch the light; the lower ones stay in shade
				ctx.beginPath();
				ctx.moveTo(x - HEX.radius, top);
				ctx.lineTo(x - half, top - reach);
				ctx.lineTo(x + half, top - reach);
				ctx.lineTo(x + HEX.radius, top);
				ctx.strokeStyle = '#ffffff';
				ctx.globalAlpha = glow * 0.4;
				ctx.stroke();
			}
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
