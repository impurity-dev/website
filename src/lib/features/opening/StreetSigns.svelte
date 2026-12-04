<script lang="ts">
	import type { PlacedSign } from '$lib/engine/scene/realm';

	type Props = { signs: PlacedSign[] };
	let { signs }: Props = $props();

	/** Each tone as neon: the colour of the tube. Red is only ever the turn's. */
	const TONES: Record<string, string> = {
		cyan: '#46f3ff',
		magenta: '#ff4fd8',
		amber: '#ffb454',
		white: '#eef6ff',
		blue: '#5b95ff'
	};
	const ANGRY = '#ff1f33';
	const tone = (sign: PlacedSign) =>
		sign.anger > 0
			? `color-mix(in srgb, ${ANGRY} ${Math.round(sign.anger * 100)}%, ${TONES[sign.tone] ?? TONES.white})`
			: (TONES[sign.tone] ?? TONES.white);
</script>

<!-- the street's signs: words hung in the world, so drawn as text over it, never as voxels -->
<div class="signs" aria-hidden="true">
	{#each signs as sign (sign.id)}
		<span
			class="sign {sign.flicker ?? ''}"
			class:vertical={sign.vertical}
			class:glitch={sign.anger > 0.5}
			style:left="{sign.x}%"
			style:top="{sign.y}%"
			style:font-size="{sign.px}px"
			style:--tone={tone(sign)}>{sign.text}</span
		>
	{/each}
</div>

<style>
	@font-face {
		font-family: 'Noto Sans JP Signs';
		src: url('/fonts/noto-sans-jp-subset.woff2') format('woff2');
		font-weight: 700;
		font-display: swap;
	}
	.signs {
		position: absolute;
		inset: 0;
		overflow: clip;
		pointer-events: none;
	}
	.sign {
		position: absolute;
		transform: translate(-50%, -50%);
		padding: 0.12em 0.2em;
		border: max(1px, 0.04em) solid color-mix(in srgb, var(--tone) 70%, transparent);
		background: rgb(4 6 10 / 0.72);
		color: var(--tone);
		font-family: 'Noto Sans JP Signs', 'Noto Sans JP', 'Hiragino Sans', sans-serif;
		font-weight: 700;
		line-height: 1.05;
		white-space: nowrap;
		text-shadow:
			0 0 0.08em #fff,
			0 0 0.25em var(--tone),
			0 0 0.7em var(--tone);
		box-shadow:
			0 0 0.4em color-mix(in srgb, var(--tone) 45%, transparent),
			inset 0 0 0.3em color-mix(in srgb, var(--tone) 30%, transparent);
	}
	.vertical {
		writing-mode: vertical-rl;
		text-orientation: upright;
		letter-spacing: 0.05em;
	}
	/* a tube that catches now and then */
	.now-and-then {
		animation: catch 7.3s steps(1, end) infinite;
	}
	/* one that keeps its own time, out of step with every other */
	.odd {
		animation: catch-odd 2.9s steps(1, end) infinite;
	}
	/* once the change has reached it, it glitches */
	.glitch {
		animation: glitch 0.9s steps(1, end) infinite;
	}
	@keyframes catch {
		0%,
		61%,
		64%,
		100% {
			opacity: 1;
		}
		62% {
			opacity: 0.25;
		}
		63% {
			opacity: 0.8;
		}
	}
	@keyframes catch-odd {
		0%,
		100% {
			opacity: 1;
		}
		37% {
			opacity: 0.15;
		}
		41% {
			opacity: 1;
		}
		79% {
			opacity: 0.35;
		}
		81% {
			opacity: 1;
		}
	}
	@keyframes glitch {
		0%,
		100% {
			opacity: 1;
			transform: translate(-50%, -50%);
		}
		20% {
			opacity: 0.4;
			transform: translate(calc(-50% + 0.06em), -50%);
		}
		24% {
			opacity: 1;
			transform: translate(calc(-50% - 0.04em), -50%);
		}
		70% {
			opacity: 0.1;
		}
		73% {
			opacity: 0.9;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sign {
			animation: none;
		}
	}
</style>
