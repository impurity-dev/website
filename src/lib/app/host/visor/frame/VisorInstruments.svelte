<!-- The suit's small instruments (owner, 2026-12-23): nothing here means anything, it is the visor of a hi-tech suit. -->
<script lang="ts">
    import type { Blip } from '#lib/app/host/visor/hud';

    /** What is about you, placed on the radar (`Visor.radar`). */
    let { radar = [] }: { radar?: readonly Blip[] } = $props();
    import { prefersReducedMotion } from 'svelte/motion';

    /** The readouts tick over now and then (never under reduced motion), and a line of the suit's own talk runs along the foot. */
    let tick = $state(0);
    $effect(() => {
        if (prefersReducedMotion.current) return;
        const timer = setInterval(() => (tick += 1), 900);
        return () => clearInterval(timer);
    });
    const wobble = (base: number, span: number, step: number) => (base + Math.sin(tick * step) * span).toFixed(1);
    const HEX = $derived((tick * 2654435761).toString(16).slice(-4).toUpperCase().padStart(4, '0'));
    const TALK = 'MESH OK ▸ GYRO LOCK ▸ UPLINK 98% ▸ EMITTER READY ▸ FILTER NOMINAL ▸ SCAN IDLE ▸ ';

    /** The bars of a battery, a link and a suit's systems: a few lit, one winking. */
    const BARS = [1, 1, 1, 0.55];
</script>

<span class="cap">LINKED · SYNC 100</span>
<span class="hexes"><b></b><b></b><b></b></span>
<div class="instruments" aria-hidden="true">
    <!-- top left, under the corner: what the suit is doing -->
    <div class="status">
        <i class="rec"></i><span>REC</span>
        <svg class="icon" viewBox="0 0 24 12">
            <rect x="1" y="1" width="19" height="10" rx="1.5" /><rect x="21" y="4" width="2" height="4" />{#each BARS as b, i (i)}<rect
                    class="cell"
                    x={3 + i * 4.3}
                    y="3"
                    width="3"
                    height="6"
                    style:opacity={b}
                />{/each}
        </svg>
        <svg class="icon" viewBox="0 0 20 12">
            {#each [3, 5, 7, 9, 11] as h, i (h)}<rect class="cell" x={1 + i * 4} y={12 - h} width="2.4" height={h} />{/each}
        </svg>
        <svg class="icon" viewBox="0 0 14 14"><path d="M7 1 12 3v4c0 3-2.2 5-5 6-2.8-1-5-3-5-6V3z" /><path d="M4.6 7.2 6.4 9 9.6 5.2" /></svg>
        <svg class="icon" viewBox="0 0 14 14">
            <circle cx="7" cy="7" r="2" /><path d="M7 .8v2.4M7 10.8v2.4M.8 7h2.4M10.8 7h2.4M2.6 2.6l1.7 1.7M9.7 9.7l1.7 1.7M2.6 11.4l1.7-1.7M9.7 4.3l1.7-1.7" />
        </svg>
    </div>
    <div class="codes"><span>ARM 100</span><span>O₂ {wobble(21, 0.4, 1.3)}%</span><span>TEMP {wobble(36.6, 0.3, 0.7)}</span><span>0x{HEX}</span></div>

    <!-- bottom left, above the corner: the radar. It shows what is about you (the pack and the rest of the processes, what is coming, the man it scans, the ways on offer), ahead of you at the top -->
    <div class="radar" role="img" aria-label="radar">
        <i class="sweep"></i><i class="ahead"></i>
        {#each radar as blip, i (i)}<b class={blip.kind} class:far={blip.far} style:left="{50 + blip.x * 46}%" style:top="{50 - blip.y * 46}%"></b>{/each}
    </div>

    <!-- down the left, between the ladder and the edge: a stack of suit readouts -->
    <div class="stack"><i></i><i></i><i></i><i></i><i></i><i></i></div>

    <!-- the foot, to the left of the zoom: the suit's own talk runs along it -->
    <div class="band"><span>{TALK}{TALK}</span></div>
</div>

<style>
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
        background: color-mix(in srgb, var(--visor, #7ff6ff) 50%, transparent);
        clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
    }
    .hexes b:nth-child(2) {
        opacity: 0.6;
    }
    .hexes b:nth-child(3) {
        opacity: 0.25;
    }
    .instruments {
        position: absolute;
        inset: 0;
        pointer-events: none;
        font-size: 0.5rem;
        letter-spacing: 0.25em;
    }
    .status {
        position: absolute;
        top: 0.9rem;
        left: 7.6rem;
        display: flex;
        align-items: center;
        gap: 0.45rem;
        opacity: 0.75;
    }
    .rec {
        width: 0.45rem;
        height: 0.45rem;
        border-radius: 50%;
        background: #ff3b4a;
        box-shadow: 0 0 6px #ff3b4a;
        animation: blink 1.4s steps(1) infinite;
    }
    .icon {
        height: 0.7rem;
        fill: none;
        stroke: var(--visor, #7ff6ff);
        stroke-width: 1;
        stroke-linejoin: round;
        stroke-linecap: round;
    }
    .icon .cell {
        fill: var(--visor, #7ff6ff);
        stroke: none;
    }
    .codes {
        position: absolute;
        top: 1.9rem;
        left: 7.6rem;
        display: flex;
        gap: 0.8rem;
        opacity: 0.45;
    }
    .radar {
        position: absolute;
        left: 2.6rem;
        bottom: calc(var(--dock-height, 3.25rem) + 1.6rem);
        width: calc(7.2rem * var(--m-radar, 1));
        height: calc(7.2rem * var(--m-radar, 1));
        transition:
            width 0.35s ease,
            height 0.35s ease;
        border-radius: 50%;
        border: 1px solid color-mix(in srgb, var(--visor, #7ff6ff) 60%, transparent);
        background:
            radial-gradient(
                circle,
                transparent 0 24%,
                color-mix(in srgb, var(--visor, #7ff6ff) 30%, transparent) 25% 26%,
                transparent 27% 49%,
                color-mix(in srgb, var(--visor, #7ff6ff) 24%, transparent) 50% 51%,
                transparent 52% 74%,
                color-mix(in srgb, var(--visor, #7ff6ff) 20%, transparent) 75% 76%,
                transparent 77%
            ),
            linear-gradient(color-mix(in srgb, var(--visor, #7ff6ff) 22%, transparent) 0 0) center / 1px 100% no-repeat,
            linear-gradient(color-mix(in srgb, var(--visor, #7ff6ff) 22%, transparent) 0 0) center / 100% 1px no-repeat,
            rgb(2 10 14 / 0.5);
        overflow: hidden;
        box-shadow: 0 0 14px color-mix(in srgb, var(--visor, #7ff6ff) 25%, transparent);
    }
    /* which way you face: up */
    .ahead {
        position: absolute;
        left: 50%;
        top: 3%;
        translate: -50% 0;
        border: 0.3rem solid transparent;
        border-bottom: 0.5rem solid var(--visor, #7ff6ff);
        border-top: 0;
    }
    .sweep {
        position: absolute;
        inset: 0;
        background: conic-gradient(from 0deg, color-mix(in srgb, var(--visor, #7ff6ff) 45%, transparent), transparent 20%);
        animation: spin var(--m-sweep, 3.4s) linear infinite;
    }
    /* each thing near: where it is from you, a dot in its own colour */
    /* each thing near, by what it is: people white, enemies red (those coming blink), what is scanned orange, the ways the visor's own */
    .radar b {
        position: absolute;
        width: 0.34rem;
        height: 0.34rem;
        translate: -50% -50%;
        border-radius: 50%;
        background: #fff;
        box-shadow: 0 0 4px rgb(255 255 255 / 0.7);
    }
    .radar b.enemy {
        width: 0.46rem;
        height: 0.46rem;
        background: #ff4b4b;
        box-shadow: 0 0 7px #ff4b4b;
    }
    .radar b.threat {
        width: 0.62rem;
        height: 0.62rem;
        background: #ff4b4b;
        box-shadow: 0 0 10px #ff4b4b;
        animation: blink 0.45s steps(1) infinite;
    }
    /* flickering badly: red, and it will not hold still */
    .radar b.glitch {
        width: 0.6rem;
        height: 0.6rem;
        background: #ff2e2e;
        box-shadow: 0 0 11px #ff2e2e;
        animation: blink 0.18s steps(1) infinite;
    }
    /* the mouth after you: a big red ring that breathes */
    .radar b.maw {
        width: 0.95rem;
        height: 0.95rem;
        background: transparent;
        border: 0.12rem solid #ff2e2e;
        box-shadow: 0 0 12px #ff2e2e;
        animation: blink 0.9s steps(1) infinite;
    }
    .radar b.scan {
        width: 0.55rem;
        height: 0.55rem;
        border-radius: 0;
        rotate: 45deg;
        background: #ffb02e;
        box-shadow: 0 0 9px #ffb02e;
    }
    .radar b.way {
        width: 0.26rem;
        height: 0.26rem;
        background: var(--visor, #7ff6ff);
        box-shadow: none;
        opacity: 0.6;
    }
    .radar b.far {
        opacity: 0.4;
    }
    .stack {
        position: absolute;
        left: 3.4rem;
        top: 42%;
        display: flex;
        flex-direction: column;
        gap: 0.28rem;
    }
    .stack i {
        width: 0.35rem;
        height: 1.1rem;
        background: color-mix(in srgb, var(--visor, #7ff6ff) 45%, transparent);
        clip-path: polygon(0 0, 100% 20%, 100% 100%, 0 80%);
    }
    .stack i:nth-child(2n) {
        opacity: 0.55;
    }
    .stack i:nth-child(3) {
        animation: blink 2.6s steps(1) infinite;
    }
    /* a line of the suit's own talk runs along the foot */
    .band {
        position: absolute;
        right: 14rem;
        bottom: calc(var(--dock-height, 3.25rem) + 0.45rem);
        width: 12rem;
        overflow: hidden;
        white-space: nowrap;
        opacity: 0.55;
        -webkit-mask-image: linear-gradient(90deg, transparent, #000 15%, #000 85%, transparent);
        mask-image: linear-gradient(90deg, transparent, #000 15%, #000 85%, transparent);
    }
    .band span {
        display: inline-block;
        animation: run 16s linear infinite;
    }
    @keyframes run {
        to {
            transform: translateX(-50%);
        }
    }
    @keyframes blink {
        50% {
            opacity: 0.2;
        }
    }
    @keyframes spin {
        to {
            rotate: 360deg;
        }
    }
    @media (max-width: 640px) {
        .cap,
        .hexes,
        .instruments {
            display: none;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .rec,
        .sweep,
        .radar b.threat,
        .radar b.glitch,
        .radar b.maw,
        .stack i,
        .band span {
            animation: none;
        }
    }
</style>
