import type { None } from '#lib/core/messaging/channels';

export type CityCommands = {
    /** Set off on foot for a ward, a door or the summit. */
    'city.go': { ward: string };
    /** Look at a ward from where you are (the west region is only ever looked at). */
    'city.look': { ward: string };
    /** Climb the tower, from its plaza. */
    'city.climb': None;
    /** Hear which way the signal comes from: the journey's next place, or a section's. */
    'city.listen': { section?: string };
    /** Break a machine, a service, a zone or the bridge, to see what the city does. */
    'city.fail': { target: string };
    'city.repair': None;
    /** Stop where you are, if you are on the ground. */
    'city.stop': None;
    /** Something has the visitor frozen, or lets them go. */
    'city.hold': { on: boolean };
    /** Knocked back to the last landmark passed. */
    'city.knockback': None;
    /** Run (or walk again), or set off running for a place. */
    'city.pace': { run: boolean; to?: string };
    /** Go in at the door you are standing at. */
    'city.enter': None;
    /** Take a stateless machine out of service (or put it back). */
    'city.cordon': { machine: string; on: boolean };
    /** Move a slot of keys to another shard, or spread them evenly (no slot). */
    'city.rebalance': { slot?: number; to?: number };
    /** What the control plane has decided: where each slot is, or what jobs are placed. */
    'city.report': { what: 'slots' | 'jobs' | 'top' | 'logs'; machine?: string };
    /** Follow one request through the city, or read how far the one being followed has got. */
    'city.trace': { id?: string };
};

export type CityReplies = {
    'city.go': { moved: boolean; said: string };
    'city.look': { looked: boolean; said: string };
    'city.climb': { moved: boolean; said: string };
    'city.listen': { ok: boolean; said: string };
    'city.fail': { ok: boolean; said: string };
    'city.stop': { said: string };
    'city.knockback': { to: string };
    'city.pace': { ok: boolean; said: string };
    'city.enter': { ok: boolean; said: string; section?: string };
    'city.cordon': { ok: boolean; said: string };
    'city.rebalance': { ok: boolean; said: string };
    'city.report': { lines: string[] };
    'city.trace': { id?: string; lines: string[]; done: boolean };
};

export type CityEvents = {
    /** The camera's ward has changed; `looking` means it is only being looked at. */
    'city.viewed': { ward: string; looking: boolean };
    /** The street the signal runs along, or nothing once it is quiet. */
    'city.signalled': { way: { from: string; to: string } | undefined };
    /** The visitor left, passed or reached a waypoint of the city's mesh (`mesh.ts`). */
    'city.waypoint': { kind: 'departed' | 'passed' | 'arrived' | 'placed'; node: string };
    /**
     * The visitor stands at a waypoint of the city (passed, reached or put there), and so in its
     * ward: the one place the ward is told, for whatever follows it (the sound's beds).
     */
    'city.stood': { ward: string; node: string };
    /** A footfall, for the sound of it. */
    'city.step': None;
    /** A train is coming by the street, from the left (-1) or the right (1). */
    'city.trainPassed': { from: number };
    /** What is in the dark alley makes itself heard, as you come by. */
    'city.lurked': None;
    /** The mouth that follows you roars (the street's chase, every few seconds, oftener the nearer it is). */
    'city.roared': None;
    /** The body begins a move on a way of the chase (a vault, a leap, a drop), taking so long. */
    'city.moved': { move: string; seconds?: number; way?: string };
    /** What a move landed on gave way under it (the falling car's roof): the street answers. */
    'city.gave': None;
    /** Something big goes off in the city (a tentacle felled, a drone blown), heard as an explosion. */
    'city.blast': None;
    /** A stretch of a solved way has come up out of the water: its distance, how far up (0 to 1), and which side (-1 left to 1 right). */
    'city.rose': { way: string; distance: number; rise: number; pan: number };
};
