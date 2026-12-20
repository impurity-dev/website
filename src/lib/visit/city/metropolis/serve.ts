import { isSectionId } from '#lib/content/locations';
import type { Announces, Handles } from '#lib/core/messaging/channels';
import type { Live } from '#lib/sims/system';
import { BUILDINGS, compass, findWard, ward, wayTo, wardOf, type WardId } from '#lib/sims/topology';
import type { CityCommands, CityEvents, CityReplies } from './messages';
import { exposure } from '#lib/visit/city/metropolis/look/exposure';
import type { Avatar } from '#lib/visit/city/metropolis/life/avatar';
import { findLandmark, landmark, onFoot } from '#lib/visit/city/metropolis/nav/nav';

export const serveCity = (
    bus: Handles<CityCommands, CityReplies>,
    events: Announces<CityEvents>,
    engine: Live,
    body: Avatar,
    /** What the journey says about where the visitor may go (the hub's chapters pass it in). */
    journey?: {
        gate: (from: string | undefined, to: string) => string | undefined;
        departed: (from: string | undefined) => void;
        arrived: (node: string) => void;
        /** The ward the journey leads to next. */
        next: () => WardId | undefined;
    }
) => {
    /** The ward of the last waypoint the visitor stood at or passed: never read from where the body is. */
    const here = () => landmark(body.node ?? body.safe).ward;
    /** The street the signal runs along, while one is being listened to. */
    let signal: { from: WardId; to: WardId } | undefined;
    const sound = (next: typeof signal) => {
        signal = next;
        events.emit('city.signalled', { way: next });
    };
    /** Set off for a landmark on foot, if there is a way; says why not if there is not. */
    const walkTo = (name: string, run: boolean) => {
        const goal = findLandmark(name);
        if (!goal || !onFoot(goal)) return undefined;
        // between landmarks the shut ways are counted from the last one passed, or stopping would
        // be a way round them
        const refused = journey?.gate(body.node ?? body.safe, goal.id);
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
        // each waypoint it leaves, passes and reaches is a fact for whoever follows the visitor
        body.onWaypoint((at) => {
            events.emit('city.waypoint', at);
            // standing at it, not setting off from it: the ward it is in is told, once a waypoint
            if (at.kind !== 'departed') events.emit('city.stood', { ward: landmark(at.node).ward, node: at.node });
        }),
        body.onArrive((node) => {
            journey?.arrived(node);
            // the signal has done its work once you are where it led
            if (signal && landmark(node).ward === signal.to) sound(undefined);
        }),
        bus.handle('city.go', ({ ward: name }) => {
            const walking = walkTo(name, body.running);
            if (walking) return walking;
            return {
                moved: false,
                said:
                    findWard(name)?.region === 'west'
                        ? 'go: the west region is across the water. You can look at it (look west-bank); only the Blackout crosses.'
                        : `go: no place called '${name}'`
            };
        }),
        bus.handle('city.climb', () => {
            if (body.node !== 'plaza:tower')
                return {
                    moved: false,
                    said: "climb: there is nothing to climb here (the tower: 'go tower')."
                };
            return walkTo('summit', body.running)!;
        }),
        bus.handle('city.listen', ({ section }) => {
            const goal = section ? wardOf(section) : journey?.next();
            if (section && !isSectionId(section)) return { ok: false, said: `listen: no section called '${section}'` };
            const named = section && isSectionId(section) ? section : undefined;
            const from = here();
            if (!goal) return { ok: true, said: 'the signal is quiet: you have been everywhere it led.' };
            if (goal === from) {
                sound(undefined);
                return {
                    ok: true,
                    said: named ? `the signal is all round you: ${BUILDINGS[named].name} is here ('go ${named}').` : 'the signal is all round you: what it wants is here.'
                };
            }
            const to = wayTo(from, goal)![0];
            sound({ from, to });
            return {
                ok: true,
                said: `the signal pulses from the ${compass(from, to)}, along the street to ${ward(to).name}.`
            };
        }),
        bus.handle('city.hold', ({ on }) => body.hold(on)),
        bus.handle('city.knockback', () => {
            const back = landmark(body.safe);
            body.place(back.id);
            journey?.arrived(back.id);
            events.emit('city.viewed', { ward: back.ward, looking: false });
            return { to: back.names[0] };
        }),
        bus.handle('city.stop', () => ({
            said: body.stop(!!exposure.at)
                ? 'you stop. type go to go on, or somewhere else.'
                : body.state === 'riding'
                  ? 'you are on a ride: it goes on to its end.'
                  : 'you are not going anywhere.'
        })),
        bus.handle('city.pace', ({ run, to }) => {
            body.setRunning(run);
            if (to) {
                const walking = walkTo(to, run);
                return walking ? { ok: walking.moved, said: walking.said } : { ok: false, said: `run: no place called '${to}'` };
            }
            return {
                ok: true,
                said: run ? 'you break into a run.' : 'you walk.'
            };
        }),
        bus.handle('city.enter', () => {
            const there = body.node ? landmark(body.node) : undefined;
            return there?.kind === 'door' ? { ok: true, said: `you go in at ${there.names[0]}.`, section: there.section } : { ok: false, said: 'enter: there is no door here.' };
        }),
        bus.handle('city.look', ({ ward: name }) => {
            const to = findWard(name);
            if (!to) return { looked: false, said: `look: no ward called '${name}'` };
            events.emit('city.viewed', { ward: to.id, looking: to.id !== here() });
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
