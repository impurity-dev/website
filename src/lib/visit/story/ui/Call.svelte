<script lang="ts">
    import type { Settings } from '#lib/core/runtime/settings';
    import { Avatar } from '#lib/kit/face/ui';
    import { designOf } from '#lib/kit/face';
    import { corruptionOf, dyingOf, emotionOf, unmet } from '#lib/visit/story/script/emotions';
    import { SPEAKERS, type Speaker } from '#lib/visit/story/script/story-script';
    import { following, parts, type CallSnapshot } from '#lib/visit/story/script/transmission';

    type Props = {
        /** What the visitor asked of the page. */
        settings: Settings;
        call: CallSnapshot;
        /** The ways of the chase now pointed down: said, they are picked out. */
        ways?: readonly string[];
        /** Put this call away (the visitor's dismiss). */
        ondismiss: () => void;
    };
    let { call, ways = [], ondismiss, settings }: Props = $props();

    const line = $derived(call.line);
    const who = $derived(line.who as Speaker);
    /** Not met yet: a mysterious shape with a question mark, and no name. */
    const stranger = $derived(unmet(who, line.beat));
    const speaker = $derived(stranger ? { name: '???', role: 'unknown caller' } : SPEAKERS[who]);
    const emotion = $derived(emotionOf(who, line.text, line.beat));
    const corruption = $derived(corruptionOf(who, line.beat));
    const dying = $derived(dyingOf(who, line.beat, call.typed, line.text.length));
    const talking = $derived(call.state === 'talking');
    const seed = $derived([...who].reduce((n, c) => n * 31 + c.charCodeAt(0), 7));
    /** After the opening the crew's tips can be put away; a beat's words cannot. */
    const tip = $derived(line.beat === undefined);

    /** The words' own window: it scrolls itself down after the typing, so the box never grows. */
    let words = $state<HTMLElement>();
    $effect(() => {
        if (!call.typed || !words) return;
        // the caret goes once the last letter is typed: then it is the foot of the words
        const caret = words.querySelector<HTMLElement>('.caret');
        const typedTo = caret ? caret.offsetTop + caret.offsetHeight : words.scrollHeight;
        words.scrollTop = following(words.scrollTop, words.clientHeight, typedTo);
    });
</script>

<aside class="codec {who} {call.state}" style:--tone={designOf(who).accent} style:--hold="{call.hold}s" aria-label="crew channel">
    <div class="portrait" aria-hidden="true">
        <div class="screen">
            <Avatar {settings} {who} {emotion} {talking} {seed} unknown={stranger} {corruption} {dying} />
        </div>
        <div class="static"></div>
        <div class="scan"></div>
        <i class="lamp"></i>
        <span class="tag">{speaker.name}</span>
    </div>
    <div class="panel">
        <div class="head">
            <b>{speaker.name}</b>
            <span class="role">{speaker.role}</span>
            {#if call.state === 'incoming'}<span class="banner">INCOMING</span>{/if}
            {#if tip}
                <button type="button" class="plain" onclick={ondismiss}>dismiss ✕</button>
            {/if}
        </div>
        <p class="words" aria-hidden="true" bind:this={words}>
            <!-- the whole line is always laid out, the untyped rest unseen: the call never changes size -->
            {#each parts(line.text.slice(0, call.typed), ways) as piece, i (i)}{#if piece.way}<b class="way">
                        {piece.text}
                    </b>{:else}{piece.text}{/if}{/each}{#if call.state !== 'lingering'}<i class="caret"> ▌ </i>{/if}<span class="rest">{line.text.slice(call.typed)}</span>
        </p>
        {#if call.state === 'lingering'}<i class="more" aria-hidden="true">▼</i>{/if}
        <p class="spoken" role="status">{speaker.name}: {line.text}</p>
    </div>
    {#if call.state === 'lingering'}<i class="clock" aria-hidden="true"></i>{/if}
</aside>

<style>
    .overrun p {
        color: #ffc9ce;
    }

    /* a call, as in an old console game: a chunky framed portrait beside the words */
    .codec {
        position: relative;
        display: flex;
        border: 2px solid var(--tone);
        background: linear-gradient(#0b1028, #05070f);
        box-shadow:
            0 0 0 2px #000,
            5px 5px 0 rgb(0 0 0 / 0.55),
            0 0 22px color-mix(in srgb, var(--tone) 30%, transparent);
        color: #e8ece9;
        font-family: var(--font-mono);
        font-size: 0.82rem;
        line-height: 1.6;
        animation: rise 0.28s steps(6) both;
    }
    /* the icon is a square, whatever the words beside it need */
    .portrait {
        position: relative;
        flex: none;
        align-self: flex-start;
        width: 7.8rem;
        height: 7.8rem;
        overflow: hidden;
        border-right: 2px solid var(--tone);
        border-bottom: 2px solid var(--tone);
        background: radial-gradient(circle at 50% 38%, color-mix(in srgb, var(--tone) 26%, #0b1028), #05070f 80%);
    }
    .screen {
        position: absolute;
        inset: 0;
        transition: filter 0.2s;
    }
    .static,
    .scan {
        position: absolute;
        inset: 0;
        pointer-events: none;
    }
    .static {
        opacity: 0;
        transition: opacity 0.2s;
        mix-blend-mode: screen;
        background:
            repeating-linear-gradient(0deg, rgb(255 255 255 / 0.28) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgb(255 255 255 / 0.2) 0 2px, transparent 2px 7px);
    }
    .scan {
        background:
            repeating-linear-gradient(0deg, transparent 0 2px, rgb(0 0 0 / 0.28) 2px 3px),
            linear-gradient(transparent 40%, color-mix(in srgb, var(--tone) 22%, transparent) 50%, transparent 60%) 0 0 / 100% 200% no-repeat;
        animation: roll 3.4s linear infinite;
    }
    @keyframes roll {
        from {
            background-position:
                0 0,
                0 -100%;
        }
        to {
            background-position:
                0 0,
                0 100%;
        }
    }
    .tag {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        padding: 0 0.3rem;
        background: var(--tone);
        color: #05070a;
        font-size: 0.64rem;
        font-weight: 700;
        letter-spacing: 0.14em;
        text-align: center;
    }
    .lamp {
        position: absolute;
        top: 0.35rem;
        right: 0.35rem;
        width: 7px;
        height: 7px;
        background: #4af2a1;
        box-shadow: 0 0 6px #4af2a1;
    }
    .panel {
        position: relative;
        flex: 1;
        min-width: 0;
        padding: 0.4rem 0.8rem 0.6rem;
    }
    .panel p {
        margin: 0;
    }
    /* four lines at most, whole ones: it scrolls itself to any more (never by hand) */
    .words {
        position: relative;
        min-height: 3.2em;
        max-height: 6.4em;
        overflow: hidden;
        scroll-behavior: smooth;
    }
    .rest {
        visibility: hidden;
    }
    .head {
        box-sizing: border-box;
        height: 1.7rem;
        display: flex;
        align-items: center;
        gap: 0.55rem;
        margin-bottom: 0.25rem;
        padding-bottom: 0.2rem;
        border-bottom: 1px dashed color-mix(in srgb, var(--tone) 45%, transparent);
        color: var(--tone);
        font-size: 0.72rem;
        letter-spacing: 0.12em;
    }
    /* one line, whatever the width: the role gives way, cut short, to the name and the banner */
    .head > b,
    .head button {
        white-space: nowrap;
    }
    .role {
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        color: #7d8a85;
        letter-spacing: 0.05em;
    }
    .queued {
        color: #7d8a85;
    }
    button {
        font: inherit;
        cursor: pointer;
    }
    .head button {
        margin-left: auto;
    }
    /* the caret takes no room, so it cannot make a line wrap */
    .caret {
        display: inline-block;
        width: 0;
        overflow: visible;
    }
    .caret,
    .more {
        color: var(--tone);
        font-style: normal;
    }
    .more {
        position: absolute;
        right: 0.6rem;
        bottom: 0.3rem;
        animation: blink 0.7s steps(1) infinite;
    }
    .spoken {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
    }
    @keyframes blink {
        50% {
            opacity: 0.15;
        }
    }

    /* ringing: the call buzzes while the picture is still static */
    .incoming {
        animation:
            rise 0.3s cubic-bezier(0.2, 0.8, 0.2, 1) both,
            rattle 0.09s steps(2) 0.3s infinite;
    }
    .incoming .static {
        opacity: 0.85;
        animation: buzz 0.1s steps(2) infinite;
    }
    .incoming .screen {
        filter: contrast(1.8) brightness(1.4) saturate(0.4);
        opacity: 0.5;
    }
    .incoming .lamp {
        background: #ff2a3c;
        box-shadow: 0 0 6px #ff2a3c;
        animation: blink 0.25s steps(1) infinite;
    }
    .banner {
        flex: none;
        margin-left: auto;
        padding: 0 0.35rem;
        background: var(--tone);
        color: #05070a;
        font-weight: 700;
        animation: blink 0.35s steps(1) infinite;
    }
    .talking .lamp {
        animation: blink 0.5s steps(1) infinite;
    }
    /* a new call comes up from the bottom of the stack */
    @keyframes rise {
        from {
            translate: 0 3.4rem;
            opacity: 0;
        }
    }
    @keyframes rattle {
        0% {
            transform: translateX(2px);
        }
        50% {
            transform: translateX(-2px);
        }
    }
    @keyframes buzz {
        0% {
            background-position:
                0 0,
                0 0;
        }
        50% {
            background-position:
                0 2px,
                4px 0;
        }
    }
    /* hung up: it whips away to the left through a burst of static */
    .leaving {
        animation: swipe-out 0.35s cubic-bezier(0.6, 0, 1, 0.5) forwards;
    }
    .leaving .static {
        opacity: 0.7;
    }
    @keyframes swipe-out {
        to {
            translate: -115% 0;
            opacity: 0;
            skew: -14deg;
        }
    }
    /* the timer: a bar draining along the foot while the call is held, in a colour of its own so it
	   shows over the frame, which is the call's colour */
    .clock {
        position: absolute;
        left: 0;
        right: 0;
        bottom: -3px;
        height: 4px;
        background: color-mix(in srgb, var(--tone) 25%, #fff);
        box-shadow: 0 0 0 1px #05070f;
        transform-origin: left;
        animation: drain var(--hold) linear forwards;
    }
    @keyframes drain {
        to {
            transform: scaleX(0);
        }
    }

    @media (max-width: 760px) {
        .codec {
            font-size: 0.74rem;
        }
        .portrait {
            width: 5.4rem;
            height: 5.4rem;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .codec,
        .incoming,
        .leaving,
        .lamp,
        .banner,
        .more,
        .scan,
        .static,
        .clock {
            animation: none !important;
        }
        .leaving {
            opacity: 0;
        }
        /* the words come all at once, so they are all shown rather than scrolled past */
        .words {
            max-height: none;
        }
    }
    /* a way being pointed down: picked out in the speaker's colour */
    .way {
        color: var(--tone);
        text-decoration: underline;
        text-underline-offset: 0.2em;
        text-shadow: 0 0 8px color-mix(in srgb, var(--tone) 70%, transparent);
    }
</style>
