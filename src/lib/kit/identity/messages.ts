import type { ScanSound } from './identity-sounds';

/** What the identity scan announces. */
export type IdentityEvents = {
    /** A sound of the scanner, in step with what it shows. */
    'identity.sounded': { sound: ScanSound; /** With `granted`: the alias. */ alias?: string };
    /** The photo has been taken; the scan holds still a moment. */
    'identity.captured': Record<string, never>;
};
