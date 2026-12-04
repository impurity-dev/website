import type { ScanSound } from './sounds';

/** What the identity scan announces. */
export type IdentityEvents = {
	/** A sound of the scanner, in step with what it shows. */
	'identity.sounded': { sound: ScanSound };
	/** The photo has been taken; the scan holds still a moment. */
	'identity.captured': Record<string, never>;
};
