import type { None } from '#lib/core/messaging/channels';

export type MapCommands = {
    /** Show the map of the city as a system. */
    'map.open': None;
    'map.close': None;
};
