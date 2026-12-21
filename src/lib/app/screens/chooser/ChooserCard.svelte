<script lang="ts">
    import type { Settings } from '#lib/core/runtime/settings';
    /**
     * One card of the landing page: a link, a button or a card that is only to look at, wearing the
     * look all three share. At rest the three are the same neutral colours (only hovering or focusing
     * gives a card its own); its contents flicker on when it arrives; and it plays its part in the
     * dissolve when another card is chosen. What differs from card to card is its `spec` and its art.
     */
    import type { Snippet } from 'svelte';
    import { HexWave } from '#lib/kit/hexfield/ui';
    import type { CardSpec } from './cards';
    import type { CardRegistry } from './chooser-registry';

    type Props = {
        spec: CardSpec;
        registry: CardRegistry;
        /** The element whose top-left is where the page's honeycomb starts, so its hexes line up. */
        grid?: HTMLElement;
        /** A link to a page, a button, or a card only to look at. */
        kind: 'link' | 'button' | 'static';
        href?: string;
        onclick?: (event: MouseEvent) => void;
        /** Its contents have flickered on. */
        arrived: boolean;
        /** The page is being left: the chosen card dives, the rest are wiped away. */
        departing: boolean;
        chosen: boolean;
        /** Not to be pressed yet (it is still being checked). */
        waiting?: boolean;
        art: Snippet;
        /** What sits between its text and its last line. */
        children?: Snippet;
        /** What the visitor asked of the page. */
        settings: Settings;
    };
    let { spec, registry, grid, kind, href, onclick, arrived, departing, chosen, waiting = false, art, children, settings }: Props = $props();

    let element = $state<HTMLElement>();
    $effect(() => {
        if (element) return registry.add(spec.name, element);
    });

    const tag = $derived({ link: 'a', button: 'button', static: 'div' }[kind]);
    /** What the tag needs besides: where a link goes, that a button does nothing yet, a look-only card's label. */
    const attributes = $derived(
        kind === 'link'
            ? { href, 'aria-disabled': arrived ? undefined : true }
            : kind === 'button'
              ? {
                    type: 'button',
                    'aria-disabled': waiting,
                    title: waiting ? 'Loading' : undefined
                }
              : {
                    role: 'group',
                    tabindex: 0,
                    'aria-label': `${spec.title}, coming soon`,
                    'aria-disabled': true,
                    title: 'Coming soon'
                }
    );
</script>

<!-- a look-only card has no action, but can be tabbed to, so it can be hovered and read by keyboard -->
<svelte:element
    this={tag}
    bind:this={element}
    class="path {spec.name}"
    class:arrived
    class:chosen
    class:departing
    class:waiting
    class:static={kind === 'static'}
    data-hex-edge
    style:--ripple={spec.rgb}
    style:--tag-colour={spec.tagColour}
    style:--go-colour={spec.goColour}
    style:--art-bg={spec.artBackground}
    style:--rest-art={spec.restBrightness}
    {...attributes}
    {onclick}
>
    <HexWave {settings} tint={spec.tint} {grid} />
    <div class="art" aria-hidden="true">{@render art()}</div>
    <span class="tag">{spec.tag}</span>
    <strong>{spec.title}</strong>
    <span class="about">{spec.about}</span>
    {@render children?.()}
    <span class="go">
        {spec.go}{#if spec.mark === 'arrow'}&nbsp;<span aria-hidden="true"> → </span>{:else if spec.mark === 'cursor'}&nbsp;<span class="cursor" aria-hidden="true">
                ▌
            </span>{:else}<span class="dots" aria-hidden="true">…</span>{/if}
    </span>
</svelte:element>

<style>
    .path {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 0.75rem;
        padding: 1.4rem;
        border: 1px solid;
        border-radius: 2px;
        font: inherit;
        text-align: left;
        text-decoration: none;
        cursor: pointer;
        position: relative;
        /* the honeycomb HexWave draws on hover is under the content */
        isolation: isolate;
        /* a hint of colour fringing on the text, as on a tube */
        text-shadow: var(--fringe-soft);
        /*
		 * At rest the three cards are the SAME colours: one neutral background, border and text, grey
		 * and dimmed; hovering or focusing gives a card its own colour.
		 */
        background: linear-gradient(165deg, #0d100e, #040504);
        border-color: rgb(255 255 255 / 0.16);
        color: #e2e6e3;
        filter: grayscale(1) brightness(0.6);
        transition:
            box-shadow 0.3s,
            border-color 0.3s,
            filter 0.45s;
        /* arriving: standing in place pulsing like a skeleton, empty, until the contents flicker on */
        animation: chooser-skeleton 1.6s ease-in-out infinite;
    }
    .path:hover,
    .path:focus-visible {
        filter: none;
        background: linear-gradient(165deg, color-mix(in srgb, rgb(var(--ripple)) 7%, #050505), #030403);
        border-color: rgb(var(--ripple));
        color: color-mix(in srgb, rgb(var(--ripple)) 12%, #f2f2f2);
        box-shadow: 0 30px 60px -25px rgb(var(--ripple) / 0.6);
    }
    .path:focus-visible {
        outline: 2px solid #fff;
        outline-offset: 4px;
    }
    @media (hover: none) {
        .path:not(:hover):not(:focus-visible) {
            filter: brightness(0.6);
        }
    }
    .path.waiting,
    .path.static {
        cursor: not-allowed;
    }
    /* not loaded yet: nothing to press, no pointer, no hover colour */
    .path:not(.arrived) {
        pointer-events: none;
        cursor: default;
    }

    /* arriving: its contents are not there until its turn, then flicker on (the card stops pulsing) */
    .path:not(.arrived) > :global(:not(canvas)) {
        opacity: 0;
    }
    .path.arrived {
        animation: none;
    }
    .path.arrived > :global(:not(canvas)) {
        animation: chooser-flicker 0.8s steps(1, end) backwards;
    }

    /*
	 * The CRT look, over the whole card and its text: scanlines, a faint red/green/blue phosphor
	 * grain, and a darkened edge.
	 */
    .path::after {
        content: '';
        position: absolute;
        inset: 0;
        z-index: 2;
        pointer-events: none;
        background: var(--crt-lines), var(--crt-grain), var(--crt-edge);
    }

    /* the art's frame: its own background; at rest neutral and at one brightness, then its colour */
    .art {
        position: relative;
        align-self: stretch;
        height: 11rem;
        border: 1px solid rgb(255 255 255 / 0.18);
        overflow: hidden;
        perspective: 600px;
        background: var(--art-bg);
        /* red is far less luminous than green and yellow: each rests at the brightness that evens them */
        filter: brightness(var(--rest-art));
        transition:
            border-color 0.3s,
            box-shadow 0.3s,
            filter 0.45s;
    }
    .path:hover .art,
    .path:focus-visible .art {
        border-color: rgb(var(--ripple) / 0.95);
        box-shadow:
            inset 0 0 28px rgb(var(--ripple) / 0.28),
            0 0 18px rgb(var(--ripple) / 0.35);
        filter: none;
    }

    .tag {
        font-size: 0.68rem;
        font-weight: 700;
        letter-spacing: 0.15em;
        text-transform: uppercase;
        color: #b4bab6;
    }
    strong {
        font-family: var(--font-mono);
        /* a title is one line; about 20 characters fit the card, and it shrinks on a very narrow screen */
        font-size: clamp(1.1rem, 5.8vw, 1.45rem);
        font-weight: 600;
        line-height: 1.15;
        white-space: nowrap;
    }
    .about {
        /* three lines on every card, so what follows lines up across them */
        min-height: 4.5rem;
        font-size: 0.93rem;
        line-height: 1.55;
        opacity: 0.8;
    }
    .go {
        margin-top: auto;
        font-weight: 700;
        font-size: 0.92rem;
        color: #b4bab6;
    }
    .path:hover .tag,
    .path:focus-visible .tag {
        color: var(--tag-colour);
    }
    .path:hover .go,
    .path:focus-visible .go {
        color: var(--go-colour);
    }
    .cursor {
        animation: chooser-blink 1s steps(1) infinite;
    }
    .dots {
        animation: chooser-glow 1.6s ease-in-out infinite;
    }

    /* a click: the chosen card pulses in place, the others are wiped away behind the wave's front */
    .path.departing {
        filter: none;
    }
    .path.departing:not(.chosen) {
        -webkit-mask-image: linear-gradient(var(--to, to right), transparent calc(var(--cut) - 8%), #000 var(--cut));
        mask-image: linear-gradient(var(--to, to right), transparent calc(var(--cut) - 8%), #000 var(--cut));
        animation: chooser-sweep var(--span, 0.5s) linear var(--wave, 0s) forwards;
    }
    .path.departing.chosen {
        z-index: 5;
        animation: chooser-dive 0.5s cubic-bezier(0.55, 0, 0.9, 0.45) 0.15s forwards;
    }

    @media (max-width: 760px) {
        .art {
            height: 7.5rem;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .cursor,
        .dots {
            animation: none !important;
        }
        .path,
        .path::after,
        .art {
            transition: none;
        }
        .path {
            animation: none;
        }
    }
</style>
