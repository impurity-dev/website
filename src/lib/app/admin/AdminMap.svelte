<!--
  The admin map: every part of the visit as a chain of the places and stages in it, the one you
  are in lit, with a wire for each move from one chain to another. Hover a node or a wire to
  light it up. Click a node to go there. Only drawn with `ADMIN=true` (`core/admin.ts`).
-->
<script lang="ts">
	import { ALL, LINKS, PARTS, type Destination, type Link } from './destinations';

	type Props = {
		current: string | undefined;
		onjump: (to: Destination) => void;
		onclose: () => void;
	};
	let { current, onjump, onclose }: Props = $props();

	const at = $derived(ALL.findIndex((d) => d.id === current));
	const back = $derived(at > 0 ? ALL[at - 1] : undefined);
	const next = $derived(ALL[at + 1]);

	/** What the pointer or the keyboard is on: a node, or a wire. */
	// raw: a deep proxy of a wire would no longer be that wire
	let hot = $state.raw<{ node: string } | { link: Link } | undefined>();
	const touches = (link: Link) =>
		!!hot &&
		('link' in hot ? hot.link === link : hot.node === link.from || hot.node === link.to);
	const lighted = $derived(LINKS.filter(touches));
	/** The nodes at the ends of the lit wires. */
	const joined = $derived(new Set(lighted.flatMap((link) => [link.from, link.to])));
	const name = (id: string) => ALL.find((d) => d.id === id)!.label;

	/** Each wire's path, measured from where its two nodes have been laid out. */
	let wires = $state.raw<{ link: Link; path: string }[]>([]);
	const wired = (canvas: HTMLElement) => {
		const draw = () => {
			const origin = canvas.getBoundingClientRect();
			const box = (id: string) =>
				canvas.querySelector(`[data-node="${CSS.escape(id)}"]`)!.getBoundingClientRect();
			wires = LINKS.map((link) => {
				const [a, b] = [box(link.from), box(link.to)];
				// out of the side facing the other end; in one column, round the right of it
				const right = b.left >= a.right;
				const left = b.right <= a.left;
				const x1 = (left ? a.left : a.right) - origin.left;
				const x2 = (right ? b.left : b.right) - origin.left;
				const y1 = a.top + a.height / 2 - origin.top;
				const y2 = b.top + b.height / 2 - origin.top;
				const bend = right || left ? Math.max(24, Math.abs(x2 - x1) / 2) : 28;
				const c1 = x1 + (left ? -bend : bend);
				const c2 = x2 + (right ? -bend : bend);
				return { link, path: `M${x1} ${y1} C${c1} ${y1} ${c2} ${y2} ${x2} ${y2}` };
			});
		};
		const watch = new ResizeObserver(draw);
		watch.observe(canvas);
		return { destroy: () => watch.disconnect() };
	};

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
		data-node={node.id}
		class:joined={joined.has(node.id)}
		onpointerenter={() => (hot = { node: node.id })}
		onpointerleave={() => (hot = undefined)}
		onfocus={() => (hot = { node: node.id })}
		onblur={() => (hot = undefined)}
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
	<p class="how" aria-live="polite">
		{#each lighted as link (link)}
			<span><b>{name(link.from)} → {name(link.to)}</b> {link.how}</span>
		{:else}
			<span>hover a node or a wire to see where it leads</span>
		{/each}
	</p>
	<div class="parts">
		<div class="canvas" use:wired>
			<svg class="wires">
				{#each wires as { link, path } (link)}
					<path class="wire" d={path} />
					<!-- a wider, unseen line, so the wire is easy to hover -->
					<path
						class="hit"
						d={path}
						role="presentation"
						onpointerenter={() => (hot = { link })}
						onpointerleave={() => (hot = undefined)}
					/>
				{/each}
			</svg>
			<div class="columns">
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
			<svg class="wires lit-wires">
				<defs>
					<marker
						id="arrow"
						viewBox="0 0 8 8"
						refX="7"
						refY="4"
						markerWidth="7"
						markerHeight="7"
						orient="auto"
					>
						<path d="M0 0L8 4L0 8z" />
					</marker>
				</defs>
				{#each wires.filter((w) => touches(w.link)) as { link, path } (link)}
					<path class="glow" d={path} marker-end="url(#arrow)" />
				{/each}
			</svg>
		</div>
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
	.how {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1.25rem;
		height: 2.6rem;
		overflow: auto;
		padding: 0.4rem 0.75rem;
		color: #6d8578;
	}
	.how b {
		color: #ffd166;
	}
	.parts {
		flex: 1;
		overflow: auto;
	}
	.canvas {
		position: relative;
		padding: 1rem 2rem 1rem 0.75rem;
	}
	.columns {
		position: relative;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr));
		gap: 1.25rem 2rem;
		align-content: start;
		/* the wires underneath can be hovered between the nodes */
		pointer-events: none;
	}
	.columns button {
		pointer-events: auto;
	}
	.wires {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
		fill: none;
	}
	.wire {
		stroke: rgb(255 209 102 / 0.45);
		stroke-dasharray: 4 3;
	}
	.hit {
		stroke: transparent;
		stroke-width: 12;
		pointer-events: stroke;
	}
	/* the lit wires are drawn again over the nodes, so they can be followed */
	.lit-wires {
		pointer-events: none;
	}
	.glow {
		stroke: #ffd166;
		stroke-width: 2;
		filter: drop-shadow(0 0 4px #ffd166);
	}
	marker path {
		fill: #ffd166;
	}
	button.joined {
		border-color: #ffd166;
		color: #ffd166;
		box-shadow: 0 0 0.6rem rgb(255 209 102 / 0.55);
	}
	button[aria-current].joined {
		color: #04120a;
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
	/* one width for all at a level */
	ul li > button {
		flex: 1;
	}
	ul li::before {
		content: '';
		width: 0.6rem;
		border-top: 1px solid rgb(159 232 189 / 0.35);
	}
</style>
