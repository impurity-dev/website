<script lang="ts">
    import type { Readable } from 'svelte/store';
    import type { Snapshot } from './ambush';

    let {
        ambush,
        bound,
        onrun
    }: {
        ambush: Readable<Snapshot>;
        /** The name of where the walk was going, for going on again. */
        bound: () => string | undefined;
        onrun: (command: string) => void;
    } = $props();

    const EYE = {
        clear: 'looking away',
        turning: 'turning this way',
        sweeping: 'LOOKING'
    } as const;

    const goOn = () => {
        const name = bound();
        if (name) onrun(`go ${name}`);
    };
</script>

{#if $ambush.hunter && !$ambush.challenged}
    <div class="meter {$ambush.hunter === 'eye' ? $ambush.sight : 'turning'}" role="status">
        <span class="what">
            {#if $ambush.hunter === 'eye'}
                ◉ open stretch · the eye is <b>{EYE[$ambush.sight]}</b>
            {:else}
                ▼ open stretch · <b>drone circling</b>
            {/if}
        </span>
        {#if $ambush.going}
            <button type="button" onclick={() => onrun('stop')}>stop</button>
        {:else}
            <button type="button" onclick={goOn}>go on</button>
        {/if}
    </div>
{/if}

<style>
    .meter {
        position: absolute;
        top: 12%;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        align-items: center;
        gap: 0.8rem;
        width: max-content;
        max-width: calc(100% - 1rem);
        padding: 0.4rem 0.5rem 0.4rem 0.8rem;
        border: 1px solid var(--tone);
        background: rgb(6 4 10 / 0.82);
        color: #e9e2e6;
        font-family: var(--font-mono);
        font-size: 0.75rem;
        letter-spacing: 0.1em;
        --tone: #4dff9a;
    }
    .meter.turning {
        --tone: #ffb347;
    }
    .meter.sweeping {
        --tone: #ff2f3d;
    }
    b {
        color: var(--tone);
    }
    button {
        padding: 0.3rem 0.8rem;
        border: 1px solid var(--tone);
        background: transparent;
        color: inherit;
        font: inherit;
        cursor: pointer;
    }
    button:hover,
    button:focus-visible {
        background: color-mix(in srgb, var(--tone) 25%, transparent);
    }
    /* below the HUD, which takes the top of a narrow screen */
    @media (max-width: 640px) {
        .meter {
            top: 24%;
            font-size: 0.65rem;
        }
    }
</style>
