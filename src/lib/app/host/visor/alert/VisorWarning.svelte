<!--
  A mech-style game alert (owner, 2026-12-23): hazard-striped bars along the top and bottom of the glass, a chamfered plate
  that slams in with its words, chevrons pulsing down both sides. It lays its own danger colours over the glass and leaves the
  visor's colour alone. Starts at once, no fade-in: it is what tells you something is wrong.
-->
<script lang="ts">
    let { kind, level = 1, words }: { kind: 'warning' | 'danger' | 'impact'; level?: number; words: string } = $props();
</script>

<div class="alert {kind}" style:--level={level} role="alert">
    <i class="bar top"></i>
    <i class="bar bottom"></i>
    <i class="side left"><u></u><u></u><u></u></i>
    <i class="side right"><u></u><u></u><u></u></i>
    <div class="plate">
        <b>{kind === 'impact' ? 'IMPACT' : kind === 'danger' ? '⚠ DANGER' : '⚠ WARNING'}</b>
        <small>{words}</small>
    </div>
</div>

<style>
    .alert {
        --hot: #ff9a2e;
        --dark: #1a0d00;
        position: absolute;
        inset: 0;
        pointer-events: none;
        box-shadow: inset 0 0 9vmin 1vmin color-mix(in srgb, var(--hot) calc(var(--level) * 80%), transparent);
        animation: frame-flash 0.32s steps(2) infinite;
    }
    .danger,
    .impact {
        --hot: #ff3b3b;
        --dark: #200404;
    }
    .impact {
        animation: impact 0.5s ease-out both;
    }
    /* hazard stripes, running */
    .bar {
        position: absolute;
        left: 0;
        right: 0;
        height: 0.85rem;
        background: repeating-linear-gradient(-45deg, var(--hot) 0 0.7rem, var(--dark) 0.7rem 1.4rem);
        background-size: 200% 100%;
        opacity: 0.9;
        animation: run 0.7s linear infinite;
    }
    .top {
        top: 0;
    }
    .bottom {
        bottom: var(--dock-height, 0px);
        animation-direction: reverse;
    }
    /* chevrons down the sides, pointing in, chasing each other */
    .side {
        position: absolute;
        top: 36%;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
    }
    .left {
        left: 0.9rem;
    }
    .right {
        right: 0.9rem;
    }
    .side u {
        width: 1.6rem;
        height: 1.1rem;
        background: var(--hot);
        clip-path: polygon(0 0, 55% 0, 100% 50%, 55% 100%, 0 100%, 45% 50%);
        animation: chase 0.6s steps(1) infinite;
    }
    .right u {
        transform: scaleX(-1);
    }
    .side u:nth-child(2) {
        animation-delay: 0.2s;
    }
    .side u:nth-child(3) {
        animation-delay: 0.4s;
    }
    /* the plate: chamfered, struck in at once, its words under it */
    .plate {
        position: absolute;
        top: 3.4rem;
        left: 50%;
        translate: -50% 0;
        min-width: 17rem;
        padding: 0.45rem 2.2rem 0.5rem;
        text-align: center;
        color: #fff;
        background: linear-gradient(180deg, color-mix(in srgb, var(--hot) 70%, black), color-mix(in srgb, var(--hot) 35%, black));
        border-top: 2px solid #fff;
        border-bottom: 2px solid var(--hot);
        clip-path: polygon(1.2rem 0, calc(100% - 1.2rem) 0, 100% 50%, calc(100% - 1.2rem) 100%, 1.2rem 100%, 0 50%);
        text-shadow: 0 0 10px var(--hot);
        animation: slam 0.14s cubic-bezier(0.2, 1.6, 0.4, 1) both;
    }
    .plate b {
        display: block;
        font-size: 1.15rem;
        letter-spacing: 0.4em;
    }
    .plate small {
        display: block;
        font-size: 0.55rem;
        letter-spacing: 0.4em;
        opacity: 0.9;
    }
    @keyframes frame-flash {
        50% {
            box-shadow: inset 0 0 4vmin 0 color-mix(in srgb, var(--hot) calc(var(--level) * 30%), transparent);
        }
    }
    @keyframes run {
        to {
            background-position: 2.9rem 0;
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
            background: color-mix(in srgb, var(--hot) 45%, transparent);
        }
        to {
            background: transparent;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .alert,
        .bar,
        .side u,
        .plate {
            animation: none;
        }
    }
</style>
