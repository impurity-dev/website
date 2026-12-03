<script lang="ts">
	import type { Visor } from './entry';

	/** What the head has: which way it points, and what it has hold of. */
	let { sees }: { sees: Visor } = $props();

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
</script>

<!-- a thin frame to see through: nothing here takes a click, and nothing covers the scene -->
<div class="visor" aria-hidden="true">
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

<style>
	.visor {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		font-family: var(--font-mono);
		color: #7ff6ff;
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
	/* a phone's top edge belongs to the HUD */
	@media (max-width: 640px) {
		.tape,
		.tl,
		.tr {
			display: none;
		}
	}
</style>
