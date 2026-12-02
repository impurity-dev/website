import type { Announces, Handles } from '$lib/core/messaging/channels';
import type { Live } from '$lib/features/system';
import { findWard, WARDS, type WardId } from '$lib/features/topology';
import type { CityCommands, CityEvents, CityReplies } from './messages';
import { neighbours, STREETS } from './plan';
import type { Walker } from './walker';
import { avatar as theAvatar, type Avatar } from './avatar';
import { findLandmark, landmark, WALKABLE } from './nav';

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
	engine: Live,
	body: Avatar = theAvatar,
	/** What the journey says about where the visitor may go (the hub's chapters pass it in). */
	journey?: {
		gate: (from: string | undefined, to: string) => string | undefined;
		departed: (from: string | undefined) => void;
		arrived: (node: string) => void;
	}
) => {
	/** Set off for a landmark on foot, if there is a way; says why not if there is not. */
	const walkTo = (name: string, run: boolean) => {
		const goal = findLandmark(name);
		if (!goal || (goal.kind === 'plaza' && !WALKABLE.includes(goal.ward))) return undefined;
		const refused = journey?.gate(body.node, goal.id);
		if (refused) return { moved: false, said: refused, refused: true as const };
		const from = body.node;
		const told = body.go(goal.id, run);
		if (!told.ok) return { moved: false, said: `go: ${told.error}` };
		events.emit('city.viewed', { ward: goal.ward, looking: false });
		journey?.departed(from);
		return {
			moved: true,
			said: `you set off for ${goal.names[0]} (about ${Math.max(1, Math.round(told.seconds))} s).`
		};
	};
	const off = [
		// the visitor's footfalls and arrivals: the ward it stands in is the ward it is in
		body.onStep(() => events.emit('city.step', {})),
		body.onArrive((node) => {
			journey?.arrived(node);
			const there = landmark(node);
			if (there.kind === 'plaza' && there.ward !== walker.at) walker.go(there.ward);
		}),
		bus.handle('city.go', ({ ward: name }) => {
			// on foot where there is a way
			const walking = walkTo(name, body.running);
			if (walking?.moved || walking?.refused) return walking;
			const to = wardNamed(name);
			if (!to) return { moved: false, said: `go: no ward called '${name}'` };
			// the way may be shut (a chapter's puzzle is in it): the carried way is shut too
			const refused = journey?.gate(body.node, `plaza:${to.id}`);
			if (refused) return { moved: false, said: refused };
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
			// no way on foot yet: carried there
			body.place(`plaza:${to.id}`);
			return { moved: true, said: `you walk ${how(from, to.id)} to ${to.name}.` };
		}),
		bus.handle('city.stop', () => ({
			said: body.stop()
				? 'you stop. type go to go on, or somewhere else.'
				: body.state === 'riding'
					? 'you are on a ride: it goes on to its end.'
					: 'you are not going anywhere.'
		})),
		bus.handle('city.pace', ({ run, to }) => {
			body.setRunning(run);
			if (to) {
				const walking = walkTo(to, run);
				return walking
					? { ok: walking.moved, said: walking.said }
					: { ok: false, said: `run: no place called '${to}'` };
			}
			return {
				ok: true,
				said: run ? 'you break into a run.' : 'you walk.'
			};
		}),
		bus.handle('city.enter', () => {
			const there = body.node ? landmark(body.node) : undefined;
			return there?.kind === 'door'
				? { ok: true, said: `you go in at ${there.names[0]}.`, section: there.section }
				: { ok: false, said: 'enter: there is no door here.' };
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
