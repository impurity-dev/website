<script lang="ts">
	import type { Visor } from './entry';

	/** What the head has: which way it points, and what it has hold of. */
	let {
		sees,
		slowed = false,
		onkill
	}: { sees: Visor; slowed?: boolean; onkill: (pid: number) => void } = $props();

	const POINTS = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
	/** The marks of the compass tape either side of the way ahead: 15 degrees apart. */
	const tape = $derived.by(() => {
		const first = Math.floor((sees.heading - 52) / 15) * 15;
		return Array.from({ length: 9 }, (_, i) => {
			const at = first + i * 15;
			const bearing = ((at % 360) + 360) % 360;
			return {
				at,
				off: ((at - sees.heading) / 60) * 50,
				text: bearing % 45 === 0 ? POINTS[bearing / 45] : '·'
			};
		}).filter((mark) => Math.abs(mark.off) < 48);
	});
	/** Whether one of the ways on offer is being typed: the others fall back. */
	const choosing = $derived(sees.aims.some((aim) => aim.held > 0));
</script>

<!-- a thin frame to see through: nothing here takes a click, and nothing covers the scene -->
<div class="visor" aria-hidden="true">
	<!-- time dragging: the edges close in, cold -->
	<div class="slow" class:on={slowed}></div>
	<i class="corner tl"></i>
	<i class="corner tr"></i>
	<i class="corner bl"></i>
	<i class="corner br"></i>
	<div class="tape">
		{#each tape as mark (mark.at)}
			<span style:left="{50 + mark.off}%">{mark.text}</span>
		{/each}
		<b></b>
	</div>
	<div class="reticle" class:held={!!sees.lock}></div>
	{#each sees.aims as aim (aim.label)}
		<!-- a way that may be run: a crosshair on where it goes, what to type under it -->
		<div
			class="aim"
			class:off={aim.off}
			class:held={aim.held > 0}
			class:faded={choosing && aim.held === 0}
			class:west={aim.off && aim.x < 50}
			class:east={aim.off && aim.x > 50}
			style:left="{aim.x}%"
			style:top="{aim.y}%"
			style:--sure={aim.held}
			style:--tone={aim.tones[0]}
			style:--also={aim.tones[1]}
			class:split={aim.tones.length > 1}
			style:--toward="{Math.atan2(aim.y - 50, aim.x - 50)}rad"
		>
			<span class="cross"><i></i><i></i><i></i><i></i></span>
			<span class="name">{aim.label}</span>
		</div>
	{/each}
	{#if sees.lock}
		<div
			class="lock"
			style:left="{sees.lock.x}%"
			style:top="{sees.lock.y}%"
			style:--sure={sees.lock.strength}
		>
			<span class="box"></span>
			<span class="name">{sees.lock.label}</span>
		</div>
	{/if}
</div>

<!-- the power glove's beam: out of the lower right (no hand is ever seen) to what it takes -->
{#if sees.beam}
	{#key sees.beam.id}
		<div class="shot" aria-hidden="true">
			<svg viewBox="0 0 100 100" preserveAspectRatio="none">
				{#each ['glow', 'core'] as layer (layer)}
					<line class={layer} x1="84" y1="102" x2={sees.beam.x} y2={sees.beam.y} />
				{/each}
			</svg>
			<i style:left="{sees.beam.x}%" style:top="{sees.beam.y}%"></i>
		</div>
	{/key}
{/if}

<!-- the processes in sight, each under its PID: a tap kills it, as typing it would -->
<div class="tags">
	{#each sees.tags as tag (tag.pid)}
		<button
			class="tag"
			class:west={tag.off && tag.x < 50}
			class:east={tag.off && tag.x > 50}
			style:left="{tag.x}%"
			style:top="{tag.y}%"
			onclick={() => onkill(tag.pid)}
			aria-label="kill process {tag.pid}">{tag.pid}</button
		>
	{/each}
</div>

<style>
	.shot {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		animation: shot-fade 0.7s ease-in forwards;
	}
	.shot svg {
		width: 100%;
		height: 100%;
	}
	.shot line {
		vector-effect: non-scaling-stroke;
		stroke-linecap: round;
	}
	.shot .glow {
		stroke: rgb(60 220 255 / 0.55);
		stroke-width: 16px;
		filter: drop-shadow(0 0 10px #3cdcff);
	}
	.shot .core {
		stroke: #eaffff;
		stroke-width: 4px;
	}
	/* where it lands */
	.shot i {
		position: absolute;
		width: 7rem;
		height: 7rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(circle, #fff 0 8%, rgb(90 235 255 / 0.8) 18%, transparent 65%);
	}
	@keyframes shot-fade {
		40% {
			opacity: 1;
		}
		to {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.shot {
			animation: none;
		}
	}
	.tags {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		font-family: var(--font-mono);
	}
	.tag {
		position: absolute;
		transform: translate(-50%, -100%);
		pointer-events: auto;
		cursor: crosshair;
		padding: 0.15rem 0.45rem;
		border: 1px solid #ff5a6e;
		background: rgb(14 2 5 / 0.85);
		color: #ff8a98;
		font-size: 0.75rem;
		letter-spacing: 0.1em;
		box-shadow: 0 0 8px rgb(255 60 80 / 0.5);
	}
	.tag:hover,
	.tag:focus-visible {
		border-color: #7ff6ff;
		color: #7ff6ff;
	}
	/* at the edge, kept whole */
	.tag.west {
		transform: translate(0, -100%);
	}
	.tag.east {
		transform: translate(-100%, -100%);
	}
	.visor {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		font-family: var(--font-mono);
		color: #7ff6ff;
	}
	.slow {
		position: absolute;
		inset: 0;
		background: radial-gradient(
			ellipse at center,
			rgb(40 120 255 / 0.04) 35%,
			rgb(20 60 160 / 0.3) 68%,
			rgb(1 4 18 / 0.85) 100%
		);
		box-shadow: inset 0 0 12vmin rgb(80 200 255 / 0.35);
		opacity: 0;
		transition: opacity 0.25s ease-out;
	}
	.slow.on {
		opacity: 1;
	}
	.corner {
		position: absolute;
		width: clamp(1.4rem, 4vw, 3rem);
		height: clamp(1.4rem, 4vw, 3rem);
		border: 1px solid rgb(127 246 255 / 0.5);
	}
	.tl,
	.tr {
		top: 0.35rem;
		border-bottom: 0;
	}
	.bl,
	.br {
		bottom: 3.6rem;
		border-top: 0;
	}
	.tl,
	.bl {
		left: 0.35rem;
		border-right: 0;
	}
	.tr,
	.br {
		right: 0.35rem;
		border-left: 0;
	}
	.tape {
		position: absolute;
		top: 0.3rem;
		left: 50%;
		width: min(20rem, 34vw);
		height: 1rem;
		transform: translateX(-50%);
		border-bottom: 1px solid rgb(127 246 255 / 0.35);
		font-size: 0.6rem;
		opacity: 0.75;
	}
	.tape span {
		position: absolute;
		transform: translateX(-50%);
	}
	.tape b {
		position: absolute;
		left: 50%;
		bottom: -0.3rem;
		width: 1px;
		height: 0.55rem;
		background: #7ff6ff;
	}
	.reticle {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		transform: translate(-50%, -50%) rotate(45deg);
		border: 1px solid rgb(127 246 255 / 0.55);
	}
	.reticle.held {
		border-color: #7ff6ff;
	}
	/* closing in on a thing as the typing grows sure of it */
	.lock {
		position: absolute;
		transform: translate(-50%, -50%);
		opacity: calc(0.25 + var(--sure) * 0.75);
	}
	.box {
		display: block;
		width: calc(6.5rem - var(--sure) * 3.5rem);
		height: calc(6.5rem - var(--sure) * 3.5rem);
		border: 1px solid #7ff6ff;
		clip-path: polygon(
			0 0,
			28% 0,
			28% 2px,
			2px 2px,
			2px 28%,
			0 28%,
			0 72%,
			2px 72%,
			2px calc(100% - 2px),
			28% calc(100% - 2px),
			28% 100%,
			72% 100%,
			72% calc(100% - 2px),
			calc(100% - 2px) calc(100% - 2px),
			calc(100% - 2px) 72%,
			100% 72%,
			100% 28%,
			calc(100% - 2px) 28%,
			calc(100% - 2px) 2px,
			72% 2px,
			72% 0,
			100% 0,
			100% 100%,
			0 100%
		);
		border-width: 2px;
		box-shadow: 0 0 14px rgb(127 246 255 / calc(var(--sure) * 0.6));
	}
	.name {
		position: absolute;
		top: 100%;
		left: 50%;
		transform: translate(-50%, 0.25rem);
		white-space: nowrap;
		padding: 0.05rem 0.4rem;
		background: rgb(4 10 12 / 0.8);
		font-size: 0.7rem;
		letter-spacing: 0.15em;
	}
	/* a way on offer in the chase: a ring with four ticks, closing and turning as it is typed */
	.aim {
		position: absolute;
		transform: translate(-50%, -50%);
		color: var(--tone, #ff5a6e);
		transition: opacity 0.2s;
		--size: calc(3.4rem - var(--sure) * 1.2rem);
	}
	.aim.faded {
		opacity: 0.35;
	}
	.cross {
		display: block;
		position: relative;
		width: var(--size);
		height: var(--size);
		border: 1px solid currentColor;
		border-radius: 50%;
		box-shadow: 0 0 calc(6px + var(--sure) * 14px) color-mix(in srgb, currentColor 55%, transparent);
		animation: aim-breathe 1.2s ease-in-out infinite;
	}
	/* two voices pointing down the one way: the ring is half the one's, half the other's */
	.split .cross {
		border-color: transparent;
		background:
			linear-gradient(#000a, #000a) padding-box,
			linear-gradient(90deg, var(--tone) 50%, var(--also) 50%) border-box;
	}
	.held .cross {
		color: #fff;
		border-width: 2px;
		animation: aim-turn 0.9s linear infinite;
	}
	.cross i {
		position: absolute;
		background: currentColor;
	}
	.cross i:nth-child(1),
	.cross i:nth-child(2) {
		left: 50%;
		width: 2px;
		height: 32%;
		transform: translateX(-50%);
	}
	.cross i:nth-child(1) {
		top: -18%;
	}
	.cross i:nth-child(2) {
		bottom: -18%;
	}
	.cross i:nth-child(3),
	.cross i:nth-child(4) {
		top: 50%;
		height: 2px;
		width: 32%;
		transform: translateY(-50%);
	}
	.cross i:nth-child(3) {
		left: -18%;
	}
	.cross i:nth-child(4) {
		right: -18%;
	}
	/* off the view: a chevron at the edge, pointing the way */
	.off .cross {
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 0;
		border-width: 0 2px 2px 0;
		transform: rotate(calc(var(--toward) - 45deg));
		animation: none;
	}
	.off .cross i {
		display: none;
	}
	.aim .name {
		color: inherit;
		border: 1px solid currentColor;
	}
	.held .name {
		color: #fff;
	}
	/* at the edge, the label reads inward, never cut off */
	.west .name {
		left: 0;
		transform: translate(0, 0.25rem);
	}
	.east .name {
		left: auto;
		right: 0;
		transform: translate(0, 0.25rem);
	}
	@keyframes aim-breathe {
		50% {
			transform: scale(1.12);
		}
	}
	@keyframes aim-turn {
		to {
			transform: rotate(90deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.cross,
		.held .cross {
			animation: none;
		}
	}
	/* a phone's top edge belongs to the HUD */
	@media (max-width: 640px) {
		.tape,
		.tl,
		.tr {
			display: none;
		}
	}
</style>
