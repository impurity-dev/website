<script lang="ts">
    import type { Visor } from '#lib/app/host/host';
    import { dangerOf } from './danger';
    import { signalGauge, timeGauge, type EventClock } from './gauge';
    import VisorCentre from './VisorCentre.svelte';
    import VisorAims from './VisorAims.svelte';
    import VisorLock from './VisorLock.svelte';
    import VisorShots from './VisorShots.svelte';
    import VisorTags from './VisorTags.svelte';

    /** What the head has: which way it points, and what it has hold of; and how much signal is left. */
    let {
        sees,
        slowed = false,
        signal = 100,
        max = 100,
        ghost = false,
        clock,
        onkill
    }: {
        sees: Visor;
        slowed?: boolean;
        signal?: number;
        /** What full signal is. */
        max?: number;
        /** Ghost: no signal to lose. */
        ghost?: boolean;
        /** The time left of an open event (a quick-time event or a challenge), if one is open. */
        clock?: EventClock;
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
    /** Whether one of the ways on offer is being typed: the others fall back. */
    const choosing = $derived(sees.aims.some((aim) => aim.held > 0));
</script>

<!-- a thin frame to see through: nothing here takes a click, and nothing covers the scene -->
<div class="visor" aria-hidden="true">
    <!-- time dragging: the edges close in, cold -->
    <div class="slow" class:on={slowed}></div>
    <!-- signal falling: the edges pulse red; a hit flashes -->
    <div class="danger" style:--edge={danger.edge} style:--beat="{danger.beat}s" class:on={danger.edge > 0}></div>
    <div class="hit" class:on={hit}></div>
    <!-- curved glass: the edges bend the light; a scan line drifts down it -->
    <div class="glass"></div>
    <div class="sweep"></div>
    <i class="corner tl"></i>
    <!-- the rail runs from the compass tape to the status, which hangs from its end -->
    <i class="rail"></i>
    <!-- the lower frame rides up with the terminal -->
    <i class="corner bl"></i>
    <i class="corner br"></i>
    <i class="rivet a"></i><i class="rivet b"></i><i class="rivet c"></i><i class="rivet d"></i>
    <i class="ladder l"></i><i class="ladder r"></i>
    <span class="cap">VISOR · LINKED</span>
    <span class="hexes"><b></b><b></b><b></b></span>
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
    {#if sees.lock}
        <VisorLock lock={sees.lock} />
    {/if}
</div>

<!-- the deck's shot: out of the emitter on your left arm to what it takes -->
<VisorShots {sees} />

<!-- the processes in sight, each under its PID: a tap kills it, as typing it would -->
<VisorTags {sees} {onkill} />

<style>
    .visor {
        position: absolute;
        inset: 0;
        overflow: hidden;
        pointer-events: none;
        font-family: var(--font-mono);
        color: #7ff6ff;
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
    .corner {
        position: absolute;
        width: clamp(1.4rem, 4vw, 3rem);
        height: clamp(1.4rem, 4vw, 3rem);
        border: 1px solid rgb(127 246 255 / 0.5);
        /* a chamfered double line, as on a helmet's frame */
        outline: 1px solid rgb(127 246 255 / 0.18);
        outline-offset: 3px;
    }
    .tl {
        top: 0.35rem;
        border-bottom: 0;
    }
    .bl,
    .br {
        bottom: calc(var(--dock-height, 3.25rem) + 0.35rem);
        border-top: 0;
    }
    .tl,
    .bl {
        left: 0.35rem;
        border-right: 0;
    }
    .br {
        right: 0.35rem;
        border-left: 0;
    }
    .glass {
        position: absolute;
        inset: 0 0 var(--dock-height, 0px) 0;
        background: radial-gradient(ellipse at center, transparent 62%, rgb(127 246 255 / 0.05) 84%, rgb(127 246 255 / 0.14) 100%);
        box-shadow:
            inset 0 0 5vmin rgb(127 246 255 / 0.1),
            inset 0 0 0.12rem rgb(127 246 255 / 0.45);
    }
    .sweep {
        position: absolute;
        left: 0;
        right: 0;
        top: 0;
        height: 1px;
        background: linear-gradient(90deg, transparent, rgb(127 246 255 / 0.5), transparent);
        opacity: 0.12;
        animation: sweep 9s linear infinite;
    }
    @keyframes sweep {
        to {
            transform: translateY(100vh);
        }
    }
    .rail {
        position: absolute;
        top: 0.35rem;
        left: calc(50% + min(10rem, 17vw));
        right: 0.35rem;
        height: 1px;
        background: linear-gradient(90deg, rgb(127 246 255 / 0.5), rgb(127 246 255 / 0.15));
    }
    .tape {
        position: absolute;
        top: 0.3rem;
        left: 50%;
        width: min(20rem, 34vw);
        height: 1rem;
        transform: translateX(-50%);
        border-bottom: 1px solid rgb(127 246 255 / 0.35);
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
        background: #7ff6ff;
    }
    /* Samus-style fittings: rivets in the frame's corners, tick ladders down the sides, a hex cluster */
    .rivet {
        position: absolute;
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background: rgb(127 246 255 / 0.55);
        box-shadow: 0 0 4px rgb(127 246 255 / 0.5);
    }
    .rivet.a {
        top: 0.7rem;
        left: 0.7rem;
    }
    .rivet.b {
        bottom: calc(var(--dock-height, 3.25rem) + 0.7rem);
        left: 0.7rem;
    }
    .rivet.c {
        bottom: calc(var(--dock-height, 3.25rem) + 0.7rem);
        right: 0.7rem;
    }
    .rivet.d {
        top: 0.7rem;
        right: 0.7rem;
    }
    .ladder {
        position: absolute;
        top: 28%;
        bottom: calc(var(--dock-height, 3.25rem) + 18%);
        width: 0.55rem;
        background: repeating-linear-gradient(180deg, rgb(127 246 255 / 0.45) 0 1px, transparent 1px 0.6rem);
        -webkit-mask-image: linear-gradient(180deg, transparent, #000 25%, #000 75%, transparent);
        mask-image: linear-gradient(180deg, transparent, #000 25%, #000 75%, transparent);
    }
    .ladder.l {
        left: 0.35rem;
        border-left: 1px solid rgb(127 246 255 / 0.35);
    }
    .ladder.r {
        right: 0.35rem;
        border-right: 1px solid rgb(127 246 255 / 0.35);
    }
    .cap {
        position: absolute;
        left: 2.6rem;
        bottom: calc(var(--dock-height, 3.25rem) + 0.45rem);
        font-size: 0.5rem;
        letter-spacing: 0.35em;
        opacity: 0.5;
    }
    .hexes {
        position: absolute;
        right: 2.6rem;
        bottom: calc(var(--dock-height, 3.25rem) + 0.5rem);
        display: flex;
        gap: 0.25rem;
    }
    .hexes b {
        width: 0.7rem;
        height: 0.8rem;
        background: rgb(127 246 255 / 0.5);
        clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
    }
    .hexes b:nth-child(2) {
        opacity: 0.6;
    }
    .hexes b:nth-child(3) {
        opacity: 0.25;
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
        .tl,
        .rail,
        .cap,
        .hexes,
        .ladder {
            display: none;
        }
    }
</style>
