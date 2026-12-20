<script lang="ts">
    import type { Settings } from '#lib/core/runtime/settings';
    import { Portrait } from '#lib/kit/identity/ui';
    import { Face } from '#lib/kit/face/ui';
    import type { Emotion } from '#lib/kit/face';
    import type { HudState } from './status';

    let { state, critical, settings }: { state: HudState; critical: boolean; settings: Settings } = $props();

    /** Alarm widens your eyes. */
    const PUPIL: Record<HudState, number> = {
        secure: 2.8,
        noticed: 3.6,
        scanning: 4.4,
        exposed: 5.2,
        traced: 0,
        ghost: 0
    };

    /** How you look as it closes in: calm while hidden, afraid when it sees you. */
    const FEEL: Record<HudState, Emotion> = {
        secure: 'calm',
        noticed: 'uneasy',
        scanning: 'alarmed',
        exposed: 'afraid',
        traced: 'glitch',
        ghost: 'determined'
    };
</script>

<div class="id {state}" class:critical aria-hidden="true">
    <div class="figure alive">
        <Face {settings} emotion={FEEL[state]} seed={11} />
    </div>
    {#if state === 'exposed' || state === 'traced'}
        <!-- torn copies of the face slip sideways: the picture of you is breaking up -->
        <div class="figure torn upper"><Portrait pupil={PUPIL[state]} /></div>
        <div class="figure torn lower"><Portrait pupil={PUPIL[state]} /></div>
    {/if}
    <div class="scanline"></div>
    {#if state === 'scanning' || state === 'exposed'}
        <svg class="reticle" viewBox="0 0 100 100">
            <circle cx="50" cy="42" r="27" />
            <path d="M50 6v16M50 62v16M14 42h16M70 42h16" />
        </svg>
    {/if}
    {#if state === 'noticed' || state === 'scanning'}
        <!-- something has an eye on you -->
        <svg class="watching" viewBox="0 0 24 14">
            <path d="M1 7Q12 -5 23 7Q12 19 1 7Z" />
            <circle cx="12" cy="7" r="3" />
        </svg>
    {/if}
    {#if state === 'traced'}
        <svg class="strike" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d="M12 14L88 86M88 14L12 86" />
        </svg>
    {/if}
    <svg class="hexframe" viewBox="0 0 100 100" preserveAspectRatio="none">
        <polygon points="50,2 96,25 96,75 50,98 4,75 4,25" />
    </svg>
</div>

<style>
    .id {
        position: relative;
        width: 4.6rem;
        height: 5rem;
        flex: none;
        overflow: hidden;
        /* the person in the visor: a hexagonal cameo */
        clip-path: polygon(50% 0, 98% 25%, 98% 75%, 50% 100%, 2% 75%, 2% 25%);
        background:
            repeating-linear-gradient(0deg, transparent 0 3px, color-mix(in srgb, var(--tone) 9%, transparent) 3px 4px),
            radial-gradient(circle at 50% 40%, color-mix(in srgb, var(--tone) 18%, transparent), transparent 75%);
    }
    .figure {
        --mesh-opacity: 0.42;
        position: absolute;
        inset: 3px 4px 0;
    }
    /* the face is you: it breathes, and feels what is happening (see `Face`) */
    .alive {
        animation: breathe 4.4s ease-in-out infinite;
    }
    .exposed .alive {
        animation: tremble 0.18s steps(2) infinite;
    }
    @keyframes breathe {
        50% {
            transform: translateY(-1.5px) scale(1.025);
        }
    }
    @keyframes tremble {
        50% {
            transform: translateX(1px);
        }
    }
    .hexframe {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        fill: none;
        stroke: var(--tone);
        stroke-width: 2.5;
        vector-effect: non-scaling-stroke;
        filter: drop-shadow(0 0 3px var(--tone));
    }
    .scanline {
        position: absolute;
        left: 0;
        right: 0;
        height: 1px;
        background: var(--tone);
        box-shadow: 0 0 8px 2px var(--tone);
        opacity: 0.55;
        animation: scan 4s ease-in-out infinite alternate;
    }
    .noticed .scanline {
        animation-duration: 2.2s;
    }
    .scanning .scanline {
        opacity: 1;
        animation-duration: 1.1s;
    }
    .exposed .scanline,
    .traced .scanline,
    .ghost .scanline {
        display: none;
    }
    @keyframes scan {
        from {
            top: 4%;
        }
        to {
            top: 94%;
        }
    }

    .reticle,
    .strike,
    .watching {
        position: absolute;
        fill: none;
        stroke: var(--tone);
        stroke-width: 1.5;
    }
    .reticle,
    .strike {
        inset: 0;
        width: 100%;
        height: 100%;
    }
    .reticle {
        transform-origin: 50% 42%;
    }
    .scanning .reticle {
        stroke-dasharray: 9 5;
        animation: hunt 3s ease-in-out infinite;
    }
    .exposed .reticle {
        stroke: #fff;
        animation: lock 0.85s ease-out infinite;
    }
    @keyframes hunt {
        0%,
        100% {
            transform: translate(-14%, -6%) scale(1.15);
        }
        33% {
            transform: translate(12%, 8%) scale(0.95);
        }
        66% {
            transform: translate(6%, -10%) scale(1.05);
        }
    }
    @keyframes lock {
        from {
            transform: scale(1.35);
        }
        45%,
        to {
            transform: scale(0.92);
        }
    }
    .watching {
        top: 3px;
        right: 4px;
        width: 18px;
        height: 11px;
        stroke-width: 2;
        animation: blink 2.4s steps(1) infinite;
    }
    .watching circle {
        fill: var(--tone);
        stroke: none;
    }
    @keyframes blink {
        92% {
            opacity: 0.1;
        }
    }
    .strike {
        stroke-width: 3;
        vector-effect: non-scaling-stroke;
    }

    .torn {
        color: #fff;
        opacity: 0.55;
    }
    .upper {
        clip-path: inset(24% 0 62% 0);
        animation: tear 1.3s steps(1) infinite;
    }
    .lower {
        clip-path: inset(58% 0 30% 0);
        animation: tear 1.7s steps(1) -0.6s infinite reverse;
    }
    @keyframes tear {
        0% {
            transform: translateX(0);
        }
        30% {
            transform: translateX(6px);
        }
        55% {
            transform: translateX(-5px);
        }
        75% {
            transform: translateX(2px);
        }
    }
    .traced .figure:first-child {
        opacity: 0.35;
    }
    .ghost .figure {
        opacity: 0.65;
        animation: fade 3.6s ease-in-out infinite;
    }
    @keyframes fade {
        50% {
            opacity: 0.2;
        }
    }
    .critical .hexframe {
        animation: low 1.4s ease-in-out infinite;
    }
    @keyframes low {
        50% {
            opacity: 0.35;
        }
    }

    /* small screens keep the face and the numbers */
    @media (max-width: 640px) {
        .id {
            width: 3.8rem;
            height: 3.8rem;
        }
    }
</style>
