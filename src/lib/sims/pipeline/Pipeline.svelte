<script lang="ts">
	import '../viz/sim.css';
	import { sparkline } from '#lib/sims/viz';
	import { COLOURS, draw, TRAFFIC } from './draw';
	import { ENTITIES } from './graph';
	import GraphView from './GraphView.svelte';
	import { nodeAt } from './layout';
	import { REGIONS, SLOTS, type EventKind, type Health, type Region } from './model';
	import { INVARIANTS, type Invariant } from './safety';
	import { SCENARIOS } from './scenarios';
	import type { PipelineSession } from './session';
	import { brokersOf, HISTORY, NODES, TUNING } from './system';
	import { describeNode, latestTrace, slowestTrace, traceStages } from './view';

	let { session }: { session: PipelineSession } = $props();

	/** Longest step in one frame, so a hidden tab does not fast-forward on return. */
	const MAX_FRAME = 100;

	let canvas = $state<HTMLCanvasElement>(null!);
	let selected = $state<string | undefined>(undefined);
	let entity = $state('payments-db');
	let traced = $state<'latest' | 'slowest'>('slowest');
	let tableRegion = $state<Region>('east');
	let revision = $state(0);

	$effect(() => session.subscribe((r) => (revision = r)));

	const act = (change: () => void) => {
		change();
		session.changed();
	};

	const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
	const millis = (ms: number) =>
		ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${Math.round(ms)}ms`;

	/** Everything the panels show, read afresh from the simulation. */
	const view = $derived.by(() => {
		void revision;
		const { pipeline, scenario } = session;
		const metrics = pipeline.metrics;
		const symptoms = pipeline.symptoms();
		const differ = pipeline.diverged;
		const differing = new Set(
			differ.map((fact) => fact.slice(fact.indexOf(' ') + 1).split('>')[0])
		);
		const graphs = REGIONS.map((region) => {
			const graph = pipeline.graphs[region];
			return {
				region,
				statuses: Object.fromEntries(ENTITIES.map((e) => [e, graph.status(e)])) as Record<
					string,
					Health
				>,
				edges: graph.dependencies(),
				alerts: Object.fromEntries(graph.alerts),
				reached: new Set(graph.blastRadius(entity))
			};
		});
		const trace = traced === 'latest' ? latestTrace(pipeline) : slowestTrace(pipeline);
		const stages = trace ? traceStages(trace) : [];
		const open = pipeline.incidents.at(-1);
		return {
			time: (pipeline.now / 1000).toFixed(0),
			headline: symptoms.length ? symptoms.join(' · ') : 'healthy: all objectives met',
			healthy: !symptoms.length,
			saturated: pipeline.saturated,
			down: !!pipeline.offline || metrics.sli < 0.8,
			note: scenario?.note,
			playing: scenario && !scenario.done ? scenario.scenario.id : undefined,
			status: selected ? { ...pipeline.status.get(selected)! } : undefined,
			facts: selected ? describeNode(pipeline, selected) : [],
			kind: NODES.find((n) => n.id === selected)?.kind,
			graphs,
			differ,
			differing,
			inTransit: pipeline.inTransit,
			trace: trace && { ...trace },
			stages,
			span: Math.max(1, ...stages.map((s) => s.to)),
			metrics,
			counters: { ...pipeline.counters },
			lag: REGIONS.reduce((n, r) => n + pipeline.lag(r), 0),
			mirrorLag: REGIONS.reduce((n, r) => n + pipeline.mirrorLag(r), 0),
			dead: REGIONS.reduce((n, r) => n + pipeline.deadLetters[r].length, 0),
			outbox: pipeline.outbox,
			underReplicated: pipeline.underReplicated,
			offline: pipeline.offline,
			partitions: SLOTS.map((slot) => {
				const p = pipeline.partitions[tableRegion].get(slot)!;
				const group = pipeline.groups[tableRegion];
				const end = pipeline.committedEnd(tableRegion, slot);
				return {
					slot,
					leader: p.leader,
					epoch: p.epoch,
					replicas: brokersOf(tableRegion).map((id) => ({
						id,
						state: p.leader === id ? 'leader' : p.inSync.has(id) ? 'sync' : 'behind'
					})),
					committed: end,
					offset: group.offsets.get(slot)!,
					lag: p.leader ? Math.max(0, end - group.offsets.get(slot)!) : undefined,
					owner: group.owners.get(slot)
				};
			}),
			incidents: pipeline.incidents
				.slice(-4)
				.reverse()
				.map((i) => ({ ...i })),
			openFor: open && open.end === undefined ? pipeline.now - open.start : undefined,
			history: pipeline.history.slice(),
			events: pipeline.events.slice(-60).reverse(),
			broken: new Map(pipeline.safety.broken),
			checks: pipeline.safety.checked,
			rate: pipeline.rate,
			loss: Math.round(pipeline.loss * 100),
			duplication: Math.round(pipeline.duplication * 100),
			delay: pipeline.delay,
			wideDelay: pipeline.wideDelay,
			poison: Math.round(pipeline.poisoning * 100),
			partitioned: pipeline.partitioned,
			safeguards: { ...pipeline.safeguards },
			paused: session.paused,
			speed: session.speed
		};
	});

	const charts = $derived([
		{
			label: 'events/s in · applied (×2 regions)',
			series: [
				{ values: view.history.map((h) => h.produced), colour: COLOURS.cyan },
				{ values: view.history.map((h) => h.applied), colour: COLOURS.green }
			],
			floor: 50
		},
		{
			label: 'p99 to home graph (line: 1.5s SLO)',
			series: [
				{ values: view.history.map(() => TUNING.slo), colour: '#4d6b5a' },
				{ values: view.history.map((h) => h.p99), colour: COLOURS.amber }
			],
			floor: 2000
		},
		{
			label: 'consumer lag, records',
			series: [{ values: view.history.map((h) => h.lag), colour: COLOURS.violet }],
			floor: 30
		},
		{
			label: 'facts the regions disagree on',
			series: [{ values: view.history.map((h) => h.diverged), colour: '#ff8fb1' }],
			floor: 8
		}
	]);

	const KIND: Record<EventKind, string> = {
		fault: COLOURS.red,
		broker: COLOURS.amber,
		group: COLOURS.violet,
		recovery: COLOURS.green,
		data: COLOURS.cyan,
		violation: COLOURS.red
	};

	const dials = $derived([
		{
			label: 'events/s (normal 5)',
			shown: `${view.rate}`,
			value: view.rate,
			max: 25,
			step: 1,
			set: (v: number) => (session.pipeline.rate = v)
		},
		{
			label: 'packet loss',
			shown: `${view.loss}%`,
			value: view.loss,
			max: 40,
			step: 1,
			set: (v: number) => (session.pipeline.loss = v / 100)
		},
		{
			label: 'duplicates',
			shown: `${view.duplication}%`,
			value: view.duplication,
			max: 50,
			step: 1,
			set: (v: number) => (session.pipeline.duplication = v / 100)
		},
		{
			label: 'added latency',
			shown: `${view.delay}ms`,
			value: view.delay,
			max: 800,
			step: 50,
			set: (v: number) => (session.pipeline.delay = v)
		},
		{
			label: 'cross-region latency',
			shown: `+${view.wideDelay}ms`,
			value: view.wideDelay,
			max: 1500,
			step: 100,
			set: (v: number) => (session.pipeline.wideDelay = v)
		},
		{
			label: 'poison messages',
			shown: `${view.poison}%`,
			value: view.poison,
			max: 20,
			step: 1,
			set: (v: number) => {
				if (v) session.pipeline.fixed = false;
				session.pipeline.poisoning = v / 100;
			}
		}
	]);

	$effect(() => {
		const context = canvas?.getContext('2d');
		if (!context) return;
		let width = 0;
		let height = 0;
		let frame = 0;
		let last: number | undefined;
		let onScreen = true;
		// it starts still for anyone who asks for less motion; the play button is theirs
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) session.paused = true;

		const tick = (now: number) => {
			const dt = last === undefined ? 0 : Math.min(MAX_FRAME, now - last);
			last = now;
			// time passes whether or not you are looking: the terminal may be driving it
			session.frame(dt);
			if (onScreen) draw(context, session.pipeline, width, height, selected);
			frame = requestAnimationFrame(tick);
		};

		const sized = new ResizeObserver(() => {
			const ratio = Math.min(2, window.devicePixelRatio || 1);
			width = canvas.clientWidth;
			height = canvas.clientHeight;
			canvas.width = width * ratio;
			canvas.height = height * ratio;
			context.setTransform(ratio, 0, 0, ratio, 0, 0);
		});
		sized.observe(canvas);
		const watched = new IntersectionObserver(([entry]) => (onScreen = entry.isIntersecting));
		watched.observe(canvas);
		frame = requestAnimationFrame(tick);

		return () => {
			cancelAnimationFrame(frame);
			sized.disconnect();
			watched.disconnect();
		};
	});

	const pick = (event: MouseEvent) => {
		const rect = canvas.getBoundingClientRect();
		selected = nodeAt(
			event.clientX - rect.left,
			event.clientY - rect.top,
			rect.width,
			rect.height
		);
	};
</script>

<figure class="sim-panel pipeline">
	<div class="bar">
		<span class="title">pipeline.sim</span>
		<span class="headline" class:ok={view.healthy} class:bad={view.down} role="status">
			{view.headline}
		</span>
		<span class="transport">
			<button type="button" onclick={() => act(() => (session.paused = !session.paused))}>
				{view.paused ? '▶ play' : '❚❚ pause'}
			</button>
			<button
				type="button"
				disabled={!view.paused}
				onclick={() => act(() => session.advance(100))}
				title="advance 100 simulated milliseconds">step</button
			>
			{#each [0.25, 1, 3] as speed (speed)}
				<button
					type="button"
					aria-pressed={view.speed === speed}
					onclick={() => act(() => (session.speed = speed))}>{speed}×</button
				>
			{/each}
			<span class="clock">t={view.time}s</span>
		</span>
	</div>

	<div class="scenarios" role="group" aria-label="failure scenarios">
		<span>inject:</span>
		{#each SCENARIOS as scenario (scenario.id)}
			<button
				type="button"
				title={scenario.summary}
				aria-pressed={view.playing === scenario.id}
				onclick={() => session.play(scenario.id)}>{scenario.title}</button
			>
		{/each}
		<button type="button" class="repair" onclick={session.repair}>repair all</button>
		<button type="button" onclick={session.reset}>reset</button>
	</div>
	<p class="note" role="status">
		{view.note ??
			'Operational events from services in two regions flow through a replicated log into two copies of a dependency graph. Pick a failure, or click any node to break it yourself.'}
	</p>

	{#if view.saturated}
		<p class="note overload" role="status">
			Consumers cannot keep up: events are arriving faster than they can be applied, and the
			backlog is not clearing.
			{view.rate > 5
				? `Each service is sending ${view.rate} events a second against a normal 5: turn it down to let them catch up.`
				: 'Look for whatever is slowing or stopping them.'}
		</p>
	{/if}

	<div class="stage">
		<!-- the same actions are on the terminal below: kill, restart, partition, slow -->
		<canvas
			bind:this={canvas}
			onclick={pick}
			aria-label="Live diagram of two regions: services, three brokers, two consumers and a graph store each, joined by cross-region mirrors"
		></canvas>

		<div class="inspector">
			<div class="chips" role="group" aria-label="choose a node">
				{#each NODES as node (node.id)}
					<button
						type="button"
						aria-pressed={selected === node.id}
						onclick={() => (selected = node.id)}>{node.id}</button
					>
				{/each}
			</div>
			{#if selected && view.status}
				<h4>{selected}</h4>
				<dl>
					{#each view.facts as [name, value] (name)}
						<dt>{name}</dt>
						<dd>{value}</dd>
					{/each}
				</dl>
				{#if view.kind !== 'graph'}
					<div class="faults">
						{#if view.status.up}
							<button
								type="button"
								class="danger"
								onclick={() => act(() => session.pipeline.kill(selected!))}
								>crash</button
							>
						{:else}
							<button
								type="button"
								onclick={() => act(() => session.pipeline.restart(selected!))}
								>restart</button
							>
						{/if}
						{#if view.kind === 'consumer' && view.status.up}
							<button
								type="button"
								onclick={() =>
									act(() => session.pipeline.restartConsumer(selected!))}
								>bounce</button
							>
						{/if}
						<button
							type="button"
							aria-pressed={view.status.slow}
							onclick={() =>
								act(() =>
									session.pipeline.setSlow(
										selected!,
										!session.pipeline.status.get(selected!)!.slow
									)
								)}>slow</button
						>
					</div>
				{/if}
			{:else}
				<p class="hint">
					Select a node to see its state and inject a fault. In each broker, six cells are
					its copies of six partitions: solid ★ leads, outlined is in sync, red is behind.
				</p>
			{/if}
		</div>
	</div>
	<div class="legend" aria-label="legend">
		{#each TRAFFIC as t (t.label)}
			<span><i style:--swatch={t.colour}></i>{t.label}</span>
		{/each}
		<span class="aside">messages are drawn slowed down, so you can follow them</span>
	</div>

	<div class="controls">
		{#each dials as dial (dial.label)}
			<label>
				{dial.label} <b>{dial.shown}</b>
				<input
					type="range"
					min="0"
					max={dial.max}
					step={dial.step}
					value={dial.value}
					oninput={(e) => act(() => dial.set(+e.currentTarget.value))}
				/>
			</label>
		{/each}
	</div>
	<div class="controls switches">
		<button
			type="button"
			aria-pressed={view.partitioned}
			onclick={() => act(() => session.pipeline.partition(!session.pipeline.partitioned))}
			>partition regions</button
		>
		{#each ['idempotency', 'ordering'] as const as guard (guard)}
			<button
				type="button"
				class:danger={!view.safeguards[guard]}
				aria-pressed={!view.safeguards[guard]}
				onclick={() =>
					act(() =>
						session.pipeline.setSafeguard(guard, !session.pipeline.safeguards[guard])
					)}>{guard}: {view.safeguards[guard] ? 'on' : 'OFF'}</button
			>
		{/each}
		<button type="button" disabled={!view.dead} onclick={() => act(session.pipeline.replay)}
			>fix + replay dead letters ({view.dead})</button
		>
		<button type="button" onclick={() => act(session.pipeline.rebuild)}
			>rebuild graphs from log</button
		>
	</div>

	<section class="graphs" aria-label="operational knowledge graph in both regions">
		<h4>
			operational graph, eventually consistent
			<!-- some difference is normal while events are crossing; a lot, or a split, is not -->
			<span class:bad={view.partitioned || view.inTransit > 60}>
				{view.differ.length
					? `${view.differ.length} facts differ (dashed rings) · ${view.inTransit} events not yet in both regions`
					: 'both regions hold the same graph'}
			</span>
		</h4>
		<div class="pair">
			{#each view.graphs as graph (graph.region)}
				<GraphView
					title="graph-{graph.region}"
					statuses={graph.statuses}
					edges={graph.edges}
					alerts={graph.alerts}
					reached={graph.reached}
					differs={view.differing}
					selected={entity}
					onselect={(e) => (entity = e)}
				/>
			{/each}
		</div>
		<p>
			Fill shows health. Click any entity for its blast radius (violet): if <b>{entity}</b>
			fails,
			{[...view.graphs[0].reached].join(', ') || 'nothing else'} would feel it, in east's view.
			Numbers are alert counts.
		</p>
	</section>

	<div class="readout">
		<section aria-label="service level">
			<h4>observability <span>last 10s</span></h4>
			<div class="slo">
				<div>
					<strong class:bad={view.metrics.sli < TUNING.sloTarget}
						>{(view.metrics.sli * 100).toFixed(1)}%</strong
					>
					<span>visible within 1.5s · objective 99%</span>
				</div>
				<div>
					<strong class:bad={view.metrics.burn > 1}
						>{view.metrics.burn.toFixed(1)}×</strong
					>
					<span>error budget burn rate</span>
				</div>
			</div>
			<table>
				<thead><tr><th>end to end</th><th>p50</th><th>p95</th><th>p99</th></tr></thead>
				<tbody>
					<tr>
						<th>home region</th>
						<td>{millis(view.metrics.local.p50)}</td>
						<td>{millis(view.metrics.local.p95)}</td>
						<td class:bad={view.metrics.local.p99 > TUNING.slo}
							>{millis(view.metrics.local.p99)}</td
						>
					</tr>
					<tr>
						<th>other region</th>
						<td>{millis(view.metrics.remote.p50)}</td>
						<td>{millis(view.metrics.remote.p95)}</td>
						<td>{millis(view.metrics.remote.p99)}</td>
					</tr>
				</tbody>
			</table>
			<div class="numbers">
				<span>in <b>{view.metrics.produced.toFixed(0)}/s</b></span>
				<span>applied <b>{view.metrics.applied.toFixed(0)}/s</b></span>
				<span>outbox <b class:bad={view.outbox > 40}>{view.outbox}</b></span>
				<span>lag <b>{view.lag}</b></span>
				<span>mirror behind <b>{view.mirrorLag}</b></span>
				<span
					>under-replicated <b class:bad={view.underReplicated}>{view.underReplicated}</b
					></span
				>
				<span>offline <b class:bad={view.offline}>{view.offline}</b></span>
				<span>leader elections <b>{view.counters.elections}</b></span>
				<span>resends refused by log <b>{view.counters.brokerDuplicates}</b></span>
				<span>redeliveries ignored <b>{view.counters.sinkDuplicates}</b></span>
				<span>stale writes ignored <b>{view.counters.staleIgnored}</b></span>
				<span>writes refused <b>{view.counters.rejected}</b></span>
				<span>dead-lettered <b>{view.counters.deadLettered}</b></span>
			</div>
			<div class="charts">
				{#each charts as chart (chart.label)}
					{@const top = Math.max(chart.floor, ...chart.series.flatMap((s) => s.values))}
					<div>
						<span>{chart.label}</span>
						<svg viewBox="0 0 100 29" preserveAspectRatio="none" aria-hidden="true">
							{#each chart.series as series, i (i)}
								<path
									d={sparkline(series.values, top, HISTORY)}
									stroke={series.colour}
								/>
							{/each}
						</svg>
					</div>
				{/each}
			</div>
		</section>

		<section class="safety" aria-label="safety properties">
			<h4>correctness, checked live <span>{view.checks} checks</span></h4>
			<ul>
				{#each Object.entries(INVARIANTS) as [key, text] (key)}
					{@const broken = view.broken.get(key as Invariant)}
					<li class:bad={broken}>
						<b>{broken ? 'BROKEN' : 'holds'}</b>
						{text}{broken ? `: ${broken}` : ''}
					</li>
				{/each}
			</ul>

			<h4 class="spaced">
				incidents
				<span
					>{view.openFor === undefined
						? 'none open'
						: `open ${seconds(view.openFor)}`}</span
				>
			</h4>
			<ul>
				{#each view.incidents as incident (incident.start)}
					<li class:bad={incident.end === undefined}>
						<b
							>{incident.end === undefined
								? 'OPEN'
								: seconds(incident.end - incident.start)}</b
						>
						at {seconds(incident.start)}: {incident.causes.join(', ')}
					</li>
				{:else}
					<li>None yet. Break something: time to recover is measured here.</li>
				{/each}
			</ul>

			<h4 class="spaced">
				trace
				<span>
					{#each ['slowest', 'latest'] as const as which (which)}
						<button
							type="button"
							aria-pressed={traced === which}
							onclick={() => (traced = which)}>{which}</button
						>
					{/each}
				</span>
			</h4>
			{#if view.trace}
				<p class="traced">
					{view.trace.id} · {view.trace.entity} · from {view.trace.origin}
				</p>
				<ol class="waterfall">
					{#each view.stages as stage (stage.label)}
						<li>
							<span>{stage.label}</span>
							<span class="track">
								<i
									style:left="{(stage.from / view.span) * 100}%"
									style:width="{Math.max(
										0.8,
										((stage.to - stage.from) / view.span) * 100
									)}%"
								></i>
							</span>
							<span>{millis(stage.to - stage.from)}</span>
						</li>
					{/each}
				</ol>
			{:else}
				<p class="traced">Waiting for an event to reach both regions.</p>
			{/if}
		</section>

		<section class="log" aria-label="partitions">
			<h4>
				the replicated log
				<span>
					{#each REGIONS as region (region)}
						<button
							type="button"
							aria-pressed={tableRegion === region}
							onclick={() => (tableRegion = region)}>{region}</button
						>
					{/each}
				</span>
			</h4>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div class="scroll" role="region" tabindex="0" aria-label="partitions of {tableRegion}">
				<table>
					<thead>
						<tr>
							<th>partition</th><th>replicas ★ leader · ● in sync · ○ behind</th><th
								>epoch</th
							>
							<th>committed</th><th>consumed</th><th>lag</th><th>owner</th>
						</tr>
					</thead>
					<tbody>
						{#each view.partitions as p (p.slot)}
							<tr>
								<th>{p.slot}</th>
								<td>
									{#each p.replicas as r (r.id)}
										<span class="replica {r.state}" title="{r.id}: {r.state}"
											>{r.state === 'leader'
												? '★'
												: r.state === 'sync'
													? '●'
													: '○'}</span
										>
									{/each}
									<span class:bad={!p.leader}>{p.leader ?? 'OFFLINE'}</span>
								</td>
								<td>{p.epoch}</td>
								<td>{p.committed}</td>
								<td>{p.offset}</td>
								<td class:bad={(p.lag ?? 0) > 15}>{p.lag ?? '-'}</td>
								<td>{p.owner ?? '-'}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>

		<section class="events" aria-label="event log">
			<h4>what happened, and why</h4>
			<ol>
				{#each view.events as event, i (`${event.at} ${event.text} ${i}`)}
					<li style:--kind={KIND[event.kind]}>
						<time>{seconds(event.at)}</time>
						{event.text}
					</li>
				{/each}
			</ol>
		</section>
	</div>

	<details class="how">
		<summary>what is being simulated, and why it is built this way</summary>
		<ul>
			<li>
				<b>Event log</b>: partitioned and replicated three ways. A write is acknowledged
				once every
				<b>in-sync replica</b> has it, with at least two; only an in-sync replica may lead, so
				the log gives up availability before it gives up data. Followers are repaired by an epoch-based
				consistency check.
			</li>
			<li>
				<b>Delivery</b>: at least once end to end, with <b>idempotency keys</b> at the log and
				the graph, so the effect is exactly once. Offsets are committed after the work, never
				before.
			</li>
			<li>
				<b>Consumers</b>: a group with sticky rebalancing, session timeouts, retry with
				exponential backoff and a <b>dead-letter queue</b> that can be replayed.
			</li>
			<li>
				<b>Two active regions</b>: both take writes through a partition. Graph facts are
				<b>last-writer-wins registers</b> ordered by <b>hybrid logical clocks</b>, so
				replicas converge whatever order events arrive in. The price: of two concurrent
				writes, one is discarded. That is acceptable only because of what is stored: a
				status or a dependency is a reading, and the newest reading replaces the older.
				Alert counts are not, so they are applied once by id. Data where no write may be
				lost (a cart, a balance, a document) needs a merge that keeps both; the city's
				engine has them.
			</li>
			<li>
				<b>Event sourcing</b>: the graphs are views of the log, and can be rebuilt from it
				after corruption.
			</li>
			<li>
				<b>Operations</b>: end-to-end percentiles, a service level objective with its error
				budget burn rate, consumer and replication lag, per-event traces and timed
				incidents.
			</li>
			<li>
				It is a teaching model: the partition-leader and group coordinators are assumed
				reliable, and there are no disk faults, log compaction or retention.
			</li>
		</ul>
	</details>
</figure>

<style>
	.sim-panel .note.overload {
		color: #ffb454;
	}

	.pipeline canvas {
		height: 38rem;
	}
	.switches {
		border-top: 0;
		padding-top: 0;
	}
	.graphs {
		border-top: 1px solid var(--line, #1d2b22);
		padding: 0.6rem 0.75rem;
	}
	.graphs h4 span.bad {
		color: #ff8fb1;
	}
	.graphs p {
		margin: 0.4rem 0 0;
	}
	.graphs p b {
		color: #e6efe9;
	}
	.pair {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
		gap: 1rem;
		margin-top: 0.4rem;
	}
	.slo {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.75rem;
		margin: 0.4rem 0;
	}
	.slo strong {
		display: block;
		color: #4af2a1;
		font-size: 1.5rem;
		line-height: 1.2;
	}
	.slo strong.bad {
		color: #ff5f6d;
	}
	.pipeline .charts {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	.spaced {
		margin-top: 0.9rem;
	}
	h4 button {
		padding: 0 0.4rem;
		font-size: 0.68rem;
	}
	.traced {
		margin: 0.3rem 0;
		color: #e6efe9;
	}
	.waterfall li {
		display: grid;
		grid-template-columns: 11rem minmax(0, 1fr) 3.8rem;
		gap: 0.5rem;
		align-items: center;
	}
	.waterfall li span:last-child {
		color: #e6efe9;
		text-align: right;
	}
	.track {
		position: relative;
		height: 0.55rem;
		background: rgb(255 255 255 / 0.04);
	}
	.track i {
		position: absolute;
		top: 0;
		bottom: 0;
		background: #5ccfe6;
	}
	.log {
		grid-column: 1 / -1;
		border-top: 1px solid var(--line, #1d2b22);
	}
	.scroll {
		overflow-x: auto;
	}
	.replica {
		display: inline-block;
		width: 1rem;
		color: #4af2a1;
	}
	.replica.leader {
		color: #ffb454;
	}
	.replica.behind {
		color: #ff5f6d;
	}
</style>
