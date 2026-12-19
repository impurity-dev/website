<script lang="ts">
    import type { EventKind } from '#lib/sims/system';
    import { getWindow } from '#lib/core/window-context';
    import type { Settings } from '#lib/core/settings';
    import './sim.css';
    import { INVARIANTS, SCENARIOS, type Invariant } from '#lib/sims/system';
    import { MACHINES } from '#lib/sims/topology';
    import { sparkline } from './chart';
    import { APP_COLOURS, COLOURS, drawPlatform, PLATFORM_TRAFFIC } from './draw';
    import { describeMachine, runningOn } from './facts';
    import { nodeAt, PLATFORM } from './layout';
    import type { LabSession } from './session';

    let { session, settings }: { session: LabSession; settings: Settings } = $props();
    const windowService = getWindow();

    /** Longest step in one frame, so a hidden tab does not fast-forward on return. */
    const MAX_FRAME = 100;
    const HISTORY = 120;

    let canvas = $state<HTMLCanvasElement>(null!);
    let selected = $state<string | undefined>(undefined);
    let revision = $state(0);

    $effect(() => session.subscribe((r) => (revision = r)));

    const act = (change: () => void) => {
        change();
        session.changed();
    };

    const chips = [...PLATFORM.places.names()];
    const workerIds = new Set(MACHINES.filter((m) => m.service === 'consumers' || m.service === 'batch').map((m) => m.id));

    /** Everything the panels show, read afresh from the city. */
    const view = $derived.by(() => {
        void revision;
        const { city, scenario } = session;
        const fleet = city.fleet;
        const leader = city.controlLeader();
        const net = city.world.network;
        const status = selected ? net.status.get(selected) : undefined;
        const node = selected ? city.controlView()?.orchestrator.nodes.get(selected) : undefined;
        const { success } = city.serving.recent;
        const live = city.of('control').filter(city.world.isUp).length;
        const history = city.serving.history.slice();
        return {
            facts: selected ? describeMachine(city, selected) : [],
            running: selected ? runningOn(city, selected) : [],
            status: status && { ...status },
            cut: selected ? net.cutOff.includes(selected) : false,
            node: node && { ...node },
            time: (city.now / 1000).toFixed(0),
            headline: !leader
                ? `the control plane has no quorum: ${live}/3 up, 2 needed`
                : `${fleet?.readyCount ?? 0}/${[...(fleet?.apps.values() ?? [])].reduce((n, a) => n + a.replicas, 0)} instances ready`,
            healthy: !!leader && !!fleet?.converged && success > 0.98,
            down: !leader || success < 0.8,
            apps: [...(fleet?.apps.values() ?? [])].map((app) => ({
                ...app,
                ready: fleet!.readyOf(app.name),
                bad: city.env.broken.has(`${app.name}/${app.version}`)
            })),
            leader: leader?.self,
            term: leader?.group.node.term,
            served: city.serving.recent.ok / 10,
            success,
            restarts: city.env.metrics.restarts,
            history,
            events: city.world.events.slice(-60).reverse(),
            broken: new Map(city.env.safety.broken),
            checks: city.env.safety.checked,
            note: scenario?.note,
            playing: session.playing?.id,
            rate: city.env.load.get('web'),
            loss: Math.round(net.loss * 100),
            lag: net.stretch,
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

    const KIND: Partial<Record<EventKind, string>> = {
        fault: COLOURS.red,
        election: COLOURS.amber,
        failover: COLOURS.amber,
        recovery: COLOURS.green,
        schedule: COLOURS.cyan,
        rollout: COLOURS.violet,
        data: COLOURS.cyan,
        request: COLOURS.dim,
        shed: COLOURS.amber,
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
        if (settings.reducedMotion) session.paused = true;

        const tick = (now: number) => {
            const dt = last === undefined ? 0 : Math.min(MAX_FRAME, now - last);
            last = now;
            // time passes whether or not you are looking: the terminal may be driving it
            session.frame(dt);
            if (onScreen) drawPlatform(context, session, width, height, selected);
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
        // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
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
        selected = nodeAt(PLATFORM, event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height);
    };

    /** Move a machine across the cut, or back. */
    const toggleCut = (id: string) => {
        const net = session.city.world.network;
        const now = net.cutOff;
        net.island(now.includes(id) ? now.filter((x) => x !== id) : [...now, id]);
    };
</script>

<figure class="sim-panel">
    <div class="bar">
        <span class="title">platform.sim</span>
        <span class="headline" class:ok={view.healthy} class:bad={view.down} role="status">
            {view.headline}
        </span>
        <span class="transport">
            <button type="button" onclick={() => act(() => (session.paused = !session.paused))}>
                {view.paused ? '▶ play' : '❚❚ pause'}
            </button>
            <button type="button" disabled={!view.paused} onclick={() => act(() => session.advance(100))} title="advance 100 simulated milliseconds"> step </button>
            {#each [0.25, 1, 3] as speed (speed)}
                <button type="button" aria-pressed={view.speed === speed} onclick={() => act(() => (session.speed = speed))}>
                    {speed}×
                </button>
            {/each}
            <span class="clock">t={view.time}s</span>
        </span>
    </div>

    <div class="scenarios" role="group" aria-label="failure scenarios">
        <span>inject:</span>
        {#each SCENARIOS.filter((s) => s.lab === 'platform') as scenario (scenario.id)}
            <button type="button" title={scenario.summary} aria-pressed={view.playing === scenario.id} onclick={() => session.play(scenario.id)}>
                {scenario.title}
            </button>
        {/each}
        <button type="button" class="repair" onclick={session.repair}>repair all</button>
        <button type="button" onclick={session.reset}>reset</button>
    </div>
    <p class="note" role="status">
        {view.note ?? 'Pick a failure above, or click any machine to break it yourself. Every fault is recoverable.'}
    </p>

    <div class="stage">
        <!-- the same actions are on the terminal below: kill, restart, partition, slow -->
        <canvas bind:this={canvas} onclick={pick} aria-label="Live diagram: three edge machines, a three machine control plane and six workers running app instances"></canvas>

        <div class="inspector">
            <div class="chips" role="group" aria-label="choose a machine">
                {#each chips as id (id)}
                    <button type="button" aria-pressed={selected === id} onclick={() => (selected = id)}>
                        {id}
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
                {#if view.running.length}
                    <ul class="instances">
                        {#each view.running as instance (instance.name)}
                            <li>
                                <span>{instance.name} <i>{instance.state}</i></span>
                                <button type="button" onclick={() => act(() => session.city.hang(instance.name))}> hang </button>
                            </li>
                        {/each}
                    </ul>
                {/if}
                <div class="faults">
                    {#if view.status.up}
                        <button type="button" class="danger" onclick={() => act(() => session.city.world.kill(selected!))}> crash </button>
                    {:else}
                        <button type="button" onclick={() => act(() => session.city.world.restart(selected!))}> restart </button>
                    {/if}
                    <button type="button" aria-pressed={view.status.slow} onclick={() => act(() => session.city.world.slow(selected!, !view.status!.slow))}> slow </button>
                    <button type="button" aria-pressed={view.cut} onclick={() => act(() => toggleCut(selected!))}> cut off </button>
                    {#if workerIds.has(selected) && view.node}
                        <button
                            type="button"
                            aria-pressed={view.node.cordoned && !view.node.draining}
                            onclick={() => act(() => void session.city.cordon(selected!, !view.node!.cordoned))}
                        >
                            {view.node.cordoned ? 'uncordon' : 'cordon'}
                        </button>
                        <button type="button" disabled={view.node.draining} onclick={() => act(() => void session.city.drain(selected!))}> drain </button>
                    {/if}
                </div>
            {:else}
                <p class="hint">Select a machine to see its state and inject a fault.</p>
                <button type="button" class="danger" onclick={() => (selected = session.resolve('leader') ?? chips[0])}> find the control leader </button>
            {/if}
        </div>
    </div>
    <div class="legend" aria-label="legend">
        {#each PLATFORM_TRAFFIC as t (t.label)}
            <span><i style:--swatch={t.colour}></i>{t.label}</span>
        {/each}
        {#each Object.entries(APP_COLOURS) as [app, colour] (app)}
            <span><i style:--swatch={colour}></i>{app} instance</span>
        {/each}
        <span class="aside">solid: ready · outline: starting · red: crash loop</span>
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
                            <button type="button" aria-label="scale {app.name} down" onclick={() => session.scale(app.name, app.replicas - 1)}> − </button>
                            <button type="button" aria-label="scale {app.name} up" onclick={() => session.scale(app.name, app.replicas + 1)}> + </button>
                            <button type="button" onclick={() => session.release(app.name)}> deploy next </button>
                            <button type="button" class="danger" onclick={() => session.release(app.name, true)}> deploy broken </button>
                            <button type="button" disabled={!app.previous} onclick={() => session.rollback(app.name)}> roll back </button>
                        </td>
                    </tr>
                {/each}
            </tbody>
        </table>
    </div>

    <div class="controls">
        <label>
            web traffic <b>{view.rate}/s</b>
            <input type="range" min="0" max="140" value={view.rate} oninput={(e) => act(() => session.city.env.load.set('web', +e.currentTarget.value))} />
        </label>
        <label>
            packet loss <b>{view.loss}%</b>
            <input type="range" min="0" max="40" value={view.loss} oninput={(e) => act(() => (session.city.world.network.loss = +e.currentTarget.value / 100))} />
        </label>
        <label>
            network delay <b>{view.lag.toFixed(1)}×</b>
            <input type="range" min="1" max="5" step="0.5" value={view.lag} oninput={(e) => act(() => (session.city.world.network.stretch = +e.currentTarget.value))} />
        </label>
    </div>

    <div class="readout">
        <section aria-label="metrics">
            <div class="numbers">
                <span>control leader <b class:bad={!view.leader}>{view.leader ?? 'none'}</b></span>
                <span>term <b>{view.term ?? '-'}</b></span>
                <span>answered <b>{view.served.toFixed(0)}/s</b></span>
                <span>
                    success <b class:bad={view.success < 0.95}>
                        {(view.success * 100).toFixed(1)}%
                    </b>
                </span>
                <span>restarts <b>{view.restarts}</b></span>
            </div>
            <div class="charts">
                {#each charts as chart (chart.label)}
                    {@const top = Math.max(chart.floor, ...chart.series.flatMap((s) => s.values))}
                    <div>
                        <span>{chart.label}</span>
                        <svg viewBox="0 0 100 29" preserveAspectRatio="none" aria-hidden="true">
                            {#each chart.series as series, i (i)}
                                <path d={sparkline(series.values, top, HISTORY)} stroke={series.colour} />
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
            <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
            <ol tabindex="0" aria-label="events, newest first">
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
                <b>Control plane</b>: three machines, one in each zone, agreeing on a log (<b> Raft </b>: randomized elections, current-term commitment, pre-vote and check-quorum).
                What is wanted (each app's version and replicas) and where each instance is placed are entries in that log, so a new leader carries on from what was committed.
            </li>
            <li>
                <b>The loops</b> are <b>level-triggered</b>: the leader compares what is wanted with what is, asks for the next small step, and asks again if it did not land. Only
                the leader acts, and a leader that has lost its majority cannot commit a thing: its term is its fence.
            </li>
            <li>
                <b>Scheduling and healing</b>: capacity filtering and spread scoring, heartbeats, eviction that holds off during mass outages, health checks and crash-loop backoff.
            </li>
            <li>
                <b>Change</b>: rolling updates with a surge limit, rollback, disruption budgets, cordon and drain, and load-based autoscaling with a scale-down delay.
            </li>
            <li>
                <b>Data plane</b>: agents keep running what they were last told if cut off, and the edge keeps its last endpoints, so apps outlive the control plane. These apps
                share the workers with the city's own consumers and batch jobs.
            </li>
            <li>
                It is a teaching model: no disk or clock faults, membership changes or log snapshots, and user traffic is counted rather than sent through the machines of the
                request path.
            </li>
        </ul>
    </details>
</figure>

<style>
    .sim-panel .instances {
        margin-top: 0.4rem;
    }
</style>
