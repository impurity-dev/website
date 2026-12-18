<script lang="ts">
    /**
     * What the visor shows in the arcade: the lessons' tickets as lamps, and what you carry.
     * Over the world, just above the terminal on the right; it takes no clicks.
     */
    type Props = {
        tickets: number;
        /** Lessons done, of how many. */
        learned: number;
        of: number;
        carried: readonly string[];
    };
    let { tickets, learned, of, carried }: Props = $props();
</script>

<div class="pocket" aria-label="what you carry">
    <div class="row">
        <span class="label">lessons</span>
        <span class="lamps" aria-label="{learned} of {of}">
            {#each { length: of }, i (i)}
                <i class:lit={i < learned}></i>
            {/each}
        </span>
        <span class="label">tickets</span>
        <b>{tickets}</b>
    </div>
    {#if carried.length}
        <div class="row carried">{carried.join(' · ')}</div>
    {/if}
</div>

<style>
    .pocket {
        position: fixed;
        right: 0.75rem;
        bottom: calc(var(--dock-height, 4.5rem) + 0.5rem);
        z-index: 20;
        pointer-events: none;
        padding: 0.35rem 0.6rem;
        font:
            0.7rem/1.4 ui-monospace,
            monospace;
        letter-spacing: 0.06em;
        color: #c8fff0;
        background: rgb(4 12 14 / 0.72);
        border: 1px solid rgb(120 255 220 / 0.3);
        transition: bottom 0.25s ease;
    }
    .row {
        display: flex;
        align-items: center;
        gap: 0.5rem;
    }
    .label {
        opacity: 0.6;
        text-transform: uppercase;
    }
    .lamps {
        display: flex;
        gap: 3px;
    }
    .lamps i {
        width: 7px;
        height: 7px;
        border: 1px solid rgb(120 255 220 / 0.5);
    }
    .lamps i.lit {
        background: #7affd9;
        box-shadow: 0 0 6px #7affd9;
    }
    .carried {
        opacity: 0.85;
        max-width: 16rem;
    }
    /* a narrow screen's bottom edge has the corner buttons: its free top-left corner instead */
    @media (max-width: 640px) {
        .pocket {
            bottom: auto;
            right: auto;
            top: 0.75rem;
            left: 0.75rem;
            max-width: 44vw;
        }
        .row {
            flex-wrap: wrap;
            gap: 0.3rem 0.5rem;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .pocket {
            transition: none;
        }
    }
</style>
