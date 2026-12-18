<script lang="ts">
    import { external } from '#lib/kit/link';
    /**
     * The terminal as it looks and handles: the log, the prompt, history, completion and
     * folding away. It runs nothing itself, so the interactive world and the plain résumé
     * share one terminal and each decides what its commands do.
     */
    import { untrack, type Snippet } from 'svelte';
    import type { Hint } from './hints';
    import { tabOffer, type Countdown, type Offer } from './offers';
    import type { Line } from './session';
    import type { TerminalTheme } from './themes';
    import { linkParts } from './links';
    import { PEEK, type LogView } from './log-view';

    type Meta = { label: string; value: string; tone?: 'good' | 'warn' | 'bad' };

    type Props = {
        lines: Line[];
        /** What has been typed and not yet entered. */
        input: string;
        /** How much of the log is on show: none, a peek at the last answer, or all of it. The prompt always is. */
        view: LogView;
        /** The visitor opens or folds the log (the ` key, the header). */
        ontoggle: () => void;
        /** The visitor folds it (Esc). */
        onfold: () => void;
        /** Who and where, as the prompt shows them: `who:dir$`. */
        who: string;
        dir: string;
        theme: TerminalTheme;
        /** Header and border colour. */
        accent: string;
        /** Lines entered this visit, for the arrow keys. */
        history: readonly string[];
        /** Complete a half-typed line; `options` are the choices when there are several. */
        complete: (line: string) => { line: string; options: string[] };
        /** Enter: `via` says if the line was finished by Tab or brought back by the arrow keys. */
        onenter: (via?: 'tab' | 'history') => void;
        /** What to suggest for what has been typed. */
        hint?: (line: string) => Hint;
        /** A whole command on offer while nothing is typed: Tab takes it. */
        offer?: string;
        /** Commands to be had now, over the prompt: Tab goes through them, a tap runs one. */
        offers?: readonly Offer[];
        /** An offer tapped. */
        ontake?: (command: string) => void;
        /** The first offer is wanted before this runs out. */
        countdown?: Countdown;
        /** Facts for the top bar, most important first: narrow screens keep only that one. */
        meta?: readonly Meta[];
        /** Tab found several ways to go on. */
        onoptions: (options: string[]) => void;
        /** Something is wrong out there. */
        uneasy?: boolean;
        /** Take the keyboard as soon as it appears. */
        autofocus?: boolean;
        /** Sits between the log and the prompt. */
        children?: Snippet;
    };
    let {
        lines,
        input = $bindable(),
        view,
        ontoggle,
        onfold,
        who,
        dir,
        theme,
        accent,
        history,
        complete,
        onenter,
        onoptions,
        hint,
        offer,
        offers = [],
        ontake = () => {},
        countdown,
        meta = [],
        uneasy = false,
        autofocus = false,
        children
    }: Props = $props();

    const suggestion = $derived(hint?.(input));

    let container: HTMLDivElement;
    let inputEl: HTMLInputElement;
    /** How far back the arrow keys have gone; 0 = what is being typed. */
    let back = 0;

    export const focus = () => inputEl?.focus({ preventScroll: true });
    export const scrollToBottom = () => requestAnimationFrame(() => container && (container.scrollTop = container.scrollHeight));

    $effect(() => {
        if (untrack(() => autofocus)) focus();
    });

    // whatever is printed or unfolded, the newest line is in view
    $effect(() => {
        void lines.length;
        void view;
        scrollToBottom();
    });

    /** The line as it stands was finished by Tab, or brought back by the arrow keys. */
    let via: 'tab' | 'history' | undefined;
    // typing it out by hand forgets that
    let helped = '';
    $effect(() => {
        if (input !== helped) via = undefined;
    });
    /** What was typed by hand before Tab began going through the offers. */
    let stem = '';
    const help = (how: 'tab' | 'history', line: string) => {
        input = line;
        helped = line;
        via = how;
    };

    const onInputKey = (event: KeyboardEvent) => {
        const tab = event.key === 'Tab' && !event.shiftKey;
        if (tab && input !== helped) stem = input;
        const offered = tab ? tabOffer(input === helped ? stem : input, input, offers) : undefined;
        if (offered !== undefined) {
            event.preventDefault();
            help('tab', offered);
        } else if (event.key === 'Enter') {
            back = 0;
            const how = input === helped ? via : undefined;
            via = undefined;
            onenter(how);
        } else if (event.key === 'ArrowRight' && input && suggestion?.ghost) {
            // only from the end of the line, where the faint text begins
            if (inputEl.selectionStart !== input.length) return;
            event.preventDefault();
            help('tab', input + suggestion.ghost);
        } else if (event.key === 'Tab' && !input && offer && !event.shiftKey) {
            event.preventDefault();
            help('tab', offer);
        } else if (event.key === 'Tab' && input && !event.shiftKey) {
            // only with something to complete, so Tab can still leave an empty prompt
            event.preventDefault();
            const done = complete(input);
            if (done.line === input && !done.options.length && suggestion?.ghost) {
                help('tab', input + suggestion.ghost);
                return;
            }
            if (done.line === input && done.options.length) onoptions(done.options);
            if (done.line !== input) help('tab', done.line);
        } else if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && history.length) {
            event.preventDefault();
            back = Math.min(history.length, Math.max(0, back + (event.key === 'ArrowUp' ? 1 : -1)));
            help('history', back ? history[history.length - back] : '');
        }
    };

    const open = $derived(view === 'open');
    const toggle = () => {
        ontoggle();
        requestAnimationFrame(focus);
    };

    /** The last answer, for the peek: the lines after the last one typed, the newest few. */
    const answer = $derived.by(() => {
        const from = lines.findLastIndex((line) => line.type === 'input');
        const said = lines.slice(from + 1);
        return { shown: said.slice(-PEEK.lines), more: Math.max(0, said.length - PEEK.lines) };
    });

    // ` toggles from anywhere; Esc collapses.
    const onWindowKey = (event: KeyboardEvent) => {
        if (event.key === '`' && !event.ctrlKey && !event.metaKey && !event.altKey) {
            event.preventDefault();
            toggle();
        } else if (event.key === 'Escape' && view !== 'folded') {
            onfold();
        }
    };
</script>

<svelte:window onkeydown={onWindowKey} />

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
    class="terminal flex flex-col overflow-hidden font-mono text-sm"
    class:watched={uneasy}
    style:--accent={accent}
    style:--term-bg={theme.background}
    style:--term-fg={theme.foreground}
    style:--term-input={theme.input}
    style:--term-prompt={theme.prompt}
    style:--term-error={theme.error}
    onclick={focus}
>
    <!-- HEADER: always visible; click to collapse/expand -->
    <button
        type="button"
        class="header flex items-center justify-between px-3 py-1 text-xs tracking-widest"
        aria-expanded={open}
        aria-controls="terminal-output"
        onclick={(e) => {
            e.stopPropagation();
            toggle();
        }}
    >
        <span class="whitespace-nowrap">◢ TERMINAL <span class="opacity-60">{dir}</span></span>
        <span class="meta">
            {#each meta as item (item.label)}
                <span class={item.tone}><i>{item.label}</i> {item.value}</span>
            {/each}
        </span>
        <span class="whitespace-nowrap opacity-60">
            <span class="hint">[`] {open ? 'collapse' : 'expand'} </span>{open ? '▾' : '▴'}
        </span>
    </button>

    <!-- OUTPUT (ONLY SCROLL AREA): focusable, so a keyboard can scroll it -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div
        id="terminal-output"
        role="log"
        tabindex="0"
        aria-label="terminal output"
        bind:this={container}
        class="output min-h-0 space-y-1 overflow-y-auto px-3"
        class:collapsed={!open}
    >
        {#each lines as line (line.id)}
            <div class={line.type}>
                {line.type === 'input' ? '$ ' : ''}{#each linkParts(line.text) as part, i (i)}{#if part.href}<a {...external(part.href)}>
                            {part.text}
                        </a>{:else}{part.text}{/if}{/each}
            </div>
        {/each}
    </div>

    <!-- the last answer, for a moment, without opening the whole log -->
    {#if view === 'peeking' && answer.shown.length}
        <div class="peek px-3" aria-live="polite">
            {#each answer.shown as line (line.id)}
                <div class={line.type}>{line.text}</div>
            {/each}
            {#if answer.more}
                <button
                    type="button"
                    class="more"
                    onclick={(e) => {
                        e.stopPropagation();
                        toggle();
                    }}
                >
                    … {answer.more} more · [`] to open
                </button>
            {/if}
        </div>
    {/if}

    {@render children?.()}

    <!-- what could be typed next, only while typing -->
    {#if input && suggestion?.about}
        <div class="hints" aria-live="polite">
            <span class="about">{suggestion.about}</span>
            {#if suggestion.options.length}
                <span class="choices">{suggestion.options.join('   ')}</span>
            {/if}
            {#if suggestion.ghost}<span class="keys">tab ⇥</span>{/if}
        </div>
    {/if}

    <!-- what can be done now: lines of the terminal, lit up, not buttons -->
    {#if offers.length}
        <div class="offers" class:urgent={countdown} role="group" aria-label="commands to try">
            {#each offers as item, i (item.command)}
                {@const typed = input && item.command.startsWith(input) ? input.length : 0}
                <button
                    type="button"
                    class="offer"
                    class:advised={item.tones}
                    class:split={(item.tones?.length ?? 0) > 1}
                    class:faded={input && !item.command.startsWith(input)}
                    class:next={i === 0 && countdown}
                    style:--tone={item.tones?.[0]}
                    style:--also={item.tones?.[1]}
                    onclick={(e) => {
                        e.stopPropagation();
                        ontake(item.command);
                    }}
                >
                    <i aria-hidden="true">▸</i>
                    <b>{item.command.slice(0, typed)}</b>{item.command.slice(typed)}{#if item.by}<small>{item.by}</small>{/if}
                </button>
            {/each}
            <span class="keys">tab ⇥</span>
            {#if countdown}
                <div class="drain" aria-hidden="true">
                    <span style:width="{(countdown.left / countdown.seconds) * 100}%"></span>
                </div>
            {/if}
        </div>
    {/if}

    <!-- INPUT LINE (terminal-style prompt, not a field) — never hidden -->
    <div class="prompt flex items-center px-3 py-2">
        <span class="user mr-2 whitespace-nowrap"><span class="who">{who}:</span>{dir}$</span>

        <!-- input area -->
        <div class="relative flex-1 font-mono leading-tight">
            <!-- text + cursor in same flow (IMPORTANT FIX) -->
            <div class="typed whitespace-pre">
                {input}<span class="user">█</span><span class="ghost" aria-hidden="true">
                    {suggestion?.ghost ?? ''}
                </span>
            </div>

            <!-- hidden real input -->
            <input
                bind:this={inputEl}
                bind:value={input}
                onkeydown={onInputKey}
                class="absolute inset-0 opacity-0"
                autocomplete="off"
                autocapitalize="off"
                spellcheck={false}
                aria-label="terminal input"
            />
        </div>
    </div>
</div>

<style>
    /* the scroll bar wears the terminal's accent: a thin square thumb on a dark rail */
    .output {
        scrollbar-width: thin;
        scrollbar-color: color-mix(in srgb, var(--accent) 55%, transparent) transparent;
    }
    .output::-webkit-scrollbar {
        width: 8px;
    }
    .output::-webkit-scrollbar-track {
        background: color-mix(in srgb, var(--term-bg) 70%, black);
        border-left: 1px solid color-mix(in srgb, var(--accent) 18%, transparent);
    }
    .output::-webkit-scrollbar-thumb {
        background: color-mix(in srgb, var(--accent) 50%, transparent);
        border-radius: 0;
    }
    .output::-webkit-scrollbar-thumb:hover {
        background: var(--accent);
    }
    .terminal {
        background: var(--term-bg);
        color: var(--term-fg);
        backdrop-filter: blur(6px);
        border-top: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
        box-shadow: 0 -8px 30px color-mix(in srgb, var(--accent) 12%, transparent);
        transition:
            border-color 0.4s,
            box-shadow 0.4s;
    }
    .watched .header {
        animation: unease 2.2s steps(1) infinite;
    }
    @keyframes unease {
        41% {
            opacity: 0.45;
        }
        44% {
            opacity: 1;
        }
        73% {
            transform: translateX(2px);
        }
        76% {
            transform: none;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .watched .header {
            animation: none;
        }
    }
    /* keep indentation and column padding in command output */
    .output > div {
        white-space: pre-wrap;
        overflow-wrap: anywhere;
    }
    .output a {
        color: var(--accent);
        text-decoration: underline;
    }
    .user {
        color: var(--term-prompt);
    }
    .typed,
    .input {
        color: var(--term-input);
    }
    .stderr {
        color: var(--term-error);
    }
    .header {
        color: var(--accent);
        border-bottom: 1px solid color-mix(in srgb, var(--accent) 20%, transparent);
        cursor: pointer;
        background: transparent;
    }
    /* as tall as what is in it, up to a share of the screen (more of a phone's, which is narrow) */
    .output {
        max-height: 28vh;
        padding-top: 0.5rem;
        transition:
            max-height 0.25s ease,
            padding 0.25s ease;
    }
    .output.collapsed {
        max-height: 0;
        padding-top: 0;
    }
    @media (max-width: 640px) {
        .output {
            max-height: 35vh;
        }
    }
    /* a peek: the last answer in a thin strip over the prompt, then gone */
    .peek {
        padding-top: 0.35rem;
        padding-bottom: 0.1rem;
        border-top: 1px solid color-mix(in srgb, var(--accent) 12%, transparent);
        animation: peek-in 0.2s ease-out;
    }
    .peek > div {
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        overflow: hidden;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        line-clamp: 2;
        -webkit-box-orient: vertical;
    }
    .peek .more {
        opacity: 0.6;
        font-size: 0.75rem;
        background: none;
        color: var(--term-fg);
        cursor: pointer;
    }
    @keyframes peek-in {
        from {
            opacity: 0;
            transform: translateY(4px);
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .peek {
            animation: none;
        }
    }
    /* a narrow screen has room for where you are, not who and on what */
    @media (max-width: 640px) {
        .who,
        .hint {
            display: none;
        }
        .header {
            letter-spacing: 0.04em;
        }
    }
    .meta {
        display: flex;
        min-width: 0;
        overflow: hidden;
        gap: 1.1rem;
        margin: 0 auto 0 1.2rem;
        white-space: nowrap;
        letter-spacing: 0.04em;
        color: var(--term-fg);
    }
    .meta i {
        font-style: normal;
        opacity: 0.55;
    }
    .meta .good {
        color: var(--term-prompt);
    }
    .meta .warn {
        color: #ffb454;
    }
    .meta .bad {
        color: var(--term-error);
    }
    .hints {
        display: flex;
        flex-wrap: wrap;
        gap: 0.1rem 1.2rem;
        padding: 0.3rem 0.75rem;
        border-top: 1px solid color-mix(in srgb, var(--accent) 20%, transparent);
        font-size: 0.75rem;
        color: color-mix(in srgb, var(--term-fg) 75%, transparent);
    }
    .choices {
        color: var(--term-input);
    }
    .keys {
        margin-left: auto;
        opacity: 0.6;
    }
    .ghost {
        opacity: 0.38;
    }
    .offers {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 0.2rem 1.6rem;
        padding: 0.4rem 0.75rem;
        border-top: 1px solid color-mix(in srgb, var(--accent) 20%, transparent);
    }
    /* white unless someone points you to it: a colour here is always somebody's */
    .offer {
        --tone: #e8ece9;
        padding: 0;
        border: 0;
        background: none;
        color: var(--tone);
        font: inherit;
        font-weight: 700;
        cursor: pointer;
        text-shadow:
            0 0 6px color-mix(in srgb, var(--tone) 80%, transparent),
            0 0 16px color-mix(in srgb, var(--tone) 55%, transparent);
        animation: glow 1.6s ease-in-out infinite;
        transition: opacity 0.15s;
    }
    /* pointed down by someone: brighter, and theirs */
    .offer.advised {
        text-decoration: underline;
        text-underline-offset: 0.25em;
    }
    /* two voices: half the one's, half the other's */
    .offer.split {
        text-decoration-color: var(--also);
        text-decoration-thickness: 2px;
    }
    .offer i {
        font-style: normal;
        opacity: 0.7;
    }
    /* what you have typed of it */
    .offer b {
        color: var(--term-prompt);
    }
    .offer small {
        margin-left: 0.5rem;
        font-size: 0.65rem;
        letter-spacing: 0.1em;
        opacity: 0.8;
    }
    .offer.faded {
        opacity: 0.3;
        animation: none;
    }
    .offer:hover,
    .offer:focus-visible {
        color: #fff;
    }
    .offer.next {
        animation-duration: 0.5s;
    }
    @keyframes glow {
        50% {
            filter: brightness(1.5);
        }
    }
    .drain {
        flex-basis: 100%;
        height: 4px;
        background: color-mix(in srgb, var(--term-error) 20%, transparent);
    }
    .drain span {
        display: block;
        height: 100%;
        background: var(--term-error);
        box-shadow: 0 0 8px var(--term-error);
    }
    /* a finger needs more room than a pointer */
    @media (pointer: coarse) {
        .offer {
            padding: 0.35rem 0;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .offer {
            animation: none;
        }
    }
    @media (max-width: 900px) {
        .meta span:nth-child(n + 3) {
            display: none;
        }
    }
    @media (max-width: 640px) {
        .meta span:nth-child(n + 2) {
            display: none;
        }
        .keys {
            display: none;
        }
    }
    .prompt {
        border-top: 1px solid color-mix(in srgb, var(--accent) 20%, transparent);
    }
</style>
