<script lang="ts">
    import type { Settings } from '#lib/core/settings';
    import { untrack } from 'svelte';
    import { prefersReducedMotion } from 'svelte/motion';
    import type { Listens } from '#lib/core/messaging/channels';
    import type { WatcherEvents } from './messages';
    import { Portrait } from '#lib/kit/identity/ui';
    import { Face } from '#lib/kit/face/ui';
    import type { Emotion } from '#lib/kit/face';
    import { decode } from './decode';
    import { RULES } from './rules';
    import { hudStatus, type HudState } from './status';
    import { WATCHER } from './store';
    import { getScope } from '#lib/core/scope-context';

    const watcher = getScope().get(WATCHER);

    let { alias, events, settings }: { alias: string; events: Listens<WatcherEvents>; settings: Settings } = $props();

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

    const status = $derived(hudStatus($watcher));

    /** How long a new status takes to come out of the noise. */
    const DECODE_MS = 450;
    const DECODE_STEP = 45;
    let shown = $state('');
    // on its own, so that only a new word restarts the effect, not every tick of the countdown
    const label = $derived(status.label);
    $effect(() => {
        const word = label;
        if (untrack(() => prefersReducedMotion.current)) {
            shown = word;
            return;
        }
        let elapsed = 0;
        shown = decode(word, 0);
        const timer = setInterval(() => {
            elapsed += DECODE_STEP;
            shown = decode(word, elapsed / DECODE_MS);
            if (elapsed >= DECODE_MS) clearInterval(timer);
        }, DECODE_STEP);
        return () => clearInterval(timer);
    });

    /** Four heartbeats side by side, each 30 units wide, so one can scroll by and wrap. */
    const BEATS = Array.from({ length: 5 }, (_, i) => {
        const x = i * 30;
        return `L${x + 9} 8L${x + 11} 5L${x + 13} 8L${x + 15} 8L${x + 17} 1L${x + 20} 15L${x + 22} 8L${x + 30} 8`;
    }).join('');
    const flat = $derived(status.state === 'traced');

    /** The last hit or escape, flashed once across the panel. */
    let pulse = $state<{ kind: 'hit' | 'gain'; id: number } | undefined>(undefined);
    let pulses = 0;
    $effect(() =>
        events.on('watcher.acted', ({ what }) => {
            if (what === 'seen') pulse = { kind: 'hit', id: ++pulses };
            if (what === 'evaded') pulse = { kind: 'gain', id: ++pulses };
        })
    );
</script>

<div class="hud {status.state}" class:critical={status.critical} role="group" aria-label="identity status">
    <div class="shell">
        <div class="readout">
            <div class="alias"><i class="live" aria-hidden="true"></i>{alias}</div>
            <!-- the scramble is for the eyes only; the real word is announced -->
            {#key label}
                <div class="state" aria-hidden="true">{shown}</div>
            {/key}
            <div class="spoken" role="status">{label}</div>
            <!-- your vitals: the pulse quickens as it closes in (the signal itself is on the cursor) -->
            <svg class="vitals" viewBox="0 0 120 16" preserveAspectRatio="none" aria-hidden="true">
                <path d={flat ? 'M0 8H150' : `M0 8${BEATS}`} />
            </svg>
            <div class="risk">TRACE RISK: {status.risk}</div>
        </div>

        <div class="id" aria-hidden="true">
            <div class="figure alive">
                <Face {settings} emotion={FEEL[status.state]} seed={11} />
            </div>
            {#if status.state === 'exposed' || status.state === 'traced'}
                <!-- torn copies of the face slip sideways: the picture of you is breaking up -->
                <div class="figure torn upper"><Portrait pupil={PUPIL[status.state]} /></div>
                <div class="figure torn lower"><Portrait pupil={PUPIL[status.state]} /></div>
            {/if}
            <div class="scanline"></div>
            {#if status.state === 'scanning' || status.state === 'exposed'}
                <svg class="reticle" viewBox="0 0 100 100">
                    <circle cx="50" cy="42" r="27" />
                    <path d="M50 6v16M50 62v16M14 42h16M70 42h16" />
                </svg>
            {/if}
            {#if status.state === 'noticed' || status.state === 'scanning'}
                <!-- something has an eye on you -->
                <svg class="watching" viewBox="0 0 24 14">
                    <path d="M1 7Q12 -5 23 7Q12 19 1 7Z" />
                    <circle cx="12" cy="7" r="3" />
                </svg>
            {/if}
            {#if status.state === 'traced'}
                <svg class="strike" viewBox="0 0 100 100" preserveAspectRatio="none">
                    <path d="M12 14L88 86M88 14L12 86" />
                </svg>
            {/if}
            <svg class="hexframe" viewBox="0 0 100 100" preserveAspectRatio="none">
                <polygon points="50,2 96,25 96,75 50,98 4,75 4,25" />
            </svg>
        </div>
    </div>

    {#key pulse?.id}
        {#if pulse}
            <div class="pulse {pulse.kind}" aria-hidden="true">
                {pulse.kind === 'hit' ? `-${RULES.damage}` : `+${RULES.reward}`}
            </div>
        {/if}
    {/key}
</div>

<style>
    .hud {
        --tone: #3ef2d0;
        position: absolute;
        /* flush with the visor's rail: its top edge is the rail's end */
        top: 0.35rem;
        right: 0.35rem;
        z-index: 5;
        width: 17.5rem;
        font-family: var(--font-mono);
        color: var(--tone);
        pointer-events: none;
        filter: drop-shadow(0 0 8px color-mix(in srgb, var(--tone) 45%, transparent));
    }
    /* it assembles itself when it first appears */
    .shell {
        animation: assemble 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) backwards;
    }
    @keyframes assemble {
        0% {
            opacity: 0;
            transform: scaleY(0.04);
        }
        40% {
            opacity: 1;
            transform: scaleY(0.04);
        }
        100% {
            transform: none;
        }
    }
    .noticed {
        --tone: #ffc23a;
    }
    .scanning {
        --tone: #ff7a2a;
    }
    .exposed,
    .traced,
    .critical.secure {
        --tone: #ff2a3c;
    }
    .ghost {
        --tone: #a79fd0;
    }

    /* glass hung from the visor's rail: see-through, a thin border in the state's tone, one notch */
    .shell {
        --cut: 14px;
        position: relative;
        display: flex;
        gap: 0.6rem;
        padding: 0.5rem 0.5rem 0.5rem 0.75rem;
        background:
            linear-gradient(270deg, rgba(4, 12, 16, 0.78), rgba(4, 12, 16, 0.35)) padding-box,
            color-mix(in srgb, var(--tone) 55%, transparent);
        border: 1px solid transparent;
        clip-path: polygon(0 0, 100% 0, 100% 100%, var(--cut) 100%, 0 calc(100% - var(--cut)));
        transition: background 0.3s;
    }

    .readout {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 0.2rem;
        text-align: right;
    }
    .alias {
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        font-size: 0.68rem;
        letter-spacing: 0.08em;
        color: #e9e2e6;
    }
    .spoken {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
    }
    .live {
        display: inline-block;
        width: 5px;
        height: 5px;
        margin-right: 0.4rem;
        vertical-align: 1px;
        background: var(--tone);
        animation: live 1.6s steps(1) infinite;
    }
    @keyframes live {
        60% {
            opacity: 0.15;
        }
    }
    .state {
        /* each new word jolts in */
        animation: jolt 0.35s steps(1);
        font-size: 0.85rem;
        font-weight: bold;
        letter-spacing: 0.16em;
        text-shadow: 0 0 10px var(--tone);
    }
    @keyframes jolt {
        0% {
            transform: translateX(-5px);
            text-shadow:
                3px 0 #ff2a3c,
                -3px 0 #3ef2d0;
        }
        35% {
            transform: translateX(4px);
        }
        65% {
            transform: translateX(-2px);
        }
        100% {
            transform: none;
        }
    }
    /* your pulse: it quickens as it closes in */
    .vitals {
        --beat: 1.5s;
        flex: 1;
        min-width: 0;
        height: 13px;
        align-self: center;
        overflow: hidden;
        fill: none;
        stroke: var(--tone);
        stroke-width: 1.2;
        -webkit-mask-image: linear-gradient(90deg, transparent, #000 45%);
        mask-image: linear-gradient(90deg, transparent, #000 45%);
    }
    .vitals path {
        vector-effect: non-scaling-stroke;
        animation: beat var(--beat) linear infinite;
    }
    .noticed .vitals,
    .critical .vitals {
        --beat: 1s;
    }
    .scanning .vitals {
        --beat: 0.65s;
    }
    .exposed .vitals {
        --beat: 0.38s;
    }
    .ghost .vitals {
        --beat: 3.4s;
        opacity: 0.45;
    }
    @keyframes beat {
        to {
            transform: translateX(-30px);
        }
    }

    .risk {
        font-size: 0.55rem;
        letter-spacing: 0.2em;
        opacity: 0.75;
    }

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

    .pulse {
        position: absolute;
        top: calc(100% + 0.2rem);
        right: 0.2rem;
        font-size: 1.2rem;
        font-weight: bold;
        text-shadow: 0 0 10px currentColor;
        animation: drift 1.8s ease-out forwards;
    }
    .hit {
        color: #ff2a3c;
    }
    .gain {
        color: #3ef2d0;
    }
    @keyframes drift {
        from {
            opacity: 1;
        }
        70% {
            opacity: 1;
        }
        to {
            opacity: 0;
            transform: translateY(10px);
        }
    }

    /* small screens keep the face and the numbers */
    @media (max-width: 640px) {
        .hud {
            width: 11.5rem;
        }
        .alias,
        .risk {
            display: none;
        }
        .state {
            font-size: 0.68rem;
        }
        .id {
            width: 3.8rem;
            height: 3.8rem;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .hud :global(*) {
            animation: none !important;
        }
        .pulse {
            display: none;
        }
    }
</style>
