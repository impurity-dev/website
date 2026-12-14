<!-- One region's copy of the operational graph. -->
<script lang="ts">
	import { ENTITIES } from './graph';
	import type { Health } from './model';

	let {
		title,
		statuses,
		edges,
		alerts,
		differs,
		reached,
		selected,
		onselect
	}: {
		title: string;
		statuses: Record<string, Health>;
		edges: [string, string][];
		alerts: Record<string, number>;
		/** Entities on which this copy disagrees with the other. */
		differs: ReadonlySet<string>;
		/** What the selected entity's failure would reach. */
		reached: ReadonlySet<string>;
		selected: string;
		onselect: (entity: string) => void;
	} = $props();

	const AT: Record<string, [number, number]> = {
		gateway: [150, 22],
		'checkout-api': [60, 76],
		'search-api': [170, 76],
		'auth-api': [262, 76],
		'payments-api': [52, 136],
		'search-index': [146, 136],
		'user-db': [268, 136],
		'payments-db': [40, 194],
		queue: [126, 194],
		cache: [214, 194]
	};

	const COLOUR: Record<Health, string> = {
		healthy: '#4af2a1',
		degraded: '#ffb454',
		down: '#ff5f6d'
	};
</script>

<figure>
	<figcaption>{title}</figcaption>
	<svg viewBox="0 0 310 222" role="group" aria-label="{title}: dependency graph">
		<defs>
			<marker
				id="arrow-{title}"
				viewBox="0 0 8 8"
				refX="7"
				refY="4"
				markerWidth="6"
				markerHeight="6"
				orient="auto"
			>
				<path d="M0 0L8 4L0 8Z" fill="#4d6b5a" />
			</marker>
		</defs>
		{#each edges as [from, to] (`${from}>${to}`)}
			{@const [x1, y1] = AT[from]}
			{@const [x2, y2] = AT[to]}
			{@const length = Math.hypot(x2 - x1, y2 - y1)}
			<line
				{x1}
				{y1}
				x2={x2 - ((x2 - x1) / length) * 15}
				y2={y2 - ((y2 - y1) / length) * 15}
				class:hot={(reached.has(from) || from === selected) &&
					(reached.has(to) || to === selected)}
				marker-end="url(#arrow-{title})"
			/>
		{/each}
		{#each ENTITIES as entity (entity)}
			{@const [x, y] = AT[entity]}
			<g
				role="button"
				tabindex="0"
				aria-pressed={selected === entity}
				aria-label="{entity} {alerts[entity] ?? 0} alerts, {statuses[entity]}"
				onclick={() => onselect(entity)}
				onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && onselect(entity)}
			>
				{#if differs.has(entity)}
					<circle cx={x} cy={y} r="15" class="differs" />
				{/if}
				<circle
					cx={x}
					cy={y}
					r="10"
					class="node"
					class:reached={reached.has(entity)}
					class:selected={selected === entity}
					style:--health={COLOUR[statuses[entity]]}
				/>
				<!-- the space ends the name for a reader of the page's text: "gateway" then "5", not "gateway5" -->
				<text {x} y={y + 24}>{entity + ' '}</text>
				{#if alerts[entity]}
					<text x={x + 12} y={y - 8} class="count">{alerts[entity]}</text>
				{/if}
			</g>
		{/each}
	</svg>
</figure>

<style>
	figure {
		margin: 0;
		min-width: 0;
	}
	figcaption {
		color: #5ccfe6;
		font-weight: 700;
	}
	svg {
		display: block;
		width: 100%;
		max-width: 27rem;
		height: auto;
		margin: 0 auto;
	}
	line {
		stroke: #2c4436;
		stroke-width: 1.2;
	}
	line.hot {
		stroke: #c39bff;
		stroke-dasharray: 4 3;
	}
	g {
		cursor: pointer;
	}
	.node {
		fill: color-mix(in srgb, var(--health) 28%, #070a08);
		stroke: var(--health);
		stroke-width: 1.8;
		transition:
			fill 0.3s,
			stroke 0.3s;
	}
	/* what the selected entity's failure would reach: not the same as being down */
	.node.reached {
		stroke: #c39bff;
		stroke-width: 3;
		stroke-dasharray: 2 2;
	}
	.node.selected {
		stroke: #fff;
		stroke-width: 2.6;
	}
	.differs {
		fill: none;
		stroke: #fff;
		stroke-width: 1.2;
		stroke-dasharray: 3 3;
	}
	g:focus-visible .node {
		stroke: #fff;
	}
	g:focus {
		outline: none;
	}
	text {
		fill: #9fb5ab;
		font-size: 9px;
		text-anchor: middle;
	}
	.count {
		fill: #ffb454;
		font-size: 8.5px;
		font-weight: 700;
		text-anchor: start;
	}
</style>
