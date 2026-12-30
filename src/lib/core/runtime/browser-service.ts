import { MemoryStore, type KeyValueStore } from '#lib/core/data/storage';
import { token } from '#lib/core/lifecycle/scope';
import { EventBus } from '#lib/core/messaging/bus';
import type { BrowserEvents } from './messages';

/** The names the page may leave on `window` for tests and tools (typed in `app.d.ts`). */
export type ExposedKey = Extract<keyof Window, `__${string}`>;

export type BrowserServiceProps = {
    /** The window to speak for; the page's own by default, none on the server. */
    target?: Window;
};

/**
 * The one way in to the browser's `window`, and what is got raw from it (the audio context, the next frame; a part is handed this service, not told by a bus; events are for what happens): what the page hands out for tests (`__game`), its
 * size and pixel ratio, resize and key listeners, media queries, opening and printing, and the
 * storage a repository keeps things in. Nothing else says `window`, so a test hands in a fake
 * and the server, which has none, gets quiet answers instead of errors.
 */
export class BrowserService {
    private readonly target: Window | undefined;

    constructor(props: BrowserServiceProps = {}) {
        this.target = props.target ?? (typeof window === 'undefined' ? undefined : window);
    }

    /** Leave `value` on `window` under `key` for browser tests and tools. */
    expose = <K extends ExposedKey>(key: K, value: Window[K]) => {
        if (this.target) this.target[key] = value;
    };

    /** What happens on the page: `start` makes it announce here (`./messages.ts`). */
    readonly events = new EventBus<BrowserEvents>();

    private stopped: (() => void) | undefined;

    /**
     * Begin announcing resizes, the page going or coming back, the first keys and pointers, and the load, as `events`,
     * until the returned function is called. Once: a second call changes nothing. The server announces nothing.
     */
    start = (): (() => void) => {
        if (this.stopped) return this.stopped;
        const target = this.target;
        if (!target) return (this.stopped = () => {});
        const sender = this.events.as('browser');
        const emit: typeof sender.emit = (event, payload) => sender.emit(event, payload);
        const offs = [
            this.listen('resize', () => emit('browser.resized', this.size)),
            this.listen(
                'keydown',
                (event) => emit('browser.key', { key: event.key, repeat: event.repeat, typing: (event.target as HTMLElement | null)?.tagName === 'INPUT' }),
                true
            ),
            this.listen('pointerdown', () => emit('browser.pointer', {}), true),
            this.listen('load', () => emit('browser.loaded', {}))
        ];
        const seen = () => emit(target.document.hidden ? 'browser.hidden' : 'browser.shown', {});
        target.document.addEventListener('visibilitychange', seen);
        offs.push(() => target.document.removeEventListener('visibilitychange', seen));
        if (target.document.readyState === 'complete') emit('browser.loaded', {});
        return (this.stopped = () => {
            offs.forEach((off) => off());
            this.stopped = undefined;
        });
    };

    /** Hear `type` on the window until the returned function is called. */
    private listen = <K extends keyof WindowEventMap>(type: K, handler: (event: WindowEventMap[K]) => void, capture = false): (() => void) => {
        this.target?.addEventListener(type, handler, capture);
        return () => this.target?.removeEventListener(type, handler, capture);
    };

    /** Run `run` at the next frame; the returned function calls it off. Nothing runs on the server. */
    nextFrame = (run: () => void): (() => void) => {
        const frame = this.target?.requestAnimationFrame(run);
        return () => {
            if (frame !== undefined) this.target?.cancelAnimationFrame(frame);
        };
    };

    /** A new audio context, where the page has sound; none on the server. */
    audioContext = (): AudioContext | undefined => {
        const Context = (this.target as (Window & typeof globalThis) | undefined)?.AudioContext;
        return Context ? new Context() : undefined;
    };

    /** The inner size in CSS pixels; zero on the server. */
    get size(): { width: number; height: number } {
        return { width: this.target?.innerWidth ?? 0, height: this.target?.innerHeight ?? 0 };
    }

    /** Device pixels to a CSS pixel; 1 when unknown. */
    get pixelRatio(): number {
        return this.target?.devicePixelRatio || 1;
    }

    /** Where the page is. */
    get location(): { pathname: string; search: string } {
        return {
            pathname: this.target?.location.pathname ?? '',
            search: this.target?.location.search ?? ''
        };
    }

    /** Whether a media query matches now. */
    matches = (query: string): boolean => typeof this.target?.matchMedia === 'function' && this.target.matchMedia(query).matches;

    /** A page in a new tab, with nothing handed to it. */
    open = (href: string) => void this.target?.open(href, '_blank', 'noopener,noreferrer');

    print = () => this.target?.print();

    /**
     * The browser's storage of one kind. On the server, or in a locked-down browser, it is a store
     * held in memory: what is kept lasts the visit, and a repository never has to ask. Only a
     * repository is given it.
     */
    storage = (kind: 'local' | 'session'): KeyValueStore => {
        try {
            return (
                // eslint-disable-next-line no-restricted-syntax -- this is the one place that reads and writes the browser's storage
                (kind === 'local' ? this.target?.localStorage : this.target?.sessionStorage) ?? this.memory[kind]
            );
        } catch {
            return this.memory[kind];
        }
    };

    private readonly memory = { local: new MemoryStore(), session: new MemoryStore() };
}

export const BROWSER = token<BrowserService>('browser');
