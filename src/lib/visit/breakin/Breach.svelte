<script lang="ts">
    import type { Settings } from '#lib/core/settings';
    import { BUTLER } from '#lib/kit/butler';
    import { ButlerIcon } from '#lib/kit/butler/ui';
    import { untrack, type Snippet } from 'svelte';
    import { COLD, Intrusion, STEPS, type Line, type Stage } from './intrusion';
    import { Typewriter } from './typewriter';

    type Props = {
        appName: string;
        /** In: the biometric capture comes next. */
        ondone: () => void;
        /** Shown on the screen in place of the shell, once in: the capture. */
        children?: Snippet;
        /** The capture has the screen. */
        capturing?: boolean;
        /** A key struck on the rig's keyboard for you (your own keys sound by themselves). */
        onkey?: () => void;
        /** The machine printing its answer: a tick every few characters. */
        onprint?: () => void;
        /** Where to begin (the admin map). */
        at?: Stage;
        /** The stage the break-in has got to. */
        onstage?: (stage: Stage) => void;
        /** What the visitor asked of the page. */
        settings: Settings;
    };
    let { appName, ondone, children, capturing = false, onkey, onprint, at = 'cold', onstage, settings }: Props = $props();

    // where it begins is fixed once it has: another jump makes it anew
    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
    const way = new Intrusion({ at: untrack(() => at) });
    $effect(() => onstage?.(now.stage));
    let lines = $state<Line[]>([]);
    let now = $state(way.snapshot());
    let input = $state('');
    let field = $state<HTMLInputElement>();
    let log = $state<HTMLDivElement>();

    /** How deep in: what little unease the screen shows grows with it. */
    const depth = $derived(STEPS.indexOf(now.stage) / (STEPS.length - 1));

    /**
     * The dark before anything (s, from the start): all black for `black`, then the room comes up
     * over `lights` with the glass still dead, the tube powers on at `power` (and its light with
     * it), and the rig boots at `boot`.
     */
    const DARK = { black: 0.9, lights: 0.8, power: 1.9, boot: 2.7 } as const;

    /** The screen types what the rig says, and what it runs for you, a key at a time. */
    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
    const typer = new Typewriter();
    const reduced = () => settings.reducedMotion;

    /** `byHand`: the visitor typed the command themselves, so its echo is already done. */
    const refresh = (byHand = false) => {
        for (const line of way.drain()) typer.push([line], byHand && line.tone === 'typed');
        now = way.snapshot();
    };
    const enter = (line: string, byHand = false) => {
        input = '';
        way.type(line);
        refresh(byHand);
        if (settings.finePointer) field?.focus();
    };

    // begun part way: what has been said already is typed out
    refresh();

    // the screen catches up a frame at a time, ticking with each key
    $effect(() => {
        let frame = 0;
        let last = performance.now();
        const draw = (at: number) => {
            const dt = Math.min(0.1, (at - last) / 1000);
            last = at;
            if (reduced()) typer.flush();
            const before = lines.length ? lines[lines.length - 1].text.length + lines.length * 1000 : 0;
            const { typed, printed } = typer.step(dt);
            // a key or two a frame is all an ear can tell apart
            for (let i = 0; i < Math.min(typed, 2); i++) onkey?.();
            if (printed) onprint?.();
            const shown = typer.lines;
            const after = shown.length ? shown[shown.length - 1].text.length + shown.length * 1000 : 0;
            if (after !== before) {
                lines = shown;
                log?.scrollTo({ top: log.scrollHeight });
            }
            frame = requestAnimationFrame(draw);
        };
        frame = requestAnimationFrame(draw);
        return () => cancelAnimationFrame(frame);
    });

    // the rig boots by itself, a line at a time, once the tube has warmed up out of the dark
    $effect(() => {
        let timer: ReturnType<typeof setInterval> | undefined;
        const warm = setTimeout(() => (timer = boot()), reduced() ? 0 : DARK.boot * 1000);
        return () => {
            clearTimeout(warm);
            clearInterval(timer);
        };
    });
    const boot = () => {
        let shown = 0;
        const timer = setInterval(
            () => {
                if (way.machine.state !== 'cold') return clearInterval(timer);
                if (shown < COLD.length) {
                    typer.push([COLD[shown++]]);
                    return;
                }
                clearInterval(timer);
                way.boot();
                // the boot has been shown: what the first stage says follows it
                refresh();
                if (settings.finePointer) field?.focus();
            },
            reduced() ? 60 : 380
        );
        return timer;
    };

    // in: a moment to read the last of it, then the capture
    $effect(() => {
        if (!now.done) return;
        const timer = setTimeout(ondone, 2200);
        return () => clearTimeout(timer);
    });

    const key = (event: KeyboardEvent) => {
        if (event.key === 'Enter') enter(input || now.offer || '', !!input);
        else if ((event.key === 'Tab' || event.key === 'ArrowRight') && !input && now.offer) {
            event.preventDefault();
            input = now.offer;
        }
    };
</script>

<div class="breach" style:--depth={depth} style:--dark-black="{DARK.black}s" style:--dark-lights="{DARK.lights}s" style:--dark-power="{DARK.power}s">
    <!-- the dark the visitor arrives in: it lifts slowly, and the tube comes on out of it -->
    <div class="dark" aria-hidden="true"></div>
    <!-- an old tube monitor in a dark room: the recruiter's machine, WINSLOW's suite on it -->
    <div class="monitor">
        <div class="bezel">
            <!-- the glass, dead until the tube powers on -->
            <div class="tube">
                <div class="screen">
                    {#if capturing && children}
                        <div class="capture">{@render children()}</div>
                    {/if}
                    <div class="console" class:away={capturing}>
                        <!-- the recruiting software, and its butler: his icon, as everywhere he is -->
                        <div class="suite">
                            <ButlerIcon size="2.4rem" />
                            <div>
                                <b>{BUTLER.product.toUpperCase()} <i>{BUTLER.version}</i></b>
                                <pre class="ascii">target: {appName}</pre>
                            </div>
                        </div>
                        <div class="rule"></div>
                        <div class="log" role="log" bind:this={log}>
                            {#each lines as line, i (i)}
                                <div class="line {line.tone}">
                                    {#if line.tone === 'butler'}<ButlerIcon size="1.05em" />{/if}{line.text}
                                </div>
                            {/each}
                        </div>
                        {#if now.stage !== 'cold' && !now.done}
                            <label class="prompt">
                                <span>{now.secret ? 'password:' : 'recruiter@winslow:~$'}</span>
                                <span class="field">
                                    <input
                                        bind:this={field}
                                        bind:value={input}
                                        onkeydown={key}
                                        type={now.secret ? 'password' : 'text'}
                                        autocomplete="off"
                                        autocapitalize="off"
                                        spellcheck="false"
                                        aria-label="command"
                                        placeholder={now.offer}
                                    />
                                </span>
                            </label>
                            <div class="help">
                                {#if now.offer}
                                    <button type="button" onclick={() => enter(now.offer!)}>
                                        ▸ {now.offer}
                                    </button>
                                {/if}
                                <span>enter runs it · tab fills it in · hint · help</span>
                            </div>
                        {/if}
                        <div class="meter" aria-label="access"><div></div></div>
                    </div>
                    <div class="scanlines" aria-hidden="true"></div>
                    <div class="unease" aria-hidden="true"></div>
                    <div class="glass" aria-hidden="true"></div>
                </div>
            </div>
        </div>
        <div class="chin" aria-hidden="true">
            <span class="badge">
                <ButlerIcon size="1.3em" />
                {BUTLER.name} <i>{BUTLER.version}</i>
            </span>
            <span class="knobs"><i></i><i></i></span>
            <span class="led"></span>
        </div>
    </div>
</div>

<style>
    .breach {
        position: relative;
        height: 100vh;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
        /* a dark room, lit only by the screen */
        background: radial-gradient(ellipse at 50% 45%, #0d1410 0%, #030504 55%, #000 100%);
        color: #9fe8bd;
        font-family: var(--font-mono);
    }
    .monitor {
        position: relative;
        z-index: 1;
        width: min(94vw, 880px);
        filter: drop-shadow(0 30px 60px rgb(0 0 0 / 0.8));
    }
    /* the plastic round the tube: warm grey, a little yellowed */
    .bezel {
        padding: clamp(14px, 3.4vw, 38px) clamp(14px, 3.8vw, 44px);
        border-radius: clamp(14px, 3vw, 30px) clamp(14px, 3vw, 30px) 8px 8px;
        background: linear-gradient(160deg, #3a3530 0%, #2a2622 45%, #1c1916 100%);
        box-shadow:
            inset 0 2px 0 rgb(255 255 255 / 0.08),
            inset 0 -6px 14px rgb(0 0 0 / 0.5);
    }
    /* the glass: rounded, bulging, glowing green */
    .screen {
        position: relative;
        height: min(68vh, 540px);
        overflow: hidden;
        border-radius: 4% / 6%;
        background: radial-gradient(ellipse at center, #08180f 0%, #031009 60%, #010402 100%);
        box-shadow:
            inset 0 0 70px rgb(0 0 0 / 0.95),
            inset 0 0 14px rgb(0 0 0 / 0.9);
        animation: power-on 0.7s ease-out var(--dark-power) both;
    }
    /* what the glass is before the tube is on: black, and nothing of the room in it */
    .tube {
        position: relative;
        overflow: hidden;
        border-radius: 4% / 6%;
        background: #000;
        box-shadow: 0 0 0 3px #0b0a09;
    }
    .chin {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        height: clamp(26px, 5vw, 44px);
        padding: 0 clamp(14px, 3.8vw, 44px);
        border-radius: 0 0 10px 10px;
        background: linear-gradient(180deg, #24211d, #171512);
        font-size: 0.62rem;
        letter-spacing: 0.3em;
        color: #77706a;
    }
    .badge i {
        font-style: normal;
        color: #5a544e;
    }
    .knobs {
        margin-left: auto;
        display: flex;
        gap: 0.5rem;
    }
    .knobs i {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: radial-gradient(circle at 35% 30%, #4a4540, #141210);
    }
    .led {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        /* off (a dead lens) until the tube is: it comes on with it */
        background: #1d2a24;
        animation: led-on 0.5s ease-out var(--dark-power) both;
    }
    @keyframes led-on {
        0% {
            background: #1d2a24;
            box-shadow: none;
        }
        12% {
            background: #b8ffd9;
            box-shadow: 0 0 14px #4af2a1;
        }
        100% {
            background: #4af2a1;
            box-shadow: 0 0 8px #4af2a1;
        }
    }
    .capture {
        position: absolute;
        inset: 0;
        z-index: 1;
    }
    .console.away {
        visibility: hidden;
    }
    .console {
        position: relative;
        height: 100%;
        padding: clamp(12px, 3vw, 30px) clamp(14px, 3.4vw, 36px);
        display: flex;
        flex-direction: column;
        gap: 10px;
        /* phosphor: everything on the tube glows a little */
        text-shadow: 0 0 5px rgb(74 242 161 / 0.45);
        animation: flicker 6s steps(1) infinite;
    }
    .scanlines,
    .glass {
        position: absolute;
        inset: 0;
        pointer-events: none;
    }
    .scanlines {
        background: repeating-linear-gradient(to bottom, transparent 0 2px, rgb(0 0 0 / 0.28) 2px 3px);
        mix-blend-mode: multiply;
    }
    /* the curve of the glass catching the room */
    .glass {
        border-radius: inherit;
        background: radial-gradient(ellipse at 30% 12%, rgb(255 255 255 / 0.07), transparent 40%), radial-gradient(ellipse at center, transparent 62%, rgb(0 0 0 / 0.55) 100%);
    }
    .dark {
        position: absolute;
        inset: 0;
        z-index: 3;
        background: #000;
        pointer-events: none;
        animation: lights-up var(--dark-lights) ease-in var(--dark-black) both;
    }
    @keyframes lights-up {
        0% {
            opacity: 1;
        }
        100% {
            opacity: 0;
        }
    }
    @keyframes power-on {
        0% {
            opacity: 0;
            transform: scale(1, 0.004);
            filter: brightness(4);
        }
        1% {
            opacity: 1;
            transform: scale(1, 0.004);
            filter: brightness(4);
        }
        45% {
            transform: scale(1, 0.004);
            filter: brightness(4);
        }
        70% {
            transform: scale(1, 1);
            filter: brightness(1.6);
        }
        100% {
            transform: none;
            filter: none;
        }
    }
    @keyframes flicker {
        0%,
        100% {
            opacity: 1;
        }
        47% {
            opacity: 0.93;
        }
        48% {
            opacity: 1;
        }
        81% {
            opacity: 0.96;
        }
    }
    .suite {
        display: flex;
        align-items: center;
        gap: 0.8rem;
        --butler: var(--color-hacker-primary-soft);
    }
    .suite b {
        display: block;
        letter-spacing: 0.18em;
        font-size: clamp(0.6rem, 2vw, 0.85rem);
        color: var(--color-hacker-primary-soft);
        text-shadow: var(--shadow-hacker);
    }
    .suite b i {
        font-style: normal;
        opacity: 0.6;
    }
    .line.butler {
        display: flex;
        gap: 0.5em;
        align-items: baseline;
        color: #8ff5c4;
        --butler: #8ff5c4;
    }
    .badge {
        display: inline-flex;
        align-items: center;
        gap: 0.5em;
        --butler: #8a8178;
    }
    .ascii {
        color: var(--color-hacker-primary-soft);
        text-shadow: var(--shadow-hacker);
        font-size: clamp(0.6rem, 2.4vw, 0.95rem);
        white-space: pre-wrap;
    }
    .rule {
        height: 1px;
        background: currentColor;
        opacity: 0.25;
    }
    .log {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 3px;
        font-size: 0.82rem;
        scrollbar-width: thin;
        scrollbar-color: rgb(159 232 189 / 0.25) transparent;
    }
    .log > :first-child {
        margin-top: auto;
    }
    .line {
        flex-shrink: 0;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
    }
    .info {
        color: #8fb8a0;
    }
    .good {
        color: #4af2a1;
    }
    .warn {
        color: #e8b04a;
    }
    .bad {
        color: #ff7a6a;
    }
    /* the things that are not quite right: no louder than the rest, only a shade off */
    .note {
        color: #c9a0a6;
    }
    .typed {
        color: #fff;
    }
    .prompt {
        display: flex;
        gap: 0.6rem;
        font-size: 0.9rem;
        color: #4af2a1;
    }
    .field {
        flex: 1;
    }
    /* a shell prompt, not a form: none of the page's own dress for inputs */
    input {
        width: 100%;
        padding: 0;
        background: transparent;
        border: 0;
        box-shadow: none;
        outline: none;
        color: #fff;
        caret-color: #4af2a1;
        font: inherit;
    }
    input:focus {
        box-shadow: none;
        outline: none;
    }
    input::placeholder {
        color: rgb(159 232 189 / 0.35);
    }
    .help {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.7rem;
        font-size: 0.7rem;
        color: #5f7f6d;
    }
    button {
        border: 1px solid rgb(159 232 189 / 0.35);
        background: rgb(0 0 0 / 0.5);
        padding: 0.4rem 0.8rem;
        color: #9fe8bd;
        font: inherit;
        font-size: 0.74rem;
        cursor: pointer;
    }
    button:hover,
    button:focus-visible {
        border-color: #fff;
        color: #fff;
    }
    /* a narrow screen keeps the corner buttons at its foot: the shell stays clear above them */
    /* and the tube sits a little down from the top */
    @media (max-width: 640px) {
        .breach {
            align-items: flex-start;
        }
        .monitor {
            margin-top: 3.6rem;
            width: 97vw;
        }
        .screen {
            height: calc(100vh - 15.5rem);
        }
        .knobs {
            display: none;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .screen,
        .console {
            animation: none;
        }
        .dark {
            display: none;
        }
        .led {
            animation: none;
        }
    }
    .meter {
        height: 2px;
        background: #0b1a12;
    }
    .meter div {
        height: 100%;
        width: calc(var(--depth) * 100%);
        background: #4af2a1;
        transition: width 0.4s;
    }
    /* the further in, the faintest red closes in at the edges */
    .unease {
        position: absolute;
        inset: 0;
        pointer-events: none;
        background: radial-gradient(ellipse at center, transparent 55%, rgb(120 10 24 / 0.5) 100%);
        opacity: calc(var(--depth) * var(--depth) * 0.8);
        transition: opacity 1.5s;
    }
</style>
