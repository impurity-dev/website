/**
 * What happens on the page, announced by the `BrowserService` as events (the unit that owns the area `browser`).
 * The browser's raw objects (the audio context, the next frame, size, storage) are not here: they are handed in.
 */
import type { None } from '#lib/core/messaging/channels';

export type BrowserEvents = {
    /** The window changed size (CSS pixels). */
    'browser.resized': { width: number; height: number };
    /** The page went to the background (another tab). */
    'browser.hidden': None;
    /** The page came back to the front. */
    'browser.shown': None;
    /** A key went down, before the page's own handlers see it. `typing` is whether it went to a text field. */
    'browser.key': { key: string; repeat: boolean; typing: boolean };
    /** A pointer went down, before the page's own handlers see it. */
    'browser.pointer': None;
    /** The page and everything it fetches is in: heard only by what listens before it is. */
    'browser.loaded': None;
};
