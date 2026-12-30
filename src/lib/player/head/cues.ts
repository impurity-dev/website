/**
 * What the head and the arms do about what happens: each cue is an event of the world, the
 * gesture of the head it is seen as (`player/head/gesture.ts`) and what the arms do
 * (`player/body/acts.ts`): `ls` looks round, `take` leans in and reaches, a machine command
 * bends to it and works the deck, a solved puzzle lifts the chin. Add a row to see another event.
 * What is done in the opening (its deeds) is in `ARM_DEEDS`.
 */
import type { EventChannel } from '#lib/core/messaging/channels';
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import type { GestureName } from '#lib/player/head/gesture';
import type { ArmActName } from '#lib/player/body';
import type { ShellEvents } from '#lib/kit/shell';
import type { RewardEvents } from '#lib/kit/rewards';
import type { WatcherEvents } from '#lib/kit/watcher';
import type { CityEvents, HubEvents } from '#lib/visit/city';
import type { StreetEvents } from '#lib/visit/street';

/** The events a cue can be made on (a part of what the visit says: `app/stage/messages.ts` has them all). */
type Events = ShellEvents & RewardEvents & WatcherEvents & CityEvents & HubEvents & StreetEvents;
import type { DeedVerb } from '#lib/kit/explore';

export type Cue<K extends keyof Events = keyof Events> = {
    on: K;
    /** The gesture the event is seen as; nothing, for a payload that is not worth one. */
    gesture: (payload: Events[K]) => GestureName | undefined;
    /** Where the head then turns for a moment, unasked. */
    glance?: (payload: Events[K]) => string | undefined;
    /** What the arms do about it. */
    arm?: (payload: Events[K]) => ArmActName | undefined;
};

// the one cast: a table holds cues of every event, and a `Cue<K>` cannot be told it is a `Cue` of them all
const cue = <K extends keyof Events>(c: Cue<K>): Cue => c as unknown as Cue;

export const CUES: readonly Cue[] = [
    // `ls` and the searches: look round at what is here
    cue({ on: 'shell.pinged', gesture: () => 'sweep' }),
    cue({ on: 'rewards.taken', gesture: () => 'take', arm: () => 'reach' }),
    cue({ on: 'hub.worked', gesture: () => 'work', arm: () => 'work' }),
    // the chin comes up, and the head turns to the way that rises
    cue({ on: 'hub.solved', gesture: () => 'solved', glance: ({ toward }) => toward }),
    // framed moments (`gesture.ts` `FRAMED`): a way rising, a ward's first sight, the tower
    cue({ on: 'city.rose', gesture: ({ distance }) => (distance === 0 ? 'rise' : undefined) }),
    cue({
        on: 'city.waypoint',
        gesture: ({ kind, node }) => (kind !== 'arrived' ? undefined : node.includes('tower') ? 'tower' : 'first')
    }),
    // WINSLOW's line in the first walk calls the head to the arcade for a moment; it comes back of itself
    cue({ on: 'walk.called', gesture: () => undefined, glance: ({ to }) => to }),
    // a drone killed from the prompt: a beat of the head on it, then release
    cue({ on: 'service.killed', gesture: () => 'kill' }),
    cue({
        on: 'watcher.acted',
        gesture: ({ what }) =>
            what === 'evaded' || what === 'escaped'
                ? 'dodge'
                : what === 'seen' || what === 'scare'
                  ? 'jolt'
                  : what === 'intercept'
                    ? 'dive'
                    : what === 'stirring'
                      ? 'stare'
                      : undefined,
        arm: ({ what }) => (what === 'evaded' || what === 'escaped' ? 'guard' : what === 'seen' || what === 'scare' ? 'reel' : undefined)
    })
];

/**
 * What the arms do for a deed of the opening, by its verb (`zap`, the deck firing, is aimed, so
 * the world does it: the host’s `acted`).
 */
export const ARM_DEEDS: Readonly<Partial<Record<DeedVerb, (thing: string) => ArmActName | undefined>>> = {
    dodge: () => 'guard',
    // the right hand, at one in your reach: it winds up as the blow begins (`punch`, the hit, is that landing)
    wind: () => 'strike',
    // the shot: the deck arm gathers it and comes back to ready (the kick is the shot itself, `zap`)
    charge: () => 'charge',
    recharge: () => 'recharge',
    hit: () => 'reel',
    strike: (thing) => (thing === 'grab' ? 'reel' : 'guard'),
    take: () => 'reach',
    use: () => 'work',
    play: () => 'work'
};

/** What the player (the head, and the arms under it) can be told to do about an event. */
type Cued = {
    gesture: (name: GestureName) => void;
    glance: (what: string) => void;
    act: (name: ArmActName) => void;
};

export type HeadCuesProps = {
    /** Any bus that says at least the events the cues are made on. */
    events: object;
    cued: Cued;
    cues?: readonly Cue[];
};

/** Listens for every cue and has the player do it, until disposed. */
export class HeadCues extends Lifecycle {
    constructor(props: HeadCuesProps) {
        super();
        // the one cast: a bus of more events than a cue is made on is still a bus of those
        const events = props.events as EventChannel<Events>;
        for (const c of props.cues ?? CUES) {
            this.ownSubscriber(
                events.on(c.on, (payload) => {
                    const gesture = c.gesture(payload as never);
                    if (gesture) props.cued.gesture(gesture);
                    const toward = c.glance?.(payload as never);
                    if (toward) props.cued.glance(toward);
                    const act = c.arm?.(payload as never);
                    if (act) props.cued.act(act);
                })
            );
        }
    }
}
