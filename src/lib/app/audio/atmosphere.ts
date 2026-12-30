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
import { State, StateMachine, statesOf, type Handlers } from '#lib/core/machine/state-machine';
import { token } from '#lib/core/lifecycle/scope';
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
const TRACK_COUNT = 7;
export type Track = `${number}`;

const TRACKS = Array.from({ length: TRACK_COUNT }, (_, i): Track => `${i + 1}`);

type JukeboxTrackStateProps = { track: Track };

/** On one track of the jukebox: moves when asked for another (1 to 7). */
class JukeboxTrackState extends State<Track, AtmosphereEvent> {
    readonly to: readonly Track[];

    constructor(private readonly props: JukeboxTrackStateProps) {
        super();
        this.to = TRACKS.filter((other) => other !== props.track);
    }

    override on = {
        track: (e: Extract<AtmosphereEvent, { type: 'track' }>) => {
            if (e.n < 1 || e.n > TRACK_COUNT) return;
            const to: Track = `${e.n}`;
            return to === this.props.track ? undefined : to;
        }
    };
}

/** Inside the arcade: the jukebox's track, as asked for; it starts on the first. */
export class JukeboxMachine extends StateMachine<Track, AtmosphereEvent> {
    constructor() {
        super({ id: 'jukebox', initial: '1', states: statesOf(TRACKS, (track) => new JukeboxTrackState({ track })) });
    }
}

export type Where = 'street' | 'arcade';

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

/** Out in the street while calm: moves into the arcade when the visitor goes in. */
class WhereStreetState extends State<Where, AtmosphereEvent> {
    readonly to = ['arcade'] as const;
    override on = { where: (e: Extract<AtmosphereEvent, { type: 'where' }>) => (e.where === 'arcade' ? ('arcade' as const) : undefined) };
}

type WhereArcadeStateProps = { child: JukeboxMachine };

/** Inside the arcade while calm: the jukebox plays in it. */
class WhereArcadeState extends State<Where, AtmosphereEvent> {
    readonly to = ['street'] as const;
    override on = { where: (e: Extract<AtmosphereEvent, { type: 'where' }>) => (e.where === 'street' ? ('street' as const) : undefined) };

    override readonly child: JukeboxMachine;

    constructor(props: WhereArcadeStateProps) {
        super();
        this.child = props.child;
    }
}

type WhereMachineProps = { jukebox: JukeboxMachine };

/** While calm: out in the street, or inside the arcade, and back. */
export class WhereMachine extends StateMachine<Where, AtmosphereEvent> {
    constructor(props: WhereMachineProps) {
        super({ id: 'where', initial: 'street', states: { street: new WhereStreetState(), arcade: new WhereArcadeState({ child: props.jukebox }) } });
    }
}

const forward = (from: Atmosphere) => (to: Atmosphere) => (MOODS.indexOf(to) > MOODS.indexOf(from) ? to : undefined);
const later = (from: Atmosphere) => MOODS.filter((m) => MOODS.indexOf(m) > MOODS.indexOf(from));

type AtmosphereMoodProps = {
    name: Atmosphere;
    /** What this mood answers beyond the common ones. */
    extra?: Handlers<Atmosphere, AtmosphereEvent>;
    /** What runs while in it. */
    child?: WhereMachine;
};

type AtmosphereMoodStateProps = AtmosphereMoodProps;

/** One mood of the visit: it only goes forward (or starts again with a new `hack`). */
class AtmosphereMoodState extends State<Atmosphere, AtmosphereEvent> {
    readonly to: readonly Atmosphere[];
    override readonly child: WhereMachine | undefined;
    override on: Handlers<Atmosphere, AtmosphereEvent>;

    constructor(props: AtmosphereMoodStateProps) {
        super();
        const { name, extra = {}, child } = props;
        this.child = child;
        this.to = [...later(name), 'hacking'];
        this.on = {
            hack: () => (name === 'hacking' ? undefined : 'hacking'),
            beat: ({ beat }) => {
                // the opening ending says nothing while it never began: a fresh dive is still on its way
                if (!beat && (name === 'hacking' || name === 'diving')) return;
                return forward(name)(atmosphereOf(beat));
            },
            ...extra
        };
    }
}

export type AtmosphereMachineProps = {
    jukebox?: JukeboxMachine;
    where?: WhereMachine;
};

/**
 * The visit's mood as a machine, with where the visitor is while it is calm (the child of `calm`)
 * and the jukebox's track.
 */
/** The visit's mood: one per visit scope (`app/game/services.ts`). */
export const ATMOSPHERE = token<AtmosphereMachine>('atmosphere');

export class AtmosphereMachine extends StateMachine<Atmosphere, AtmosphereEvent> {
    readonly jukebox: JukeboxMachine;
    readonly where: WhereMachine;

    constructor(props: AtmosphereMachineProps = {}) {
        const { jukebox = new JukeboxMachine(), where = new WhereMachine({ jukebox }) } = props;
        super({
            id: 'atmosphere',
            initial: 'hacking',
            states: {
                hacking: new AtmosphereMoodState({
                    name: 'hacking',
                    extra: {
                        dive: () => 'diving',
                        // in the world without having dived: the world as it is, hunted
                        entered: () => 'hunted'
                    }
                }),
                diving: new AtmosphereMoodState({ name: 'diving' }),
                calm: new AtmosphereMoodState({ name: 'calm', child: where }),
                uneasy: new AtmosphereMoodState({ name: 'uneasy' }),
                turning: new AtmosphereMoodState({ name: 'turning' }),
                angry: new AtmosphereMoodState({ name: 'angry' }),
                sheltered: new AtmosphereMoodState({ name: 'sheltered' }),
                hunted: new AtmosphereMoodState({ name: 'hunted' })
            }
        });
        this.jukebox = jukebox;
        this.where = where;
    }

    /** The jukebox's track while in the arcade, else nothing. */
    track = () => (this.is('calm') && this.where.is('arcade') ? Number(this.jukebox.state) : undefined);
}
