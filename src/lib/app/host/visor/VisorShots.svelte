<!-- The deck's shot: out of the emitter on your left arm to what it takes. -->
<script lang="ts">
    import type { Visor } from '#lib/app/host/host';
    import { BEAM_COLOUR } from '#lib/engine/effects/beam-colour';

    let { sees }: { sees: Visor } = $props();
</script>

{#each sees.beams.filter((b) => b.pulse) as pulse (pulse.id)}
    <div class="pulse" aria-hidden="true" style:--beam={BEAM_COLOUR.css} style:--core={BEAM_COLOUR.core} style:left="{pulse.from[0]}%" style:top="{pulse.from[1]}%">
        <i></i><i></i>
    </div>
{/each}

{#each sees.beams.filter((b) => !b.pulse) as beam (beam.id)}
    <div class="shot" aria-hidden="true" style:--beam={BEAM_COLOUR.css} style:--core={BEAM_COLOUR.core}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            {#each ['glow', 'core'] as layer (layer)}
                <line class={layer} x1={beam.from[0]} y1={beam.from[1]} x2={beam.x} y2={beam.y} />
            {/each}
        </svg>
        <i style:left="{beam.x}%" style:top="{beam.y}%"></i>
    </div>
{/each}

<style>
    /* a pulse: rings blast out of the glove, past the edges of the view, taking everything in reach */
    .pulse {
        position: absolute;
        width: 0;
        height: 0;
        pointer-events: none;
    }
    .pulse i {
        position: absolute;
        width: 30rem;
        height: 30rem;
        translate: -50% -50%;
        border-radius: 50%;
        border: 0.8rem solid var(--core);
        box-shadow:
            0 0 4rem var(--beam),
            inset 0 0 4rem var(--beam);
        opacity: 0;
        animation: pulse-ring 0.9s cubic-bezier(0.1, 0.7, 0.3, 1) forwards;
    }
    .pulse i:nth-child(2) {
        animation-delay: 0.12s;
        border-color: var(--beam);
    }
    @keyframes pulse-ring {
        from {
            opacity: 1;
            scale: 0.05;
        }
        to {
            opacity: 0;
            scale: 9;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .pulse i {
            animation: pulse-fade 0.9s ease-out forwards;
            scale: 6;
        }
        @keyframes pulse-fade {
            from {
                opacity: 0.6;
            }
            to {
                opacity: 0;
            }
        }
    }
    .shot {
        position: absolute;
        inset: 0;
        overflow: hidden;
        pointer-events: none;
        animation: shot-fade 1.2s ease-in forwards;
    }
    .shot svg {
        width: 100%;
        height: 100%;
    }
    /* the whole view blinks white-green as it goes off */
    .shot::before {
        content: '';
        position: absolute;
        inset: 0;
        background: radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--beam) 45%, transparent), transparent 70%);
        animation: flash 0.35s ease-out both;
    }
    @keyframes flash {
        from {
            opacity: 1;
        }
        to {
            opacity: 0;
        }
    }
    .shot line {
        vector-effect: non-scaling-stroke;
        stroke-linecap: round;
    }
    .shot .glow {
        stroke: color-mix(in srgb, var(--beam) 55%, transparent);
        stroke-width: 70px;
        filter: drop-shadow(0 0 40px var(--beam));
    }
    .shot .core {
        stroke: var(--core);
        stroke-width: 22px;
        filter: drop-shadow(0 0 14px var(--core));
    }
    /* where it lands */
    .shot i {
        position: absolute;
        width: 22rem;
        height: 22rem;
        transform: translate(-50%, -50%);
        border-radius: 50%;
        background: radial-gradient(circle, #fff 0 8%, color-mix(in srgb, var(--beam) 80%, transparent) 18%, transparent 65%);
    }
    /* the beam stays on its target while the body dissolves, thinning as the body goes */
    .shot .glow {
        animation: thin-glow 1.2s ease-out both;
    }
    .shot .core {
        animation: thin-core 1.2s ease-out both;
    }
    @keyframes thin-glow {
        from {
            stroke-width: 70px;
        }
        25% {
            stroke-width: 26px;
        }
        to {
            stroke-width: 8px;
        }
    }
    @keyframes thin-core {
        from {
            stroke-width: 22px;
        }
        25% {
            stroke-width: 9px;
        }
        to {
            stroke-width: 3px;
        }
    }
    @keyframes shot-fade {
        70% {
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
        .shot::before {
            animation: none;
            opacity: 0.4;
        }
        .shot .glow,
        .shot .core {
            animation: none;
        }
    }
</style>
