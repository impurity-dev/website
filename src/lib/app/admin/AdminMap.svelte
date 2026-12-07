<!--
  The admin map: every part of the visit as a chain of the places and stages in it, the one you
  are in lit. Click any to go there. Only drawn with `ADMIN=true` (`core/admin.ts`).
-->
<script lang="ts">
	import { ALL, PARTS, type Destination } from './destinations';

	type Props = {
		current: string | undefined;
		onjump: (to: Destination) => void;
		onclose: () => void;
	};
	let { current, onjump, onclose }: Props = $props();

	const at = $derived(ALL.findIndex((d) => d.id === current));
	const back = $derived(at > 0 ? ALL[at - 1] : undefined);
	const next = $derived(ALL[at + 1]);

	/** Opened: the lit node is brought into view and focused. */
	const lit = (node: HTMLElement, on: boolean) => {
		if (!on) return;
		node.scrollIntoView({ block: 'center' });
		node.focus();
	};
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && onclose()} />

{#snippet button(node: Destination)}
	<button
		type="button"
		aria-current={node.id === current ? 'step' : undefined}
		use:lit={node.id === current}
		onclick={() => onjump(node)}>{node.label}</button
	>
{/snippet}

<div class="map" role="dialog" aria-modal="true" aria-label="admin map">
	<header>
		<b>STATE MAP</b>
		<button type="button" disabled={!back} onclick={() => back && onjump(back)}>◀ back</button>
		<button type="button" disabled={!next} onclick={() => next && onjump(next)}>next ▶</button>
		<button type="button" class="close" onclick={onclose}>close ✕</button>
	</header>
	<div class="parts">
		{#each PARTS as part (part.title)}
			<section>
				<h2>{part.title}</h2>
				<ol>
					{#each part.nodes as node (node.id)}
						<li>
							{@render button(node)}
							{#if node.within}
								<ul>
									{#each node.within as inner (inner.id)}
										<li>{@render button(inner)}</li>
									{/each}
								</ul>
							{/if}
						</li>
					{/each}
				</ol>
			</section>
		{/each}
	</div>
</div>

<style>
	.map {
		position: fixed;
		inset: 0;
		z-index: 100;
		display: flex;
		flex-direction: column;
		background: rgb(4 8 6 / 0.96);
		color: #9fe8bd;
		font-family: var(--font-mono);
		font-size: 0.75rem;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		align-items: center;
		padding: 0.75rem;
		border-bottom: 1px solid rgb(159 232 189 / 0.25);
		letter-spacing: 0.08em;
	}
	.close {
		margin-left: auto;
	}
	.parts {
		flex: 1;
		overflow: auto;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr));
		gap: 1.25rem;
		align-content: start;
		padding: 1rem 0.75rem;
	}
	h2 {
		margin-bottom: 0.6rem;
		color: #e9e2e6;
		text-transform: uppercase;
		letter-spacing: 0.14em;
	}
	button {
		padding: 0.3rem 0.6rem;
		border: 1px solid rgb(159 232 189 / 0.35);
		background: rgb(10 20 14 / 0.9);
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	button:hover:enabled,
	button:focus-visible {
		border-color: #fff;
		color: #fff;
	}
	button:disabled {
		opacity: 0.35;
		cursor: default;
	}
	button[aria-current] {
		border-color: #9fe8bd;
		background: #9fe8bd;
		color: #04120a;
		box-shadow: 0 0 0.8rem rgb(159 232 189 / 0.6);
	}
	/* a chain: each node joined to the one before it */
	ol > li {
		position: relative;
		padding-top: 0.6rem;
	}
	ol > li + li::before {
		content: '';
		position: absolute;
		top: 0;
		left: 0.9rem;
		height: 0.6rem;
		border-left: 1px solid rgb(159 232 189 / 0.5);
	}
	ol > li > button {
		width: 100%;
	}
	/* what is within a node branches off it */
	ul {
		margin-left: 0.9rem;
		border-left: 1px solid rgb(159 232 189 / 0.35);
	}
	ul li {
		display: flex;
		align-items: center;
		padding-top: 0.25rem;
	}
	ul li::before {
		content: '';
		width: 0.6rem;
		border-top: 1px solid rgb(159 232 189 / 0.35);
	}
</style>
