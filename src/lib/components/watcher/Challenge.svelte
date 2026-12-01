<script lang="ts">
	import type { Encounter } from './watcher';
	import { normalise } from './rules';

	let { encounter, typed }: { encounter: Encounter; typed: string } = $props();

	/** How much of the phrase has been typed correctly so far. */
	const matched = $derived.by(() => {
		const soFar = typed.toLowerCase().replace(/\s+/g, ' ').trimStart();
		return normalise(encounter.phrase).startsWith(soFar) ? soFar.length : 0;
	});
	const left = $derived(Math.max(0, encounter.remaining / encounter.limit));
</script>

<div class="challenge">
	<div class="head">
		<span>◉ IT SEES YOU — TYPE TO HIDE</span>
		<span>{encounter.remaining.toFixed(1)}s</span>
	</div>
	<div class="phrase" role="alert" aria-label="type {encounter.phrase}">
		<span class="done">{encounter.phrase.slice(0, matched)}</span><span
			>{encounter.phrase.slice(matched)}</span
		>
	</div>
	<div class="timer"><div style:transform="scaleX({left})"></div></div>
	<div class="hint">press enter to send · type ghost to turn these off</div>
</div>

<style>
	.challenge {
		padding: 0.5rem 0.75rem 0.25rem;
		border-top: 1px solid var(--term-error);
	}
	.head {
		display: flex;
		justify-content: space-between;
		font-size: 0.7rem;
		letter-spacing: 0.3em;
		color: var(--term-error);
	}
	.phrase {
		margin: 0.3rem 0;
		font-size: 1.6rem;
		letter-spacing: 0.1em;
		white-space: pre-wrap;
		color: var(--term-input);
	}
	.done {
		color: var(--term-prompt);
		text-shadow: 0 0 10px var(--term-prompt);
	}
	.timer {
		height: 4px;
		background: color-mix(in srgb, var(--term-error) 20%, transparent);
	}
	.timer div {
		height: 100%;
		background: var(--term-error);
		transform-origin: left;
	}
	.hint {
		margin-top: 0.25rem;
		font-size: 0.65rem;
		opacity: 0.55;
	}
</style>
