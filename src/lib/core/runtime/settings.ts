import { token } from '#lib/core/lifecycle/scope';

/** Answers a media query: whether it matches now. */
type MediaQuery = (query: string) => boolean;

/** What `Settings` needs. */
export type SettingsProps = {
    /** Answers a media query: the browser service's, or a fixed answer in a test. */
    matches: MediaQuery;
};

/**
 * What the visitor asked of the page (their device's settings). Made once at the root and passed
 * in to whatever needs it: nothing reads the browser for these itself, so a test hands in its own.
 */
export class Settings {
    constructor(private readonly props: SettingsProps) {}

    private matches = (query: string) => this.props.matches(query);

    /** A mouse or trackpad is the main pointer (a keyboard is likely at hand). */
    get finePointer(): boolean {
        return this.matches('(pointer: fine)');
    }

    /** A finger is the main pointer: no hardware keyboard to count on. */
    get coarsePointer(): boolean {
        return this.matches('(pointer: coarse)');
    }

    /** Less motion asked for: movement is held still or cut short. Read live, as it can change. */
    get reducedMotion(): boolean {
        return this.matches('(prefers-reduced-motion: reduce)');
    }
}

/** The visitor's settings, provided once at the root (`app/game/services.ts`). */
export const SETTINGS = token<Settings>('settings');
