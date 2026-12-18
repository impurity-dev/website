/**
 * The landing page coming up: the heading text and the cards stand in place from the start, pulsing
 * like a skeleton, and once the page is up and painted each one flickers on, one after another.
 * The wait is counted from then, so a slow load does not eat the early ones' turns, and it holds
 * for the font so the text is not lit in a fallback that then jumps.
 */
import { Lifecycle } from '#lib/core/lifecycle';
import { writable } from 'svelte/store';
import type { Settings } from '#lib/core/settings';
import { withDefaults, type Resolved } from '#lib/core/props';

export const ARRIVAL_STEPS = ['name', 'headline', 'ask', 'plain', 'soon', 'hack'] as const;
export type ArrivalStep = (typeof ARRIVAL_STEPS)[number];

/** When each part comes on, in ms after the page is up. */
export const ARRIVAL_DELAYS_MS: Record<ArrivalStep, number> = {
    name: 0,
    headline: 100,
    ask: 200,
    plain: 350,
    soon: 500,
    hack: 650
};

/** The longest the start waits for the font before going ahead without it. */
const FONT_WAIT_MS = 600;

export type ArrivalProps = {
    delays?: Record<ArrivalStep, number>;
    fontWaitMs?: number;
    /** Resolves when the page's font is in. */
    fontsReady?: () => Promise<unknown>;
    /** Run something at the next frame; the way to cancel it. */
    nextFrame?: (run: () => void) => () => void;
    /** What the visitor asked of the page. */
    settings: Settings;
};

const DEFAULTS = {
    delays: ARRIVAL_DELAYS_MS,
    fontWaitMs: FONT_WAIT_MS,
    fontsReady: () => Promise.all([document.fonts.load('400 1em "JetBrains Mono"'), document.fonts.load('700 1em "JetBrains Mono"')]),
    nextFrame: (run: () => void) => {
        const frame = requestAnimationFrame(run);
        return () => cancelAnimationFrame(frame);
    }
} satisfies Partial<ArrivalProps>;

const lit = (value: boolean): Record<ArrivalStep, boolean> => Object.fromEntries(ARRIVAL_STEPS.map((step) => [step, value])) as Record<ArrivalStep, boolean>;

export class Arrival extends Lifecycle {
    private readonly shown = writable(lit(false));
    /** A store of which parts are lit. */
    readonly subscribe = this.shown.subscribe;

    private readonly props: Resolved<ArrivalProps, typeof DEFAULTS>;
    private started = false;

    constructor(props: ArrivalProps) {
        super();
        this.props = withDefaults(props, DEFAULTS);
    }

    /** The page is up: wait for the font (a moment at most), then bring each part on in its turn. */
    start = () => {
        if (this.started) return;
        this.started = true;
        let gone = false;
        this.ownSubscriber(() => (gone = true));
        let timeout: ReturnType<typeof setTimeout>;
        const patience = new Promise((done) => (timeout = setTimeout(done, this.props.fontWaitMs)));
        this.ownSubscriber(() => clearTimeout(timeout));
        void Promise.race([this.props.fontsReady().catch(() => undefined), patience]).then(() => {
            if (gone) return;
            this.ownSubscriber(this.props.nextFrame(() => this.bringOn()));
        });
    };

    /** Light every part: at once under reduced motion, else each after its own delay. */
    private bringOn() {
        if (this.props.settings.reducedMotion) return this.shown.set(lit(true));
        for (const step of ARRIVAL_STEPS) {
            const light = () => this.shown.update((now) => ({ ...now, [step]: true }));
            if (this.props.delays[step] === 0) light();
            else {
                const timer = setTimeout(light, this.props.delays[step]);
                this.ownSubscriber(() => clearTimeout(timer));
            }
        }
    }
}
