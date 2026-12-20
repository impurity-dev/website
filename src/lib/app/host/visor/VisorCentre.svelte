<!-- The cursor: your signal round its left, an open event's time round its right. -->
<script lang="ts">
    import type { Visor } from '#lib/app/host/host';
    import { SIGNAL_ARC, TIME_ARC, type signalGauge, type timeGauge } from './gauge';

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
<div class="centre" class:held={!!sees.lock}>
    <svg viewBox="-50 -50 100 100" aria-hidden="true">
        <path class="track" d={SIGNAL_ARC} pathLength="100" />
        <path class="fill" d={SIGNAL_ARC} pathLength="100" stroke-dasharray="{sig.fill * 100} 100" style:stroke={sig.tone} />
        <path class="track" d={TIME_ARC} pathLength="100" />
        {#if time}
            <path class="fill clock" d={TIME_ARC} pathLength="100" stroke-dasharray="{time.fill * 100} 100" style:stroke={time.tone} />
        {/if}
    </svg>
    <i class="diamond"></i>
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
        stroke: rgb(127 246 255 / 0.2);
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
        border: 1px solid rgb(127 246 255 / 0.55);
    }
    .held .diamond {
        border-color: #7ff6ff;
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
    @media (prefers-reduced-motion: reduce) {
        .centre .fill {
            animation: none;
        }
    }
    @media (max-width: 640px) {
        .centre {
            --ring: 4.2rem;
        }
    }
</style>
