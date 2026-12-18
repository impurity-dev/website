/**
 * The mood of the visit, from the first keystroke to being hunted: one machine that the
 * music, the world's turning and the dive's warp all follow (they hear `atmosphere.changed`
 * on the event bus, never this machine). It belongs to the director, beside the app's own.
 *
 *   hacking → diving → calm → uneasy → turning → angry → sheltered → hunted
 *                     calm: street ⇄ arcade (where you are while it is calm; the owner,
 *                     2026-12-04: the mood holds the music, so the arcade's is a state of it)
 *                           arcade: 1 … 7 (the jukebox's, as it is asked for)
 *
 * It only ever goes forward through a visit (a step may be skipped, never retraced), and a
 * new visit starts it again. Pure: events in, a state out.
 */
import type { BeatId } from '#lib/visit/story';
import { StateMachine, type StateDef } from '#lib/core/state-machine';
import { token } from '#lib/core/scope';
import type { Mood } from '#lib/engine/effects/turn';

export const MOODS = [
    'hacking',
    'diving',
    'calm',
    'uneasy',
    'turning',
    'angry',
    /** In the safehouse, the angry world shut out. */
    'sheltered',
    /** Out of it again, for the rest of the visit. */
    'hunted'
] as const;
export type Atmosphere = (typeof MOODS)[number];

export type AtmosphereEvent =
    /** A new visit: breaking in again from the top. */
    | { type: 'hack' }
    /** Through the monitor's glass, into the grid. */
    | { type: 'dive' }
    /** The opening is at a beat (undefined: not running, skipped or over). */
    | { type: 'beat'; beat: BeatId | undefined }
    /** In the world, whatever the way in (back from the résumé, say). */
    | { type: 'entered' }
    /** Where the visitor is while it is calm: out in the street or inside the arcade. */
    | { type: 'where'; where: Where }
    /** The jukebox moved to track `n` (1 to 7). */
    | { type: 'track'; n: number };

/** How many tracks the jukebox has. */
export const TRACK_COUNT = 7;
export type Track = `${number}`;

/** Inside the arcade: the jukebox's track, as asked for; it starts on the first. */
const createJukebox = () => {
    const tracks = Array.from({ length: TRACK_COUNT }, (_, i): Track => `${i + 1}`);
    return new StateMachine<Track, AtmosphereEvent>({
        id: 'jukebox',
        initial: '1',
        states: Object.fromEntries(
            tracks.map((track): [Track, StateDef<Track, AtmosphereEvent>] => [
                track,
                {
                    to: tracks.filter((other) => other !== track),
                    on: {
                        track: (e) => {
                            if (e.type !== 'track' || e.n < 1 || e.n > TRACK_COUNT) return;
                            const to: Track = `${e.n}`;
                            return to === track ? undefined : to;
                        }
                    }
                }
            ])
        ) as Record<Track, StateDef<Track, AtmosphereEvent>>
    });
};

export const WHERE = ['street', 'arcade'] as const;
export type Where = (typeof WHERE)[number];

/** Which of the calm places a beat of the opening is in. */
export const whereOf = (beat: BeatId | undefined): Where => (beat === 'arcade' ? 'arcade' : 'street');

/** What each beat of the opening makes of the world: free and calm, then noticed, then hunted. */
const OF_BEAT: Partial<Record<BeatId, Atmosphere>> = {
    ride: 'calm',
    platform: 'calm',
    roam: 'calm',
    arcade: 'calm',
    leave: 'calm',
    stare: 'calm',
    stir: 'uneasy',
    notice: 'turning',
    // the way into the safehouse, and the briefing there
    through: 'sheltered',
    safe: 'sheltered',
    crew: 'sheltered',
    signal: 'sheltered',
    round: 'sheltered',
    drone: 'sheltered',
    phrase: 'sheltered',
    ghost: 'sheltered',
    rules: 'sheltered',
    // it finds the safehouse, and from then on there is nowhere to be
    valgrind: 'hunted',
    flee1: 'hunted',
    flee2: 'hunted',
    flee3: 'hunted',
    arrived: 'hunted'
};
/** Any other beat is the chase; the opening over (or skipped), hunted. */
export const atmosphereOf = (beat: BeatId | undefined): Atmosphere => (beat ? (OF_BEAT[beat] ?? 'angry') : 'hunted');

/** How the world looks in each: being built for the dive and while free it is calm. */
export const WORLD_MOOD: Record<Atmosphere, Mood> = {
    hacking: 'calm',
    diving: 'calm',
    calm: 'calm',
    uneasy: 'calm',
    turning: 'turning',
    angry: 'angry',
    sheltered: 'angry',
    hunted: 'angry'
};

/** While calm: out in the street, or inside the arcade, and back. */
const createWhere = (jukebox: StateMachine<Track, AtmosphereEvent>) =>
    new StateMachine<Where, AtmosphereEvent>({
        id: 'where',
        initial: 'street',
        states: {
            street: {
                to: ['arcade'],
                on: {
                    where: (e) => (e.type === 'where' && e.where === 'arcade' ? 'arcade' : undefined)
                }
            },
            arcade: {
                to: ['street'],
                child: jukebox,
                on: {
                    where: (e) => (e.type === 'where' && e.where === 'street' ? 'street' : undefined)
                }
            }
        }
    });

const forward = (from: Atmosphere) => (to: Atmosphere) => (MOODS.indexOf(to) > MOODS.indexOf(from) ? to : undefined);
const later = (from: Atmosphere) => MOODS.filter((m) => MOODS.indexOf(m) > MOODS.indexOf(from));
const state = (name: Atmosphere, extra: StateDef<Atmosphere, AtmosphereEvent>['on'] = {}) => ({
    to: [...later(name), 'hacking'] as Atmosphere[],
    on: {
        hack: () => (name === 'hacking' ? undefined : 'hacking'),
        beat: ({ beat }: { beat: BeatId | undefined }) => {
            // the opening ending says nothing while it never began: a fresh dive is still on its way
            if (!beat && (name === 'hacking' || name === 'diving')) return;
            return forward(name)(atmosphereOf(beat));
        },
        ...extra
    }
});

export type AtmosphereMachineProps = {
    jukebox?: StateMachine<Track, AtmosphereEvent>;
    where?: ReturnType<typeof createWhere>;
};

/**
 * The visit's mood as a machine, with where the visitor is while it is calm (the child of `calm`)
 * and the jukebox's track.
 */
/** The visit's mood: one per visit scope (`app/services.ts`). */
export const ATMOSPHERE = token<AtmosphereMachine>('atmosphere');

export class AtmosphereMachine extends StateMachine<Atmosphere, AtmosphereEvent> {
    readonly jukebox: StateMachine<Track, AtmosphereEvent>;
    readonly where: ReturnType<typeof createWhere>;

    constructor(props: AtmosphereMachineProps = {}) {
        const { jukebox = createJukebox(), where = createWhere(jukebox) } = props;
        super({
            id: 'atmosphere',
            initial: 'hacking',
            states: {
                hacking: state('hacking', {
                    dive: () => 'diving',
                    // in the world without having dived: the world as it is, hunted
                    entered: () => 'hunted'
                }),
                diving: state('diving'),
                calm: { ...state('calm'), child: where },
                uneasy: state('uneasy'),
                turning: state('turning'),
                angry: state('angry'),
                sheltered: state('sheltered'),
                hunted: state('hunted')
            }
        });
        this.jukebox = jukebox;
        this.where = where;
    }

    /** The jukebox's track while in the arcade, else nothing. */
    track = () => (this.is('calm') && this.where.is('arcade') ? Number(this.jukebox.state) : undefined);
}
