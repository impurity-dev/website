<script lang="ts">
	import '../viz/sim.css';
	import { sparkline } from '#lib/sims/viz';
	import { HISTORY, MACHINES, NODES } from './cluster';
	import { APP_COLOURS, COLOURS, draw } from './draw';
	import { nodeAt } from './layout';
	import { INVARIANTS, type Invariant } from './safety';
	import { SCENARIOS } from './scenarios';
	import { cpuUsed, NODE_CPU, readyOf } from './state';
	import type { SimSession } from './session';
	import type { EventKind, NodeId } from './types';

	let { session }: { session: SimSession } = $props();

	/** Longest step in one frame, so a hidden tab does not fast-forward on return. */
	const MAX_FRAME = 100;

	let canvas = $state<HTMLCanvasElement>(null!);
	let selected = $state<NodeId | undefined>(undefined);
	let revision = $state(0);

	$effect(() => session.subscribe((r) => (revision = r)));

	const act = (change: () => void) => {
		change();
		session.changed();
	};

	/** Everything the panels show, read afresh from the simulation. */
	const view = $derived.by(() => {
		void revision;
		const { cluster, scenario, quorum } = session;
		const metrics = cluster.metrics;
		const leader = cluster.leader;
		const status = selected ? cluster.status.get(selected) : undefined;
		const raft = selected ? cluster.raft.get(selected) : undefined;
		const machine = selected ? cluster.truth.machines.get(selected) : undefined;
		const facts: [string, string][] = [];
		let running: { name: string; state: string }[] = [];
		if (selected && status) {
			if (raft) {
				facts.push(
					['role', status.up ? raft.role : 'no power'],
					['term', `${raft.term}`],
					['voted for', raft.votedFor ?? 'nobody'],
					['follows', raft.leader ?? 'unknown'],
					['log / committed', `${raft.lastIndex} / ${raft.commitIndex}`]
				);
				if (raft.role === 'leader') {
					facts.push([
						'followers at',
						raft.peers
							.map((p) => `${p.slice(6)}:${raft.matchIndex.get(p) ?? 0}`)
							.join(' ')
					]);
				}
			} else if (cluster.hosts.has(selected)) {
				const host = cluster.hosts.get(selected)!;
				const held = (['scheduler', 'controllers'] as const).filter(
					(l) => cluster.holder(l) === selected
				);
				facts.push(
					['state', status.up ? 'up' : 'no power'],
					['leases', held.join(', ') || 'standby'],
					['cache at revision', `${host.state.revision} / ${cluster.truth.revision}`],
					[
						'epochs',
						`sched ${cluster.truth.leases.scheduler.epoch}, ctrl ${cluster.truth.leases.controllers.epoch}`
					]
				);
			} else if (machine) {
				const agent = cluster.agents.get(selected)!;
				facts.push(
					['condition', !status.up ? 'no power' : machine.ready ? 'Ready' : 'NotReady'],
					[
						'scheduling',
						machine.draining ? 'draining' : machine.unschedulable ? 'cordoned' : 'open'
					],
					['cpu promised', `${cpuUsed(cluster.truth, selected)} / ${NODE_CPU}`],
					['heard from', `${((cluster.now - machine.beat) / 1000).toFixed(1)}s ago`],
					['agent at revision', `${agent.revision}`]
				);
				running = [...agent.containers.values()].map((c) => ({
					name: c.name,
					state: c.hungAt !== undefined ? 'hung' : c.ready ? 'ready' : c.phase
				}));
			} else {
				facts.push(
					['web traffic', `${cluster.load.web}/s`],
					['answered', `${(metrics.success * 100).toFixed(1)}%`],
					['endpoints at revision', `${cluster.ingress.revision}`]
				);
			}
		}
		return {
			facts,
			running,
			status: status && { ...status },
			machine: machine && { ...machine },
			time: (cluster.now / 1000).toFixed(0),
			headline: !leader
				? `store has no quorum: ${quorum.live}/${quorum.total} up, ${quorum.needed} needed`
				: `${metrics.running}/${metrics.desired} instances ready`,
			healthy: !!leader && cluster.converged && metrics.success > 0.98,
			down: !leader || metrics.success < 0.8,
			apps: [...cluster.truth.apps.values()].map((app) => ({
				...app,
				ready: readyOf(cluster.truth, app.name),
				bad: cluster.broken.has(`${app.name}/${app.version}`)
			})),
			leader: leader?.id,
			term: leader?.term,
			leases: {
				scheduler: cluster.holder('scheduler'),
				controllers: cluster.holder('controllers')
			},
			metrics,
			counters: { ...cluster.counters },
			history: cluster.history.slice(),
			events: cluster.events.slice(-60).reverse(),
			broken: new Map(cluster.safety.broken),
			checks: cluster.safety.checked,
			note: scenario?.note,
			playing: scenario && !scenario.done ? scenario.scenario.id : undefined,
			rate: cluster.load.web,
			loss: Math.round(cluster.loss * 100),
			lag: cluster.lag,
			paused: session.paused,
			speed: session.speed
		};
	});

	const charts = $derived([
		{
			label: 'requests/s (red: failed)',
			series: [
				{ values: view.history.map((h) => h.ok), colour: COLOURS.green },
				{ values: view.history.map((h) => h.failed), colour: COLOURS.red }
			],
			floor: 60
		},
		{
			label: 'instances ready',
			series: [{ values: view.history.map((h) => h.ready), colour: COLOURS.cyan }],
			floor: 12
		},
		{
			label: 'instances pending',
			series: [{ values: view.history.map((h) => h.pending), colour: COLOURS.amber }],
			floor: 6
		}
	]);

	const KIND: Record<EventKind, string> = {
		fault: COLOURS.red,
		election: COLOURS.amber,
		recovery: COLOURS.green,
		schedule: COLOURS.cyan,
		rollout: COLOURS.violet,
		violation: COLOURS.red
	};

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
			if (onScreen) draw(context, session.cluster, width, height, selected);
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

<figure class="sim-panel">
	<div class="bar">
		<span class="title">cluster.sim</span>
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
			'Pick a failure above, or click any node to break it yourself. Every fault is recoverable.'}
	</p>

	<div class="stage">
		<!-- the same actions are on the terminal below: kill, restart, partition, slow -->
		<canvas
			bind:this={canvas}
			onclick={pick}
			aria-label="Live diagram: an ingress, a three replica state store, two control plane hosts and five machines running app instances"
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
				{#if view.running.length}
					<ul class="instances">
						{#each view.running as instance (instance.name)}
							<li>
								<span>{instance.name} <i>{instance.state}</i></span>
								<button
									type="button"
									onclick={() => act(() => session.cluster.hang(instance.name))}
									>hang</button
								>
							</li>
						{/each}
					</ul>
				{/if}
				<div class="faults">
					{#if view.status.up}
						<button
							type="button"
							class="danger"
							onclick={() => act(() => session.cluster.kill(selected!))}>crash</button
						>
					{:else}
						<button
							type="button"
							onclick={() => act(() => session.cluster.restart(selected!))}
							>restart</button
						>
					{/if}
					<button
						type="button"
						aria-pressed={view.status.slow}
						onclick={() =>
							act(() =>
								session.cluster.setSlow(
									selected!,
									!session.cluster.status.get(selected!)!.slow
								)
							)}>slow</button
					>
					<button
						type="button"
						aria-pressed={view.status.cut}
						onclick={() => session.toggleCut(selected!)}>partition off</button
					>
					{#if view.machine}
						<button
							type="button"
							aria-pressed={view.machine.unschedulable && !view.machine.draining}
							onclick={() => session.cordon(selected!, !view.machine!.unschedulable)}
							>{view.machine.unschedulable ? 'uncordon' : 'cordon'}</button
						>
						<button
							type="button"
							disabled={view.machine.draining}
							onclick={() => session.cordon(selected!, true, true)}>drain</button
						>
					{/if}
				</div>
			{:else}
				<p class="hint">Select a node to see its state and inject a fault.</p>
				<button
					type="button"
					class="danger"
					onclick={() => (selected = session.resolve('leader') ?? MACHINES[0])}
					>find the store leader</button
				>
			{/if}
		</div>
	</div>

	<div class="apps" role="group" aria-label="desired state">
		<table>
			<thead>
				<tr><th>app</th><th>ready</th><th>release</th><th>desired state: change it</th></tr>
			</thead>
			<tbody>
				{#each view.apps as app (app.name)}
					<tr>
						<th style:--app={APP_COLOURS[app.name]}>{app.name}</th>
						<td class:bad={app.ready < app.replicas}>{app.ready}/{app.replicas}</td>
						<td class:bad={app.bad}>{app.version}{app.bad ? ' (crashes)' : ''}</td>
						<td class="ops">
							<button
								type="button"
								aria-label="scale {app.name} down"
								onclick={() => session.scale(app.name, app.replicas - 1)}>−</button
							>
							<button
								type="button"
								aria-label="scale {app.name} up"
								onclick={() => session.scale(app.name, app.replicas + 1)}>+</button
							>
							<button type="button" onclick={() => session.release(app.name)}
								>deploy next</button
							>
							<button
								type="button"
								class="danger"
								onclick={() => session.release(app.name, true)}
								>deploy broken</button
							>
							<button
								type="button"
								disabled={!app.previous}
								onclick={() => session.rollback(app.name)}>roll back</button
							>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	<div class="controls">
		<label>
			web traffic <b>{view.rate}/s</b>
			<input
				type="range"
				min="0"
				max="140"
				value={view.rate}
				oninput={(e) => act(() => (session.cluster.load.web = +e.currentTarget.value))}
			/>
		</label>
		<label>
			packet loss <b>{view.loss}%</b>
			<input
				type="range"
				min="0"
				max="40"
				value={view.loss}
				oninput={(e) => act(() => (session.cluster.loss = +e.currentTarget.value / 100))}
			/>
		</label>
		<label>
			network delay <b>{view.lag.toFixed(1)}×</b>
			<input
				type="range"
				min="1"
				max="5"
				step="0.5"
				value={view.lag}
				oninput={(e) => act(() => (session.cluster.lag = +e.currentTarget.value))}
			/>
		</label>
	</div>

	<div class="readout">
		<section aria-label="metrics">
			<div class="numbers">
				<span>store <b class:bad={!view.leader}>{view.leader ?? 'no leader'}</b></span>
				<span>term <b>{view.term ?? '-'}</b></span>
				<span>scheduler <b>{view.leases.scheduler ?? 'nobody'}</b></span>
				<span>controllers <b>{view.leases.controllers ?? 'nobody'}</b></span>
				<span>answered <b>{view.metrics.throughput.toFixed(0)}/s</b></span>
				<span
					>success <b class:bad={view.metrics.success < 0.95}
						>{(view.metrics.success * 100).toFixed(1)}%</b
					></span
				>
				<span>commits <b>{view.counters.committed}</b></span>
				<span
					>stale writes refused <b>{view.counters.fenced + view.counters.conflicts}</b
					></span
				>
				<span>restarts <b>{view.counters.restarts}</b></span>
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
			<h4>safety, checked live <span>{view.checks} checks</span></h4>
			<ul>
				{#each Object.entries(INVARIANTS) as [key, text] (key)}
					{@const broken = view.broken.get(key as Invariant)}
					<li class:bad={broken}>
						<b>{broken ? 'BROKEN' : 'holds'}</b>
						{text}{broken ? `: ${broken}` : ''}
					</li>
				{/each}
			</ul>
		</section>

		<section class="events" aria-label="event log">
			<h4>what happened, and why</h4>
			<ol>
				{#each view.events as event, i (`${event.at} ${event.text} ${i}`)}
					<li style:--kind={KIND[event.kind]}>
						<time>{(event.at / 1000).toFixed(1)}s</time>
						{event.text}
					</li>
				{/each}
			</ol>
		</section>
	</div>

	<details class="how">
		<summary>what is being simulated</summary>
		<ul>
			<li>
				<b>State store</b>: Raft with randomized elections, log consistency checks,
				current-term commitment, <b>pre-vote</b> and <b>check-quorum</b>. Term, vote and log
				survive power loss.
			</li>
			<li>
				<b>Control plane</b>: desired state is a replicated state machine. Controllers and
				the scheduler are <b>level-triggered reconciliation loops</b> on their own cached
				view.
				<b>Leases</b> pick who acts, epochs <b>fence</b> the rest, and every write carries its
				preconditions.
			</li>
			<li>
				<b>Scheduling and healing</b>: capacity filtering and spread scoring, heartbeats,
				eviction that holds off during mass outages, health checks and crash-loop backoff.
			</li>
			<li>
				<b>Change</b>: rolling updates with surge limits, rollback, disruption budgets,
				cordon and drain, and load-based autoscaling with a scale-down delay.
			</li>
			<li>
				<b>Data plane</b>: agents keep running what they were last told if cut off, and the
				ingress keeps its last endpoints, so apps outlive the control plane.
			</li>
			<li>
				It is a teaching model: no disk or clock faults, membership changes or log
				snapshots, and the ingress and API layer are far simpler than a real one.
			</li>
		</ul>
	</details>
</figure>
