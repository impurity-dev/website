<!--
  The admin message log: what was said on the buses, newest first, and by whom. A message sent over a bare
  bus has no sender and is marked `?`; a command nobody took, or an event nobody heard, is struck through.
  Each is a span: `#id`, indented by how deep it is in its trace (`t<id>` is the root's), `←` the message that sent it,
  and how long it took. `stack` keeps the call stack of the messages whose name starts with it (dev only). Only drawn with `ADMIN=true`.
-->
<script lang="ts">
    import { UNKNOWN_SENDER, type MessageLog, type MessageRecord } from '#lib/core/messaging/message-log';

    type Props = { log: MessageLog; onclose: () => void };
    let { log, onclose }: Props = $props();

    // svelte-ignore state_referenced_locally
    let entries = $state.raw<readonly MessageRecord[]>(log.entries);
    let filter = $state('');
    // svelte-ignore state_referenced_locally
    let stacks = $state(log.stacks);
    $effect(() => {
        entries = log.entries;
        return log.watch(() => (entries = log.entries));
    });
    $effect(() => {
        log.stacks = stacks;
    });

    const shown = $derived(entries.filter((one) => !filter || `#${one.id} t${one.trace} ${one.sender} ${one.name} ${one.heardBy.join(' ')}`.includes(filter)));
    const unknown = $derived(entries.filter((one) => one.sender === UNKNOWN_SENDER).length);
</script>

<div class="log" role="dialog" aria-label="message log">
    <header>
        <b>MESSAGES</b>
        <label>filter <input bind:value={filter} placeholder="sender, name, listener or t12" /></label>
        <label>stack <input bind:value={stacks} placeholder="name prefix" /></label>
        <span>{shown.length} of {entries.length}{unknown ? `, ${unknown} unattributed` : ''}</span>
        <button type="button" onclick={() => log.clear()}>clear</button>
        <button type="button" class="close" onclick={onclose}>close ✕</button>
    </header>
    <ol>
        {#each shown as one, i (i)}
            <li class:lost={one.status !== 'ok' && one.status !== 'open'} style:padding-left="{one.depth * 1.25}rem">
                <span class="at">{(one.at / 1000).toFixed(2)}</span>
                <span class="id">#{one.id}{one.parent === undefined ? ` t${one.trace}` : ` ← #${one.parent}`}</span>
                <span class="kind">{one.kind === 'command' ? '▶' : '●'}</span>
                <span class="from" class:unknown={one.sender === UNKNOWN_SENDER}>{one.sender}</span>
                <span class="name">{one.name}</span>
                {#if one.heardBy.length}<span class="heard">→ {one.heardBy.join(', ')}</span>{/if}
                {#if one.status !== 'ok'}<span class="status">{one.status}</span>{/if}
                {#if one.took !== undefined}<span class="took">{one.took.toFixed(1)}ms</span>{/if}
                <span class="payload">{one.payload}</span>
                {#if one.stack}<pre>{one.stack}</pre>{/if}
            </li>
        {/each}
    </ol>
</div>

<style>
    .log {
        position: fixed;
        inset: 0;
        z-index: 100;
        display: flex;
        flex-direction: column;
        background: #070c0a;
        color: #cfe9da;
        font-family: var(--font-mono);
        font-size: 0.75rem;
    }
    header {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        align-items: center;
        padding: 0.7rem 1rem;
        background: #0b1410;
        border-bottom: 1px solid #1f3a2e;
    }
    header b {
        color: #9fe8bd;
        letter-spacing: 0.08em;
    }
    input,
    button {
        background: #0b1410;
        color: inherit;
        border: 1px solid #1f3a2e;
        font: inherit;
        padding: 0.2rem 0.5rem;
    }
    .close {
        margin-left: auto;
    }
    ol {
        margin: 0;
        padding: 0.5rem 1rem;
        overflow-y: auto;
        list-style: none;
    }
    li {
        display: flex;
        flex-wrap: wrap;
        gap: 0.6rem;
        padding: 0.15rem 0;
        border-bottom: 1px solid #10201a;
    }
    .lost .name {
        text-decoration: line-through;
        color: #8a7a6a;
    }
    .at {
        color: #5c7a6a;
        min-width: 4rem;
    }
    .from {
        color: #9fe8bd;
        min-width: 6rem;
    }
    .from.unknown {
        color: #e8a0a0;
    }
    .id,
    .took,
    .status {
        opacity: 0.7;
    }
    .heard {
        opacity: 0.7;
    }
    .payload {
        color: #7f9a8c;
        overflow-wrap: anywhere;
    }
    pre {
        flex-basis: 100%;
        margin: 0.2rem 0 0.2rem 1rem;
        color: #6a8a7a;
        white-space: pre-wrap;
    }
</style>
