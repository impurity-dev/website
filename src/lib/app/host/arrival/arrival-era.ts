import type { Era } from '#lib/engine/scene/realm';
import { BEATS } from '#lib/visit/story';

/** The beat that shows the safehouse first: the city is swapped for the turned one while it is up. */
const SAFEHOUSE_FROM = BEATS.findIndex((b) => b.place === 'safehouse');

/**
 * Which city stands at a beat of the opening: the metropolis up to the safehouse, the necropolis
 * from it on, and when the opening is not running (free play, a jump to the city).
 */
export const eraAt = (beat: string | undefined): Era => {
    const at = BEATS.findIndex((b) => b.id === beat);
    return at >= 0 && at < SAFEHOUSE_FROM ? 'metropolis' : 'necropolis';
};
