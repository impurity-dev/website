<!--
  The visor's alert (owner, 2026-12-24), drawn as the visor is, in vector: hairline rules along the top and bottom of the glass with
  ticks, a thin chamfered outline for the plate with its words, outlined chevrons pulsing down both sides. It takes the visor's own
  colour, which turns amber for a warning and red for danger (`Visor.svelte` `data-alarm`). Starts at once, no fade-in.
-->
<script lang="ts">
    let { kind, level = 1, words }: { kind: 'warning' | 'danger' | 'impact'; level?: number; words: string } = $props();
</script>

<div class="alert {kind}" style:--level={level} role="alert">
    <i class="rule top"></i>
    <i class="rule bottom"></i>
    {#each ['left', 'right'] as side (side)}
        <svg class="side {side}" viewBox="0 0 24 90" aria-hidden="true">
            {#each [0, 1, 2] as i (i)}<path class="chev" style:animation-delay="{i * 0.2}s" d="M3 {4 + i * 30}h10l8 11-8 11H3l8-11z" />{/each}
        </svg>
    {/each}
    <div class="plate">
        <svg viewBox="0 0 300 54" preserveAspectRatio="none" aria-hidden="true">
            <path d="M16 1h268l15 26-15 26H16L1 27z" /><path class="inner" d="M24 6h252l11 21-11 21H24L13 27z" />
        </svg>
        <b>{kind === 'impact' ? 'IMPACT' : kind === 'danger' ? '⚠ DANGER' : '⚠ WARNING'}</b>
        <small>{words}</small>
    </div>
</div>

<style>
    .alert {
        --hot: var(--visor, #7ff6ff);
        position: absolute;
        inset: 0;
        pointer-events: none;
        box-shadow: inset 0 0 7vmin 0 color-mix(in srgb, var(--hot) calc(var(--level) * 55%), transparent);
        animation: frame-flash 0.32s steps(2) infinite;
    }
    .danger,
    .impact {
        --hot: var(--visor, #ff3b3b);
    }
    .impact {
        animation: impact 0.5s ease-out both;
    }
    /* hairline rules with ticks, running */
    .rule {
        position: absolute;
        left: 0;
        right: 0;
        height: 0.5rem;
        border-top: 1px solid var(--hot);
        background: repeating-linear-gradient(90deg, var(--hot) 0 1px, transparent 1px 0.7rem);
        background-size: 200% 100%;
        opacity: 0.85;
        animation: run 0.9s linear infinite;
        filter: drop-shadow(0 0 3px var(--hot));
    }
    .top {
        top: 0.45rem;
    }
    .bottom {
        bottom: calc(var(--dock-height, 0px) + 0.45rem);
        transform: scaleY(-1);
        animation-direction: reverse;
    }
    /* outlined chevrons down the sides, pointing in, chasing each other */
    .side {
        position: absolute;
        top: 34%;
        width: 1.7rem;
        height: auto;
        fill: none;
        stroke: var(--hot);
        stroke-width: 1.4;
        stroke-linejoin: miter;
        filter: drop-shadow(0 0 3px var(--hot));
    }
    .left {
        left: 0.9rem;
    }
    .right {
        right: 0.9rem;
        transform: scaleX(-1);
    }
    .chev {
        animation: chase 0.6s steps(1) infinite;
    }
    /* the plate: a thin chamfered outline, struck in at once, its words in it */
    .plate {
        position: absolute;
        top: 3.2rem;
        left: 50%;
        translate: -50% 0;
        min-width: 17rem;
        padding: 0.5rem 2.2rem 0.55rem;
        text-align: center;
        color: var(--hot);
        text-shadow: 0 0 8px var(--hot);
        background: color-mix(in srgb, var(--hot) 8%, transparent);
        clip-path: polygon(1.2rem 0, calc(100% - 1.2rem) 0, 100% 50%, calc(100% - 1.2rem) 100%, 1.2rem 100%, 0 50%);
        animation: slam 0.14s cubic-bezier(0.2, 1.6, 0.4, 1) both;
    }
    .plate svg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        fill: none;
        stroke: var(--hot);
        stroke-width: 1.2;
        vector-effect: non-scaling-stroke;
    }
    .plate svg path {
        vector-effect: non-scaling-stroke;
    }
    .plate .inner {
        stroke-width: 0.6;
        opacity: 0.55;
    }
    .plate b {
        position: relative;
        display: block;
        font-size: 1.05rem;
        font-weight: 400;
        letter-spacing: 0.4em;
    }
    .plate small {
        position: relative;
        display: block;
        font-size: 0.55rem;
        letter-spacing: 0.4em;
        opacity: 0.85;
    }
    @keyframes frame-flash {
        50% {
            box-shadow: inset 0 0 3.5vmin 0 color-mix(in srgb, var(--hot) calc(var(--level) * 25%), transparent);
        }
    }
    @keyframes run {
        to {
            background-position: 1.4rem 0;
        }
    }
    @keyframes chase {
        0% {
            opacity: 1;
        }
        33% {
            opacity: 0.2;
        }
    }
    @keyframes slam {
        from {
            scale: 1.6;
            opacity: 0;
        }
        to {
            scale: 1;
            opacity: 1;
        }
    }
    @keyframes impact {
        from {
            background: color-mix(in srgb, var(--hot) 35%, transparent);
        }
        to {
            background: transparent;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .alert,
        .rule,
        .chev,
        .plate {
            animation: none;
        }
    }
</style>
