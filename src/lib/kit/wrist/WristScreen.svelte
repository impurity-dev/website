<!--
  The screen of the wrist deck: a real piece of the page, laid onto the glass of the deck the
  world draws on your arm (`at`, a CSS transform). With no world to lay it on, held up it is a
  panel in the middle.
-->
<script lang="ts">
	import { BUTLER } from '$lib/kit/butler';
	import { ButlerIcon } from '$lib/kit/butler/ui';
	import { MenuItems, type MenuProps } from '$lib/kit/menu/ui';
	import type { WristPage, WristSnapshot } from './deck';

	type Props = MenuProps & {
		deck: WristSnapshot;
		/** Where the glass is: a transform for a `wide` by `high` element. */
		at: string | undefined;
		onlook: (page: WristPage) => void;
		onaway: () => void;
	};
	let { deck, at, onlook, onaway, ...menu }: Props = $props();

	const raised = $derived(deck.state !== 'lowered');
	const last = $derived(deck.lines.at(-1));
	const overrun = $derived(last?.who === 'overrun' || last?.who === 'watcher');

	/** The newest line is the one to be seen. */
	let log = $state<HTMLElement>();
	$effect(() => {
		void deck.lines;
		void deck.state;
		if (log) log.scrollTop = log.scrollHeight;
	});
</script>

<svelte:window
	onkeydown={(event) => {
		if (raised && event.key === 'Escape') onaway();
	}}
/>

{#if raised || at}
	<section
		class="deck"
		class:raised
		class:loose={!at}
		class:overrun
		style:transform={at}
		aria-label="wrist deck"
	>
		{#if raised}
			<header>
				<ButlerIcon {overrun} size="1.5rem" />
				<b>{BUTLER.name}</b>
				<nav>
					{#each ['talk', 'menu'] as const as page (page)}
						<button type="button" aria-pressed={deck.state === page} onclick={() => onlook(page)}>
							{page}
						</button>
					{/each}
					<button type="button" aria-label="look away" onclick={onaway}>✕</button>
				</nav>
			</header>
			{#if deck.state === 'menu'}
				<div class="body menu"><MenuItems {...menu} /></div>
			{:else}
				<div class="body" bind:this={log}>
					{#each deck.lines as line, i (i)}
						<p class:old={i < deck.lines.length - 1}><b>{line.name}</b> {line.text}</p>
					{:else}
						<p><b>{BUTLER.name}</b> Standing by. Nothing on the channel yet.</p>
					{/each}
				</div>
			{/if}
			<footer>'lookaway' or Esc to lower</footer>
		{:else}
			<button
				type="button"
				class="idle"
				aria-label="look at your wrist deck"
				onclick={() => onlook('talk')}
			>
				<ButlerIcon {overrun} size="9rem" />
				<span>{last ? last.name : BUTLER.name}</span>
				<small>lookat</small>
			</button>
		{/if}
	</section>
{/if}

<style>
	.deck {
		--tone: #4af2a1;
		position: absolute;
		top: 0;
		left: 0;
		z-index: 5;
		display: flex;
		flex-direction: column;
		/* the size the transform is worked out for (`DECK_SIZE`) */
		width: 420px;
		height: 300px;
		overflow: hidden;
		transform-origin: 0 0;
		background:
			repeating-linear-gradient(rgb(0 0 0 / 0.28) 0 1px, transparent 1px 3px),
			radial-gradient(circle at 50% 40%, #07231a 0%, #010807 80%);
		box-shadow: inset 0 0 36px rgb(74 242 161 / 0.22);
		color: var(--tone);
		font-family: var(--font-mono);
		font-size: 15px;
		line-height: 1.5;
		text-shadow: 0 0 6px color-mix(in srgb, var(--tone) 55%, transparent);
	}
	.overrun {
		--tone: #ff4d5e;
	}
	.deck.loose {
		top: 40%;
		left: 50%;
		z-index: 13;
		translate: -50% -50%;
		border: 2px solid var(--tone);
		max-width: calc(100% - 1rem);
	}
	.raised {
		z-index: 13;
	}
	header {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 8px 10px;
		border-bottom: 1px solid color-mix(in srgb, var(--tone) 40%, transparent);
		letter-spacing: 0.16em;
		--butler: var(--tone);
	}
	nav {
		display: flex;
		gap: 4px;
		margin-left: auto;
	}
	button {
		color: inherit;
		font: inherit;
		text-shadow: inherit;
		cursor: pointer;
	}
	nav button {
		padding: 2px 9px;
		border: 1px solid color-mix(in srgb, var(--tone) 40%, transparent);
		background: transparent;
		text-transform: uppercase;
		font-size: 13px;
		letter-spacing: 0.08em;
	}
	nav button[aria-pressed='true'],
	nav button:hover,
	nav button:focus-visible {
		background: var(--tone);
		color: #02100a;
		text-shadow: none;
	}
	.body {
		flex: 1;
		overflow-y: auto;
		padding: 8px 12px;
		color: #dff7ea;
	}
	.body p {
		margin: 0 0 8px;
	}
	.body p b {
		color: var(--tone);
		letter-spacing: 0.1em;
	}
	.old {
		opacity: 0.55;
	}
	.menu {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	footer {
		padding: 4px 12px;
		border-top: 1px solid color-mix(in srgb, var(--tone) 40%, transparent);
		font-size: 12px;
		opacity: 0.7;
	}
	.idle {
		display: flex;
		flex: 1;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		border: 0;
		background: transparent;
		letter-spacing: 0.3em;
		font-size: 34px;
		--butler: var(--tone);
	}
	.idle small {
		font-size: 24px;
		opacity: 0.7;
	}
</style>
