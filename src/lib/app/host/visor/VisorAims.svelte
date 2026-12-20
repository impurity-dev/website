<!-- The ways on offer in the chase: a crosshair on where each goes, and what to type under it. -->
<script lang="ts">
    import type { Visor } from '#lib/app/host/host';

    let { sees, choosing }: { sees: Visor; choosing: boolean } = $props();
</script>

{#each sees.aims as aim (aim.label)}
    <!-- a way that may be run: a crosshair on where it goes, what to type under it -->
    <div
        class="aim"
        class:off={aim.off}
        class:held={aim.held > 0}
        class:faded={choosing && aim.held === 0}
        class:west={aim.off && aim.x < 50}
        class:east={aim.off && aim.x > 50}
        style:left="{aim.x}%"
        style:top="{aim.y}%"
        style:--sure={aim.held}
        style:--tone={aim.tones[0]}
        style:--also={aim.tones[1]}
        class:split={aim.tones.length > 1}
        style:--toward="{Math.atan2(aim.y - 50, aim.x - 50)}rad"
    >
        <span class="cross"><i></i><i></i><i></i><i></i></span>
        <span class="name">{aim.label}</span>
    </div>
{/each}

<style>
    .name {
        position: absolute;
        top: 100%;
        left: 50%;
        transform: translate(-50%, 0.25rem);
        white-space: nowrap;
        padding: 0.05rem 0.4rem;
        background: rgb(4 10 12 / 0.8);
        font-size: 0.7rem;
        letter-spacing: 0.15em;
    }
    /* a way on offer in the chase: a ring with four ticks, closing and turning as it is typed */
    .aim {
        position: absolute;
        transform: translate(-50%, -50%);
        color: var(--tone, #ff5a6e);
        transition: opacity 0.2s;
        --size: calc(3.4rem - var(--sure) * 1.2rem);
    }
    .aim.faded {
        opacity: 0.35;
    }
    .cross {
        display: block;
        position: relative;
        width: var(--size);
        height: var(--size);
        border: 1px solid currentColor;
        border-radius: 50%;
        box-shadow: 0 0 calc(6px + var(--sure) * 14px) color-mix(in srgb, currentColor 55%, transparent);
        animation: aim-breathe 1.2s ease-in-out infinite;
    }
    /* two voices pointing down the one way: the ring is half the one's, half the other's */
    .split .cross {
        border-color: transparent;
        background:
            linear-gradient(#000a, #000a) padding-box,
            linear-gradient(90deg, var(--tone) 50%, var(--also) 50%) border-box;
    }
    .held .cross {
        color: #fff;
        border-width: 2px;
        animation: aim-turn 0.9s linear infinite;
    }
    .cross i {
        position: absolute;
        background: currentColor;
    }
    .cross i:nth-child(1),
    .cross i:nth-child(2) {
        left: 50%;
        width: 2px;
        height: 32%;
        transform: translateX(-50%);
    }
    .cross i:nth-child(1) {
        top: -18%;
    }
    .cross i:nth-child(2) {
        bottom: -18%;
    }
    .cross i:nth-child(3),
    .cross i:nth-child(4) {
        top: 50%;
        height: 2px;
        width: 32%;
        transform: translateY(-50%);
    }
    .cross i:nth-child(3) {
        left: -18%;
    }
    .cross i:nth-child(4) {
        right: -18%;
    }
    /* off the view: a chevron at the edge, pointing the way */
    .off .cross {
        width: 1.4rem;
        height: 1.4rem;
        border-radius: 0;
        border-width: 0 2px 2px 0;
        transform: rotate(calc(var(--toward) - 45deg));
        animation: none;
    }
    .off .cross i {
        display: none;
    }
    .aim .name {
        color: inherit;
        border: 1px solid currentColor;
    }
    .held .name {
        color: #fff;
    }
    /* at the edge, the label reads inward, never cut off */
    .west .name {
        left: 0;
        transform: translate(0, 0.25rem);
    }
    .east .name {
        left: auto;
        right: 0;
        transform: translate(0, 0.25rem);
    }
    @keyframes aim-breathe {
        50% {
            transform: scale(1.12);
        }
    }
    @keyframes aim-turn {
        to {
            transform: rotate(90deg);
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .cross,
        .held .cross {
            animation: none;
        }
    }
</style>
