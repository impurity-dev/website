<script lang="ts">
    import type { Settings } from '#lib/core/runtime/settings';
    import { untrack } from 'svelte';
    import { prefersReducedMotion } from 'svelte/motion';
    import type { Listens } from '#lib/core/messaging/channels';
    import type { WatcherEvents } from '#lib/kit/watcher/messages';
    import HudFigure from './HudFigure.svelte';
    import { decode } from '#lib/kit/watcher/hunt/decode';
    import { RULES } from '#lib/kit/watcher/hunt/rules';
    import { hudStatus, panelTone } from './status';
    import { WATCHER } from '#lib/kit/watcher/store';
    import { getScope } from '#lib/core/lifecycle/scope-context';

    const watcher = getScope().get(WATCHER);

    let { alias, events, settings }: { alias: string; events: Listens<WatcherEvents>; settings: Settings } = $props();

    const status = $derived(hudStatus($watcher));
    /** The panel wears the visor's colour for the state (the visor reads the same). */
    const tone = $derived(panelTone(status));

    /** Something startled your nerves (the first walk's man): the panel flickers its warnings and the pulse spikes, as hard as `level` (1 to 3). */
    const WARNINGS = ['SOMETHING STIRS', 'BEING WATCHED', 'IT SEES YOU', 'WARNING'];
    let alarm = $state<{ level: number } | undefined>(undefined);
    let warning = $state(0);
    $effect(() => {
        let off: ReturnType<typeof setTimeout> | undefined;
        let flick: ReturnType<typeof setInterval> | undefined;
        const stop = events.on('watcher.startled', ({ level }) => {
            alarm = { level };
            clearTimeout(off);
            clearInterval(flick);
            // (less motion: one steady warning, no flicker)
            if (!untrack(() => prefersReducedMotion.current)) flick = setInterval(() => (warning = (warning + 1) % WARNINGS.length), 130);
            else warning = 2;
            off = setTimeout(
                () => {
                    alarm = undefined;
                    clearInterval(flick);
                },
                700 + level * 600
            );
        });
        return () => {
            stop?.();
            clearTimeout(off);
            clearInterval(flick);
        };
    });

    /** How long a new status takes to come out of the noise. */
    const DECODE_MS = 450;
    const DECODE_STEP = 45;
    let shown = $state('');
    // on its own, so that only a new word restarts the effect, not every tick of the countdown
    const label = $derived(alarm ? WARNINGS[warning] : status.label);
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

<div
    class="hud {status.state}"
    class:critical={status.critical}
    class:startled={!!alarm}
    style:--spike={alarm?.level ?? 0}
    style:--tone={alarm ? undefined : tone}
    role="group"
    aria-label="identity status"
>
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
            <div class="risk">TRACE RISK: {alarm ? 'SPIKING' : status.risk}</div>
        </div>

        <HudFigure state={status.state} critical={status.critical} {settings} />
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
    /* two colours: the frame and glass are the visor's own; the heartbeat, the word and the figure wear the state's tone */
    .hud {
        --tone: #4cf28a;
        --frame: var(--visor, #7ff6ff);
        position: absolute;
        /* set into the visor's top right corner: the glass runs to the screen's edges, the frame closes round its other two */
        top: 0;
        right: 0;
        z-index: 5;
        width: 17.5rem;
        font-family: var(--font-mono);
        color: var(--frame);
        pointer-events: none;
        filter: drop-shadow(0 0 8px color-mix(in srgb, var(--frame) 45%, transparent));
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
    /* glass hung from the visor's rail: see-through, a thin border in the state's tone, one notch */
    .shell {
        --cut: 14px;
        position: relative;
        display: flex;
        gap: 0.6rem;
        padding: 0.5rem 0.5rem 0.5rem 0.75rem;
        background:
            repeating-linear-gradient(0deg, color-mix(in srgb, var(--frame) 7%, transparent) 0 1px, transparent 1px 3px) padding-box,
            linear-gradient(270deg, rgba(4, 12, 16, 0.86), rgba(4, 12, 16, 0.4)) padding-box,
            color-mix(in srgb, var(--frame) 55%, transparent);
        border: 1px solid transparent;
        border-top: 0;
        border-right: 0;
        padding-top: 0.85rem;
        clip-path: polygon(0 0, 100% 0, 100% 100%, var(--cut) 100%, 0 calc(100% - var(--cut)));
        box-shadow: inset 0 0 1.6rem color-mix(in srgb, var(--frame) 18%, transparent);
        transition: background 0.3s;
    }
    /* the frame's own fittings: ticks along its foot, a lit edge where it meets the glass, a bolt in each corner */
    .shell::before {
        content: '';
        position: absolute;
        left: calc(var(--cut) + 0.4rem);
        right: 0.5rem;
        bottom: 0.18rem;
        height: 0.22rem;
        background: repeating-linear-gradient(90deg, color-mix(in srgb, var(--frame) 70%, transparent) 0 1px, transparent 1px 0.45rem);
        opacity: 0.7;
    }
    .shell::after {
        content: '';
        position: absolute;
        top: 0.3rem;
        left: 0.35rem;
        width: 0.28rem;
        height: 0.28rem;
        border-radius: 50%;
        background: color-mix(in srgb, var(--frame) 70%, transparent);
        box-shadow: 0 0 5px var(--frame);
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
        background: var(--frame);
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
        color: var(--tone);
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
        stroke-width: 2;
        /* the heartbeat is the panel's colour: a glow of it, and a wash of it under the line */
        filter: drop-shadow(0 0 4px var(--tone));
        background: linear-gradient(0deg, color-mix(in srgb, var(--tone) 22%, transparent), transparent 70%);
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
    /* startled: the pulse races and spikes, the panel flickers red */
    .startled {
        --tone: #ff2a3c;
        --frame: #ff2a3c;
        animation: startle 0.16s steps(1) infinite;
    }
    .startled .vitals {
        --beat: 0.18s;
        transform: scaleY(calc(1 + var(--spike) * 0.6));
    }
    @keyframes startle {
        0% {
            opacity: 1;
        }
        25% {
            opacity: 0.4;
        }
        50% {
            opacity: 1;
            transform: translateX(2px);
        }
        75% {
            opacity: 0.6;
            transform: translateX(-2px);
        }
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
    }

    @media (prefers-reduced-motion: reduce) {
        .hud,
        .hud :global(*) {
            animation: none !important;
        }
        .pulse {
            display: none;
        }
    }
</style>
