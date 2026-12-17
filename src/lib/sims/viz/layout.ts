/** Where everything sits in each picture, as fractions of its width and height. */
import { LINKS, MACHINES, quorums, service } from '#lib/sims/topology';
import { wireSet } from './wires';

/** Centre, and half width and height, of a node's box. */
export type Place = { x: number; y: number; w: number; h: number };
export type Layout = { places: ReadonlyMap<string, Place>; wires: ReturnType<typeof wireSet> };

const ZONES = ['a', 'b', 'c'] as const;
const of = (id: string) => MACHINES.filter((m) => m.service === id).map((m) => m.id);

/** Every machine joined to every machine of the services that need it, and the quorums inside. */
const wiresFor = (places: ReadonlyMap<string, Place>, only: (service: string) => boolean) => {
	const pairs: [string, string, number?][] = [];
	for (const link of LINKS) {
		if (!only(link.from) || !only(link.to)) continue;
		for (const a of of(link.from))
			for (const b of of(link.to))
				if (places.has(a) && places.has(b)) pairs.push([a, b, 0.05]);
	}
	for (const q of quorums()) {
		const ids = q.members.map((m) => m.id).filter((id) => places.has(id));
		ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => pairs.push([a, b, 0.12])));
	}
	return wireSet(pairs);
};

const pipelinePlaces = new Map<string, Place>();
ZONES.forEach((zone, z) => {
	for (let shard = 0; shard < 3; shard++)
		pipelinePlaces.set(`ledger-${shard}${zone}`, {
			x: 0.05 + z * 0.075,
			y: 0.1 + shard * 0.17,
			w: 0.032,
			h: 0.06
		});
	const row = 0.1 + z * 0.17;
	pipelinePlaces.set(`log-${zone}`, { x: 0.34, y: row, w: 0.05, h: 0.06 });
	pipelinePlaces.set(`consumers-${zone}`, { x: 0.52, y: row, w: 0.06, h: 0.06 });
	pipelinePlaces.set(`graph-${zone}`, { x: 0.68, y: row, w: 0.05, h: 0.06 });
	pipelinePlaces.set(`search-${zone}`, { x: 0.84, y: row, w: 0.05, h: 0.06 });
	pipelinePlaces.set(`relay-${zone}`, { x: 0.22 + z * 0.085, y: 0.61, w: 0.035, h: 0.05 });
	pipelinePlaces.set(`batch-${zone}`, { x: 0.52 + z * 0.16, y: 0.61, w: 0.055, h: 0.05 });
});
pipelinePlaces.set('mirror-w', { x: 0.34, y: 0.89, w: 0.09, h: 0.06 });

/** Where the bridge between the regions runs, as a fraction of the height. */
export const BRIDGE = 0.745;

export const PIPELINE: Layout = {
	places: pipelinePlaces,
	wires: wiresFor(
		pipelinePlaces,
		(s) =>
			s !== 'ingress' &&
			s !== 'registry' &&
			s !== 'gateway' &&
			s !== 'platform' &&
			s !== 'cache' &&
			s !== 'control'
	)
};

const platformPlaces = new Map<string, Place>();
ZONES.forEach((zone, z) => {
	platformPlaces.set(`control-${zone}`, { x: 0.36 + z * 0.14, y: 0.14, w: 0.06, h: 0.07 });
	platformPlaces.set(`ingress-${zone}`, { x: 0.08, y: 0.1 + z * 0.14, w: 0.05, h: 0.05 });
});
const workers = [...of('consumers'), ...of('batch')];
workers.forEach((id, i) =>
	platformPlaces.set(id, { x: 0.09 + i * 0.164, y: 0.73, w: 0.072, h: 0.19 })
);

const platformWires = () => {
	const pairs: [string, string, number?][] = [];
	const control = of('control');
	control.forEach((a, i) => control.slice(i + 1).forEach((b) => pairs.push([a, b, 0.12])));
	for (const c of control) for (const w of workers) pairs.push([c, w, 0.04]);
	for (const i of of('ingress')) {
		for (const w of workers) pairs.push([i, w, -0.1]);
		for (const c of control) pairs.push([i, c, 0.08]);
	}
	return wireSet(pairs);
};
export const PLATFORM: Layout = { places: platformPlaces, wires: platformWires() };

/** The node whose box holds a point. */
export const nodeAt = (layout: Layout, x: number, y: number, width: number, height: number) => {
	for (const [id, p] of layout.places) {
		if (
			Math.abs(x - p.x * width) <= p.w * width + 4 &&
			Math.abs(y - p.y * height) <= p.h * height + 4
		)
			return id;
	}
	return undefined;
};

export const nameOf = (id: string) => service(MACHINES.find((m) => m.id === id)!.service).name;
