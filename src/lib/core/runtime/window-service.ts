import { MemoryStore, type KeyValueStore } from '#lib/core/data/storage';
import { token } from '#lib/core/lifecycle/scope';

/** The names the page may leave on `window` for tests and tools (typed in `app.d.ts`). */
export type ExposedKey = Extract<keyof Window, `__${string}`>;

export type WindowServiceProps = {
    /** The window to speak for; the page's own by default, none on the server. */
    target?: Window;
};

/**
 * The one way in to the browser's `window`: what the page hands out for tests (`__game`), its
 * size and pixel ratio, resize and key listeners, media queries, opening and printing, and the
 * storage a repository keeps things in. Nothing else says `window`, so a test hands in a fake
 * and the server, which has none, gets quiet answers instead of errors.
 */
export class WindowService {
    private readonly target: Window | undefined;

    constructor(props: WindowServiceProps = {}) {
        this.target = props.target ?? (typeof window === 'undefined' ? undefined : window);
    }

    /** Leave `value` on `window` under `key` for browser tests and tools. */
    expose = <K extends ExposedKey>(key: K, value: Window[K]) => {
        if (this.target) this.target[key] = value;
    };

    /** Hear `type` on the window until the returned function is called. */
    listen = <K extends keyof WindowEventMap>(type: K, handler: (event: WindowEventMap[K]) => void, capture = false): (() => void) => {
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

export const WINDOW = token<WindowService>('window');
