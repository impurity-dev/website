<script lang="ts">
    import type { Settings } from '#lib/core/settings';
    import type { Sends } from '#lib/core/messaging/channels';
    import type { OpeningCommands } from './messages';
    import { onMount, untrack } from 'svelte';
    import { voiceOf } from '#lib/kit/face';
    import { SWEEP, SWEEP_PERIOD, sightAt } from '#lib/kit/stealth';
    import Call from './Call.svelte';
    import { STORY } from './story';
    import { CallStack, type TransmissionSound } from './transmission';
    import { getScope } from '#lib/core/scope-context';

    const story = getScope().get(STORY);

    type Props = {
        /** What the visitor asked of the page. */
        settings: Settings;
        /** For putting a tip away. */
        commands: Sends<OpeningCommands>;
        /** A call is to be heard: coming in, going, or a syllable typed by `who`. */
        onsound?: (sound: TransmissionSound & { pitch: number }) => void;
    };
    let { commands, onsound = () => {}, settings }: Props = $props();

    /** Calls stack up, each coming in at the bottom; the story's words feed it. */
    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
    const calls = new CallStack({
        onSound: (sound) => onsound({ ...sound, pitch: voiceOf(sound.who).pitch })
    });
    const reduced = () => settings.reducedMotion;

    onMount(() => {
        calls.instant = reduced();
        let last = performance.now();
        const timer = setInterval(() => {
            const now = performance.now();
            calls.tick(Math.min(0.25, (now - last) / 1000));
            last = now;
        }, 40);
        return () => {
            clearInterval(timer);
            calls.clear();
        };
    });

    let heard = -1;
    $effect(() => {
        const { message: said, serial: n, beat } = $story;
        untrack(() => {
            // a tip ending is not a call ending: each call has its own timer
            if (!said) return void (heard = -1);
            if (n === heard) return;
            heard = n;
            calls.say({ who: said.who, text: said.text, serial: n, beat });
        });
    });

    /** How tall each call is, so that it can close up as it leaves (see `.slot`). */
    const heights = $state<Record<number, number>>({});

    /** The calls together never run past the screen: it scrolls itself, kept at the newest. */
    let stack = $state<HTMLElement>();
    const tall = $derived($calls.calls.reduce((sum, c) => sum + (heights[c.id] ?? 0), 0));
    $effect(() => {
        if (!stack || !tall) return;
        const list = stack;
        // once its slot has opened to its height
        const timer = setTimeout(() => list.scrollTo({ top: list.scrollHeight }), 60);
        return () => clearTimeout(timer);
    });

    function dismiss(id: number) {
        calls.dismiss(id);
        commands.dispatch('opening.dismissTip', {});
    }

    /** The round's drill: where in the eye's sweep its meter is (held on you under reduced motion). */
    const drilling = $derived($story.beat === 'round');
    let sweep = $state(0);
    $effect(() => {
        if (!drilling) return;
        if (settings.reducedMotion) {
            sweep = SWEEP.clear + SWEEP.turning;
            return;
        }
        const from = performance.now();
        sweep = 0;
        const timer = setInterval(() => (sweep = ((performance.now() - from) / 1000) % SWEEP_PERIOD), 100);
        return () => clearInterval(timer);
    });
    const SIGHT = {
        clear: 'CLEAR: move now',
        turning: 'IT IS TURNING: wait',
        sweeping: 'ON YOU: keep still'
    } as const;
    const share = (seconds: number) => `${(seconds / SWEEP_PERIOD) * 100}%`;
</script>

<div class="channel">
    <!-- new calls come up at the bottom. A call that is leaving closes up as it swipes away, so the
	     ones below slide up in the same motion, never after it -->
    <div class="stack" bind:this={stack}>
        {#each $calls.calls as call (call.id)}
            {@const gone = call.state === 'leaving'}
            <div class="slot" class:gone style:height={gone ? '0px' : heights[call.id] ? `${heights[call.id]}px` : undefined}>
                <div class="fit" bind:clientHeight={heights[call.id]}>
                    <Call {call} {settings} ways={Object.keys($story.advice)} ondismiss={() => dismiss(call.id)} />
                </div>
            </div>
        {/each}
    </div>
    {#if drilling}
        {@const sight = sightAt(sweep)}
        <div class="sweep {sight}">
            <div class="bar" aria-hidden="true">
                <span class="safe" style:width={share(SWEEP.clear)}></span>
                <span class="warn" style:width={share(SWEEP.turning)}></span>
                <span class="danger" style:width={share(SWEEP.sweeping)}></span>
                <i style:left={share(sweep)}></i>
            </div>
            <strong role="status">{SIGHT[sight]}</strong>
        </div>
    {/if}
</div>

<style>
    /* the top left: the calls, one under the other (what to type is down at the prompt) */
    .channel {
        position: absolute;
        top: 3.6rem;
        left: 0.75rem;
        z-index: 12;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        width: min(27rem, calc(100% - 1.5rem));
    }
    /* down to just over the prompt at most; the padding is room for a call's glow and shadow */
    .stack {
        display: flex;
        flex-direction: column;
        max-height: calc(100dvh - 13rem);
        margin: -16px -16px 0;
        padding: 16px 16px 0;
        overflow: hidden;
    }
    .slot {
        flex: none;
    }
    /* the clip lets a call's glow and shadow show, and, once it is leaving, cuts it off at the slot's
	   bottom as the slot closes (its swipe goes out sideways, so there is room for that) */
    .slot {
        clip-path: inset(-16px -120% -12px -120%);
        transition: height 0.35s cubic-bezier(0.5, 0, 0.2, 1);
    }
    .slot.gone {
        clip-path: inset(-16px -120% 0 -120%);
    }
    /* the space between calls is inside the call's own height, so it closes with it */
    .fit {
        padding-bottom: 0.6rem;
    }
    .sweep {
        padding: 0.55rem 0.7rem;
        border: 1px solid rgb(232 236 233 / 0.25);
        background: rgb(5 7 9 / 0.9);
        color: #e8ece9;
        font-family: var(--font-mono);
        font-size: 0.82rem;
        line-height: 1.6;
    }
    .bar {
        position: relative;
        display: flex;
        height: 10px;
    }
    .bar span {
        opacity: 0.35;
    }
    .safe {
        background: #4af2a1;
    }
    .warn {
        background: #ffb454;
    }
    .danger {
        background: #ff2a3c;
    }
    .clear .safe,
    .turning .warn,
    .sweeping .danger {
        opacity: 1;
    }
    .bar i {
        position: absolute;
        top: -3px;
        bottom: -3px;
        width: 3px;
        margin-left: -1px;
        background: #fff;
    }
    .sweep strong {
        display: block;
        margin-top: 0.35rem;
        letter-spacing: 0.1em;
    }
    .clear strong {
        color: #4af2a1;
    }
    .turning strong {
        color: #ffb454;
    }
    .sweeping strong {
        color: #ff2a3c;
    }
    /* narrow screens: the HUD has the top edge */
    @media (max-width: 760px) {
        .channel {
            top: 7.2rem;
        }
        .stack {
            max-height: calc(100dvh - 17rem);
        }
        .sweep {
            font-size: 0.74rem;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .slot {
            transition: none;
        }
    }
</style>
