<script lang="ts">
    import { boxes, rowsIn, ways, VIEW, WARD_SIZE } from './topology-layout';
    import { BUILDINGS, wardOf, type LinkKind, type Zone } from './topology';

    let {
        place,
        onclose,
        onrun,
        health
    }: {
        /** Where the visitor is: a location id. */
        place: string;
        onclose: () => void;
        /** Run a shell line, as if typed. */
        onrun: (line: string) => void;
        /** How each machine is right now, if the city is running: asked again twice a second. */
        health?: () => Record<string, { state: string; leader: boolean }>;
    } = $props();

    let status = $state<Record<string, { state: string; leader: boolean }>>({});
    $effect(() => {
        if (!health) return;
        status = health();
        const timer = setInterval(() => (status = health()), 500);
        return () => clearInterval(timer);
    });

    const ZONES: Record<Zone, { colour: string; label: string }> = {
        a: { colour: '#4cc9f0', label: 'zone a' },
        b: { colour: '#f7b32b', label: 'zone b' },
        c: { colour: '#9ef01a', label: 'zone c' },
        w: { colour: '#c77dff', label: 'west region' }
    };
    const KINDS: Record<LinkKind | 'walk', string> = {
        street: 'request street',
        canal: 'log canal',
        outbox: 'outbox (write + message together)',
        bridge: 'bridge between regions',
        walk: 'on foot'
    };

    const all = boxes();
    const byId = Object.fromEntries(all.map((b) => [b.id, b]));
    const lines = ways();
    const here = $derived(wardOf(place));
    const buildings = Object.entries(BUILDINGS);
</script>

<div class="map" role="dialog" aria-label="map of the city as a system">
    <header>
        <span>MAP · the city is the system</span>
        <button type="button" onclick={onclose}>close ✕</button>
    </header>

    <div class="plan">
        <svg viewBox="0 0 {VIEW.width} {VIEW.height}" role="img" aria-label="wards, streets and machines">
            {#each lines as way, i (i)}
                <line class="way {way.kind}" class:blackout={way.blackoutOnly} x1={byId[way.from].cx} y1={byId[way.from].cy} x2={byId[way.to].cx} y2={byId[way.to].cy} />
            {/each}

            {#each all as box (box.id)}
                <g class="ward" class:here={here === box.id} class:west={box.region === 'west'}>
                    <rect x={box.x} y={box.y} width={WARD_SIZE.width} height={WARD_SIZE.height} />
                    <text class="name" x={box.x + 8} y={box.y + 16}>{box.name}</text>
                    {#if here === box.id}
                        <text class="you" x={box.x + 8} y={box.y + 29}>▸ you are here</text>
                    {/if}
                    {#each rowsIn(box) as row (row.y)}
                        <text class="row" x={box.x + 8} y={row.y + 6}>{row.label}</text>
                        {#each row.dots as dot (dot.machine.id)}
                            <circle
                                class="dot {status[dot.machine.id]?.state ?? 'ok'}"
                                class:section={dot.machine.section}
                                class:leader={status[dot.machine.id]?.leader}
                                cx={dot.x}
                                cy={dot.y}
                                r={dot.machine.section ? 6 : 4}
                                fill={ZONES[dot.machine.zone].colour}
                            />
                        {/each}
                    {/each}
                </g>
            {/each}
        </svg>
    </div>

    <ul class="key">
        {#each Object.entries(ZONES) as [zone, z] (zone)}
            <li><i style:background={z.colour}></i>{z.label}</li>
        {/each}
        <li class="sec"><i class="ring"></i>a section's building</li>
    </ul>

    <ul class="buildings">
        {#each buildings as [section, b] (section)}
            <li class:here={place === section}>
                <button
                    type="button"
                    onclick={() => {
                        onclose();
                        onrun(`cd ${section}`);
                    }}
                >
                    <b>{b.name}</b> · /{section} · {b.why}
                </button>
            </li>
        {/each}
    </ul>

    <p class="note">
        Each dot is a machine, one column per zone. Streets are where requests travel ({Object.values(KINDS).join(' · ')}). A dot that is hollow is a machine that is down, an amber
        one is slow, a dashed one is cordoned, a faint one has not been heard from, and a ringed one leads its group.
    </p>
</div>

<style>
    .map {
        position: absolute;
        inset: 3.4rem 0.75rem auto 0.75rem;
        z-index: 25;
        max-height: calc(100% - 9rem);
        overflow: auto;
        padding: 0.6rem 0.75rem 0.75rem;
        border: 1px solid rgb(255 255 255 / 0.25);
        background: rgb(6 4 10 / 0.97);
        color: #e9e2e6;
        font-family: var(--font-mono);
        font-size: 0.72rem;
    }
    header {
        display: flex;
        justify-content: space-between;
        letter-spacing: 0.12em;
        margin-bottom: 0.4rem;
    }
    button {
        font: inherit;
        color: inherit;
        background: none;
        border: 1px solid rgb(255 255 255 / 0.25);
        padding: 0.15rem 0.5rem;
        cursor: pointer;
    }
    button:hover,
    button:focus-visible {
        border-color: #fff;
    }
    .plan {
        overflow-x: auto;
    }
    svg {
        width: 100%;
        min-width: 720px;
        max-height: 50vh;
        height: auto;
        display: block;
    }
    /* the corner buttons sit at the bottom on a narrow screen */
    @media (max-width: 640px) {
        .map {
            inset-block-start: 0.75rem;
        }
    }
    .way {
        stroke: #6b5f66;
        stroke-width: 2;
    }
    .way.canal,
    .way.outbox {
        stroke: #4cc9f0;
        stroke-dasharray: 6 4;
    }
    .way.bridge {
        stroke: #c77dff;
        stroke-width: 3;
    }
    .way.blackout {
        stroke-dasharray: 2 6;
        opacity: 0.7;
    }
    .way.walk {
        stroke-dasharray: 1 5;
    }
    .ward rect {
        fill: rgb(14 10 18 / 0.96);
        stroke: #6b5f66;
        stroke-width: 1;
    }
    .ward.here rect {
        stroke: #ff2a3c;
        stroke-width: 2;
    }
    .ward.west rect {
        stroke-dasharray: 4 3;
    }
    .name {
        fill: #fff;
        font-size: 13px;
        font-weight: bold;
    }
    .you {
        fill: #ff2a3c;
        font-size: 10px;
    }
    .row {
        fill: #b9aeb4;
        font-size: 9.5px;
    }
    .dot.down {
        fill: transparent;
        stroke: #ff3b4f;
        stroke-width: 1.5;
    }
    .dot.slow {
        stroke: #ffb020;
        stroke-width: 2;
        animation: unease 0.9s ease-in-out infinite;
    }
    .dot.cordoned {
        stroke: #e9e2e6;
        stroke-width: 1.2;
        stroke-dasharray: 2 2;
    }
    .dot.unheard {
        opacity: 0.35;
    }
    .dot.leader {
        stroke: #fff4c2;
        stroke-width: 2;
    }
    @keyframes unease {
        50% {
            opacity: 0.4;
        }
    }
    .dot.section {
        stroke: #fff;
        stroke-width: 2;
    }
    .key {
        display: flex;
        flex-wrap: wrap;
        gap: 0.3rem 1rem;
        list-style: none;
        padding: 0;
        margin: 0.5rem 0;
    }
    .key i {
        display: inline-block;
        width: 0.7rem;
        height: 0.7rem;
        border-radius: 50%;
        margin-right: 0.35rem;
        vertical-align: -1px;
    }
    .key .ring {
        background: none !important;
        border: 2px solid #fff;
        box-sizing: border-box;
    }
    .buildings {
        list-style: none;
        padding: 0;
        margin: 0.4rem 0;
        display: grid;
        gap: 0.25rem;
    }
    .buildings button {
        width: 100%;
        text-align: left;
        padding: 0.3rem 0.5rem;
    }
    .buildings .here button {
        border-color: #ff2a3c;
    }
    .note {
        color: #9a8f95;
        margin: 0.4rem 0 0;
    }
</style>
