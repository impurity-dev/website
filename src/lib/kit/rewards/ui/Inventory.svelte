<script lang="ts">
    import { evidenceFor, REWARDS, rewardFor, type Reward } from '#lib/kit/rewards/rewards';
    import { INVENTORY } from '#lib/kit/rewards/inventory';
    import { errandFor, progressOf } from '#lib/kit/rewards/errands';
    import { getScope } from '#lib/core/lifecycle/scope-context';

    const inventory = getScope().get(INVENTORY);

    type Props = {
        /** The place the visitor has landed in. */
        location: string;
        onrun: (command: string) => void;
    };
    let { location, onrun }: Props = $props();

    const offered = $derived(rewardFor(location));
    const waiting = $derived(offered && !$inventory.includes(offered.id) ? offered : undefined);
    const reading = inventory.reading;
    /** How far along the errand here is. */
    const errand = $derived.by(() => {
        const wanted = waiting && errandFor(location);
        return wanted ? { ...wanted, ...progressOf(wanted, $reading) } : undefined;
    });

    /** The reward just taken, shown with what is behind it. */
    let shown = $state<Reward | undefined>(undefined);
    let before = inventory.held();
    $effect(() => {
        const fresh = $inventory.find((id) => !before.includes(id));
        before = [...$inventory];
        if (fresh) shown = REWARDS.find((r) => r.id === fresh);
    });
    $effect(() => {
        void location;
        shown = undefined;
    });
</script>

{#if shown}
    <aside class="card" aria-label="reward recovered">
        <span class="kicker">RECOVERED</span>
        <h2>{shown.name}</h2>
        <p>In the blackout it {shown.use}.</p>
        <h3>What is behind it</h3>
        <ul>
            {#each evidenceFor(shown) as line (line)}
                <li>{line}</li>
            {/each}
        </ul>
        <button type="button" onclick={() => (shown = undefined)}>keep going</button>
    </aside>
{:else}
    <div class="dock">
        {#if waiting && errand?.ready}
            <button type="button" class="take" onclick={() => onrun('take')}>
                ◆ recover {waiting.name}
            </button>
        {:else if waiting && errand}
            <div class="errand" role="status">
                <span>
                    ◇ <b>{waiting.name}</b><span class="goal">: {errand.goal}</span>
                    <em>{errand.done} of {errand.need}</em>
                </span>
            </div>
        {/if}
        {#if location === 'hub' || $inventory.length}
            <button type="button" onclick={() => onrun('blackout')}>
                <span class="pips" aria-label="{$inventory.length} of {REWARDS.length} recovered">
                    {#each REWARDS as reward (reward.id)}
                        <i class:on={$inventory.includes(reward.id)}></i>
                    {/each}
                </span>
                face the blackout
            </button>
        {/if}
    </div>
{/if}

<style>
    .dock,
    .card {
        position: absolute;
        z-index: 9;
        font-family: var(--font-mono);
        color: #e8ece9;
    }
    .dock {
        right: 0.75rem;
        bottom: 6.25rem;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 0.4rem;
        font-size: 0.74rem;
    }
    button {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        padding: 0.45rem 0.75rem;
        border: 1px solid #ff4552;
        background: rgb(8 4 7 / 0.88);
        color: inherit;
        font: inherit;
        letter-spacing: 0.08em;
        cursor: pointer;
    }
    button:hover,
    button:focus-visible {
        border-color: #fff;
    }
    .take {
        border-color: #4af2a1;
        color: #4af2a1;
        animation: call 1.8s ease-in-out infinite;
    }
    @keyframes call {
        50% {
            box-shadow: 0 0 16px #4af2a1;
        }
    }
    .errand {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        max-width: min(30rem, calc(100vw - 1.5rem));
        padding: 0.45rem 0.5rem 0.45rem 0.75rem;
        border: 1px dashed #4af2a1;
        background: rgb(8 4 7 / 0.88);
        line-height: 1.5;
    }
    .errand b {
        color: #4af2a1;
        letter-spacing: 0.08em;
    }
    .errand em {
        font-style: normal;
        color: #8fa89b;
        white-space: nowrap;
    }
    .pips {
        display: flex;
        gap: 0.2rem;
    }
    .pips i {
        width: 0.45rem;
        height: 0.45rem;
        border: 1px solid #8fa89b;
    }
    .pips i.on {
        border-color: #4af2a1;
        background: #4af2a1;
    }
    .card {
        left: 50%;
        top: 50%;
        transform: translate(-50%, -55%);
        z-index: 11;
        width: min(34rem, calc(100% - 1.5rem));
        max-height: 62%;
        overflow: auto;
        padding: 1rem 1.25rem;
        border: 1px solid #4af2a1;
        background: rgb(5 9 8 / 0.96);
        font-size: 0.8rem;
        line-height: 1.6;
    }
    .kicker {
        font-size: 0.68rem;
        letter-spacing: 0.4em;
        color: #4af2a1;
    }
    h2 {
        font-size: 1.3rem;
        letter-spacing: 0.2em;
    }
    h3 {
        margin-top: 0.75rem;
        color: #8fa89b;
    }
    ul {
        margin: 0.25rem 0 0.75rem;
        padding-left: 1.1rem;
        list-style: square;
    }
    /* on a narrow screen the foot holds the list of things and the open record: keep to the
	   empty corner beside the HUD, and say only what and how far */
    @media (max-width: 640px) {
        .dock {
            top: 0.75rem;
            bottom: auto;
            left: 0.75rem;
            right: auto;
            align-items: flex-start;
            max-width: 46%;
            font-size: 0.64rem;
        }
        .errand {
            flex-direction: column;
            align-items: flex-start;
            gap: 0.35rem;
            padding: 0.45rem 0.6rem;
        }
        .goal {
            display: none;
        }
        .errand em {
            display: block;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .take {
            animation: none;
        }
    }
</style>
