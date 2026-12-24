<!-- What is coming at you: an arrow at the edge toward it (turn that way), or a bracket that closes on it as it lands. -->
<script lang="ts">
    import type { Visor } from '#lib/app/host/host';

    let { sees }: { sees: Visor } = $props();
    /** The way an edge arrow points: out toward where the threat is. */
    const toward = (x: number, y: number) => `${(Math.atan2(y - 50, x - 50) * 180) / Math.PI}deg`;
</script>

{#each sees.threats as threat (threat.pid)}
    <div
        class="threat {threat.kind}"
        class:off={threat.off}
        style:left="{threat.x}%"
        style:top="{threat.y}%"
        style:--dur="{threat.seconds}s"
        style:--toward={toward(threat.x, threat.y)}
        data-pid={threat.pid}
    >
        {#if threat.off}
            <span class="arrow"></span>
        {:else}
            <span class="bracket"></span>
        {/if}
    </div>
{/each}

<style>
    .threat {
        position: absolute;
        transform: translate(-50%, -50%);
        color: #ff5a6e;
        pointer-events: none;
    }
    .threat.hurled {
        color: #ffb347;
    }
    .arrow {
        display: block;
        width: 1.8rem;
        height: 1.8rem;
        background: currentColor;
        clip-path: polygon(0 10%, 100% 50%, 0 90%, 22% 50%);
        transform: rotate(var(--toward));
        filter: drop-shadow(0 0 6px currentColor);
        animation: pulse 0.5s ease-in-out infinite alternate;
    }
    .bracket {
        display: block;
        width: 5rem;
        height: 5rem;
        border: 2px solid currentColor;
        box-shadow: 0 0 12px currentColor;
        clip-path: polygon(
            0 0,
            30% 0,
            30% 8%,
            8% 8%,
            8% 30%,
            0 30%,
            0 70%,
            8% 70%,
            8% 92%,
            30% 92%,
            30% 100%,
            70% 100%,
            70% 92%,
            92% 92%,
            92% 70%,
            100% 70%,
            100% 30%,
            92% 30%,
            92% 8%,
            70% 8%,
            70% 0,
            100% 0,
            100% 100%,
            0 100%
        );
        animation: close var(--dur) linear both;
    }
    @keyframes close {
        from {
            transform: scale(2.6);
            opacity: 0.3;
        }
        to {
            transform: scale(0.7);
            opacity: 1;
        }
    }
    @keyframes pulse {
        from {
            opacity: 0.6;
        }
        to {
            opacity: 1;
        }
    }
    /* reduced motion: shown, not moved */
    @media (prefers-reduced-motion: reduce) {
        .arrow,
        .bracket {
            animation: none;
        }
    }
</style>
