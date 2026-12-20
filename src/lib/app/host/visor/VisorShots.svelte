<!-- The deck's shot: out of the emitter on your left arm to what it takes. -->
<script lang="ts">
    import type { Visor } from '#lib/app/host/host';

    let { sees }: { sees: Visor } = $props();
</script>

{#each sees.beams as beam (beam.id)}
    <div class="shot" aria-hidden="true">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            {#each ['glow', 'core'] as layer (layer)}
                <line class={layer} x1={beam.from[0]} y1={beam.from[1]} x2={beam.x} y2={beam.y} />
            {/each}
        </svg>
        <i style:left="{beam.x}%" style:top="{beam.y}%"></i>
    </div>
{/each}

<style>
    .shot {
        position: absolute;
        inset: 0;
        overflow: hidden;
        pointer-events: none;
        animation: shot-fade 0.7s ease-in forwards;
    }
    .shot svg {
        width: 100%;
        height: 100%;
    }
    .shot line {
        vector-effect: non-scaling-stroke;
        stroke-linecap: round;
    }
    .shot .glow {
        stroke: rgb(74 242 161 / 0.55);
        stroke-width: 16px;
        filter: drop-shadow(0 0 10px #4af2a1);
    }
    .shot .core {
        stroke: #eafff4;
        stroke-width: 4px;
    }
    /* where it lands */
    .shot i {
        position: absolute;
        width: 7rem;
        height: 7rem;
        transform: translate(-50%, -50%);
        border-radius: 50%;
        background: radial-gradient(circle, #fff 0 8%, rgb(74 242 161 / 0.8) 18%, transparent 65%);
    }
    @keyframes shot-fade {
        40% {
            opacity: 1;
        }
        to {
            opacity: 0;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .shot {
            animation: none;
        }
    }
</style>
