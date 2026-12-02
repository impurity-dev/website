import type { Announces, Handles } from '$lib/core/messaging/channels';
import type { Live } from '$lib/features/system';
import { findWard, WARDS, type WardId } from '$lib/features/topology';
import type { CityCommands, CityEvents, CityReplies } from './messages';
import { neighbours, STREETS } from './plan';
import type { Walker } from './walker';

const wardNamed = findWard;

const named = (id: WardId) => WARDS.find((w) => w.id === id)!.name;

/** The streets, so a walk can say what it walked along. */
const how = (a: WardId, b: WardId) => {
	const kind = STREETS.find(
		(s) => (s.from === a && s.to === b) || (s.from === b && s.to === a)
	)?.kind;
	return kind === 'canal' || kind === 'outbox'
		? 'along the canal'
		: kind === 'bridge'
			? 'across the bridge'
			: 'along the street';
};

export const serveCity = (
	bus: Handles<CityCommands, CityReplies>,
	events: Announces<CityEvents>,
	walker: Walker,
	engine: Live
) => {
	const off = [
		bus.handle('city.go', ({ ward: name }) => {
			const to = wardNamed(name);
			if (!to) return { moved: false, said: `go: no ward called '${name}'` };
			const from = walker.at;
			if (to.id === from) return { moved: false, said: `you are already in ${named(from)}` };
			if (!walker.go(to.id)) {
				const next = neighbours(from).map((id) => id);
				const west = to.id === 'west-bank';
				return {
					moved: false,
					said: west
						? 'go: the west region is across the water. You can look at it (look west-bank); only the Blackout crosses.'
						: `go: no street from ${named(from)} to ${to.name}. From here: ${next.join(', ')}`
				};
			}
			events.emit('city.viewed', { ward: to.id, looking: false });
			return { moved: true, said: `you walk ${how(from, to.id)} to ${to.name}.` };
		}),
		bus.handle('city.look', ({ ward: name }) => {
			const to = wardNamed(name);
			if (!to) return { looked: false, said: `look: no ward called '${name}'` };
			events.emit('city.viewed', { ward: to.id, looking: to.id !== walker.at });
			return { looked: true, said: `you look at ${to.name}: ${to.role}.` };
		}),
		bus.handle('city.fail', ({ target }) => {
			const result = engine.fail(target);
			return result.ok ? { ok: true, said: result.said } : { ok: false, said: result.error };
		}),
		bus.handle('city.cordon', ({ machine, on }) => engine.cordon(machine, on)),
		bus.handle('city.rebalance', ({ slot, to }) => engine.rebalance(slot, to)),
		bus.handle('city.report', ({ what, machine }) => ({ lines: engine.report(what, machine) })),
		bus.handle('city.trace', ({ id }) => engine.trace(id)),
		bus.handle('city.repair', () => {
			engine.repair();
			return true;
		})
	];
	return () => off.forEach((release) => release());
};
