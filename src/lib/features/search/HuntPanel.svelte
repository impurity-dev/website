<script lang="ts">
	import type { Readable } from 'svelte/store';
	import { SWEEP, SWEEP_PERIOD } from '$lib/features/stealth';
	import { compass, ward } from '$lib/features/topology';
	import { hunt } from './hunt';

	type Props = {
		/** Type a command for the visitor, as the crew channel does. */
		onrun: (command: string) => void;
		/** Changes every tick of the game's clock, for the meter. */
		frames: Readable<number>;
	};
	let { onrun, frames }: Props = $props();

	const sweep = $derived.by(() => {
		void $frames;
		return hunt.sweepClock;
	});

	const district = $derived($hunt.realm ? hunt.district : undefined);
	const here = $derived($hunt.at);
	const ways = $derived($hunt.realm ? hunt.ways : []);

	const SIGHT = {
		clear: 'CLEAR: move now',
		turning: 'IT IS TURNING: wait',
		sweeping: 'ON YOU: stay down'
	} as const;
	const share = (seconds: number) => `${(seconds / SWEEP_PERIOD) * 100}%`;
</script>

{#if district && here}
	<aside class="hunt" aria-label="search for a building">
		<div class="head">
			<b>{district.name}</b>
			<span>in {ward(here).name}</span>
		</div>
		<p role="status">{$hunt.news}</p>
		<div class="meter {$hunt.sight}">
			<div class="track" aria-hidden="true">
				<i class="ok" style:width={share(SWEEP.clear)}></i>
				<i class="turn" style:width={share(SWEEP.turning)}></i>
				<i class="no" style:width={share(SWEEP.sweeping)}></i>
				<span class="needle" style:left={share(sweep)}></span>
			</div>
			<strong role="status">{SIGHT[$hunt.sight]}</strong>
		</div>
		<div class="ways">
			{#each ways as id (id)}
				<button type="button" class:heard={$hunt.heard === id} onclick={() => onrun(`walk ${id}`)}>
					<b>{ward(id).name}</b>
					<span>{compass(here, id)}</span>
				</button>
			{/each}
		</div>
		<div class="foot">
			<button type="button" onclick={() => onrun('listen')}>listen for the signal</button>
			<button type="button" onclick={() => onrun(`cd ${district.realm}`)}>go straight in ▸▸</button>
			<button type="button" onclick={() => onrun('cd /')}>stop searching</button>
		</div>
	</aside>
{/if}

<style>
	.hunt {
		position: absolute;
		top: 3.6rem;
		left: 0.75rem;
		z-index: 9;
		width: min(27rem, calc(100% - 1.5rem));
		padding: 0.6rem 0.75rem;
		border: 1px solid #ffb454;
		border-left-width: 3px;
		background: rgb(5 7 9 / 0.9);
		color: #e8ece9;
		font-family: var(--font-mono);
		font-size: 0.8rem;
		line-height: 1.55;
	}
	.head {
		display: flex;
		justify-content: space-between;
		color: #ffb454;
		letter-spacing: 0.15em;
	}
	p {
		margin: 0.4rem 0;
	}
	.track {
		position: relative;
		display: flex;
		height: 0.45rem;
	}
	.track i.ok {
		background: #2f9e6a;
	}
	.track i.turn {
		background: #b9852f;
	}
	.track i.no {
		background: #b3262f;
	}
	.needle {
		position: absolute;
		top: -0.2rem;
		bottom: -0.2rem;
		width: 2px;
		background: #fff;
	}
	.meter strong {
		font-size: 0.72rem;
		color: #4af2a1;
	}
	.meter.turning strong {
		color: #ffb454;
	}
	.meter.sweeping strong {
		color: #ff5560;
	}
	.ways {
		display: flex;
		gap: 0.4rem;
		margin: 0.4rem 0;
	}
	button {
		border: 1px solid rgb(255 255 255 / 0.25);
		background: transparent;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}
	button:hover,
	button:focus-visible {
		border-color: #fff;
	}
	.ways button {
		flex: 1;
		display: flex;
		flex-direction: column;
		padding: 0.4rem;
		text-transform: uppercase;
	}
	.ways span {
		font-size: 0.68rem;
		text-transform: none;
		color: #9fb3a8;
	}
	.ways button.heard {
		border-color: #4af2a1;
		box-shadow: 0 0 10px #4af2a1;
	}
	.foot {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	.foot button {
		padding: 0.2rem 0.5rem;
		font-size: 0.68rem;
		color: #9fb3a8;
	}
	@media (max-width: 640px) {
		/* at the bottom, so the city it speaks of stays in sight above it */
		.hunt {
			top: auto;
			bottom: 5.5rem;
			font-size: 0.72rem;
		}
	}
</style>
