<!-- Closing in on a thing as the typing grows sure of it; and the reticles of what a shot is aimed at. -->
<script lang="ts">
    import type { Visor } from '#lib/app/host/host';
    import VisorLockOn from '#lib/app/host/visor/lockon/VisorLockOn.svelte';

    let { sees }: { sees: Visor } = $props();
    const lock = $derived(sees.lock);
    /**
     * Each process the visor has hold of, one lock each, keyed by its pid: one coming at you is scanned and locked as the
     * alleys' man is (`scan`); a shot at it turns that same lock into the attack (no new icon), and one shot at unscanned
     * goes straight to the attack's quick lock.
     */
    const holds = $derived.by(() => {
        const t = sees.tracking;
        const scanned =
            t?.pid !== undefined && !sees.locks.some((l) => l.pid === t.pid) ? [{ x: t.x, y: t.y, off: t.off, pid: t.pid, body: undefined, mode: 'scan' as const }] : [];
        return [...sees.locks.map((l) => ({ ...l, mode: 'attack' as const })), ...scanned];
    });
    /** How a reticle at the edge points: out toward where its target is. */
    const toward = (x: number, y: number) => `${(Math.atan2(y - 50, x - 50) * 180) / Math.PI}deg`;
</script>

{#if lock}
    <VisorLockOn x={lock.x} y={lock.y} mode="look" strength={lock.strength} label={lock.label} />
{/if}

<!-- the shot's aim: the same lock-on as everything the visor takes hold of, red for an enemy, locking quickly -->
{#each holds as aim (aim.pid)}
    <VisorLockOn
        x={aim.x}
        y={aim.y}
        off={aim.off}
        mode={aim.mode}
        phase={aim.mode === 'attack' ? (sees.shot?.phase ?? 'dissolving') : 'locked'}
        label={String(aim.pid)}
        toward={toward(aim.x, aim.y)}
        pid={aim.pid}
    >
        <!-- the charge is full: READY flashes beside the lock -->
        {#if sees.shot?.phase === 'holding' || sees.shot?.phase === 'firing'}
            <span class="ready">READY</span>
        {/if}
    </VisorLockOn>
    <!-- the body picked out, head to foot, while the shot locks and holds (the dissolve is the erasing, nothing round it) -->
    {#if aim.body && (sees.shot?.phase === 'charging' || sees.shot?.phase === 'holding')}
        <div class="outline {sees.shot?.phase ?? 'charging'}" style:left="{aim.x}%" style:top="{aim.body.y}%" style:--h="{aim.body.h}%" data-pid={aim.pid}></div>
    {/if}
{/each}

<style>
    .ready {
        position: absolute;
        left: 4.2rem;
        top: 0;
        translate: 0 -50%;
        white-space: nowrap;
        font-size: 0.8rem;
        letter-spacing: 0.3em;
        color: #fff;
        text-shadow: 0 0 10px var(--enemy);
        animation: ready-flash 0.16s steps(2) infinite;
    }
    @keyframes ready-flash {
        50% {
            opacity: 0.25;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .outline,
        .ready {
            animation: none !important;
        }
    }
    .outline {
        --edge: var(--visor, #7ff6ff);
        position: absolute;
        height: var(--h);
        aspect-ratio: 0.42;
        transform: translate(-50%, -50%);
        pointer-events: none;
        border: 2px solid color-mix(in srgb, var(--edge) 85%, transparent);
        border-radius: 0.2rem;
        box-shadow:
            0 0 14px var(--edge),
            inset 0 0 18px color-mix(in srgb, var(--edge) 35%, transparent);
        /* only the corners and the middles of the sides: a cut outline, not a box */
        mask:
            linear-gradient(#000 0 0) top left / 28% 28% no-repeat,
            linear-gradient(#000 0 0) top right / 28% 28% no-repeat,
            linear-gradient(#000 0 0) bottom left / 28% 28% no-repeat,
            linear-gradient(#000 0 0) bottom right / 28% 28% no-repeat,
            linear-gradient(#000 0 0) center left / 6% 20% no-repeat,
            linear-gradient(#000 0 0) center right / 6% 20% no-repeat;
    }
    .outline.holding {
        --edge: #ffc23a;
    }
    .outline.charging,
    .outline.holding {
        animation: outline-in 0.25s ease-out both;
    }
    .outline.holding {
        animation:
            outline-in 0.25s ease-out both,
            outline-hum 0.12s linear infinite alternate;
    }
    @keyframes outline-in {
        from {
            opacity: 0;
            scale: 1.5;
        }
        to {
            opacity: 1;
            scale: 1;
        }
    }
    @keyframes outline-hum {
        to {
            filter: brightness(1.6);
        }
    }
</style>
