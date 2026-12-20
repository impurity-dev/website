<script lang="ts">
    import { EYES_PATH, MESH_PATH, NODES, OUTLINE_PATH, PUPILS, SILHOUETTE_PATH } from '#lib/kit/identity/portrait';

    type Props = {
        /** The captured, filled-in look; otherwise a faint dashed target. */
        resolved?: boolean;
        /** Vertex dots: worthwhile at large sizes only. */
        nodes?: boolean;
        /** Pupil radius in drawing units: dilates with alarm. */
        pupil?: number;
    };
    let { resolved = true, nodes = false, pupil = 2.6 }: Props = $props();
</script>

<!-- a faceless wireframe stand-in, drawn in `currentColor`: no camera is ever accessed -->
<svg viewBox="0 0 200 240" class:resolved aria-hidden="true">
    <path class="tint" d={SILHOUETTE_PATH} />
    <path class="mesh" d={MESH_PATH} />
    <path class="contour" d={OUTLINE_PATH} />
    <path class="eyes" d={EYES_PATH} />
    <g class="pupils">
        {#each PUPILS as [x, y] (x)}
            <circle cx={x} cy={y} r={pupil} />
        {/each}
    </g>
    {#if nodes}
        <g class="nodes">
            {#each NODES as [x, y], i (`${x},${y}`)}
                <circle cx={x} cy={y} r="1.5" style:transition-delay="{(i % 24) * 35}ms" />
            {/each}
        </g>
    {/if}
</svg>

<style>
    svg {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
        fill: none;
        stroke: currentColor;
        stroke-linecap: round;
        stroke-linejoin: round;
        filter: drop-shadow(0 0 4px currentColor);
    }
    path {
        vector-effect: non-scaling-stroke;
    }
    .tint {
        stroke: none;
        fill: currentColor;
        opacity: 0;
        transition: opacity 0.8s;
    }
    .resolved .tint {
        opacity: 0.08;
    }
    .contour {
        stroke-width: 1.4;
        stroke-dasharray: 5 4;
        opacity: 0.5;
    }
    .resolved .contour {
        stroke-dasharray: none;
        opacity: 1;
    }
    .mesh {
        stroke-width: 0.6;
        opacity: 0;
        transition: opacity 0.8s;
    }
    .resolved .mesh {
        opacity: var(--mesh-opacity, 0.5);
    }
    .eyes {
        stroke-width: 1.2;
        opacity: 0;
        transition: opacity 0.4s;
    }
    .pupils,
    .nodes circle {
        stroke: none;
        fill: currentColor;
        opacity: 0;
        transition: opacity 0.4s;
    }
    .resolved .eyes,
    .resolved .pupils,
    .resolved .nodes circle {
        opacity: 1;
    }
    .pupils circle {
        transition: r 0.25s;
    }
</style>
