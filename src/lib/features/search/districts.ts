/**
 * What each section's search is for: the building that holds it in the city. The crew says
 * what the building does, never where it is; the signal says where.
 */
import { DESTINATIONS } from '$lib/content/locations';
import { BUILDINGS, machine, type WardId } from '$lib/features/topology';

export type District = {
	/** The section (a `cd` destination). */
	realm: string;
	/** The building to find, as the city calls it. */
	name: string;
	/** The ward it stands in. */
	ward: WardId;
	/** What the crew says: what the building is for. */
	clue: string;
};

export const DISTRICTS: readonly District[] = DESTINATIONS.map(({ id }) => {
	const building = BUILDINGS[id];
	return {
		realm: id,
		name: building.name,
		ward: machine(building.machine).ward,
		clue: `Find ${building.name}: ${building.why}.`
	};
});

export const districtFor = (realm: string) => DISTRICTS.find((d) => d.realm === realm);
