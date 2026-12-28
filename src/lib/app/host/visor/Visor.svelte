<script lang="ts">
    import type { Visor } from '#lib/app/host/host';
    import { dangerOf } from './danger';
    import { signalGauge, timeGauge, type EventClock } from './gauge';
    import VisorCentre from './VisorCentre.svelte';
    import VisorAims from './VisorAims.svelte';
    import VisorFrame from './frame/VisorFrame.svelte';
    import VisorInstruments from './frame/VisorInstruments.svelte';
    import VisorAlerts from './alert/VisorAlerts.svelte';
    import VisorLock from './VisorLock.svelte';
    import VisorShots from './VisorShots.svelte';
    import VisorTags from './VisorTags.svelte';
    import VisorThreats from './VisorThreats.svelte';

    /** What the head has: which way it points, and what it has hold of; and how much signal is left. */
    let {
        sees,
        slowed = false,
        reduced = false,
        signal = 100,
        max = 100,
        ghost = false,
        clock,
        onmenu,
        menuUp = false,
        watched = 0,
        onkill
    }: {
        sees: Visor;
        /** Less motion is asked for: nothing flashes in turn. */
        reduced?: boolean;
        slowed?: boolean;
        signal?: number;
        /** What full signal is. */
        max?: number;
        /** Ghost: no signal to lose. */
        ghost?: boolean;
        /** The time left of an open event (a quick-time event or a challenge), if one is open. */
        clock?: EventClock;
        /** The menu button set into the frame's top left corner (none: no button). Pulls the arm up to the menu. */
        onmenu?: () => void;
        /** How closely it is watching you (0 hidden to 3 seen): the visor holds itself tighter the more. */
        watched?: number;
        /** The menu is up on the arm now. */
        menuUp?: boolean;
        onkill: (pid: number) => void;
    } = $props();

    /** The rings round the cursor: signal to its left, an open event's time to its right. */
    const sig = $derived(signalGauge(signal, max, ghost));
    const time = $derived(clock ? timeGauge(clock.left, clock.seconds) : undefined);

    /** The red at the edges as signal is lost, pulsing faster the less is left. */
    const danger = $derived(dangerOf(signal));
    /** Hit: signal just fell, a flash of red. */
    let hit = $state(false);
    let last = 100;
    $effect(() => {
        const now = signal;
        if (now < last - 0.5) {
            hit = true;
            const off = setTimeout(() => (hit = false), 380);
            last = now;
            return () => clearTimeout(off);
        }
        last = now;
    });

    /** The most the view zooms (`Player`). */
    const MAX_ZOOM = 2.6;
    const POINTS = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
    /** The marks of the compass tape either side of the way ahead: 15 degrees apart. */
    const tape = $derived.by(() => {
        const first = Math.floor((sees.heading - 52) / 15) * 15;
        return Array.from({ length: 9 }, (_, i) => {
            const at = first + i * 15;
            const bearing = ((at % 360) + 360) % 360;
            return {
                at,
                off: ((at - sees.heading) / 60) * 50,
                text: bearing % 45 === 0 ? POINTS[bearing / 45] : '·'
            };
        }).filter((mark) => Math.abs(mark.off) < 48);
    });
    /** The rungs of the ladders either side, like the compass tape: they slide with the head's pitch past an arrow fixed at the level. */
    const rungs = $derived.by(() => {
        const first = Math.floor((sees.pitch - 20) / 5) * 5;
        return Array.from({ length: 10 }, (_, i) => {
            const at = first + i * 5;
            return { at, down: 50 - (at - sees.pitch) * 2.5, long: at % 10 === 0, text: at === 0 ? '0' : `${Math.abs(at)}` };
        }).filter((rung) => rung.down > 3 && rung.down < 97);
    });
    /** How far into its range the zoom is (0 to 1), for its bar. */
    const zoomed = $derived(Math.max(0, Math.min(1, (sees.zoom - 1) / (MAX_ZOOM - 1))));
    /** What the visitor is in, which the whole visor morphs to: it draws in and its radar grows as things come at you. */
    const mode = $derived(
        sees.chased || sees.shot || sees.threats.length || sees.alerts.some((a) => a.kind !== 'glitch') ? 'combat' : sees.tracking ? 'scan' : watched >= 2 ? 'wary' : 'calm'
    );
    /** What alarm the whole visor is in (owner, 2026-12-24): it changes its colour, amber for a warning, red for danger or a hit; red all through the chase (owner, 2026-12-28). */
    const alarm = $derived(
        sees.chased || sees.alerts.some((a) => a.kind === 'hit') || sees.tracking ? 'danger' : sees.alerts.some((a) => a.kind === 'warning') ? 'warning' : undefined
    );
    /** Whether one of the ways on offer is being typed: the others fall back. */
    const choosing = $derived(sees.aims.some((aim) => aim.held > 0));
</script>

<!-- a thin frame to see through: nothing here takes a click, and nothing covers the scene -->
<div
    class="visor"
    data-mode={mode}
    data-alarm={alarm}
    class:haywire={sees.glitch > 0}
    class:jolt={sees.alerts.some((a) => a.kind === 'hit')}
    style:--glitch={sees.glitch}
    aria-hidden="true"
>
    <!-- time dragging: the edges close in, cold -->
    <div class="slow" class:on={slowed}></div>
    <!-- signal falling: the edges pulse red; a hit flashes -->
    <div class="danger" style:--edge={danger.edge} style:--beat="{danger.beat}s" class:on={danger.edge > 0}></div>
    <div class="hit" class:on={hit}></div>
    <!-- curved glass: the edges bend the light; a scan line drifts down it -->
    <div class="glass"></div>
    <div class="sweep"></div>
    <!-- the lower frame rides up with the terminal -->
    <!-- the frame: corners, the rail, and the menu set into it -->
    <VisorFrame {onmenu} {menuUp} />
    <!-- the tick ladders down either side: their rungs slide with how far up or down the head is, past an arrow fixed at the level -->
    {#each ['l', 'r'] as side (side)}
        <i class="ladder {side}">
            <u class="rungs">
                {#each rungs as rung (rung.at)}
                    <em class:long={rung.long} style:top="{rung.down}%">
                        {#if rung.long}<span>{rung.text}</span>{/if}
                    </em>
                {/each}
            </u>
            <b class="up"></b><b class="down"></b><b class="pointer"></b>
        </i>
    {/each}
    <VisorInstruments radar={sees.radar} />
    <!-- how far the view is zoomed in, and a bar of the range -->
    <span class="zoom" role="meter" aria-label="zoom" aria-valuenow={sees.zoom} aria-valuemin="1" aria-valuemax={MAX_ZOOM}>
        ZOOM <em>{sees.zoom.toFixed(1)}×</em>
        <i><u style:width="{zoomed * 100}%"></u></i>
    </span>
    <div class="tape">
        {#each tape as mark (mark.at)}
            <span style:left="{50 + mark.off}%">{mark.text}</span>
        {/each}
        <b></b>
    </div>
    <!-- the cursor, with your signal round its left and an open event's time round its right -->
    <VisorCentre {sees} {sig} {time} {max} />
    <!-- a way that may be run: a crosshair on where it goes, what to type under it -->
    <VisorAims {sees} {choosing} />
    <VisorLock {sees} />
    <!-- what is coming at you: an arrow at the edge to turn to, a bracket on it as it lands -->
    <VisorThreats {sees} />
    <!-- what is wrong around you: flashes, arrows to it, the glass glitching, a lock it cannot take -->
    <VisorAlerts {sees} {reduced} />
</div>

<!-- the deck's shot: out of the emitter on your left arm to what it takes -->
<VisorShots {sees} />

<!-- the processes in sight, each under its PID: a tap kills it, as typing it would -->
<VisorTags {sees} {onkill} />

<style>
    /* the visor morphs to what it is in: the frame draws in, the radar grows and sweeps faster, the glass closes round the edges */
    .visor {
        --m-corner: 1;
        --m-inset: 0rem;
        --m-radar: 1;
        --m-sweep: 3.4s;
        --m-glass: 1;
    }
    .visor[data-mode='wary'] {
        --m-corner: 1.1;
        --m-inset: 0.15rem;
        --m-radar: 1.1;
        --m-sweep: 2.4s;
        --m-glass: 1.4;
    }
    .visor[data-mode='scan'] {
        --m-corner: 1.25;
        --m-inset: 0.3rem;
        --m-radar: 1.15;
        --m-sweep: 1.6s;
        --m-glass: 1.6;
    }
    .visor[data-mode='combat'] {
        --m-corner: 1.55;
        --m-inset: 0.7rem;
        --m-radar: 1.4;
        --m-sweep: 1.1s;
        --m-glass: 2.2;
    }
    .visor[data-alarm='warning'] {
        --visor: #ffb02e;
    }
    .visor[data-alarm='danger'] {
        --visor: #ff3b3b;
    }
    .visor {
        position: absolute;
        inset: 0;
        overflow: hidden;
        pointer-events: none;
        font-family: var(--font-mono);
        color: var(--visor, #7ff6ff);
    }
    /* the visor gone wrong: its readouts jump and split in colour */
    .haywire .tape,
    .haywire .zoom,
    .haywire .ladder,
    .haywire :global(.cap) {
        animation: haywire 0.27s steps(3) infinite;
        text-shadow:
            0.15rem 0 color-mix(in srgb, var(--visor, #7ff6ff) 70%, transparent),
            -0.15rem 0 color-mix(in srgb, var(--visor, #7ff6ff) 40%, transparent);
    }
    @keyframes haywire {
        0% {
            translate: 0 0;
        }
        33% {
            translate: calc(var(--glitch) * 0.8rem) calc(var(--glitch) * -0.2rem);
            opacity: 0.6;
        }
        66% {
            translate: calc(var(--glitch) * -0.6rem) calc(var(--glitch) * 0.3rem);
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .haywire .tape,
        .jolt,
        .haywire .zoom,
        .haywire .ladder,
        .haywire :global(.cap) {
            animation: none;
        }
    }
    /* a hit: the whole visor is knocked */
    .jolt {
        animation: jolt 0.32s steps(4);
    }
    @keyframes jolt {
        0% {
            translate: 0.7rem -0.4rem;
        }
        25% {
            translate: -0.6rem 0.3rem;
        }
        50% {
            translate: 0.4rem 0.2rem;
        }
        75% {
            translate: -0.2rem -0.2rem;
        }
    }
    .slow {
        position: absolute;
        inset: 0;
        background: radial-gradient(ellipse at center, rgb(40 120 255 / 0.04) 35%, rgb(20 60 160 / 0.3) 68%, rgb(1 4 18 / 0.85) 100%);
        box-shadow: inset 0 0 12vmin rgb(80 200 255 / 0.35);
        opacity: 0;
        transition: opacity 0.25s ease-out;
    }
    .slow.on {
        opacity: 1;
    }
    .danger {
        position: absolute;
        inset: 0;
        background: radial-gradient(ellipse at center, transparent 45%, rgb(140 0 20 / 0.35) 78%, rgb(60 0 8 / 0.9) 100%);
        box-shadow: inset 0 0 14vmin rgb(255 30 60 / 0.5);
        opacity: 0;
        transition: opacity 0.4s ease-out;
    }
    .danger.on {
        opacity: var(--edge);
        animation: pulse var(--beat) ease-in-out infinite;
    }
    @keyframes pulse {
        0%,
        100% {
            opacity: var(--edge);
        }
        15% {
            opacity: calc(var(--edge) * 0.45);
        }
        30% {
            opacity: var(--edge);
        }
    }
    .hit {
        position: absolute;
        inset: 0;
        background: radial-gradient(ellipse at center, rgb(255 40 60 / 0.15) 30%, rgb(200 0 30 / 0.75) 100%);
        backdrop-filter: blur(3px);
        opacity: 0;
        transition: opacity 0.3s ease-out;
    }
    .hit.on {
        opacity: 1;
        transition: none;
    }
    .glass {
        position: absolute;
        inset: 0 0 var(--dock-height, 0px) 0;
        background: radial-gradient(
            ellipse at center,
            transparent 62%,
            color-mix(in srgb, var(--visor, #7ff6ff) 5%, transparent) 84%,
            color-mix(in srgb, var(--visor, #7ff6ff) 14%, transparent) 100%
        );
        box-shadow:
            inset 0 0 calc(5vmin * var(--m-glass, 1)) color-mix(in srgb, var(--visor, #7ff6ff) calc(10% * var(--m-glass, 1)), transparent),
            inset 0 0 0.12rem color-mix(in srgb, var(--visor, #7ff6ff) 45%, transparent);
    }
    .sweep {
        position: absolute;
        left: 0;
        right: 0;
        top: 0;
        height: 1px;
        background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--visor, #7ff6ff) 50%, transparent), transparent);
        opacity: 0.12;
        animation: sweep 9s linear infinite;
    }
    @keyframes sweep {
        to {
            transform: translateY(100vh);
        }
    }
    .tape {
        position: absolute;
        top: 0.3rem;
        left: 50%;
        width: min(20rem, 34vw);
        height: 1rem;
        transform: translateX(-50%);
        border-bottom: 1px solid color-mix(in srgb, var(--visor, #7ff6ff) 35%, transparent);
        font-size: 0.6rem;
        opacity: 0.75;
    }
    .tape span {
        position: absolute;
        transform: translateX(-50%);
    }
    .tape b {
        position: absolute;
        left: 50%;
        bottom: -0.3rem;
        width: 1px;
        height: 0.55rem;
        background: var(--visor, #7ff6ff);
    }
    /* tick ladders down the sides */
    .ladder {
        transition:
            left 0.35s ease,
            right 0.35s ease;
        position: absolute;
        top: 28%;
        bottom: calc(var(--dock-height, 3.25rem) + 18%);
        width: 0.55rem;
        -webkit-mask-image: linear-gradient(180deg, transparent, #000 25%, #000 75%, transparent);
        mask-image: linear-gradient(180deg, transparent, #000 25%, #000 75%, transparent);
    }
    /* the ladders' arrow: points in at the middle of the view, and rides up and down with the head */
    .ladder b {
        position: absolute;
        width: 0;
        height: 0;
        border: 0.28rem solid transparent;
    }
    .rungs {
        position: absolute;
        inset: 0;
        text-decoration: none;
    }
    .rungs em {
        position: absolute;
        left: 0;
        width: 0.3rem;
        height: 1px;
        background: color-mix(in srgb, var(--visor, #7ff6ff) 45%, transparent);
        font-style: normal;
    }
    .rungs em.long {
        width: 0.55rem;
        background: color-mix(in srgb, var(--visor, #7ff6ff) 80%, transparent);
    }
    .rungs span {
        position: absolute;
        top: -0.35rem;
        font-size: 0.45rem;
        letter-spacing: 0.1em;
        opacity: 0.7;
    }
    .ladder.l .rungs span {
        left: 0.9rem;
    }
    .ladder.r .rungs em {
        left: auto;
        right: 0;
    }
    .ladder.r .rungs span {
        right: 0.9rem;
    }
    .ladder b.pointer {
        top: 50%;
        transform: translateY(-50%);
        filter: drop-shadow(0 0 3px color-mix(in srgb, var(--visor, #7ff6ff) 70%, transparent));
    }
    .ladder.l b.pointer {
        left: 0.5rem;
        border-left: 0.45rem solid var(--visor, #7ff6ff);
        border-right: 0;
    }
    .ladder.r b.pointer {
        right: 0.5rem;
        border-right: 0.45rem solid var(--visor, #7ff6ff);
        border-left: 0;
    }
    /* and an arrow at each end of the ladder: up at the top, down at the bottom */
    .ladder b.up,
    .ladder b.down {
        left: 50%;
        margin-left: -0.28rem;
        opacity: 0.55;
    }
    .ladder b.up {
        top: -0.7rem;
        border-bottom: 0.4rem solid color-mix(in srgb, var(--visor, #7ff6ff) 80%, transparent);
        border-top: 0;
    }
    .ladder b.down {
        bottom: -0.7rem;
        border-top: 0.4rem solid color-mix(in srgb, var(--visor, #7ff6ff) 80%, transparent);
        border-bottom: 0;
    }
    .ladder.l {
        left: calc(0.35rem + var(--m-inset, 0rem));
        border-left: 1px solid color-mix(in srgb, var(--visor, #7ff6ff) 35%, transparent);
    }
    .ladder.r {
        right: calc(0.35rem + var(--m-inset, 0rem));
        border-right: 1px solid color-mix(in srgb, var(--visor, #7ff6ff) 35%, transparent);
    }
    /* the zoom: the same small spaced type as the cap, its bar the length of the compass's tick */
    .zoom {
        position: absolute;
        right: 6.2rem;
        bottom: calc(var(--dock-height, 3.25rem) + 0.45rem);
        display: flex;
        align-items: center;
        gap: 0.4rem;
        font-size: 0.5rem;
        letter-spacing: 0.35em;
        opacity: 0.7;
    }
    .zoom em {
        font-style: normal;
        letter-spacing: 0.1em;
        font-size: 0.6rem;
    }
    .zoom i {
        position: relative;
        width: 3rem;
        height: 3px;
        background: repeating-linear-gradient(90deg, color-mix(in srgb, var(--visor, #7ff6ff) 30%, transparent) 0 1px, transparent 1px 0.5rem);
        border-bottom: 1px solid color-mix(in srgb, var(--visor, #7ff6ff) 35%, transparent);
    }
    .zoom u {
        position: absolute;
        left: 0;
        bottom: -1px;
        height: 3px;
        background: var(--visor, #7ff6ff);
        box-shadow: 0 0 4px color-mix(in srgb, var(--visor, #7ff6ff) 70%, transparent);
        transition: width 0.15s linear;
    }
    @media (prefers-reduced-motion: reduce) {
        .sweep,
        .danger.on {
            animation: none;
        }
    }
    /* a phone's top edge belongs to the HUD */
    @media (max-width: 640px) {
        .tape,
        .ladder {
            display: none;
        }
        .zoom {
            right: 1rem;
        }
    }
</style>
