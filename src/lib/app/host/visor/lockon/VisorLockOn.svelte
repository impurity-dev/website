<!--
  The visor's one lock-on icon (owner, 2026-12-23): the partial square that closes in on what you type to look at (`cd arc`),
  and a more complex version of it for what the visor does with something. Each ability has its own form of the same
  corner brackets: `look` is the plain square; `attack` adds an inner bracket, vectors and a progress bar, and the square
  rounds into a circle as the lock fills; `scan` adds a sweeping line and keeps trying to close, never settling.
-->
<script lang="ts">
    import type { Snippet } from 'svelte';
    import VisorCrosshair from './VisorCrosshair.svelte';

    let {
        x,
        y,
        off = false,
        mode,
        label,
        strength = 1,
        status,
        phase = 'locked',
        toward = '0deg',
        pid,
        children
    }: {
        /** Where on screen, in percent. */
        x: number;
        y: number;
        /** Off the view: an arrow at the edge toward it instead. */
        off?: boolean;
        /** What it is doing: just looking (`cd`), attacking (red, quick), or scanning (the visor's own, glitching). */
        mode: 'look' | 'attack' | 'scan';
        label?: string;
        /** `look`: how sure the typing is of it (0 to 1): the square closes in as it grows. */
        strength?: number;
        /** `scan`: `null` once it has found no target there. With a `pid` it scans a process coming at you: it locks and holds steady. */
        status?: 'null';
        /** `attack`: the shot's part, for how the lock pulses. */
        phase?: string;
        toward?: string;
        pid?: number;
        /** Beside it: the charge being ready. */
        children?: Snippet;
    } = $props();

    const corners = ['tl', 'tr', 'bl', 'br'] as const;
</script>

<div
    class="lockon {mode} {phase}"
    class:off
    class:null={status === 'null'}
    class:hostile={mode === 'scan' && pid !== undefined}
    style:left="{x}%"
    style:top="{y}%"
    style:--sure={strength}
    style:--toward={toward}
    data-pid={pid}
    data-tracking={mode === 'scan' ? '' : undefined}
>
    <span class="frame">
        {#each corners as c (c)}<i class="c {c}"></i>{/each}
        {#if mode !== 'look'}
            <span class="inner">
                {#each corners as c (c)}<i class="c {c}"></i>{/each}
            </span>
            <i class="vec" style:--a="45deg"></i><i class="vec" style:--a="135deg"></i><i class="vec" style:--a="225deg"></i><i class="vec" style:--a="315deg"></i>
            <i class="pulse"></i><i class="pulse second"></i>
            <i class="dot"></i>
        {/if}
        {#if mode === 'scan'}
            <i class="sweep"></i>
            <!-- once locked it becomes a crosshair, turning -->
            <VisorCrosshair />
        {/if}
    </span>
    {#if mode !== 'look'}
        <span class="progress" role="progressbar" aria-label="lock"><u></u></span>
    {/if}
    {#if label}<span class="label">{label}</span>{/if}
    {#if mode === 'scan' && status === 'null'}
        <span class="label nothing">NULL TARGET</span>
    {:else if mode === 'scan' && pid === undefined}
        <span class="label scramble"><u>SCAN</u><u>LOCK?</u><u>ERR</u><u>SCAN</u></span>
    {/if}
    {@render children?.()}
</div>

<style>
    @property --arm {
        syntax: '<percentage>';
        inherits: true;
        initial-value: 28%;
    }
    @property --round {
        syntax: '<percentage>';
        inherits: true;
        initial-value: 0%;
    }

    .lockon {
        --tone: var(--visor, #7ff6ff);
        --size: calc(6.5rem - var(--sure) * 3.5rem);
        --arm: 28%;
        --round: 0%;
        position: absolute;
        width: 0;
        height: 0;
        pointer-events: none;
        color: var(--tone);
    }
    /* one blue throughout (the visor's own, which warms as the threat does); a shot's lock goes amber as it is charged, red as it fires */
    .attack {
        --tone: var(--visor, #7ff6ff);
        --size: 5.4rem;
        /* how long the lock takes to fill: an enemy's is quick */
        --lock: 0.5s;
    }
    .attack.holding {
        --tone: #ffc23a;
    }
    .attack.firing,
    .attack.dissolving {
        --tone: #ff4b4b;
    }
    .scan {
        --tone: var(--visor, #7ff6ff);
        --size: 6rem;
        /* the visor's own: it scans, fills and locks, then holds the lock while it glitches */
        --lock: 1.4s;
    }
    :where(.lockon > *) {
        position: absolute;
        left: 0;
        top: 0;
        translate: -50% -50%;
    }
    .frame {
        width: var(--size);
        height: var(--size);
        filter: drop-shadow(0 0 6px color-mix(in srgb, var(--tone) 70%, transparent));
    }
    .look {
        opacity: calc(0.25 + var(--sure) * 0.75);
    }
    /* the corners: four brackets, each an L of two edges; they lengthen and round into arcs, and the square becomes a circle */
    .c {
        position: absolute;
        width: var(--arm);
        height: var(--arm);
        border: 0 solid var(--tone);
    }
    .tl {
        top: 0;
        left: 0;
        border-top-width: 2px;
        border-left-width: 2px;
        border-top-left-radius: var(--round);
    }
    .tr {
        top: 0;
        right: 0;
        border-top-width: 2px;
        border-right-width: 2px;
        border-top-right-radius: var(--round);
    }
    .bl {
        bottom: 0;
        left: 0;
        border-bottom-width: 2px;
        border-left-width: 2px;
        border-bottom-left-radius: var(--round);
    }
    .br {
        bottom: 0;
        right: 0;
        border-bottom-width: 2px;
        border-right-width: 2px;
        border-bottom-right-radius: var(--round);
    }
    /* the inner bracket: smaller, turning against the outer */
    .inner {
        position: absolute;
        inset: 24%;
        --arm: 34%;
        opacity: 0.8;
    }
    .inner .c {
        border-width: 0;
    }
    .inner .tl {
        border-top-width: 1px;
        border-left-width: 1px;
    }
    .inner .tr {
        border-top-width: 1px;
        border-right-width: 1px;
    }
    .inner .bl {
        border-bottom-width: 1px;
        border-left-width: 1px;
    }
    .inner .br {
        border-bottom-width: 1px;
        border-right-width: 1px;
    }

    /* attack: the brackets lengthen and round until the square is a circle; the inner one turns a quarter; vectors run in */
    .attack .frame > .c,
    .attack .inner {
        animation: round var(--lock) linear both;
    }
    .attack .inner {
        animation: round-turn var(--lock) linear both;
    }
    .attack.holding .frame {
        animation: hum 0.12s linear infinite alternate;
    }
    /* scan: it closes once, round to a circle, and is locked; then it holds, glitching: the colours split and it flickers */
    .scan .frame > .c,
    .scan .inner {
        animation: round var(--lock) linear both;
    }
    .scan .inner {
        animation: round-turn var(--lock) linear both;
    }
    .scan .frame {
        animation: glitch-hold 0.37s steps(3) var(--lock) infinite;
    }
    /* a process coming at you: the same scan, but it can lock on it, so it holds steady (the shot turns this lock) */
    .scan.hostile .frame {
        animation: none;
    }
    .sweep {
        left: 0;
        top: 0;
        width: 100%;
        height: 2px;
        translate: 0 0;
        background: linear-gradient(90deg, transparent, var(--tone), transparent);
        animation: sweep 1.2s linear infinite;
    }
    .vec {
        left: 50%;
        top: 50%;
        width: 2.2rem;
        height: 1px;
        background: linear-gradient(90deg, transparent, var(--tone));
        transform-origin: 0 50%;
        transform: rotate(var(--a)) translateX(4rem);
        animation: close var(--lock) linear both;
    }
    .scan .vec {
        animation: close var(--lock) linear both;
    }
    .dot {
        left: 50%;
        top: 50%;
        translate: -50% -50%;
        width: 0.45rem;
        height: 0.45rem;
        border-radius: 50%;
        background: var(--tone);
        box-shadow: 0 0 8px var(--tone);
    }
    /* rings pulse out of it once it is locked */
    .pulse {
        left: 50%;
        top: 50%;
        translate: -50% -50%;
        width: 100%;
        height: 100%;
        border-radius: 50%;
        border: 2px solid var(--tone);
        opacity: 0;
        animation: pulse-out 1s ease-out var(--lock) infinite;
    }
    .pulse.second {
        animation-delay: calc(var(--lock) + 0.5s);
    }
    .holding .pulse {
        animation-duration: 0.35s;
    }
    .scan .pulse {
        animation: pulse-stutter 0.9s steps(1) var(--lock) infinite;
    }
    .progress {
        top: calc(50% + var(--size) * 0.62);
        left: 0;
        width: calc(var(--size) * 0.9);
        height: 3px;
        background: color-mix(in srgb, var(--tone) 22%, transparent);
    }
    .progress u {
        display: block;
        height: 100%;
        background: var(--tone);
        box-shadow: 0 0 6px var(--tone);
        transform-origin: left;
        animation: fill var(--lock) linear both;
    }

    .label {
        top: calc(50% + var(--size) * 0.5 + 0.9rem);
        left: 0;
        white-space: nowrap;
        padding: 0.05rem 0.4rem;
        background: rgb(4 10 12 / 0.8);
        font-size: 0.7rem;
        letter-spacing: 0.15em;
        text-shadow: 0 0 6px var(--tone);
    }
    /* it found nothing: the brackets fall open and dim, the bar empties, the crosshair stops */
    .null {
        --tone: #ffb347;
    }
    .null .frame {
        animation: none;
        scale: 1.2;
        opacity: 0.7;
    }
    .null .frame > .c,
    .null .inner {
        animation: none;
        --arm: 14%;
        --round: 0%;
    }
    .null .vec,
    .null .pulse,
    .null .sweep,
    .null .dot {
        display: none;
    }
    .null .progress u {
        animation: none;
        transform: scaleX(0);
    }
    .nothing {
        color: var(--tone);
        animation: label-blink 0.6s steps(1) infinite;
    }
    @keyframes label-blink {
        50% {
            opacity: 0.4;
        }
    }
    .look .label {
        top: calc(50% + var(--size) * 0.5 + 0.35rem);
    }
    .attack .label {
        top: calc(50% + var(--size) * 0.5 + 1.2rem);
        color: var(--tone);
    }
    .scramble {
        display: grid;
        background: none;
        top: calc(50% + var(--size) * 0.5 + 1.2rem);
    }
    .scramble u {
        grid-area: 1 / 1;
        text-decoration: none;
        opacity: 0;
        animation: label-cycle 1.2s steps(1) infinite;
    }
    .scramble u:nth-child(2) {
        animation-delay: 0.3s;
    }
    .scramble u:nth-child(3) {
        animation-delay: 0.6s;
    }
    .scramble u:nth-child(4) {
        animation-delay: 0.9s;
    }
    @keyframes label-cycle {
        0% {
            opacity: 1;
        }
        25% {
            opacity: 0;
        }
    }
    @keyframes round {
        from {
            --arm: 28%;
            --round: 0%;
        }
        to {
            --arm: 50%;
            --round: 100%;
        }
    }
    @keyframes round-turn {
        from {
            --arm: 34%;
            --round: 0%;
            rotate: 0deg;
        }
        to {
            --arm: 50%;
            --round: 100%;
            rotate: 90deg;
        }
    }
    @keyframes close {
        from {
            opacity: 0.2;
            transform: rotate(var(--a)) translateX(4rem);
        }
        to {
            opacity: 1;
            transform: rotate(var(--a)) translateX(1.5rem);
        }
    }
    @keyframes fill {
        from {
            transform: scaleX(0);
        }
        to {
            transform: scaleX(1);
        }
    }
    @keyframes sweep {
        from {
            top: 0;
        }
        to {
            top: 100%;
        }
    }
    @keyframes pulse-out {
        from {
            opacity: 0.9;
            scale: 0.4;
        }
        to {
            opacity: 0;
            scale: 1.5;
        }
    }
    @keyframes pulse-stutter {
        0% {
            opacity: 0;
        }
        70% {
            opacity: 0.8;
            scale: 0.5;
        }
        78% {
            opacity: 0;
            scale: 1.4;
        }
    }
    @keyframes glitch-hold {
        0% {
            translate: -50% -50%;
            opacity: 1;
        }
        33% {
            translate: calc(-50% + 0.3rem) calc(-50% - 0.1rem);
            opacity: 0.6;
        }
        66% {
            translate: calc(-50% - 0.25rem) calc(-50% + 0.15rem);
            opacity: 1;
        }
    }
    @keyframes hum {
        to {
            filter: drop-shadow(0 0 10px var(--tone)) brightness(1.5);
        }
    }
    /* off the view: an arrow at the edge, toward it */
    .off .frame,
    .off .progress,
    .off .label {
        display: none;
    }
    .off::after {
        content: '';
        position: absolute;
        width: 1.6rem;
        height: 1.6rem;
        left: 0;
        top: 0;
        translate: -50% -50%;
        background: var(--tone);
        clip-path: polygon(0 0, 100% 50%, 0 100%, 25% 50%);
        rotate: var(--toward);
        filter: drop-shadow(0 0 6px var(--tone));
    }
    @media (prefers-reduced-motion: reduce) {
        .lockon *,
        .lockon::after {
            animation: none !important;
        }
        .attack {
            --arm: 50%;
            --round: 100%;
        }
        .scramble u:first-child {
            opacity: 1;
        }
        .vec {
            transform: rotate(var(--a)) translateX(1.5rem);
        }
    }
</style>
