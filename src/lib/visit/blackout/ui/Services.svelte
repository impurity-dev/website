<script lang="ts">
    import type { Node } from '#lib/visit/blackout/waves/wave-spec';

    type Props = {
        nodes: Node[];
        /** Show what calls what (the Map). */
        wired: boolean;
        /** Mark what must stay up (the Objective). */
        prioritised: boolean;
        /** Show each service's health (the Lens). */
        watched: boolean;
    };
    let { nodes, wired, prioritised, watched }: Props = $props();

    const label = (id: string) => nodes.find((n) => n.id === id)?.label ?? id;
</script>

<ul class="services" aria-label="services">
    {#each nodes as node (node.id)}
        <li class={watched || node.culprit ? node.tone : 'unknown'} class:culprit={node.culprit}>
            <b>{node.label}</b>
            {#if !prioritised}
                <small class="critical">CRITICAL</small>
            {:else if node.critical}
                <small class="critical">MUST STAY UP</small>
            {/if}
            {#if watched}
                <small>{{ good: 'healthy', warn: 'struggling', bad: 'failing' }[node.tone]}</small>
            {/if}
            {#if node.culprit}<small class="source">◉ source</small>{/if}
            {#if wired && node.calls?.length}
                <small class="calls">→ {node.calls.map(label).join(', ')}</small>
            {/if}
        </li>
    {/each}
</ul>
{#if !wired}
    <p class="napkin">your architecture diagram: a napkin, one arrow, the words "the cloud?"</p>
{/if}

<style>
    .services {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
        gap: 0.5rem;
        margin-top: 0.6rem;
    }
    li {
        display: flex;
        flex-direction: column;
        padding: 0.4rem 0.5rem;
        border: 1px solid #5b5263;
        font-size: 0.76rem;
        line-height: 1.4;
    }
    li.good {
        border-color: #4af2a1;
    }
    li.warn {
        border-color: #ffb454;
    }
    li.bad {
        border-color: #ff4552;
        background: rgb(255 69 82 / 0.1);
        animation: alarm 1.4s ease-in-out infinite;
    }
    li.culprit {
        outline: 2px solid #fff;
        outline-offset: 1px;
    }
    @keyframes alarm {
        50% {
            background: rgb(255 69 82 / 0.28);
        }
    }
    small {
        font-size: 0.66rem;
        color: #a596ad;
    }
    .critical {
        color: #ffb454;
        letter-spacing: 0.1em;
    }
    .source {
        color: #fff;
    }
    .calls {
        color: #8be0ff;
    }
    .napkin {
        margin-top: 0.4rem;
        font-size: 0.68rem;
        font-style: italic;
        color: #a596ad;
    }
    @media (max-width: 640px) {
        .services {
            grid-template-columns: 1fr 1fr;
            gap: 0.3rem;
            margin-top: 0.35rem;
        }
        li {
            padding: 0.2rem 0.35rem;
            font-size: 0.66rem;
            line-height: 1.25;
        }
        small {
            font-size: 0.58rem;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        li.bad {
            animation: none;
        }
    }
</style>
