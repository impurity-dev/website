<script lang="ts">
    /** A sword as a constellation: the lines between its stars, and the stars as x, y, size. */
    const SWORD = {
        lines: ['M60 6 55 24 56 68', 'M60 6 65 24 64 68', 'M60 6V93.5', 'M44 70H76'],
        stars: [
            [60, 6, 2.6],
            [55, 24, 1.5],
            [65, 24, 1.5],
            [60, 40, 1.3],
            [56, 68, 1.4],
            [64, 68, 1.4],
            [44, 70, 2.1],
            [76, 70, 2.1],
            [60, 70, 1.7],
            [60, 82, 1.3],
            [60, 93.5, 2.3]
        ]
    } as const;
    /** The faint dust around them: x, y, size. */
    const DUST = [
        [12, 20, 1],
        [104, 14, 1.2],
        [108, 96, 1],
        [10, 100, 1.2],
        [22, 58, 0.9],
        [98, 54, 0.9],
        [36, 10, 0.8],
        [84, 108, 0.8]
    ] as const;
</script>

<!-- A star chart: two swords as stars alone; a hover draws the lines between them. -->
<svg class="stars" viewBox="0 0 120 120">
    {#each [-42, 42] as turn (turn)}
        <g transform="rotate({turn} 60 52)">
            {#each SWORD.lines as d (d)}
                <path {d} pathLength="1" />
            {/each}
            {#each SWORD.stars as [cx, cy, r] (`${cx},${cy}`)}
                <circle class:big={r > 2} {cx} {cy} {r} />
            {/each}
        </g>
    {/each}
    <g class="dust">
        {#each DUST as [cx, cy, r] (`${cx},${cy}`)}
            <circle {cx} {cy} {r} />
        {/each}
    </g>
</svg>

<style>
    /* a chart of stars alone, like the sky in a game: the lines between them draw on a hover */
    .stars {
        position: absolute;
        left: 50%;
        top: 50%;
        height: 10.2rem;
        transform: translate(-50%, -50%);
        color: #cfc7a0;
        pointer-events: none;
        transition:
            filter 0.5s,
            color 0.5s;
    }
    .stars circle {
        fill: currentColor;
        opacity: 0.55;
        transition:
            opacity 0.5s,
            r 0.5s;
    }
    .stars circle.big {
        opacity: 0.8;
    }
    .stars path {
        fill: none;
        stroke: currentColor;
        stroke-width: 0.6;
        stroke-linecap: round;
        stroke-dasharray: 1;
        stroke-dashoffset: 1;
        opacity: 0;
        transition:
            stroke-dashoffset 0.9s ease-out,
            opacity 0.3s;
    }
    :global(.soon:hover) .stars,
    :global(.soon:focus-visible) .stars {
        color: #ffe27a;
        filter: drop-shadow(0 0 2.5px #fff2b0) drop-shadow(0 0 7px rgb(255 214 58 / 0.7));
    }
    :global(.soon:hover) .stars path,
    :global(.soon:focus-visible) .stars path {
        opacity: 0.9;
        stroke-dashoffset: 0;
    }
    :global(.soon:hover) .stars circle,
    :global(.soon:focus-visible) .stars circle {
        opacity: 1;
        animation: twinkle 2.6s ease-in-out infinite;
    }
    :global(.soon:hover) .stars circle.big,
    :global(.soon:focus-visible) .stars circle.big {
        animation-duration: 1.9s;
    }
    .dust circle {
        animation: twinkle 4s ease-in-out infinite;
    }
    .dust circle:nth-child(2n) {
        animation-delay: 1.3s;
    }
    @keyframes twinkle {
        50% {
            opacity: 0.4;
        }
    }
    /* no hover on a touch screen: the constellation is simply drawn */
    @media (hover: none) {
        .stars path {
            opacity: 0.9;
            stroke-dashoffset: 0;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .stars circle {
            animation: none !important;
        }
    }
</style>
