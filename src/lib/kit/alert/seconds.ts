import type { AlertKind } from './messages';

/** How long each kind of alert lasts, unless told: a hit is over in a flash, a warning stays to be turned to, a glitch rattles on. */
export const ALERT_SECONDS: Readonly<Record<AlertKind, number>> = { hit: 0.5, warning: 2.2, glitch: 1.8 };
