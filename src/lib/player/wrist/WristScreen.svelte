<!--
  The screen of the wrist deck: a real piece of the page, laid onto the glass of the deck the
  world draws on your arm (`at`, a CSS transform). Dark while the arm is being built, it powers
  on with the deck (`power`). It shows the feed as it comes: what the terminal prints, and what
  the channel says in each speaker's colour; small down on your arm, readable held up. With no
  world to lay it on, held up it is a panel in the middle.
-->
<script lang="ts">
    import { BUTLER } from '#lib/kit/butler';
    import { ButlerIcon } from '#lib/kit/butler/ui';
    import { MenuItems } from '#lib/kit/menu/ui';
    import type { MenuProps } from '#lib/kit/menu';
    import type { FeedEntry, WristPage, WristSnapshot } from './deck';

    type Props = MenuProps & {
        deck: WristSnapshot;
        /** Where the glass is: a transform for a `wide` by `high` element. */
        at: string | undefined;
        /** Whether the deck the world draws is dark, powering on, or on. */
        power?: 'off' | 'booting' | 'on';
        onlook: (page: WristPage) => void;
        onaway: () => void;
    };
    let { deck, at, power = 'on', onlook, onaway, ...menu }: Props = $props();

    const raised = $derived(deck.state !== 'lowered');
    const said = $derived(deck.feed.findLast((e) => e.kind === 'chat'));
    const overrun = $derived(said?.kind === 'chat' && (said.who === 'overrun' || said.who === 'watcher'));
    /** The band along the top of the deck down on the arm runs the newest line of the system log, or its own idle status. */
    const ticker = $derived(deck.feed.findLast((e) => e.kind === 'system')?.text ?? 'LINK OK · STANDING BY · SYNC');
    /** Down on the arm only the last few fit. */
    const shown = $derived(raised ? deck.feed : deck.feed.slice(-9));

    /** The newest line is the one to be seen. */
    let log = $state<HTMLElement>();
    $effect(() => {
        void deck.feed;
        void deck.state;
        if (log) log.scrollTop = log.scrollHeight;
    });
</script>

{#snippet entry(line: FeedEntry)}
    {#if line.kind === 'chat'}
        <p class="chat" style:--who={line.tone}><b>{line.name}</b> {line.text}</p>
    {:else}
        <p class={line.kind}>{line.kind === 'input' ? `> ${line.text}` : line.text}</p>
    {/if}
{/snippet}

<svelte:window
    onkeydown={(event) => {
        if (raised && event.key === 'Escape') onaway();
    }}
/>

{#if raised || (at && power !== 'off')}
    <section class="deck" class:raised class:loose={!at} class:overrun style:transform={at} aria-label="wrist deck">
        {#if raised}
            <header>
                <ButlerIcon {overrun} size="1.5rem" />
                <b>{BUTLER.name}</b>
                <nav>
                    {#each ['talk', 'menu'] as const as page (page)}
                        <button type="button" aria-pressed={deck.state === page} onclick={() => onlook(page)}>
                            {page}
                        </button>
                    {/each}
                    <button type="button" aria-label="look away" onclick={onaway}>✕</button>
                </nav>
            </header>
            {#if deck.state === 'menu'}
                <div class="body menu"><MenuItems {...menu} /></div>
            {:else}
                <div class="body feed" bind:this={log}>
                    {#each shown as line, i (i)}
                        {@render entry(line)}
                    {:else}
                        <p class="chat"><b>{BUTLER.name}</b> Standing by. Nothing yet.</p>
                    {/each}
                </div>
            {/if}
            <footer>'lookaway' or Esc to lower</footer>
        {:else if power === 'booting'}
            <div class="boot" aria-hidden="true">
                <ButlerIcon {overrun} size="5rem" />
                <span>{BUTLER.name}</span>
                <small>link up</small>
            </div>
        {:else}
            <button type="button" class="lowered" aria-label="look at your wrist deck" onclick={() => onlook('talk')}>
                <span class="bar">
                    <ButlerIcon {overrun} size="1.6rem" /><b>{BUTLER.name}</b>
                    {#key ticker}<span class="ticker" aria-hidden="true"><span>{ticker} ▸ {ticker} ▸ </span></span>{/key}
                    <i></i>
                </span>
                <span class="feed">
                    {#each shown as line, i (i)}
                        {@render entry(line)}
                    {/each}
                </span>
            </button>
        {/if}
    </section>
{/if}

<style>
    .deck {
        --tone: #4af2a1;
        position: absolute;
        top: 0;
        left: 0;
        z-index: 5;
        display: flex;
        flex-direction: column;
        /* the size the transform is worked out for (`DECK_SIZE`) */
        width: 420px;
        height: 300px;
        overflow: hidden;
        transform-origin: 0 0;
        background: repeating-linear-gradient(rgb(0 0 0 / 0.28) 0 1px, transparent 1px 3px), radial-gradient(circle at 50% 40%, #07231a 0%, #010807 80%);
        box-shadow: inset 0 0 36px rgb(74 242 161 / 0.22);
        color: var(--tone);
        font-family: var(--font-mono);
        font-size: 15px;
        line-height: 1.5;
        text-shadow: 0 0 6px color-mix(in srgb, var(--tone) 55%, transparent);
    }
    .overrun {
        --tone: #ff4d5e;
    }
    .deck.loose {
        top: 40%;
        left: 50%;
        z-index: 13;
        translate: -50% -50%;
        border: 2px solid var(--tone);
        max-width: calc(100% - 1rem);
    }
    .raised {
        z-index: 13;
    }
    header {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 10px;
        border-bottom: 1px solid color-mix(in srgb, var(--tone) 40%, transparent);
        letter-spacing: 0.16em;
        --butler: var(--tone);
    }
    nav {
        display: flex;
        gap: 4px;
        margin-left: auto;
    }
    button {
        color: inherit;
        font: inherit;
        text-shadow: inherit;
        cursor: pointer;
    }
    nav button {
        padding: 2px 9px;
        border: 1px solid color-mix(in srgb, var(--tone) 40%, transparent);
        background: transparent;
        text-transform: uppercase;
        font-size: 13px;
        letter-spacing: 0.08em;
    }
    nav button[aria-pressed='true'],
    nav button:hover,
    nav button:focus-visible {
        background: var(--tone);
        color: #02100a;
        text-shadow: none;
    }
    .body {
        flex: 1;
        overflow-y: auto;
        padding: 8px 12px;
        color: #dff7ea;
    }
    .body p {
        margin: 0 0 8px;
    }
    .menu {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }
    footer {
        padding: 4px 12px;
        border-top: 1px solid color-mix(in srgb, var(--tone) 40%, transparent);
        font-size: 12px;
        opacity: 0.7;
    }
    /* the feed: the terminal in its own colours, the channel in each speaker's */
    .feed p {
        margin: 0 0 4px;
        overflow-wrap: anywhere;
    }
    .feed .input {
        color: var(--tone);
    }
    .feed .out {
        color: #b9d6c6;
    }
    .feed .error {
        color: #ff5e6c;
    }
    /* the system log: dim, small, and typed out as it prints */
    .feed .system {
        color: color-mix(in srgb, var(--tone) 80%, #fff);
        font-size: 0.82em;
        letter-spacing: 0.06em;
        opacity: 0.85;
        animation: type 0.7s steps(34) both;
    }
    .feed .system::before {
        content: 'sys ▸ ';
        opacity: 0.6;
    }
    @keyframes type {
        from {
            clip-path: inset(0 100% 0 0);
        }
        to {
            clip-path: inset(0 0 0 0);
        }
    }
    .feed .chat {
        color: #e8f4ee;
    }
    .feed .chat b {
        color: var(--who, var(--tone));
        letter-spacing: 0.1em;
        text-shadow: 0 0 8px var(--who, var(--tone));
    }
    /* down on the arm: the last lines, from the bottom up, big enough to see moving */
    .lowered {
        display: flex;
        flex: 1;
        flex-direction: column;
        overflow: hidden;
        padding: 8px 12px;
        border: 0;
        background: transparent;
        text-align: left;
        font-size: 17px;
        line-height: 1.3;
        --butler: var(--tone);
    }
    .lowered .bar {
        display: flex;
        align-items: center;
        gap: 8px;
        padding-bottom: 4px;
        border-bottom: 1px solid color-mix(in srgb, var(--tone) 40%, transparent);
        letter-spacing: 0.2em;
    }
    /* the band's own text: the newest line of the system log, running along it */
    .ticker {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
        font-size: 11px;
        letter-spacing: 0.12em;
        opacity: 0.8;
        -webkit-mask-image: linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent);
        mask-image: linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent);
    }
    .ticker span {
        display: inline-block;
        animation: ticker 9s linear infinite;
    }
    @keyframes ticker {
        to {
            transform: translateX(-50%);
        }
    }
    .lowered .bar i {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--tone);
        animation: blink 1.2s steps(1) infinite;
    }
    .lowered .feed {
        display: flex;
        flex: 1;
        flex-direction: column;
        justify-content: flex-end;
        overflow: hidden;
        padding-top: 6px;
    }
    /* powering on: a line of light opens to the whole glass, then the butler comes up */
    .boot {
        display: flex;
        flex: 1;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 6px;
        letter-spacing: 0.3em;
        font-size: 30px;
        --butler: var(--tone);
        animation: power-on 0.4s ease-out both;
    }
    .boot small {
        font-size: 18px;
        opacity: 0.7;
        animation: blink 0.3s steps(1) infinite;
    }
    @keyframes power-on {
        0% {
            transform: scale(1, 0.02);
            filter: brightness(4);
            opacity: 0.4;
        }
        45% {
            transform: scale(1, 0.02);
            filter: brightness(3);
            opacity: 1;
        }
        100% {
            transform: none;
            filter: none;
        }
    }
    @keyframes blink {
        50% {
            opacity: 0;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .boot,
        .boot small,
        .lowered .bar i,
        .ticker span,
        .feed .system {
            animation: none;
        }
    }
</style>
