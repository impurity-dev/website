import { withDefaults, type Resolved } from './props';

/** Answers a media query: whether it matches now. */
export type MediaQuery = (query: string) => boolean;

const inBrowser: MediaQuery = (query) =>
	typeof window !== 'undefined' &&
	typeof window.matchMedia === 'function' &&
	window.matchMedia(query).matches;

/** What `Settings` needs. */
export type SettingsProps = {
	/** Answers a media query; the browser's by default. */
	matches?: MediaQuery;
};

const DEFAULTS = { matches: inBrowser } satisfies Partial<SettingsProps>;

/**
 * What the visitor asked of the page (their device's settings). Made once at the root and passed
 * in to whatever needs it: nothing reads the browser for these itself, so a test hands in its own.
 */
export class Settings {
	private readonly props: Resolved<SettingsProps, typeof DEFAULTS>;

	constructor(props: SettingsProps = {}) {
		this.props = withDefaults(props, DEFAULTS);
	}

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
