<script lang="ts">
	import { COVERED, diveAt, FLASH } from './dive';

	type Props = {
		/** Where on the page the monitor's screen is: the tunnel opens out of it. */
		from: { x: number; y: number; width: number; height: number } | undefined;
		/** The tunnel has eaten the room: what is behind it may change. */
		oncovered: () => void;
		/** The light at the end fills the view: the world may resolve behind the white. */
		onlight: () => void;
		/** It has thinned away. */
		ondone: () => void;
	};
	let { from, oncovered, onlight, ondone }: Props = $props();
	let canvas = $state<HTMLCanvasElement>();

	// only what every monospace font has: a missing glyph draws as an empty box
	const GLYPHS = '0101ABCDEF0123456789<>/\\{}[]#$%&*+=:;|~';
	const RINGS = 14;

	$effect(() => {
		const context = canvas?.getContext('2d');
		if (!canvas || !context) return;
		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const scale = Math.min(2, window.devicePixelRatio || 1);
		const [w, h] = [window.innerWidth, window.innerHeight];
		canvas.width = w * scale;
		canvas.height = h * scale;
		context.scale(scale, scale);
		const box = from ?? { x: w * 0.3, y: h * 0.3, width: w * 0.4, height: h * 0.4 };
		const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
		const start = Math.min(box.width, box.height) / 2;
		const far = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 1.05;
		let began: number | undefined;
		let travelled = 0;
		let last = 0;
		let covered = false;
		let lit = false;
		let frame = 0;

		const draw = (now: number) => {
			began ??= now;
			const t = (now - began) / 1000;
			const step = Math.min(0.05, t - last);
			last = t;
			const f = diveAt(t, reduced);
			travelled += f.speed * step;
			if (!covered && (reduced || t >= COVERED)) {
				covered = true;
				oncovered();
			}
			if (!lit && (reduced || t >= FLASH)) {
				lit = true;
				onlight();
			}
			context.clearRect(0, 0, w, h);
			context.save();
			context.globalAlpha = f.alpha;
			// the hole opens out of the screen until nothing else is left
			const reach = start + (far - start) * (f.open * f.open);
			context.beginPath();
			context.arc(cx, cy, reach, 0, Math.PI * 2);
			context.clip();
			context.fillStyle = f.voxel > 0.5 ? '#0b0406' : '#010604';
			context.fillRect(0, 0, w, h);
			for (let k = 0; k < RINGS; k++) {
				// each ring rushes out from the middle, faster as it nears
				const depth = (k / RINGS + travelled) % 1;
				const r = far * depth * depth;
				if (r < 4) continue;
				const fade = Math.min(1, depth * 3);
				const around = Math.max(8, Math.floor(r / 14));
				for (let i = 0; i < around; i++) {
					const a = (i / around) * Math.PI * 2 + k * 0.7 + travelled * 0.8;
					const [px, py] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
					if (f.matrix > 0.01) {
						context.globalAlpha = f.alpha * f.matrix * fade;
						context.fillStyle = (i + k) % 7 === 0 ? '#d9ffe9' : '#3cff8f';
						context.font = `${Math.max(8, r / 9)}px monospace`;
						context.fillText(GLYPHS[(i * 7 + k * 13 + Math.floor(t * 12)) % GLYPHS.length], px, py);
					}
					if (f.voxel > 0.01) {
						const size = Math.max(2, r / 10);
						context.globalAlpha = f.alpha * f.voxel * fade;
						context.strokeStyle = '#ff4a5c';
						context.fillStyle = (i + k) % 5 === 0 ? '#5a1a22' : '#1c0a0e';
						context.fillRect(px - size / 2, py - size / 2, size, size);
						context.strokeRect(px - size / 2, py - size / 2, size, size);
					}
				}
				if (f.wave > 0.01) {
					context.globalAlpha = f.alpha * f.wave * fade;
					context.strokeStyle = k % 2 ? '#5ccfe6' : '#3cff8f';
					context.lineWidth = Math.max(1, r / 120);
					context.beginPath();
					for (let i = 0; i <= 96; i++) {
						const a = (i / 96) * Math.PI * 2;
						const wobble = 1 + 0.08 * Math.sin(a * 6 + t * 7 + k) * Math.sin(a * 3 - t * 3);
						const [px, py] = [cx + Math.cos(a) * r * wobble, cy + Math.sin(a) * r * wobble];
						if (i) context.lineTo(px, py);
						else context.moveTo(px, py);
					}
					context.stroke();
				}
			}
			// the light at the far end, growing as it nears until it fills the view
			context.globalAlpha = f.alpha;
			const radius = far * (0.25 + 1.4 * f.light * f.light);
			const glow = context.createRadialGradient(cx, cy, 0, cx, cy, radius);
			const core = f.light > 0 ? 0.55 + 0.45 * f.light : 0.55;
			glow.addColorStop(0, `rgba(255,255,255,${core})`);
			glow.addColorStop(
				0.25 + 0.5 * f.light,
				f.voxel > 0.5 ? 'rgba(255,90,100,0.45)' : 'rgba(160,255,200,0.45)'
			);
			glow.addColorStop(1, 'rgba(0,0,0,0)');
			context.fillStyle = glow;
			context.fillRect(0, 0, w, h);
			context.restore();
			// and then only the white, which lets the world through as it resolves
			if (f.white > 0) {
				context.globalAlpha = f.white;
				context.fillStyle = '#f4fff8';
				context.fillRect(0, 0, w, h);
				context.globalAlpha = 1;
			}
			if (f.done) return ondone();
			frame = requestAnimationFrame(draw);
		};
		frame = requestAnimationFrame(draw);
		return () => cancelAnimationFrame(frame);
	});
</script>

<canvas class="dive" bind:this={canvas} aria-hidden="true"></canvas>
<p class="sr" role="status">connecting your uplink to the city</p>

<style>
	.dive {
		position: fixed;
		inset: 0;
		z-index: 95;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
</style>
