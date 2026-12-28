<!-- What is wrong around you (`alert.raised`): flashes, an arrow at the edge toward it, the visor glitching, a lock it cannot take. -->
<script lang="ts">
    import type { Visor } from '#lib/app/host/host';
    import VisorLockOn from '#lib/app/host/visor/lockon/VisorLockOn.svelte';
    import VisorWarning from './VisorWarning.svelte';

    let { sees, reduced = false }: { sees: Visor; reduced?: boolean } = $props();
    const warning = $derived(sees.alerts.filter((a) => a.kind === 'warning'));
    const hit = $derived(Math.max(0, ...sees.alerts.filter((a) => a.kind === 'hit').map((a) => a.level)));
    /** Only those off the view get an arrow at the edge: what is in view is looked at, with nothing in the way. */
    const arrows = $derived(sees.alerts.filter((a) => a.at?.off && a.kind !== 'hit'));
    /**
     * Through the chase (owner, 2026-12-28) the visor is red and its alert never rests: DANGER, then WARNING, flashing in turn, every `FLASH` seconds
     * (a still plate under reduced motion).
     */
    const FLASH = 0.7;
    let danger = $state(true);
    $effect(() => {
        if (!sees.chased || reduced) return;
        const turn = setInterval(() => (danger = !danger), FLASH * 1000);
        return () => clearInterval(turn);
    });
    /** How an arrow at the edge points: out toward where it comes from. */
    const toward = (x: number, y: number) => `${(Math.atan2(y - 50, x - 50) * 180) / Math.PI}deg`;
</script>

<!-- a hit, danger coming, a lock on you: a mech-style alert over the glass (the visor's own colour is left alone) -->
{#if hit > 0}
    <VisorWarning kind="impact" level={hit} words="SIGNAL DROP · HOLD" />
{:else if sees.tracking}
    <VisorWarning kind="danger" words="HOSTILE CONTACT · LOCK ON" />
{:else if warning.length}
    <VisorWarning kind="warning" level={Math.max(...warning.map((a) => a.level))} words="INCOMING · BRACE" />
{:else if sees.chased}
    <VisorWarning kind={danger ? 'danger' : 'warning'} words={danger ? 'PURSUIT · RUN' : 'IT IS CLOSING · BRACE'} />
{/if}

<!-- an arrow at the edge toward where it comes from (nothing over it if it is in view) -->
{#each arrows as alert (alert.id)}
    <div
        class="arrow {alert.kind}"
        class:off={alert.at!.off}
        style:left="{alert.at!.x}%"
        style:top="{alert.at!.y}%"
        style:--toward={toward(alert.at!.x, alert.at!.y)}
        style:--level={alert.level}
        data-kind={alert.kind}
    >
        <i></i>
    </div>
{/each}

<!-- the visor going wrong: tearing bands, a split of colour, a flicker -->
{#if sees.glitch > 0}
    <div class="glitch" style:--g={sees.glitch} aria-hidden="true">
        <span class="band a"></span><span class="band b"></span><span class="band c"></span>
    </div>
{/if}

<!-- it tries to lock on a person, and cannot: the same lock-on as any, but not red; it scans, nearly closes, and loses it -->
<!-- (a process coming at you is locked on with the shot's own lock, `VisorLock`, so a shot at it turns that lock) -->
{#if sees.tracking && sees.tracking.pid === undefined}
    <VisorLockOn x={sees.tracking.x} y={sees.tracking.y} off={sees.tracking.off} mode="scan" status={sees.tracking.status} toward={toward(sees.tracking.x, sees.tracking.y)} />
{/if}

<style>
    .arrow {
        position: absolute;
        transform: translate(-50%, -50%);
        pointer-events: none;
        color: #ffb347;
    }
    .arrow.glitch {
        color: var(--visor, #7ff6ff);
    }
    .arrow i {
        display: block;
        width: 3.2rem;
        height: 3.2rem;
        border: 2px solid currentColor;
        border-radius: 50%;
        box-shadow: 0 0 14px currentColor;
        animation: arrow-pulse 0.5s ease-in-out infinite alternate;
    }
    /* at the edge: a chevron turned toward it */
    .arrow.off i {
        width: 2rem;
        height: 2rem;
        border: 0;
        border-radius: 0;
        background: currentColor;
        clip-path: polygon(0 0, 100% 50%, 0 100%, 25% 50%);
        transform: rotate(var(--toward));
        box-shadow: none;
        filter: drop-shadow(0 0 8px currentColor);
    }
    @keyframes arrow-pulse {
        to {
            scale: 1.25;
            opacity: 0.55;
        }
    }
    .glitch {
        position: absolute;
        inset: 0;
        pointer-events: none;
        opacity: var(--g);
        mix-blend-mode: screen;
        background:
            repeating-linear-gradient(0deg, transparent 0 3px, rgb(0 255 255 / 0.1) 3px 4px),
            linear-gradient(
                90deg,
                color-mix(in srgb, var(--visor, #7ff6ff) 12%, transparent),
                transparent 30%,
                transparent 70%,
                color-mix(in srgb, var(--visor, #7ff6ff) 12%, transparent)
            );
        animation: glitch-jump 0.23s steps(3) infinite;
    }
    .band {
        position: absolute;
        left: 0;
        right: 0;
        height: 7%;
        background: color-mix(in srgb, var(--visor, #7ff6ff) 22%, transparent);
        box-shadow:
            -0.6rem 0 color-mix(in srgb, var(--visor, #7ff6ff) 35%, transparent),
            0.6rem 0 color-mix(in srgb, var(--visor, #7ff6ff) 20%, transparent);
    }
    .band.a {
        top: 18%;
        animation: band-a 0.7s steps(5) infinite;
    }
    .band.b {
        top: 52%;
        height: 3%;
        animation: band-b 0.43s steps(4) infinite;
    }
    .band.c {
        top: 76%;
        animation: band-c 0.9s steps(6) infinite;
    }
    @keyframes glitch-jump {
        0% {
            transform: translate(0, 0);
        }
        33% {
            transform: translate(-0.4rem, 0.15rem);
        }
        66% {
            transform: translate(0.5rem, -0.2rem);
        }
    }
    @keyframes band-a {
        50% {
            transform: translate(2rem, 24vh);
        }
        to {
            transform: translate(-1rem, -10vh);
        }
    }
    @keyframes band-b {
        50% {
            transform: translate(-3rem, -20vh);
        }
        to {
            transform: translate(1rem, 14vh);
        }
    }
    @keyframes band-c {
        50% {
            transform: translate(1.5rem, -30vh);
        }
        to {
            transform: translate(-2rem, 8vh);
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .glitch,
        .band,
        .arrow i {
            animation: none !important;
        }
        .band {
            display: none;
        }
    }
</style>
