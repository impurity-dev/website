<!--
  The one button over the visit. It opens to the volume, the way out to the plain résumé and,
  where it is offered, the admin map.
-->
<script lang="ts">
	type Props = {
		/** 0 to 1; muted reads as 0. */
		volume: number;
		muted: boolean;
		resume: string;
		onvolume: (volume: number) => void;
		/** Only where the admin map is offered. */
		onmap?: () => void;
		/** Something needs the whole of a narrow screen. */
		busy?: boolean;
	};
	let { volume, muted, resume, onvolume, onmap, busy = false }: Props = $props();

	let open = $state(false);
	let root: HTMLElement;
	const level = $derived(muted ? 0 : Math.round(volume * 100));
</script>

<svelte:window
	onpointerdown={(event) => {
		if (!root.contains(event.target as Node)) open = false;
	}}
	onkeydown={(event) => {
		if (event.key === 'Escape') open = false;
	}}
/>

<!-- the map stays within reach even when something has the screen -->
<div class="menu" class:busy={busy && !onmap} bind:this={root}>
	<button type="button" aria-expanded={open} onclick={() => (open = !open)}>☰ menu</button>
	{#if open}
		<div class="panel">
			<label>
				<span>sound {level ? `${level}%` : 'off'}</span>
				<input
					type="range"
					min="0"
					max="100"
					step="5"
					value={level}
					aria-label="volume"
					oninput={(event) => onvolume(event.currentTarget.valueAsNumber / 100)}
				/>
			</label>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved by the caller -->
			<a href={resume}>View plain résumé ↗</a>
			{#if onmap}
				<button
					type="button"
					aria-haspopup="dialog"
					onclick={() => {
						open = false;
						onmap();
					}}>State map</button
				>
			{/if}
		</div>
	{/if}
</div>

<style>
	.menu {
		position: fixed;
		top: 0.75rem;
		left: 0.75rem;
		z-index: 30;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.4rem;
		font-family: var(--font-mono);
		font-size: 0.7rem;
		letter-spacing: 0.08em;
		color: #e9e2e6;
	}
	.panel {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		width: 14rem;
		padding: 0.5rem;
		border: 1px solid rgb(255 255 255 / 0.22);
		background: rgb(6 4 10 / 0.92);
	}
	button,
	a,
	label {
		padding: 0.4rem 0.75rem;
		border: 1px solid rgb(255 255 255 / 0.22);
		background: rgb(6 4 10 / 0.78);
		color: inherit;
		font: inherit;
		text-align: left;
	}
	button,
	a {
		cursor: pointer;
	}
	button:hover,
	button:focus-visible,
	a:hover,
	a:focus-visible {
		border-color: #fff;
		color: #fff;
	}
	label {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}
	input {
		width: 100%;
		accent-color: #9fe8bd;
		cursor: pointer;
	}
	/* the HUD needs the whole top edge of a narrow screen */
	@media (max-width: 640px) {
		/* just above the terminal, however much of its log is showing; it opens upwards */
		.menu {
			top: auto;
			bottom: calc(var(--dock-height, 4.5rem) + 0.5rem);
			flex-direction: column-reverse;
			transition: bottom 0.25s ease;
		}
		.menu.busy {
			display: none;
		}
	}
</style>
