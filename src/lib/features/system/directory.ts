/** Who is where: the members of each group of machines, and the machines of each service. */
import { MACHINES, type MachineId, type ServiceId, type Zone } from '$lib/features/topology';

export const idsOf = (service: ServiceId) =>
	MACHINES.filter((m) => m.service === service).map((m) => m.id);
export const ledgerMembers = (shard: number) =>
	MACHINES.filter((m) => m.service === 'ledger' && m.shard === shard).map((m) => m.id);
export const inZone = (service: ServiceId, zone: Zone): MachineId =>
	MACHINES.find((m) => m.service === service && m.zone === zone)!.id;

/** The machines of a service, those in `zone` first: stay close, and go further when you must. */
export const nearestFirst = (service: ServiceId, zone: Zone): MachineId[] => {
	const all = idsOf(service);
	const near = all.filter((id) => MACHINES.find((m) => m.id === id)!.zone === zone);
	return [...near, ...all.filter((id) => !near.includes(id))];
};

export const zoneOf = (id: MachineId): Zone => MACHINES.find((m) => m.id === id)!.zone;
