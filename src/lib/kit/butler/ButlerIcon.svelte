<script lang="ts">
    /**
     * WINSLOW's icon: a butler drawn in a few lines, slicked hair, a monocle on its chain and a
     * bow tie, in the screen's own colour. Overrun, he is red, the monocle lit like an eye, and he
     * glitches (not under reduced motion).
     */
    let { overrun = false, size = '1.6rem', label = 'WINSLOW' }: { overrun?: boolean; size?: string; label?: string } = $props();
</script>

<svg class="butler" class:overrun viewBox="0 0 32 32" width={size} height={size} role="img" aria-label={overrun ? `${label}, overrun` : label}>
    <!-- slicked hair, parted -->
    <path class="fill" d="M9.2 12.2C8.6 6.6 11.6 3.6 16 3.6s7.6 2.6 7 8.6l-2.2-3.4c-2.4-1.4-5-1.6-7.6-.6L12 9.4z" />
    <!-- the face -->
    <path d="M9.4 11.4c0 6.4 2.8 10.4 6.6 10.4s6.6-4 6.6-10.4" />
    <!-- one eye, and the monocle on its chain over the other -->
    <rect class="fill" x="11.6" y="13" width="2.2" height="1.4" />
    <circle class="monocle" cx="19.2" cy="13.7" r="2.5" />
    <circle class="lens" cx="19.2" cy="13.7" r="1" />
    <path d="M21.5 15c1.6 2.2 1.8 4.6.6 7" />
    <!-- a neat moustache -->
    <path d="M13.6 18.2c1.4-.8 3.4-.8 4.8 0" />
    <!-- the collar, and the bow tie -->
    <path d="M7.6 30.4l3.6-7.2 4.8 3 4.8-3 3.6 7.2" />
    <path class="fill" d="M12.4 24.6l3.6 1.6-3.6 1.6zM19.6 24.6L16 26.2l3.6 1.6z" />
</svg>

<style>
    .butler {
        display: inline-block;
        flex: none;
        color: var(--butler, #4af2a1);
        filter: drop-shadow(0 0 3px color-mix(in srgb, currentColor 60%, transparent));
    }
    path,
    circle {
        fill: none;
        stroke: currentColor;
        stroke-width: 1.4;
        stroke-linecap: round;
        stroke-linejoin: round;
    }
    .fill {
        fill: currentColor;
        stroke: none;
    }
    .lens {
        fill: color-mix(in srgb, currentColor 25%, transparent);
        stroke: none;
    }
    .overrun {
        color: #ff2a3c;
        animation: glitch 2.2s steps(1) infinite;
    }
    .overrun .lens {
        fill: #ff2a3c;
        filter: drop-shadow(0 0 2px #ff2a3c);
    }
    @keyframes glitch {
        0%,
        86%,
        100% {
            transform: none;
            clip-path: none;
        }
        88% {
            transform: translate(1.5px, -0.5px);
            clip-path: inset(10% 0 55% 0);
        }
        91% {
            transform: translate(-2px, 0.5px);
            clip-path: inset(48% 0 12% 0);
        }
        94% {
            transform: translate(0.5px, 0);
            clip-path: inset(0 0 80% 0);
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .overrun {
            animation: none;
        }
    }
</style>
