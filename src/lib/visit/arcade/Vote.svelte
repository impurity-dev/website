<!--
  QUORUM waiting for a third vote: the shape of the typed challenges met later on the way
  (a phrase, a clock), gentle: it never fails you out, and lapses as a skip. Buttons on touch
  screens send the same lines as typing would.
-->
<script lang="ts">
	import { QUORUM_SECONDS, type Vote } from './floor';

	let { vote, onrun }: { vote: Vote; onrun: (line: string) => void } = $props();

	const left = $derived(vote.left === undefined ? 1 : Math.max(0, vote.left / QUORUM_SECONDS));
</script>

<div class="vote" role="group" aria-label="QUORUM asks for a vote">
	<div class="head">
		<span>▣ QUORUM · TWO OF THREE AGREE</span>
		{#if vote.left !== undefined}<span>{Math.ceil(vote.left)}s</span>{/if}
	</div>
	<div class="phrase" aria-label="type {vote.phrase}">{vote.phrase}</div>
	{#if vote.left !== undefined}
		<div class="timer"><div style:transform="scaleX({left})"></div></div>
	{/if}
	<div class="taps">
		<button type="button" onclick={() => onrun(vote.phrase)}>{vote.phrase}</button>
		<button type="button" onclick={() => onrun('skip')}>skip</button>
	</div>
	<div class="hint">type it and press enter to join · or skip</div>
</div>

<style>
	.vote {
		position: fixed;
		left: 50%;
		bottom: calc(var(--dock-height, 6rem) + 0.75rem);
		transform: translateX(-50%);
		z-index: 20;
		width: min(26rem, calc(100vw - 1.5rem));
		padding: 0.5rem 0.75rem 0.4rem;
		border: 1px solid rgb(120 255 220 / 0.5);
		background: rgb(4 12 14 / 0.88);
		font-family: inherit;
	}
	.head {
		display: flex;
		justify-content: space-between;
		gap: 0.75rem;
		font-size: 0.7rem;
		letter-spacing: 0.2em;
		color: #7affd9;
	}
	.phrase {
		margin: 0.3rem 0;
		font-size: 1.6rem;
		letter-spacing: 0.1em;
		color: #c8fff0;
	}
	.timer {
		height: 4px;
		background: rgb(122 255 217 / 0.2);
	}
	.timer div {
		height: 100%;
		background: #7affd9;
		transform-origin: left;
	}
	/* typing is the way; the buttons are for screens with nothing to type on comfortably */
	.taps {
		display: none;
		gap: 0.4rem;
		margin-top: 0.4rem;
	}
	.taps button {
		flex: 1;
		padding: 0.5rem 0.9rem;
		border: 1px solid #7affd9;
		background: transparent;
		color: #c8fff0;
		font: inherit;
		font-size: 1rem;
	}
	@media (pointer: coarse) {
		.taps {
			display: flex;
		}
	}
	/* a narrow screen's bottom edge has the corner buttons: above them */
	@media (max-width: 640px) {
		.vote {
			bottom: calc(var(--dock-height, 6rem) + 3.5rem);
		}
	}
	.hint {
		margin-top: 0.25rem;
		font-size: 0.65rem;
		opacity: 0.55;
	}
</style>
