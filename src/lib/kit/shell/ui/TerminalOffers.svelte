<script lang="ts">
    import type { Countdown, Offer } from '#lib/kit/shell/shell-offers';

    /** What can be done now: lines of the terminal, lit up, not buttons. */
    let { offers, input, countdown, ontake }: { offers: readonly Offer[]; input: string; countdown?: Countdown; ontake: (command: string) => void } = $props();
</script>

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

<style>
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
    .keys {
        margin-left: auto;
        opacity: 0.6;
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
    @media (max-width: 640px) {
        .keys {
            display: none;
        }
    }
</style>
