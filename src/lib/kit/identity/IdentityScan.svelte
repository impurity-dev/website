<script lang="ts">
    import { fade } from 'svelte/transition';
    import Portrait from './Portrait.svelte';
    import { Delay } from './delay';
    import { ScanPhaseMachine, type ScanPhase } from './phases';
    import { SCANS, type ScanRequest } from './verify';
    import { getScope } from '#lib/core/scope-context';
    import { SWEEP_SECONDS, type ScanSound } from './sounds';

    const scans = getScope().get(SCANS);

    let {
        request,
        framed = false,
        onsound,
        oncaptured,
        hold = false
    }: {
        request: ScanRequest;
        /** Inside something (the monitor of the break-in) rather than over the whole page. */
        framed?: boolean;
        /** The scanner's sounds, in step with what it shows. */
        onsound?: (sound: ScanSound, alias?: string) => void;
        /** The photo has been taken: the frame is still for a moment, a good time for heavy work. */
        oncaptured?: () => void;
        /** Something heavy is being done behind: hold still on the capture until it is (a while at most). */
        hold?: boolean;
    } = $props();

    const phases = new ScanPhaseMachine();
    phases.start();
    let phase = $state<ScanPhase>('acquire');
    phases.onChange(({ to }) => (phase = to));
    let status = $state('LOCATING SUBJECT');
    let countdown = $state<number | undefined>(undefined);
    let flashing = $state(false);
    let readouts = $state<string[]>([]);
    let decoded = $state('');

    /** The longest the capture holds still for work behind it (ms). */
    const HOLD_MOST = 6000;
    const GLYPHS = '!<>-_\\/[]{}=+*^?#01';
    const hex = (length: number) => Array.from({ length }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    const scramble = (text: string, solved: number) => [...text].map((c, i) => (i < solved ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join('');

    let overlay: HTMLDivElement;
    /** The scanner sounds each trip of its line across the glass, as long as the line is there. */
    const pass = () => onsound?.('scan');

    $effect(() => {
        const { alias, known } = request;
        // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
        const sleeper = new Delay();
        const sleep = sleeper.sleep;

        // Take focus so keystrokes can't reach whatever is underneath.
        const previous = document.activeElement as HTMLElement | null;
        overlay.focus();

        const run = async () => {
            await sleep(450);
            status = 'HOLD STILL';
            for (const n of [3, 2, 1]) {
                countdown = n;
                onsound?.('beep');
                await sleep(550);
            }
            countdown = undefined;

            // The "photo": one hard flash, then the frozen capture.
            onsound?.('shutter');
            flashing = true;
            phases.send({ type: 'next' });
            status = 'IMAGE CAPTURED';
            oncaptured?.();
            await sleep(700);
            flashing = false;
            // the world is being made behind: nothing here moves while it is, so its pauses never show
            let held = false;
            for (let waited = 0; hold && waited < HOLD_MOST; waited += 100) {
                status = 'PROCESSING CAPTURE';
                held = true;
                await sleep(100);
            }
            // and its first frames, which are slow too
            if (held) await sleep(250);

            status = known ? 'RE-VERIFYING SUBJECT' : 'SCANNING IDENTITY';
            for (const line of [
                `retinal lattice ........ ${hex(8)}`,
                `facial geometry ........ ${hex(8)}`,
                `neural signature ....... ${hex(8)}`,
                `biometric hash ......... ${hex(12)}`,
                known ? 'registry ............... MATCH' : 'registry ............... NO RECORD',
                // a first visit, and yet: not said, only shown
                known ? 'integrity .............. CONFIRMED' : 'copies kept ............ 1',
                known ? '' : 'forging new identity ...'
            ].filter(Boolean)) {
                // printed out a few characters at a time, chattering as it goes
                readouts = [...readouts, ''];
                for (let shown = 0; shown < line.length; shown += 4) {
                    readouts[readouts.length - 1] = line.slice(0, shown + 4);
                    onsound?.('print');
                    await sleep(18);
                }
                await sleep(90);
            }

            phases.send({ type: 'next' });
            status = known ? 'SUBJECT RECOGNIZED' : 'ASSIGNING ALIAS';
            for (let solved = 0; solved <= alias.length; solved += 1) {
                decoded = scramble(alias, solved);
                onsound?.('print');
                await sleep(40);
            }
            decoded = alias;
            await sleep(350);

            phases.send({ type: 'next' });
            status = 'ACCESS GRANTED';
            onsound?.('granted', alias);
            await sleep(1000);
            previous?.focus?.();
            scans.complete();
        };
        run();

        return () => {
            sleeper.dispose();
        };
    });

    // Swallow keys so global shortcuts (like ` for the terminal) stay inert mid-scan.
    const swallow = (e: KeyboardEvent) => {
        e.stopPropagation();
        e.preventDefault();
    };
</script>

<svelte:window onkeydowncapture={swallow} />

<div
    bind:this={overlay}
    class="scan"
    class:framed
    class:granted={phase === 'granted'}
    role="dialog"
    aria-modal="true"
    aria-label="identity verification"
    tabindex="-1"
    out:fade={{ duration: 400 }}
>
    <div class="frame">
        <i class="corner tl"></i><i class="corner tr"></i>
        <i class="corner bl"></i><i class="corner br"></i>

        <div class="figure">
            <Portrait resolved={phase !== 'acquire'} nodes />
        </div>

        {#if phase !== 'granted'}
            <div class="sweep" style:animation-duration="{SWEEP_SECONDS}s" onanimationstart={pass} onanimationiteration={pass}></div>
        {/if}
        {#if countdown}
            <div class="countdown">{countdown}</div>
        {/if}
    </div>

    <div class="status" aria-live="polite">{status}</div>

    <div class="readouts">
        {#each readouts as line, i (i)}
            <div>{line}</div>
        {/each}
    </div>

    <div class="alias">
        {#if decoded}
            <span class="label">ALIAS</span>
            <span class="name">{decoded}</span>
        {/if}
    </div>

    {#if flashing}
        <div class="flash"></div>
    {/if}
</div>

<style>
    .scan {
        --tone: #ff2a3c;
        position: fixed;
        inset: 0;
        z-index: 100;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 1rem;
        /* the scan's own parts keep their sizes, so centring never shifts them */
        flex-wrap: nowrap;
        background: radial-gradient(circle at 50% 40%, #16040a 0%, #020103 70%);
        color: var(--tone);
        font-family: var(--font-mono);
        outline: none;
    }
    /* on the monitor's glass: within it, and smaller */
    .scan.framed {
        position: absolute;
        z-index: 1;
        gap: 0.5rem;
        background: radial-gradient(circle at 50% 40%, rgb(22 4 10 / 0.85) 0%, rgb(2 1 3 / 0.92) 75%);
        font-size: 0.85em;
    }
    .scan.framed .frame {
        width: min(36vw, 180px);
    }
    .scan.granted {
        --tone: #39ff88;
    }

    .frame {
        position: relative;
        width: min(60vw, 260px);
        aspect-ratio: 5 / 6;
        overflow: hidden;
    }
    .corner {
        position: absolute;
        width: 28px;
        height: 28px;
        border: 2px solid var(--tone);
    }
    .tl {
        top: 0;
        left: 0;
        border-right: 0;
        border-bottom: 0;
    }
    .tr {
        top: 0;
        right: 0;
        border-left: 0;
        border-bottom: 0;
    }
    .bl {
        bottom: 0;
        left: 0;
        border-right: 0;
        border-top: 0;
    }
    .br {
        bottom: 0;
        right: 0;
        border-left: 0;
        border-top: 0;
    }

    .figure {
        position: absolute;
        inset: 6% 7% 3%;
    }

    /* the line moves by transform alone, so it stays smooth even while the page is busy */
    .sweep {
        position: absolute;
        inset: 0;
        animation: sweep 1.6s ease-in-out infinite alternate;
        will-change: transform;
    }
    .sweep::before {
        content: '';
        position: absolute;
        top: 2%;
        left: 0;
        right: 0;
        height: 2px;
        background: var(--tone);
        box-shadow: 0 0 18px 4px var(--tone);
    }
    @keyframes sweep {
        from {
            transform: translateY(0);
        }
        to {
            transform: translateY(95%);
        }
    }

    .countdown {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        font-size: 5rem;
        text-shadow: 0 0 24px var(--tone);
    }

    .status {
        height: 1.5em;
        white-space: nowrap;
        letter-spacing: 0.45em;
        text-shadow: 0 0 12px var(--tone);
    }
    /* fixed heights stop the layout jumping as text arrives */
    .readouts {
        /* a fixed box, room for every line: nothing moves as lines arrive or grow */
        box-sizing: content-box;
        width: 34ch;
        height: calc(7 * 1.4em);
        line-height: 1.4;
        overflow: hidden;
        text-align: left;
        font-size: 0.75rem;
        white-space: pre;
        color: #c9b7bd;
    }
    .alias {
        display: flex;
        flex-direction: column;
        align-items: center;
        height: 3.5rem;
    }
    .label {
        font-size: 0.7rem;
        letter-spacing: 0.5em;
        opacity: 0.7;
    }
    .name {
        font-size: clamp(1.4rem, 5vw, 2.2rem);
        white-space: pre;
        text-shadow: 0 0 16px var(--tone);
    }

    .flash {
        position: fixed;
        inset: 0;
        background: #fff;
        pointer-events: none;
        animation: flash 1.3s ease-out forwards;
    }
    @keyframes flash {
        0%,
        18% {
            opacity: 1;
        }
        100% {
            opacity: 0;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .sweep {
            display: none;
        }
        .flash {
            animation-name: soft-flash;
        }
    }
    @keyframes soft-flash {
        0% {
            opacity: 0;
        }
        30% {
            opacity: 0.3;
        }
        100% {
            opacity: 0;
        }
    }
</style>
