<script lang="ts">
	import { get } from 'svelte/store';
	import { scanRequest } from '../identity/verify';
	import { watcher } from './store';

	/** True while something else has the screen: the Watcher waits. */
	let { paused = false }: { paused?: boolean } = $props();

	/** Longest step the game clock takes, so a stalled tab can't fail you at once. */
	const MAX_STEP = 0.1;

	$effect(() => {
		let last: number | undefined;
		let frame = requestAnimationFrame(function loop(now) {
			const dt = last === undefined ? 0 : Math.min(MAX_STEP, (now - last) / 1000);
			last = now;
			if (!paused && !get(scanRequest)) watcher.tick(dt);
			frame = requestAnimationFrame(loop);
		});
		return () => cancelAnimationFrame(frame);
	});

	/** Counts failures, to replay the "seen" wash. */
	let seen = $state(0);
	$effect(() => watcher.on((event) => (event === 'seen' || event === 'scare') && seen++));

	const level = $derived(
		$watcher.traced || $watcher.encounter || $watcher.phase === 'locked'
			? 'caught'
			: $watcher.phase === 'dormant' || $watcher.phase === 'withdrawing'
				? 'calm'
				: $watcher.phase
	);
	const warning = $derived(
		level === 'stirring' ? 'something is stirring' : level === 'searching' ? 'it is looking' : ''
	);
</script>

<!-- the colour drains and a slow heartbeat closes in while it is about -->
<div class="presence {level}" aria-hidden="true">
	<div class="drain"></div>
	<div class="vignette"></div>
</div>
{#if warning}
	<div class="warning" role="status">◉ {warning}</div>
{/if}
{#key seen}
	{#if seen}
		<div class="seen" aria-hidden="true"></div>
	{/if}
{/key}
{#if $watcher.traced}
	<div class="traced" role="alert">
		<span class="title">TRACED</span>
		<span>it has your signature. burning alias ...</span>
	</div>
{/if}

<style>
	.presence,
	.drain,
	.vignette,
	.seen,
	.traced {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.presence {
		opacity: 0;
		transition: opacity 1.2s ease;
	}
	.presence.stirring {
		opacity: 0.55;
	}
	.presence.searching {
		opacity: 0.85;
	}
	.presence.caught {
		opacity: 1;
		transition-duration: 0.3s;
	}
	.presence.calm .drain {
		display: none;
	}
	/* a grey wash, not a backdrop-filter: filtering the live canvas halves the frame rate */
	.drain {
		background: rgba(52, 52, 60, 0.28);
	}
	.vignette {
		background: radial-gradient(ellipse at center, transparent 45%, rgba(70, 0, 8, 0.75) 100%);
	}
	/* one beat per cycle: well under three pulses a second */
	.stirring .vignette {
		animation: beat 1.8s ease-in-out infinite;
	}
	.searching .vignette {
		animation: beat 1.25s ease-in-out infinite;
	}
	.caught .vignette {
		animation: beat 0.85s ease-in-out infinite;
	}
	@keyframes beat {
		0%,
		100% {
			opacity: 0.55;
		}
		18% {
			opacity: 1;
		}
	}

	.warning {
		position: absolute;
		top: 6%;
		left: 0;
		right: 0;
		text-align: center;
		font-family: var(--font-mono);
		font-size: 0.8rem;
		letter-spacing: 0.45em;
		text-transform: uppercase;
		color: #ff5560;
		text-shadow: 0 0 12px #ff1020;
		pointer-events: none;
	}

	.seen {
		background: radial-gradient(ellipse at center, rgba(255, 30, 40, 0.35), rgba(120, 0, 8, 0.8));
		animation: seen 1.1s ease-out forwards;
	}
	@keyframes seen {
		from {
			opacity: 1;
		}
		to {
			opacity: 0;
		}
	}

	.traced {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.8rem;
		background: rgba(30, 0, 4, 0.55);
		font-family: var(--font-mono);
		color: #ffb3b8;
		letter-spacing: 0.25em;
		text-align: center;
	}
	.traced .title {
		font-size: clamp(2.4rem, 9vw, 6rem);
		letter-spacing: 0.4em;
		color: #ff1f30;
		text-shadow: 0 0 28px #ff1020;
	}

	@media (prefers-reduced-motion: reduce) {
		.presence .vignette {
			animation: none;
		}
		.seen {
			opacity: 0.4;
		}
	}
</style>
