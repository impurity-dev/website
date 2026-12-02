import type { None } from '$lib/core/messaging/channels';

export type CityCommands = {
	/** Walk to a neighbouring ward, along the street that joins them. */
	'city.go': { ward: string };
	/** Look at a ward from where you are (the west region is only ever looked at). */
	'city.look': { ward: string };
	/** Break a machine, a service, a zone or the bridge, to see what the city does. */
	'city.fail': { target: string };
	'city.repair': None;
	/** Take a stateless machine out of service (or put it back). */
	'city.cordon': { machine: string; on: boolean };
	/** Move a slot of keys to another shard, or spread them evenly (no slot). */
	'city.rebalance': { slot?: number; to?: number };
	/** What the control plane has decided: where each slot is, or what jobs are placed. */
	'city.report': { what: 'slots' | 'jobs' };
};

export type CityReplies = {
	'city.go': { moved: boolean; said: string };
	'city.look': { looked: boolean; said: string };
	'city.fail': { ok: boolean; said: string };
	'city.cordon': { ok: boolean; said: string };
	'city.rebalance': { ok: boolean; said: string };
	'city.report': { lines: string[] };
};

export type CityEvents = {
	/** The camera's ward has changed; `looking` means it is only being looked at. */
	'city.viewed': { ward: string; looking: boolean };
};
