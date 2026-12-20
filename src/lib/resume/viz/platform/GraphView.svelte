<!-- The city's services and what depends on what: who would feel it if one failed. -->
<script lang="ts">
    import type { ServiceId } from '#lib/sims/topology';
    import { LINKS, SERVICES } from '#lib/sims/topology';

    export type Health = 'healthy' | 'degraded' | 'down';

    let {
        statuses,
        reached,
        selected,
        onselect
    }: {
        statuses: Record<ServiceId, Health>;
        /** What the selected service's failure would reach. */
        reached: ReadonlySet<string>;
        selected: string;
        onselect: (service: string) => void;
    } = $props();

    const AT: Record<ServiceId, [number, number]> = {
        ingress: [120, 20],
        registry: [48, 62],
        gateway: [170, 62],
        platform: [258, 62],
        cache: [100, 108],
        ledger: [200, 108],
        consumers: [40, 154],
        log: [150, 154],
        relay: [250, 154],
        graph: [30, 200],
        search: [96, 200],
        batch: [166, 200],
        mirror: [250, 200],
        control: [290, 20]
    };

    const COLOUR: Record<Health, string> = {
        healthy: '#4af2a1',
        degraded: '#ffb454',
        down: '#ff5f6d'
    };

    const edges = LINKS.filter((l) => AT[l.from] && AT[l.to]);
</script>

<figure>
    <svg viewBox="0 0 320 222" role="group" aria-label="the city's services and what they depend on">
        <defs>
            <marker id="arrow-services" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0 0L8 4L0 8Z" fill="#4d6b5a" />
            </marker>
        </defs>
        {#each edges as { from, to } (`${from}>${to}`)}
            {@const [x1, y1] = AT[from]}
            {@const [x2, y2] = AT[to]}
            {@const length = Math.hypot(x2 - x1, y2 - y1)}
            <line
                {x1}
                {y1}
                x2={x2 - ((x2 - x1) / length) * 20}
                y2={y2 - ((y2 - y1) / length) * 13}
                stroke={reached.has(from) && (to === selected || reached.has(to)) ? '#c39bff' : '#4d6b5a'}
                stroke-width={reached.has(from) && (to === selected || reached.has(to)) ? 1.6 : 0.8}
                marker-end="url(#arrow-services)"
            />
        {/each}
        {#each SERVICES as service (service.id)}
            {@const [x, y] = AT[service.id]}
            <g
                role="button"
                tabindex="0"
                aria-label="{service.id}: {statuses[service.id]}"
                aria-pressed={selected === service.id}
                onclick={() => onselect(service.id)}
                onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && onselect(service.id)}
            >
                <rect
                    x={x - 24}
                    y={y - 11}
                    width="48"
                    height="22"
                    fill={reached.has(service.id) ? 'rgb(195 155 255 / 0.22)' : '#070a08'}
                    stroke={selected === service.id ? '#fff' : COLOUR[statuses[service.id]]}
                    stroke-width={selected === service.id ? 1.6 : 1}
                />
                <text {x} y={y + 3} text-anchor="middle" fill="#dbe7df" font-size="8.5">
                    {service.id}
                </text>
            </g>
        {/each}
    </svg>
</figure>

<style>
    figure {
        margin: 0;
    }
    svg {
        display: block;
        width: 100%;
        height: auto;
        max-height: 18rem;
    }
    g {
        cursor: pointer;
        outline: none;
    }
    g:focus-visible rect {
        stroke: #fff;
        stroke-width: 2;
    }
    text {
        font-family: 'JetBrains Mono', monospace;
        pointer-events: none;
    }
</style>
