<!-- The processes in sight, each under its PID: a tap kills it, as typing it would. -->
<script lang="ts">
    import type { Visor } from '#lib/app/host/host';

    let { sees, onkill }: { sees: Visor; onkill: (pid: number) => void } = $props();
</script>

<div class="tags">
    {#each sees.tags as tag (tag.pid)}
        <button
            class="tag"
            class:west={tag.off && tag.x < 50}
            class:east={tag.off && tag.x > 50}
            style:left="{tag.x}%"
            style:top="{tag.y}%"
            onclick={() => onkill(tag.pid)}
            aria-label="kill process {tag.pid}"
        >
            {tag.pid}
        </button>
    {/each}
</div>

<style>
    .tags {
        position: absolute;
        inset: 0;
        overflow: hidden;
        pointer-events: none;
        font-family: var(--font-mono);
    }
    .tag {
        position: absolute;
        transform: translate(-50%, -100%);
        pointer-events: auto;
        cursor: crosshair;
        padding: 0.15rem 0.45rem;
        border: 1px solid #ff5a6e;
        background: rgb(14 2 5 / 0.85);
        color: #ff8a98;
        font-size: 0.75rem;
        letter-spacing: 0.1em;
        box-shadow: 0 0 8px rgb(255 60 80 / 0.5);
    }
    .tag:hover,
    .tag:focus-visible {
        border-color: var(--visor, #7ff6ff);
        color: var(--visor, #7ff6ff);
    }
    /* at the edge, kept whole */
    .tag.west {
        transform: translate(0, -100%);
    }
    .tag.east {
        transform: translate(-100%, -100%);
    }
</style>
