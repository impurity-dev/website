<!-- The cursor: your signal round its left, an open event's time round its right. -->
<script lang="ts">
    import type { Visor } from '#lib/app/host/host';
    import { BEAM_COLOUR } from '#lib/engine/effects/beam-colour';
    import { SIGNAL_ARC, TIME_ARC, type signalGauge, type timeGauge } from './gauge';

    /** What the readout under the cursor says of the shot, part by part: charging, then charged, then away. */
    const SAYS = {
        charging: 'CHARGING',
        holding: 'CHARGED',
        firing: 'FIRE',
        dissolving: 'TARGET ERASED',
        recoiling: 'TARGET ERASED',
        recharging: 'RECHARGING'
    } as const;

    let {
        sees,
        sig,
        time,
        max
    }: {
        sees: Visor;
        /** The signal's ring (`signalGauge`). */
        sig: ReturnType<typeof signalGauge>;
        /** The open event's ring (`timeGauge`), if one is open. */
        time: ReturnType<typeof timeGauge> | undefined;
        /** What full signal is. */
        max: number;
    } = $props();
</script>

<!-- the cursor, with your signal round its left and an open event's time round its right -->
<div class="centre" class:held={!!sees.lock} style:left="{sees.cursor?.x ?? 50}%" style:top="{sees.cursor?.y ?? 50}%">
    <svg viewBox="-50 -50 100 100" aria-hidden="true">
        <path class="track" d={SIGNAL_ARC} pathLength="100" />
        <path class="fill" d={SIGNAL_ARC} pathLength="100" stroke-dasharray="{sig.fill * 100} 100" style:stroke={sig.tone} />
        <path class="track" d={TIME_ARC} pathLength="100" />
        {#if time}
            <path class="fill clock" d={TIME_ARC} pathLength="100" stroke-dasharray="{time.fill * 100} 100" style:stroke={time.tone} />
        {/if}
    </svg>
    <i class="diamond"></i>
    <!-- the deck's charge: a ring that gathers in on the core, flares as it fires, and fills again as it recharges -->
    {#if sees.shot}
        {#key sees.shot.phase}
            <span class="charge {sees.shot.phase}" style:--dur="{sees.shot.seconds}s" style:--beam={BEAM_COLOUR.css} data-phase={sees.shot.phase}>
                <b class="ring"></b><b class="rays"></b><b class="core"></b>
            </span>
        {/key}
        <!-- the readout: a bar filling as it charges, then CHARGED, then FIRE -->
        <span class="readout {sees.shot.phase}" style:--dur="{sees.shot.seconds}s" style:--beam={BEAM_COLOUR.css} role="status">
            {#if sees.shot.phase === 'charging' || sees.shot.phase === 'recharging'}
                {#key sees.shot.phase}<i class="bar"></i>{/key}
            {/if}
            <b>{SAYS[sees.shot.phase]}</b>
        </span>
    {/if}
    <span class="num left" style:color={sig.tone} role="meter" aria-label="signal" aria-valuenow={Math.round(sig.fill * max)} aria-valuemin="0" aria-valuemax={max}>
        <small>SIG</small>{sig.text}
    </span>
    {#if time}
        <span class="num right" style:color={time.tone}><small>T-</small>{time.text}</span>
    {/if}
</div>

<style>
    .centre {
        --ring: 5.5rem;
        position: absolute;
        left: 50%;
        top: 50%;
        width: var(--ring);
        height: var(--ring);
        transform: translate(-50%, -50%);
    }
    .centre svg {
        position: absolute;
        inset: 0;
        overflow: visible;
    }
    .centre path {
        fill: none;
        stroke-linecap: round;
        vector-effect: non-scaling-stroke;
    }
    .centre .track {
        stroke: color-mix(in srgb, var(--visor, #7ff6ff) 20%, transparent);
        stroke-width: 5px;
    }
    .centre .fill {
        stroke-width: 5px;
        filter: drop-shadow(0 0 3px currentColor);
        transition: stroke-dasharray 0.25s ease-out;
    }
    .centre .clock {
        transition: none;
    }
    .diamond {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 0.5rem;
        height: 0.5rem;
        transform: translate(-50%, -50%) rotate(45deg);
        border: 1px solid color-mix(in srgb, var(--visor, #7ff6ff) 55%, transparent);
    }
    .held .diamond {
        border-color: var(--visor, #7ff6ff);
    }
    /* the deck's charge, a kamehameha: far bigger than the cursor, gathering in on the core, which swells to a blaze */
    .charge {
        position: absolute;
        inset: -120%;
        pointer-events: none;
    }
    .charge b {
        position: absolute;
        left: 50%;
        top: 50%;
        border-radius: 50%;
        transform: translate(-50%, -50%);
    }
    .charge .ring {
        width: 100%;
        height: 100%;
        border: 3px solid var(--beam);
        box-shadow:
            0 0 28px var(--beam),
            inset 0 0 28px color-mix(in srgb, var(--beam) 55%, transparent);
    }
    /* rays spin in on it, like what is gathered round a charge */
    .charge .rays {
        width: 100%;
        height: 100%;
        background: repeating-conic-gradient(from 0deg, color-mix(in srgb, var(--beam) 70%, transparent) 0 3deg, transparent 3deg 22deg);
        mask: radial-gradient(circle, transparent 28%, #000 60%, transparent 72%);
        opacity: 0;
    }
    .charge .core {
        width: 24%;
        height: 24%;
        background: radial-gradient(circle, #fff 0 22%, var(--beam) 52%, transparent 70%);
        filter: drop-shadow(0 0 22px var(--beam));
    }
    .charging .ring {
        animation: gather var(--dur) cubic-bezier(0.3, 0, 0.7, 1) both;
    }
    .charging .rays {
        animation:
            spin-in var(--dur) cubic-bezier(0.3, 0, 0.7, 1) both,
            turn 0.8s linear infinite;
    }
    .charging .core {
        animation: swell var(--dur) ease-in both;
    }
    /* the pause: the charge at its fullest, humming */
    .holding .ring {
        transform: translate(-50%, -50%) scale(0.45);
        animation: hum 0.09s linear infinite alternate;
    }
    .holding .rays {
        opacity: 1;
        transform: translate(-50%, -50%) scale(0.6);
        animation: turn 0.4s linear infinite;
    }
    .holding .core {
        transform: translate(-50%, -50%) scale(1.7);
        animation: hum 0.09s linear infinite alternate;
    }
    /* away: a blinding flare as the beam leaves, then it clears */
    .firing .core {
        width: 60%;
        height: 60%;
        animation: blast var(--dur) ease-out both;
    }
    .firing .ring {
        animation: shock calc(var(--dur) * 1.6) ease-out both;
    }
    .firing .rays,
    .dissolving .rays {
        opacity: 0;
    }
    .dissolving .ring {
        animation: shock var(--dur) ease-out both;
        opacity: 0.4;
    }
    .dissolving .core,
    .recoiling .core,
    .recharging .core {
        display: none;
    }
    .recoiling .ring {
        display: none;
    }
    /* refilling: dim, coming back to full */
    .recharging .ring {
        animation: refill var(--dur) linear both;
    }
    @keyframes gather {
        from {
            transform: translate(-50%, -50%) scale(1.3);
            opacity: 0;
        }
        to {
            transform: translate(-50%, -50%) scale(0.45);
            opacity: 1;
        }
    }
    @keyframes spin-in {
        from {
            transform: translate(-50%, -50%) scale(1.4);
            opacity: 0;
        }
        to {
            transform: translate(-50%, -50%) scale(0.6);
            opacity: 1;
        }
    }
    @keyframes turn {
        to {
            rotate: 360deg;
        }
    }
    @keyframes swell {
        from {
            transform: translate(-50%, -50%) scale(0.05);
        }
        to {
            transform: translate(-50%, -50%) scale(1.7);
        }
    }
    @keyframes hum {
        to {
            filter: brightness(1.5);
            scale: 1.08;
        }
    }
    @keyframes blast {
        from {
            opacity: 1;
            transform: translate(-50%, -50%) scale(1.7);
        }
        to {
            opacity: 0;
            transform: translate(-50%, -50%) scale(4.2);
        }
    }
    @keyframes shock {
        from {
            opacity: 1;
            transform: translate(-50%, -50%) scale(0.5);
        }
        to {
            opacity: 0;
            transform: translate(-50%, -50%) scale(1.5);
        }
    }
    @keyframes refill {
        from {
            opacity: 0.1;
            transform: translate(-50%, -50%) scale(0.2);
        }
        to {
            opacity: 0.55;
            transform: translate(-50%, -50%) scale(0.45);
        }
    }
    .readout {
        position: absolute;
        top: calc(100% + 4.2rem);
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.3rem;
        color: var(--beam);
        font-size: 0.75rem;
        letter-spacing: 0.3em;
        white-space: nowrap;
        text-shadow: 0 0 8px var(--beam);
        pointer-events: none;
    }
    .readout .bar {
        display: block;
        position: relative;
        width: 9rem;
        height: 0.25rem;
        background: color-mix(in srgb, var(--beam) 18%, transparent);
    }
    .readout .bar::after {
        content: '';
        position: absolute;
        inset: 0;
        background: var(--beam);
        box-shadow: 0 0 6px var(--beam);
        transform-origin: left;
        animation: fill-bar var(--dur) linear both;
    }
    .readout.recharging {
        opacity: 0.55;
    }
    .readout.holding b {
        animation: charged 0.18s steps(2) infinite;
        text-shadow: 0 0 14px var(--beam);
    }
    .readout.firing b {
        font-size: 1rem;
    }
    @keyframes fill-bar {
        from {
            transform: scaleX(0);
        }
        to {
            transform: scaleX(1);
        }
    }
    @keyframes charged {
        50% {
            opacity: 0.45;
        }
    }
    .num {
        position: absolute;
        top: 50%;
        display: flex;
        flex-direction: column;
        font-size: 0.7rem;
        line-height: 1;
        letter-spacing: 0.05em;
        transform: translateY(-50%);
        text-shadow: 0 0 6px currentColor;
    }
    .num small {
        font-size: 0.45rem;
        letter-spacing: 0.3em;
        opacity: 0.7;
    }
    .num.left {
        right: calc(100% + 0.2rem);
        align-items: flex-end;
    }
    .num.right {
        left: calc(100% + 0.2rem);
    }
    /* reduced motion: the charge is shown, not moved */
    @media (prefers-reduced-motion: reduce) {
        .centre .fill {
            animation: none;
        }
        .charge b,
        .readout b {
            animation: none !important;
        }
        .readout .bar::after {
            animation: none !important;
        }
        .charging .ring,
        .holding .ring,
        .firing .ring {
            opacity: 1;
            transform: translate(-50%, -50%) scale(0.45);
        }
        .holding .rays {
            opacity: 0.6;
        }
        .dissolving .ring,
        .recharging .ring {
            opacity: 0.4;
            transform: translate(-50%, -50%) scale(0.45);
        }
    }
    @media (max-width: 640px) {
        .centre {
            --ring: 4.2rem;
        }
    }
</style>
