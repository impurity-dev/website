import type { None } from '$lib/core/messaging/channels';

export type CityCommands = {
	/** Walk to a neighbouring ward, along the street that joins them. */
	'city.go': { ward: string };
	/** Look at a ward from where you are (the west region is only ever looked at). */
	'city.look': { ward: string };
	/** Break a machine, a service, a zone or the bridge, to see what the city does. */
	'city.fail': { target: string };
	'city.repair': None;
};

export type CityReplies = {
	'city.go': { moved: boolean; said: string };
	'city.look': { looked: boolean; said: string };
	'city.fail': { ok: boolean; said: string };
};

export type CityEvents = {
	/** The camera's ward has changed; `looking` means it is only being looked at. */
	'city.viewed': { ward: string; looking: boolean };
};
