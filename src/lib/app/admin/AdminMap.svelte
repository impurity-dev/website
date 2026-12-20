<!--
  The admin map: a tree that grows left to right and reads top to bottom. A state is a row; the
  chevron (▸ 7) opens it, and the states it holds branch out to its right; the label goes to the
  state. Two views: the visit in the order it is played (journey), and every state machine the app
  runs (machines). The state of every running machine is lit. Only drawn with `ADMIN=true`.
-->
<script lang="ts">
    import { ALL, LINKS, type Destination } from './destinations';
    import { buildGraph, holders, type Mount } from './graph';
    import { journeyGraph } from './journey';
    import { force, holdsLive, litPaths, readLive } from './admin-live';
    import { tree } from './tree';

    type Props = {
        /** Every machine of the visit and where it is mounted (`Game.machines`). */
        machines: Mount[];
        /** The path of the state the visit is in. */
        current: string | undefined;
        onjump: (to: Destination) => void;
        onclose: () => void;
    };
    let { machines, current, onjump, onclose }: Props = $props();

    /** The visit in order, or the machines the app runs. */
    let mode = $state<'journey' | 'machines'>('journey');
    const graph = $derived(mode === 'journey' ? journeyGraph() : buildGraph(machines, ALL, LINKS));
    const info = $derived(new Map(graph.nodes.map((n) => [n.id, n])));

    /** Open at first: what holds where you are. */
    // svelte-ignore state_referenced_locally
    let open = $state.raw<ReadonlySet<string>>(new Set(current ? holders(graph, current) : []));
    const toggle = (id: string) => {
        open = open.has(id) ? new Set([...open].filter((x) => x !== id)) : new Set([...open, id]);
    };
    const reveal = () => (open = new Set(current ? holders(graph, current) : []));

    const flow = $derived(tree(graph, open));

    /** Where every machine is now, read a few times a second. */
    let beat = $state(0);
    $effect(() => {
        const timer = setInterval(() => beat++, 300);
        return () => clearInterval(timer);
    });
    const rows = $derived(beat >= 0 ? readLive(machines) : []);
    const lit = $derived(litPaths(rows));
    /** The live list stays up; it can be folded away. */
    let listing = $state(true);
    /** What the last click did, when it could not just go there. */
    let note = $state('');

    const at = $derived(ALL.findIndex((d) => d.id === current));
    const back = $derived(at > 0 ? ALL[at - 1] : undefined);
    const next = $derived(ALL[at + 1]);

    /** Where you are, or the closed state that holds it. */
    const here = $derived(current && [current, ...holders(graph, current).reverse()].find((id) => flow.rows.has(id)));

    let hot = $state<string | undefined>();
    const lighted = $derived(flow.arrows.filter((a) => hot && (a.from === hot || a.to === hot)));
    const joined = $derived(new Set(lighted.flatMap((a) => [a.from, a.to])));
    const label = (id: string) => info.get(id)?.label ?? id;

    /**
     * Stand in the state itself, and close the map to show it: the jump the visit knows if it has one, else put its machine there.
     * A machine that is not running is reached through the nearest place that has a jump.
     */
    const go = (id: string) => {
        note = '';
        const node = info.get(id);
        if (node?.destination) return onjump(node.destination);
        const moved = force(machines, id);
        if (moved === 'moved') return onclose();
        if (moved === 'unknown') return void (note = `${id}: no such state`);
        const way = [id, ...holders(graph, id).reverse()].map((x) => info.get(x)).find((n) => n?.destination);
        if (!way) return void (note = `${id}: its machine is not running`);
        onjump(way.destination!);
        note = `its machine was not running: went to ${way.label} first`;
        setTimeout(() => force(machines, id), 700);
    };

    /** The lines from an open state to the states it holds: out, down a spine, into each. */
    const branch = (from: string, to: string[]) => {
        const a = flow.rows.get(from)!;
        const kids = to.map((id) => flow.rows.get(id)!);
        const spine = a.x + a.w + 14;
        const y0 = a.y + a.h / 2;
        const ys = kids.map((k) => k.y + k.h / 2);
        return `M${a.x + a.w} ${y0}H${spine}M${spine} ${Math.min(y0, ...ys)}V${Math.max(y0, ...ys)}` + kids.map((k, i) => `M${spine} ${ys[i]}H${k.x}`).join('');
    };
    /** An arrow between two states that are not parent and child: out of the right of one into the right of the other. */
    const arc = (from: string, to: string) => {
        const a = flow.rows.get(from)!;
        const b = flow.rows.get(to)!;
        const [x1, y1, x2, y2] = [a.x + a.w, a.y + a.h / 2, b.x + b.w, b.y + b.h / 2];
        const out = Math.max(x1, x2) + 28;
        return `M${x1} ${y1}C${out} ${y1} ${out} ${y2} ${x2 + 2} ${y2}`;
    };

    /** Bring a row into view, and light it for a moment. */
    const reach = (id: string) => {
        const node = document.querySelector<HTMLElement>(`[data-node="${CSS.escape(id)}"]`);
        node?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        hot = id;
        setTimeout(() => (hot = hot === id ? undefined : hot), 1500);
    };

    const show = (node: HTMLElement, on: boolean) => {
        if (on) node.scrollIntoView({ block: 'center', inline: 'nearest' });
    };
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && onclose()} />

<div class="map" role="dialog" aria-modal="true" aria-label="admin map">
    <header>
        <b>STATE MAP</b>
        <span class="modes">
            {#each ['journey', 'machines'] as const as m (m)}
                <button
                    type="button"
                    aria-pressed={mode === m}
                    onclick={() => {
                        mode = m;
                        reveal();
                    }}
                >
                    {m}
                </button>
            {/each}
        </span>
        <button type="button" disabled={!back} onclick={() => back && onjump(back)}>◀ back</button>
        <button type="button" disabled={!next} onclick={() => next && onjump(next)}>next ▶</button>
        <button type="button" disabled={!current} onclick={reveal}>⌖ here</button>
        <button type="button" disabled={!open.size} onclick={() => (open = new Set())}> collapse all </button>
        <button type="button" class="close" onclick={onclose}>close ✕</button>
    </header>
    <p class="how" aria-live="polite">
        {#if lighted.length}
            {#each lighted as a (a.from + a.to)}
                {#if a.to === hot}
                    <span class="from"><b>from {label(a.from)}</b> (dashed) {a.how ?? ''}</span>
                {:else}
                    <span><b>goes to {label(a.to)}</b> (solid) {a.how ?? ''}</span>
                {/if}
            {/each}
        {:else}
            <span class="now">{current ?? 'nowhere yet'}</span>
        {/if}
    </p>
    {#if note}<p class="note">{note}</p>{/if}
    <section class="livepanel" aria-label="where every machine is">
        <button
            type="button"
            class="livebar"
            aria-expanded={listing}
            title={listing ? 'Fold the live list away' : 'Show where every machine is'}
            onclick={() => (listing = !listing)}
        >
            {listing ? '▾' : '▸'} live · {rows.length} machines running
        </button>
        {#if listing}
            <ul class="roster">
                {#each rows as row, i (i)}
                    <li>
                        <button type="button" onclick={() => go(row.path)}>
                            <b>{row.machine}</b>
                            {row.state}
                        </button>
                    </li>
                {/each}
            </ul>
        {/if}
    </section>
    <div class="parts">
        <div class="canvas" style:width="{flow.width + 40}px" style:height="{flow.height + 8}px">
            <svg class="wires" width={flow.width + 40} height={flow.height + 8}>
                <defs>
                    <marker id="arrow-from" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
                        <path d="M0 0L8 4L0 8z" />
                    </marker>
                    <marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
                        <path d="M0 0L8 4L0 8z" />
                    </marker>
                </defs>
                {#each flow.branches as { from, to } (from)}
                    <path class="branch" d={branch(from, to)} />
                {/each}
                {#each lighted as a (a.from + '>' + a.to)}
                    <!-- into the hovered state: dashed, where it comes from; out of it: solid, where it goes -->
                    {#if a.to === hot}
                        <path class="glow from" d={arc(a.from, a.to)} marker-end="url(#arrow-from)" />
                    {:else}
                        <path class="glow" d={arc(a.from, a.to)} marker-end="url(#arrow)" />
                    {/if}
                {/each}
            </svg>
            {#each flow.captions as c (c.x + ':' + c.y)}
                <span class="caption" style:left="{c.x}px" style:top="{c.y}px">{c.text}</span>
            {/each}
            {#each flow.exits as exit (exit.from + '>' + exit.to)}
                <button
                    type="button"
                    class="exit"
                    style:left="{exit.x}px"
                    style:top="{exit.y + 3}px"
                    style:width="{exit.w}px"
                    title="{label(exit.from)} leaves this group for {label(exit.to)}{exit.how ? `: ${exit.how}` : ''}"
                    onclick={() => reach(exit.to)}
                >
                    → {label(exit.to)}
                </button>
            {/each}
            {#each flow.rows as [id, row] (id)}
                {@const node = info.get(id)!}
                <div class="row" style:left="{row.x}px" style:top="{row.y}px" style:width="{row.w}px" style:height="{row.h}px">
                    {#if row.kids}
                        <button
                            type="button"
                            class="chev"
                            aria-expanded={row.open}
                            title={row.open ? `Close ${node.label}` : `Open ${node.label}: show its ${row.kids} states`}
                            onclick={() => toggle(id)}
                        >
                            {row.open ? '▾' : '▸'}
                            {row.kids}
                        </button>
                    {/if}
                    <button
                        type="button"
                        data-node={id}
                        class="go"
                        class:joined={joined.has(id)}
                        class:live={lit.has(id)}
                        class:holds={!lit.has(id) && row.kids > 0 && holdsLive(graph, lit, id)}
                        aria-current={id === here ? 'step' : undefined}
                        use:show={id === here}
                        title="Go to {node.label}"
                        onpointerenter={() => (hot = id)}
                        onpointerleave={() => (hot = undefined)}
                        onfocus={() => (hot = id)}
                        onblur={() => (hot = undefined)}
                        onclick={() => go(id)}
                    >
                        {node.label}
                    </button>
                </div>
            {/each}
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
        background: #070c0a;
        color: #cfe9da;
        font-family: var(--font-mono);
        font-size: 0.8rem;
    }
    header {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
        align-items: center;
        padding: 0.7rem 1rem;
        background: #0b1410;
        border-bottom: 1px solid #1f3a2e;
        letter-spacing: 0.08em;
    }
    header b {
        margin-right: 0.5rem;
        color: #9fe8bd;
    }
    .modes {
        display: flex;
        gap: 0.25rem;
        margin-right: 0.5rem;
    }
    .modes button[aria-pressed='true'],
    header button[aria-pressed='true'] {
        border-color: #9fe8bd;
        color: #9fe8bd;
    }
    .close {
        margin-left: auto;
    }
    .how {
        display: flex;
        flex-wrap: wrap;
        gap: 0 1.25rem;
        min-height: 1.6rem;
        margin: 0;
        padding: 0.5rem 1rem;
        color: #587a68;
    }
    .how b {
        color: #ffd166;
    }
    .note {
        margin: 0;
        padding: 0 1rem 0.5rem;
        color: #ffd166;
    }
    .livepanel {
        margin: 0 1rem 0.5rem;
        background: #0b1410;
        border: 1px solid #1f3a2e;
        border-radius: 4px;
    }
    .livebar {
        width: 100%;
        border: 0;
        background: transparent;
        color: #ff9f43;
        letter-spacing: 0.06em;
    }
    .roster {
        display: flex;
        flex-wrap: wrap;
        gap: 0.3rem;
        max-height: 6.5rem;
        margin: 0;
        padding: 0 0.5rem 0.5rem;
        overflow: auto;
        list-style: none;
    }
    .roster button {
        border-color: #5c3d17;
    }
    .roster b {
        color: #ff9f43;
    }
    .parts {
        flex: 1;
        overflow: auto;
    }
    .canvas {
        position: relative;
        margin: 0.5rem 1rem 2rem;
    }
    .wires {
        position: absolute;
        inset: 0;
        overflow: visible;
        fill: none;
        pointer-events: none;
    }
    .branch {
        stroke: #2c5642;
        stroke-width: 1.5;
    }
    .glow {
        stroke: #ffd166;
        stroke-width: 2;
    }
    .glow.from {
        stroke: #8cc4e8;
        stroke-dasharray: 6 4;
    }
    marker path {
        fill: #ffd166;
    }
    #arrow-from path {
        fill: #8cc4e8;
    }
    .how .from b {
        color: #8cc4e8;
    }
    /* a move out of the group the state is in: it points at the group it goes to */
    .exit {
        position: absolute;
        height: 26px;
        padding: 0 0.5rem;
        border-color: #4a3a12;
        background: #1c1707;
        color: #ffd166;
    }
    .caption {
        position: absolute;
        color: #587a68;
        text-transform: uppercase;
        letter-spacing: 0.14em;
        font-size: 0.65rem;
    }
    .row {
        position: absolute;
        display: flex;
        gap: 2px;
    }
    button {
        padding: 0.3rem 0.6rem;
        border: 1px solid #25453a;
        border-radius: 4px;
        background: #12211a;
        color: inherit;
        font: inherit;
        text-align: left;
        cursor: pointer;
        white-space: nowrap;
    }
    button:hover:enabled,
    button:focus-visible {
        border-color: #cfe9da;
        background: #1a2f25;
    }
    button:disabled {
        opacity: 0.4;
        cursor: default;
    }
    .go {
        flex: 1;
        min-width: 0;
    }
    /* opens and closes: a state that holds others; nothing moves */
    .chev {
        width: 52px;
        padding-inline: 0.2rem;
        text-align: center;
        border-color: #2b4a63;
        background: #101d2a;
        color: #8cc4e8;
    }
    /* an arrow on the hovered state: a yellow edge, the text left alone so it stays readable */
    .go.joined {
        border-color: #ffd166;
        box-shadow: 0 0 0 1px #ffd166;
    }
    .go.holds {
        border-color: #ff9f43;
    }
    /* where a machine is now: filled, so it reads at a glance */
    .go.live {
        border-color: #ff9f43;
        background: #ff9f43;
        color: #1c0f00;
    }
    /* where the visit is: green fill, dark text, however else it is marked */
    .go[aria-current='step'],
    .go.joined[aria-current='step'] {
        border-color: #9fe8bd;
        background: #9fe8bd;
        color: #04120a;
    }
    .go.live[aria-current='step'] {
        background: #ff9f43;
        box-shadow: 0 0 0 2px #9fe8bd;
        color: #1c0f00;
    }
</style>
