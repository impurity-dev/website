<!-- A neon wireframe cube with a prompt on its face, over the grid: the art of the hack card. -->
<div class="floor"></div>
<svg class="vector" viewBox="0 0 120 120">
    <g class="frame">
        <polygon points="60,10 102,35 102,85 60,110 18,85 18,35" />
        <polyline points="18,35 60,60 102,35" />
        <line x1="60" y1="60" x2="60" y2="110" />
    </g>
    <!-- on hover: a smaller cube powers up inside, and light runs the edges -->
    <g class="core">
        <polygon points="60,10 102,35 102,85 60,110 18,85 18,35" />
        <polyline points="18,35 60,60 102,35" />
        <line x1="60" y1="60" x2="60" y2="110" />
    </g>
    <g class="pulse">
        <polygon pathLength="100" points="60,10 102,35 102,85 60,110 18,85 18,35" />
        <polyline pathLength="100" points="18,35 60,60 102,35" />
        <line pathLength="100" x1="60" y1="60" x2="60" y2="110" />
    </g>
    <!-- drawn flat, then sheared onto the cube's left face -->
    <g class="prompt" transform="matrix(1 0.595 0 1 18 35)">
        <polyline points="9,17 19,25 9,33" />
        <line x1="23" y1="35" x2="33" y2="35" />
    </g>
</svg>

<style>
    .floor {
        position: absolute;
        left: -50%;
        right: -50%;
        top: 55%;
        bottom: -40%;
        background:
            linear-gradient(rgb(255 42 60 / 0.4) 1px, transparent 1px) 0 0 / 100% 20px,
            linear-gradient(90deg, rgb(255 42 60 / 0.4) 1px, transparent 1px) 50% 0 / 28px 100%;
        transform: rotateX(62deg);
        transform-origin: 50% 0;
        mask-image: linear-gradient(transparent, #000 50%);
    }
    @keyframes roll {
        to {
            background-position:
                0 20px,
                50% 0;
        }
    }
    .vector {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 8.4rem;
        height: 8.4rem;
        margin: -4.2rem 0 0 -4.2rem;
        fill: none;
        stroke: #ff2a3c;
        stroke-width: 1.6;
        stroke-linejoin: round;
        stroke-linecap: square;
        filter: drop-shadow(0 0 5px rgb(255 42 60 / 0.85));
    }
    /* the >_ on the cube's face: not there at all until the card is hovered, then it blinks */
    .prompt {
        stroke: #ffd9a0;
        stroke-width: 2.4;
        opacity: 0;
    }
    .vector {
        transition: transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
    }
    .core,
    .pulse {
        opacity: 0;
        transition: opacity 0.3s;
    }
    .core {
        stroke-width: 1.1;
        transform: scale(0.42);
        transform-origin: 60px 60px;
    }
    .pulse {
        stroke: #ffd9a0;
        stroke-width: 2.2;
        stroke-dasharray: 14 86;
    }
    /* the cube stays as drawn: it floats, its core wakes, light runs its edges, the floor speeds up */
    :global(.hack:hover) .vector {
        transform: translateY(-0.4rem);
        filter: drop-shadow(0 0 9px rgb(255 42 60 / 1));
    }
    :global(.hack:hover) .core {
        opacity: 0.9;
        animation: wake 1.2s ease-in-out infinite;
    }
    :global(.hack:hover) .pulse {
        opacity: 1;
    }
    :global(.hack:hover) .pulse * {
        animation: run 1.1s linear infinite;
    }
    :global(.hack:hover) .prompt,
    :global(.hack:focus-visible) .prompt {
        opacity: 1;
        animation: chooser-blink 0.45s steps(1) infinite;
    }
    @keyframes wake {
        50% {
            transform: scale(0.55);
            opacity: 0.5;
        }
    }
    @keyframes run {
        from {
            stroke-dashoffset: 0;
        }
        to {
            stroke-dashoffset: -100;
        }
    }
    /* the grid only moves while the card is hovered */
    :global(.hack:hover) .floor,
    :global(.hack:focus-visible) .floor {
        animation: roll 0.9s linear infinite;
    }
    @media (prefers-reduced-motion: reduce) {
        .floor,
        .prompt,
        .core,
        .pulse :global(*) {
            animation: none !important;
        }
        .vector {
            transition: none;
        }
    }
</style>
