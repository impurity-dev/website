<script lang="ts">
    import type { Settings } from '#lib/core/settings';
    import type { GpuStatus } from './chooser/gpu';
    import type { LoadableMachine } from '#lib/core/loadable';
    /**
     * The landing page: the visitor chooses how to look around. This only wires it together: three
     * cards (`chooser/`), a terminal that chooses them too, and the classes that run it. Each card
     * is chosen the same way, by a click or by a word, so each leaves with the same sequence.
     */
    import '@fontsource/jetbrains-mono/400.css';
    import '@fontsource/jetbrains-mono/700.css';
    import font400 from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2?url';
    import font700 from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2?url';
    import './chooser/motion.css';
    import { goto } from '$app/navigation';
    import { resolve } from '$app/paths';
    import type { Profile } from '#lib/content/resume';
    import { HexField } from '#lib/kit/hexfield/ui';
    import { Arrival } from './chooser/arrival';
    import { cardOf } from './chooser/cards';
    import CardWarnings from './chooser/CardWarnings.svelte';
    import { Choice } from './chooser/choice';
    import ChooserCard from './chooser/ChooserCard.svelte';
    import ChooserTerminal from './chooser/ChooserTerminal.svelte';
    import { Departure } from './chooser/departure';
    import Dissolve from './chooser/Dissolve.svelte';
    import { GpuCheck } from './chooser/gpu-check';
    import HackArt from './chooser/HackArt.svelte';
    import NeonText from './chooser/NeonText.svelte';
    import { CardRegistry } from './chooser/registry';
    import ResumeArt from './chooser/ResumeArt.svelte';
    import SoonArt from './chooser/SoonArt.svelte';

    type Props = {
        profile: Profile;
        /** The visitor picked the interactive version. */
        onhack: () => void;
        /** What the visitor asked of the page. */
        settings: Settings;
        /** The browser's answer about the GPU, handed on by the loading state (it may still be on its way). */
        gpu: LoadableMachine<GpuStatus> | undefined;
        /** The state's needs are in (or patience is out): the parts may come on. */
        ready: boolean;
    };
    let { profile, onhack, settings, gpu, ready }: Props = $props();

    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
    const registry = new CardRegistry();
    // the settings are one service for the page's life, not a value to follow
    // svelte-ignore state_referenced_locally
    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
    const arrival = new Arrival({ settings });
    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
    const check = new GpuCheck();
    // svelte-ignore state_referenced_locally
    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
    const departure = new Departure({ settings });
    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
    const choice = new Choice({
        departure,
        check,
        registry,
        goes: {
            plain: () => void goto(resolve('/resume')),
            hack: () => onhack()
        }
    });
    // the parts come on once the state's needs are in; each is let go with the page
    $effect(() => {
        if (ready) arrival.start();
    });
    $effect(() => arrival.dispose);
    $effect(() => gpu?.subscribe(({ value }) => check.set(value)));
    $effect(() => check.dispose);
    $effect(() => departure.dispose);

    /** The element whose top-left is where the honeycomb starts: the cards line their hexes up to it. */
    let room = $state<HTMLElement>();

    const openResume = (event: MouseEvent) => {
        // with a modifier, or without script, the link does its own thing
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        choice.choose('plain');
    };
</script>

<svelte:head>
    <!-- fetched with the page, so the text is not set in a fallback font and then jumps to this one -->
    <link rel="preload" as="font" type="font/woff2" href={font400} crossorigin="anonymous" />
    <link rel="preload" as="font" type="font/woff2" href={font700} crossorigin="anonymous" />
    <noscript>
        <style>
            .chooser .path {
                animation: none !important;
            }
            .chooser .path > *,
            .chooser .neon {
                opacity: 1 !important;
                animation: none !important;
            }
        </style>
    </noscript>
</svelte:head>

<main class="chooser" class:leaving={$departure.leaving} bind:this={room}>
    <HexField {settings} />
    <header>
        <NeonText as="h1" lit={$arrival.name} leaving={$departure.leaving}>{profile.name}</NeonText>
        <NeonText as="p" lit={$arrival.headline} leaving={$departure.leaving}>
            {profile.headline} // {profile.focus}
        </NeonText>
    </header>

    <NeonText as="h2" lit={$arrival.ask} leaving={$departure.leaving}>How would you like to look around?</NeonText>

    <div class="paths">
        <ChooserCard
            {settings}
            spec={cardOf('plain')}
            {registry}
            grid={room}
            kind="link"
            href={resolve('/resume')}
            onclick={openResume}
            arrived={$arrival.plain}
            departing={$departure.leaving}
            chosen={$departure.chosen === 'plain'}
        >
            {#snippet art()}<ResumeArt />{/snippet}
        </ChooserCard>

        <ChooserCard
            {settings}
            spec={cardOf('hack')}
            {registry}
            grid={room}
            kind="button"
            onclick={() => choice.choose('hack')}
            waiting={$check.checking}
            arrived={$arrival.hack}
            departing={$departure.leaving}
            chosen={$departure.chosen === 'hack'}
        >
            {#snippet art()}<HackArt />{/snippet}
            <CardWarnings gpu={$check.status} />
        </ChooserCard>

        <!-- not built yet: to look at and hover, never to press -->
        <ChooserCard {settings} spec={cardOf('soon')} {registry} grid={room} kind="static" arrived={$arrival.soon} departing={$departure.leaving} chosen={false}>
            {#snippet art()}<SoonArt />{/snippet}
            <CardWarnings gpu={$check.status} />
        </ChooserCard>
    </div>

    <Dissolve plan={$departure.plan} />
</main>

<ChooserTerminal choose={choice.choose} />

<style>
    .chooser {
        position: relative;
        --ripple: 74 242 161;
        isolation: isolate;
        flex: 1;
        min-height: 100vh;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 1.5rem;
        /* room below for the terminal's prompt */
        padding: 2.5rem 1rem 5rem;
        background:
            url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='27.71'%3E%3Cpath d='M0 13.86 8 0H24L32 13.86H48M0 13.86 8 27.71H24L32 13.86' fill='none' stroke='rgb(170,175,180)' stroke-opacity='.08'/%3E%3C/svg%3E")
                0 0 / 48px 27.71px,
            #050505;
        color: #e8f3ec;
        font-family: var(--font-mono);
        text-align: center;
    }
    header,
    .paths {
        position: relative;
        z-index: 1;
    }
    .paths {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 21rem));
        gap: 1.4rem;
        perspective: 1100px;
    }
    /* a click: the page stops answering while the cards go */
    .chooser.leaving {
        overflow: clip;
        pointer-events: none;
    }

    /* the résumé sits in the middle of the three; the page keeps it first for readers and tabbing */
    @media (min-width: 1161px) {
        .paths :global(.hack) {
            order: 1;
        }
        .paths :global(.plain) {
            order: 2;
        }
        .paths :global(.soon) {
            order: 3;
        }
    }
    @media (max-width: 1160px) {
        .paths {
            grid-template-columns: repeat(2, minmax(0, 23rem));
        }
        .paths :global(.soon) {
            grid-column: 1 / -1;
            justify-self: center;
            width: min(100%, 23rem);
            box-sizing: border-box;
        }
    }
    @media (max-width: 760px) {
        .chooser {
            justify-content: flex-start;
        }
        .paths {
            grid-template-columns: minmax(0, 24rem);
        }
    }
</style>
