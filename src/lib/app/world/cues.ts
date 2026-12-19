/**
 * What the head and the arms do about what happens: each cue is an event of the world, the
 * gesture of the head it is seen as (`engine/cameras/gesture.ts`) and what the arms do
 * (`engine/viewmodel/acts.ts`): `ls` looks round, `take` leans in and reaches, a machine command
 * bends to it and works the deck, a solved puzzle lifts the chin. Add a row to see another event.
 * What is done in the opening (its deeds) is in `ARM_DEEDS`.
 */
import type { EventBus } from '#lib/core/messaging/bus';
import type { GestureName } from '#lib/engine/cameras/gesture';
import type { ArmActName } from '#lib/engine/viewmodel/acts';
import type { Events } from '#lib/app/messages';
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
 * the world does it: `WorldHost.acted`).
 */
export const ARM_DEEDS: Readonly<Partial<Record<DeedVerb, (thing: string) => ArmActName | undefined>>> = {
    dodge: () => 'guard',
    // the right hand, at one in your reach
    punch: () => 'strike',
    hit: () => 'reel',
    strike: (thing) => (thing === 'grab' ? 'reel' : 'guard'),
    take: () => 'reach',
    use: () => 'work',
    play: () => 'work'
};

/** What the head (and the arms under it) can be told to do about an event. */
export type HeadLook = {
    gesture: (name: GestureName) => void;
    glance: (what: string) => void;
    armAct: (name: ArmActName) => void;
};

/** Listen for every cue and have the head do it. Returns what stops listening. */
export const cueHead = (events: EventBus<Events>, head: HeadLook, cues: readonly Cue[] = CUES) =>
    cues.map((c) =>
        events.on(c.on, (payload) => {
            const gesture = c.gesture(payload as never);
            if (gesture) head.gesture(gesture);
            const toward = c.glance?.(payload as never);
            if (toward) head.glance(toward);
            const act = c.arm?.(payload as never);
            if (act) head.armAct(act);
        })
    );
