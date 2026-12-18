<script lang="ts">
	import { getWindow } from '#lib/core/window-context';
	import type { Settings } from '#lib/core/settings';
	import './sim.css';
	import { INVARIANTS, SCENARIOS, Vitals, type Invariant } from '#lib/sims/system';
	import { LINKS, MACHINES, SERVICES } from '#lib/sims/topology';
	import { COLOURS, drawPipeline, PIPELINE_TRAFFIC } from './draw';
	import {
		blastRadius,
		describeMachine,
		flowOf,
		healthOf,
		latestJourney,
		OBJECTIVE,
		slowestJourney,
		stagesOf
	} from './facts';
	import GraphView from './GraphView.svelte';
	import { nodeAt, PIPELINE } from './layout';
	import { sparkline } from './chart';
	import type { LabSession } from './session';

	let { session, settings }: { session: LabSession; settings: Settings } = $props();
	const windowService = getWindow();

	/** Longest step in one frame, so a hidden tab does not fast-forward on return. */
	const MAX_FRAME = 100;
	const HISTORY = 400;

	let canvas = $state<HTMLCanvasElement>(null!);
	let selected = $state<string | undefined>(undefined);
	let entity = $state('ledger');
	let traced = $state<'latest' | 'slowest'>('slowest');
	let revision = $state(0);

	$effect(() => session.subscribe((r) => (revision = r)));

	const act = (change: () => void) => {
		change();
		session.changed();
	};

	const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
	const millis = (ms: number) =>
		ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${Math.round(ms)}ms`;

	const MACHINE_KINDS = [
		'ledger',
		'log',
		'consumers',
		'graph',
		'search',
		'batch',
		'relay',
		'mirror'
	];
	const chips = MACHINES.filter((m) => MACHINE_KINDS.includes(m.service));

	/** Everything the panels show, read afresh from the city. */
	const view = $derived.by(() => {
		void revision;
		const { city, scenario } = session;
		const flow = flowOf(city);
		const symptoms = session.symptoms;
		const history = city.history.slice(-HISTORY / 3);
		const journey = traced === 'latest' ? latestJourney(city) : slowestJourney(city);
		const stages = journey ? stagesOf(journey) : [];
		const open = session.incidents.at(-1);
		const graphs = city.of('graph').filter(city.world.isUp);
		const lag = graphs.length ? Math.max(...graphs.map(city.lag)) : 0;
		const mirrors = city.of('mirror').filter(city.world.isUp);
		const mirrorLag = mirrors.length ? Math.max(...mirrors.map(city.lag)) : 0;
		const net = city.world.network;
		const status = selected ? net.status.get(selected) : undefined;
		return {
			time: (city.now / 1000).toFixed(0),
			headline: symptoms.length ? symptoms.join(' · ') : 'healthy: all objectives met',
			healthy: !symptoms.length,
			down: flow.sli < 0.8,
			note: scenario?.note,
			playing: session.playing?.id,
			status: status && { ...status },
			facts: selected ? describeMachine(city, selected) : [],
			statuses: Object.fromEntries(SERVICES.map((s) => [s.id, healthOf(city, s.id)])),
			reached: new Set(blastRadius(entity, LINKS)),
			journey: journey && { ...journey },
			stages,
			span: Math.max(1, ...stages.map((s) => s.to)),
			flow,
			lag,
			mirrorLag,
			dead: city.deadLetters,
			doubled: graphs.reduce((n, id) => n + (city.derived(id)?.doubled ?? 0), 0),
			partitions: new Vitals({ city }).partitions(),
			incidents: session.incidents
				.slice(-4)
				.reverse()
				.map((i) => ({ ...i })),
			openFor: open && open.end === undefined ? city.now - open.start : undefined,
			history,
			events: city.world.events.slice(-60).reverse(),
			broken: new Map(city.env.safety.broken),
			checks: city.env.safety.checked,
			rate: city.workload.rate,
			loss: Math.round(net.loss * 100),
			duplication: Math.round(net.duplication * 100),
			delay: net.delay,
			wideDelay: net.wideDelay,
			poison: Math.round(city.workload.poison * 100),
			split: net.bridgeCut,
			safeguards: { ...city.env.safeguards },
			metrics: city.env.metrics,
			paused: session.paused,
			speed: session.speed
		};
	});

	const charts = $derived([
		{
			label: 'requests/s answered · failed',
			series: [
				{
					values: view.history.map((h, i, all) => (i ? h.served - all[i - 1].served : 0)),
					colour: COLOURS.green
				},
				{
					values: view.history.map((h, i, all) => (i ? h.failed - all[i - 1].failed : 0)),
					colour: COLOURS.red
				}
			],
			floor: 30
		},
		{
			label: 'p99 request latency (line: 1s alert)',
			series: [
				{ values: view.history.map(() => 1000), colour: '#4d6b5a' },
				{ values: view.history.map((h) => h.p99), colour: COLOURS.amber }
			],
			floor: 1500
		},
		{
			label: 'graph store behind the log, records',
			series: [{ values: view.history.map((h) => h.lag), colour: COLOURS.violet }],
			floor: 30
		},
		{
			label: 'other region behind, records',
			series: [{ values: view.history.map((h) => h.mirrorLag), colour: COLOURS.lime }],
			floor: 30
		}
	]);

	const KIND: Record<string, string> = {
		fault: COLOURS.red,
		election: COLOURS.amber,
		failover: COLOURS.amber,
		recovery: COLOURS.green,
		data: COLOURS.cyan,
		request: COLOURS.dim,
		shed: COLOURS.amber,
		schedule: COLOURS.cyan,
		rollout: COLOURS.violet,
		violation: COLOURS.red
	};

	const dials = $derived([
		{
			label: 'requests/s (normal 20)',
			shown: `${view.rate}`,
			value: view.rate,
			max: 100,
			step: 5,
			set: (v: number) => (session.city.workload.rate = v)
		},
		{
			label: 'packet loss',
			shown: `${view.loss}%`,
			value: view.loss,
			max: 40,
			step: 1,
			set: (v: number) => (session.city.world.network.loss = v / 100)
		},
		{
			label: 'duplicates',
			shown: `${view.duplication}%`,
			value: view.duplication,
			max: 50,
			step: 1,
			set: (v: number) => (session.city.world.network.duplication = v / 100)
		},
		{
			label: 'added latency',
			shown: `${view.delay}ms`,
			value: view.delay,
			max: 800,
			step: 50,
			set: (v: number) => (session.city.world.network.delay = v)
		},
		{
			label: 'bridge latency',
			shown: `+${view.wideDelay}ms`,
			value: view.wideDelay,
			max: 1500,
			step: 100,
			set: (v: number) => (session.city.world.network.wideDelay = v)
		},
		{
			label: 'poison messages',
			shown: `${view.poison}%`,
			value: view.poison,
			max: 20,
			step: 1,
			set: (v: number) => {
				if (v) session.city.env.fixed = false;
				session.city.workload.poison = v / 100;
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
		if (settings.reducedMotion) session.paused = true;

		const tick = (now: number) => {
			const dt = last === undefined ? 0 : Math.min(MAX_FRAME, now - last);
			last = now;
			// time passes whether or not you are looking: the terminal may be driving it
			session.frame(dt);
			if (onScreen) drawPipeline(context, session, width, height, selected);
			frame = requestAnimationFrame(tick);
		};

		const sized = new ResizeObserver(() => {
			const ratio = Math.min(2, windowService.pixelRatio);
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
			PIPELINE,
			event.clientX - rect.left,
			event.clientY - rect.top,
			rect.width,
			rect.height
		);
	};

	const pumps = $derived(
		selected && view.status
			? MACHINES.find((m) => m.id === selected)?.service === 'consumers'
			: false
	);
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
				title="advance 100 simulated milliseconds"
			>
				step
			</button>
			{#each [0.25, 1, 3] as speed (speed)}
				<button
					type="button"
					aria-pressed={view.speed === speed}
					onclick={() => act(() => (session.speed = speed))}
				>
					{speed}×
				</button>
			{/each}
			<span class="clock">t={view.time}s</span>
		</span>
	</div>

	<div class="scenarios" role="group" aria-label="failure scenarios">
		<span>inject:</span>
		{#each SCENARIOS.filter((s) => s.lab === 'pipeline') as scenario (scenario.id)}
			<button
				type="button"
				title={scenario.summary}
				aria-pressed={view.playing === scenario.id}
				onclick={() => session.play(scenario.id)}
			>
				{scenario.title}
			</button>
		{/each}
		<button type="button" class="repair" onclick={session.repair}>repair all</button>
		<button type="button" onclick={session.reset}>reset</button>
	</div>
	<p class="note" role="status">
		{view.note ??
			'Clients write to a sharded ledger; each write goes by an outbox into a replicated log, and from there into the graph and search stores and across the bridge to the other region. Pick a failure, or click any machine to break it yourself.'}
	</p>

	<div class="stage">
		<!-- the same actions are on the terminal below: kill, restart, partition, slow -->
		<canvas
			bind:this={canvas}
			onclick={pick}
			aria-label="Live diagram: a three shard ledger, a three machine event log, consumers, graph and search stores, and a copy across the bridge in the west region"
		></canvas>

		<div class="inspector">
			<div class="chips" role="group" aria-label="choose a machine">
				{#each chips as machine (machine.id)}
					<button
						type="button"
						aria-pressed={selected === machine.id}
						onclick={() => (selected = machine.id)}
					>
						{machine.id}
					</button>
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
				<div class="faults">
					{#if view.status.up}
						<button
							type="button"
							class="danger"
							onclick={() => act(() => session.city.world.kill(selected!))}
						>
							crash
						</button>
					{:else}
						<button
							type="button"
							onclick={() => act(() => session.city.world.restart(selected!))}
						>
							restart
						</button>
					{/if}
					{#if pumps && view.status.up}
						<button
							type="button"
							onclick={() =>
								act(() => {
									session.city.world.kill(selected!);
									session.city.world.restart(selected!);
								})}
						>
							bounce
						</button>
					{/if}
					<button
						type="button"
						aria-pressed={view.status.slow}
						onclick={() =>
							act(() => session.city.world.slow(selected!, !view.status!.slow))}
					>
						slow
					</button>
				</div>
			{:else}
				<p class="hint">
					Select a machine to see its state and inject a fault. Each shard of the ledger
					is three machines, one in each zone (a, b, c) of the east region; a ★ marks a
					leader.
				</p>
			{/if}
		</div>
	</div>
	<div class="legend" aria-label="legend">
		{#each PIPELINE_TRAFFIC as t (t.label)}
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
			aria-pressed={view.split}
			onclick={() => act(() => void session.city.splitRegions(!view.split))}
		>
			cut the bridge
		</button>
		{#each ['idempotency', 'ordering'] as const as guard (guard)}
			<button
				type="button"
				class:danger={!view.safeguards[guard]}
				aria-pressed={!view.safeguards[guard]}
				onclick={() =>
					act(() => (session.city.env.safeguards[guard] = !view.safeguards[guard]))}
			>
				{guard}: {view.safeguards[guard] ? 'on' : 'OFF'}
			</button>
		{/each}
		<button
			type="button"
			disabled={!view.dead}
			onclick={() => act(() => void session.city.replay())}
		>
			fix + replay dead letters ({view.dead})
		</button>
		<button type="button" onclick={() => act(() => void session.city.rebuild())}>
			rebuild stores from log
		</button>
	</div>

	<section class="graphs" aria-label="the city's services and what depends on what">
		<h4>
			what depends on what
			<span class:bad={view.lag > 40}>
				{view.lag
					? `the graph store is ${view.lag} records behind the log`
					: 'the graph store has read the whole log'}
			</span>
		</h4>
		<GraphView
			statuses={view.statuses}
			reached={view.reached}
			selected={entity}
			onselect={(e) => (entity = e)}
		/>
		<p>
			Fill shows health. Click any service for its blast radius (violet): if <b>{entity}</b>
			fails, {[...view.reached].join(', ') || 'nothing else'} would feel it.
		</p>
	</section>

	<div class="readout">
		<section aria-label="service level">
			<h4>observability <span>last 10s</span></h4>
			<div class="slo">
				<div>
					<strong class:bad={view.flow.sli < OBJECTIVE.target}>
						{(view.flow.sli * 100).toFixed(1)}%
					</strong>
					<span>visible within 1.5s · objective 99%</span>
				</div>
				<div>
					<strong class:bad={view.flow.burn > 1}>{view.flow.burn.toFixed(1)}×</strong>
					<span>error budget burn rate</span>
				</div>
			</div>
			<table>
				<thead>
					<tr><th>write to visible</th><th>p50</th><th>p95</th><th>p99</th></tr>
				</thead>
				<tbody>
					<tr>
						<th>graph, east</th>
						<td>{millis(view.flow.local.p50)}</td>
						<td>{millis(view.flow.local.p95)}</td>
						<td class:bad={view.flow.local.p99 > OBJECTIVE.ms}>
							{millis(view.flow.local.p99)}
						</td>
					</tr>
					<tr>
						<th>copy, west</th>
						<td>{millis(view.flow.remote.p50)}</td>
						<td>{millis(view.flow.remote.p95)}</td>
						<td>{millis(view.flow.remote.p99)}</td>
					</tr>
				</tbody>
			</table>
			<div class="numbers">
				<span>writes in <b>{view.flow.produced.toFixed(0)}/s</b></span>
				<span>applied <b>{view.flow.applied.toFixed(0)}/s</b></span>
				<span>in outboxes <b class:bad={view.flow.outbox > 40}>{view.flow.outbox}</b></span>
				<span>graph behind <b>{view.lag}</b></span>
				<span>other region behind <b>{view.mirrorLag}</b></span>
				<span>retries <b>{view.metrics.retries}</b></span>
				<span>writes refused as repeats <b>{view.metrics.dedupedWrites}</b></span>
				<span>log repeats dropped <b>{view.metrics.duplicatesAtLog}</b></span>
				<span>took effect twice <b class:bad={view.doubled}>{view.doubled}</b></span>
				<span>dead-lettered <b>{view.metrics.deadLettered}</b></span>
			</div>
			<div class="charts">
				{#each charts as chart (chart.label)}
					{@const top = Math.max(chart.floor, ...chart.series.flatMap((s) => s.values))}
					<div>
						<span>{chart.label}</span>
						<svg viewBox="0 0 100 29" preserveAspectRatio="none" aria-hidden="true">
							{#each chart.series as series, i (i)}
								<path
									d={sparkline(series.values, top, HISTORY / 3)}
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
				<span>
					{view.openFor === undefined ? 'none open' : `open ${seconds(view.openFor)}`}
				</span>
			</h4>
			<ul>
				{#each view.incidents as incident (incident.start)}
					<li class:bad={incident.end === undefined}>
						<b>
							{incident.end === undefined
								? 'OPEN'
								: seconds(incident.end - incident.start)}
						</b>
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
							onclick={() => (traced = which)}
						>
							{which}
						</button>
					{/each}
				</span>
			</h4>
			{#if view.journey}
				<p class="traced">{view.journey.id} · {view.journey.key}</p>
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
				<p class="traced">Waiting for a write to reach both regions.</p>
			{/if}
		</section>

		<section class="log" aria-label="partitions">
			<h4>the event log's partitions</h4>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div class="scroll" role="region" tabindex="0" aria-label="partitions of the event log">
				<table>
					<thead>
						<tr><th>partition</th><th>slowest store is behind by</th><th>state</th></tr>
					</thead>
					<tbody>
						{#each view.partitions as p, i (i)}
							<tr>
								<th>{i}</th>
								<td class:bad={p.stuck}>{p.depth}</td>
								<td class:bad={p.stuck}>{p.stuck ? 'stuck' : 'flowing'}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>

		<section class="events" aria-label="event log">
			<h4>what happened, and why</h4>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<ol tabindex="0" aria-label="events, newest first">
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
				<b>Ledger</b>: three shards, each a leader and two followers in three zones. A write
				is acknowledged once a majority has it, and lands in the shard's <b>outbox</b> in the
				same step, so what happened and the message saying so never disagree.
			</li>
			<li>
				<b>Event log</b>: one replicated log of three machines, read by partition and
				offset. Offered twice, a write is kept once: its id is the key.
			</li>
			<li>
				<b>Delivery</b>: at least once end to end. A pump holds a <b>lease</b> for each partition
				and hands its records to each store; a store takes only the next offset and refuses a
				lease epoch that has passed, so the effect is exactly once. A store that lost its place
				says where to start again.
			</li>
			<li>
				<b>Poison</b>: a record the consumers cannot parse is retried with backoff, then set
				aside as a dead letter, so one bad record cannot stall its partition. Once fixed,
				the stores read the log again.
			</li>
			<li>
				<b>Two regions</b>: the west holds a copy fed over the bridge. Statuses are
				<b>last-writer-wins registers</b> ordered by hybrid logical clock, so copies converge
				whatever order records arrive in. The price: of two concurrent writes, one is discarded,
				acceptable only because a status is a reading and the newest reading replaces the older.
				Carts, counts and documents use merges that keep every write.
			</li>
			<li>
				<b>Event sourcing</b>: every store is a view of the log, and can be rebuilt from it
				after damage.
			</li>
			<li>
				It is a teaching model: the log is one consensus group rather than a leader for each
				partition, and there are no disk faults, log compaction or retention.
			</li>
		</ul>
	</details>
</figure>

<style>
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
</style>
