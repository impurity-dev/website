<script lang="ts">
    /**
     * A line of the landing page's heading, as an unlit neon tube: dim and pulsing until it is `lit`,
     * when it flickers on and glows. The CRT look lies over it, and it drains away when the page leaves.
     */
    import type { Snippet } from 'svelte';

    type Props = {
        /** The tag it is: the name, the headline, or the question. */
        as: 'h1' | 'h2' | 'p';
        lit: boolean;
        leaving?: boolean;
        children: Snippet;
    };
    let { as, lit, leaving = false, children }: Props = $props();
</script>

<svelte:element this={as} class="neon {as}" class:lit class:leaving>
    {@render children()}
</svelte:element>

<style>
    .neon {
        position: relative;
        z-index: 1;
        /* colour fringing, as on a tube */
        text-shadow: var(--fringe);
    }
    /* the CRT look over the text: scanlines and a faint phosphor grain */
    .neon::after {
        content: '';
        position: absolute;
        inset: -6px -16px;
        pointer-events: none;
        background: var(--crt-lines), var(--crt-grain);
    }
    .neon:not(.lit) {
        opacity: 0.28;
        animation: chooser-skeleton 1.6s ease-in-out infinite;
    }
    .neon.lit {
        animation: chooser-flicker 0.8s steps(1, end) backwards;
    }
    .neon.leaving {
        animation: chooser-drain 0.5s ease-in 0.1s forwards;
    }

    /* the name: a white-hot core in a soft green halo, like a lit tube */
    .h1 {
        margin: 0;
        font-family: var(--font-mono);
        font-size: clamp(2.2rem, 5vw, 3.6rem);
        font-weight: 560;
        letter-spacing: -0.02em;
        line-height: 1.1;
    }
    .h1.lit {
        color: #ffffff;
        text-shadow:
            var(--fringe),
            0 0 4px rgb(255 255 255 / 0.55),
            0 0 14px rgb(74 242 161 / 0.6),
            0 0 32px rgb(74 242 161 / 0.4),
            0 0 64px rgb(74 242 161 / 0.2);
    }
    /* the headline, in amber */
    .p {
        margin: 0.4rem 0 0;
        color: #ffb454;
        font-size: 0.82rem;
        font-weight: 600;
        letter-spacing: 0.22em;
        text-transform: uppercase;
    }
    .p.lit {
        text-shadow:
            var(--fringe),
            0 0 6px rgb(255 180 84 / 0.6),
            0 0 18px rgb(255 180 84 / 0.35);
    }
    /* the question, in soft green */
    .h2 {
        margin: 0.5rem 0 0;
        font-size: 1.05rem;
        font-weight: 450;
        color: #7d9787;
    }
    .h2.lit {
        text-shadow:
            var(--fringe),
            0 0 8px rgb(74 242 161 / 0.35),
            0 0 22px rgb(74 242 161 / 0.2);
    }

    @media (prefers-reduced-motion: reduce) {
        .neon {
            animation: none !important;
        }
    }
</style>
