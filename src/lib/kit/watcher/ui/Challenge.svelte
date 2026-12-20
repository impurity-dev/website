<script lang="ts">
    import type { Encounter } from '#lib/kit/watcher/watcher';
    import { whisper } from '#lib/kit/watcher/body/voice';
    import { normalise } from '#lib/kit/watcher/hunt/rules';

    let {
        encounter,
        typed,
        onanswer
    }: {
        encounter: Encounter;
        typed: string;
        /** Answer without typing: what the buttons for touch screens send. */
        onanswer?: (text: string) => void;
    } = $props();

    const HEADS = {
        trip: '◉ THE WATCHER IN THE RAIN SEES YOU — TYPE TO HIDE',
        eye: '◉ CAUGHT IN THE OPEN — TYPE TO HIDE',
        drone: '▼ DRONE DIVING — TYPE BEFORE IT HITS'
    } as const;
    const said = $derived(whisper([...encounter.phrase].reduce((sum, c) => sum + c.charCodeAt(0), 0)));
    /** A trip is only ever challenged where there is a keyboard. */
    const buttons = $derived(encounter.source === 'trip' ? [] : [encounter.phrase, ...encounter.also, 'ghost']);
    const timed = $derived(Number.isFinite(encounter.limit));
    const also = $derived(encounter.also.length ? [`or ${encounter.also.join(' or ')}`] : []);

    /** How much of the phrase has been typed correctly so far. */
    const matched = $derived.by(() => {
        const soFar = typed.toLowerCase().replace(/\s+/g, ' ').trimStart();
        return normalise(encounter.phrase).startsWith(soFar) ? soFar.length : 0;
    });
    const left = $derived(timed ? Math.max(0, encounter.remaining / encounter.limit) : 1);
</script>

<div class="challenge">
    <div class="head">
        <span>{HEADS[encounter.source]}</span>
        {#if timed}<span>{encounter.remaining.toFixed(1)}s</span>{/if}
    </div>
    <!-- what it whispers as it has you: the same words for the same phrase -->
    <p class="whisper">“{said}”</p>
    <div class="phrase" role="alert" aria-label="type {encounter.phrase}">
        <span class="done">{encounter.phrase.slice(0, matched)}</span><span>
            {encounter.phrase.slice(matched)}
        </span>
    </div>
    {#if timed}
        <div class="timer"><div style:transform="scaleX({left})"></div></div>
    {/if}
    {#if onanswer && buttons.length}
        <div class="taps">
            {#each buttons as word (word)}
                <button type="button" onclick={() => onanswer(word)}>{word}</button>
            {/each}
        </div>
    {/if}
    <div class="hint">
        {['press enter to send', ...also, 'type ghost to turn these off'].join(' · ')}
    </div>
</div>

<style>
    .whisper {
        margin: 0.2rem 0 0.4rem;
        font-style: italic;
        color: color-mix(in srgb, var(--term-error) 75%, white);
        opacity: 0.85;
    }
    .challenge {
        padding: 0.5rem 0.75rem 0.25rem;
        border-top: 1px solid var(--term-error);
    }
    .head {
        display: flex;
        justify-content: space-between;
        gap: 0.75rem;
        font-size: 0.7rem;
        letter-spacing: 0.3em;
        color: var(--term-error);
    }
    .phrase {
        margin: 0.3rem 0;
        font-size: 1.6rem;
        letter-spacing: 0.1em;
        white-space: pre-wrap;
        color: var(--term-input);
    }
    .done {
        color: var(--term-prompt);
        text-shadow: 0 0 10px var(--term-prompt);
    }
    .timer {
        height: 4px;
        background: color-mix(in srgb, var(--term-error) 20%, transparent);
    }
    .timer div {
        height: 100%;
        background: var(--term-error);
        transform-origin: left;
    }
    /* typing is the way; the buttons are for screens with nothing to type on comfortably */
    .taps {
        display: none;
        flex-wrap: wrap;
        gap: 0.4rem;
        margin-top: 0.4rem;
    }
    .taps button {
        padding: 0.5rem 0.9rem;
        border: 1px solid var(--term-error);
        background: transparent;
        color: var(--term-input);
        font: inherit;
        font-size: 0.85rem;
    }
    .taps button:first-child {
        flex: 1 1 100%;
        font-size: 1.1rem;
    }
    @media (max-width: 640px) {
        .head {
            letter-spacing: 0.12em;
        }
    }
    @media (pointer: coarse) {
        .taps {
            display: flex;
        }
    }
    .hint {
        margin-top: 0.25rem;
        font-size: 0.65rem;
        opacity: 0.55;
    }
</style>
