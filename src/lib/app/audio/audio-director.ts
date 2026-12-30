/**
 * What the visit should sound like, as one machine: a state per sound situation (the mood of the
 * visit, with the arcade told from the street), each holding its arrangement in `ARRANGEMENT`.
 * Around it the `AudioDirector` keeps what the situation alone does not say (where you stand in the arcade,
 * how hard the chase drives, the hush in the air off the roof) and works out one `Config`. It never
 * calls the sound itself: whoever listens to `onConfig` applies it, and the engine lands a change
 * of arrangement on a bar line (`AudioEngine.setArrangement`).
 */
import { State, StateMachine, statesOf } from '#lib/core/machine/state-machine';
import { token } from '#lib/core/lifecycle/scope';
import type { Arrangement, Room } from '#lib/kit/audio';
import { ARCADE_SPOTS, arcadeRoom, RACING_TRACK, type ArcadeSpot } from '#lib/visit/arcade';
import { LEGS, streetRoom } from '#lib/visit/street';
import type { Atmosphere, Where } from './atmosphere';
import { LocaleMachine, type LocaleEvent } from './locale';

export const EAR_STATES = ['breakin', 'dive', 'street', 'arcade', 'uneasy', 'turning', 'chase', 'sheltered', 'city'] as const;
export type AudioDirectorState = (typeof EAR_STATES)[number];

/** The music of each situation. */
export const ARRANGEMENT: Record<AudioDirectorState, Arrangement> = {
    breakin: 'groove',
    dive: 'warp',
    street: 'calm',
    arcade: 'arcade',
    uneasy: 'falter',
    turning: 'falter',
    chase: 'chase',
    sheltered: 'eerie',
    city: 'horror'
};

/** The situation a mood is, and where you are while it is calm. */
export const situationOf = (mood: Atmosphere, where?: Where): AudioDirectorState => {
    if (mood === 'calm') return where === 'arcade' ? 'arcade' : 'street';
    return (
        {
            hacking: 'breakin',
            diving: 'dive',
            uneasy: 'uneasy',
            turning: 'turning',
            angry: 'chase',
            sheltered: 'sheltered',
            hunted: 'city'
        } as const
    )[mood];
};

type MoodEvent = Extract<LocaleEvent, { type: 'mood' }> & {
    /** The arcade's jukebox is on this track. */
    track?: number;
};

export type AudioDirectorEvent =
    | Exclude<LocaleEvent, { type: 'mood' }>
    | MoodEvent
    /** At a beat of the story (the chase builds leg by leg). */
    | { type: 'beat'; beat: string | undefined }
    /** In the air off the roof (or landed). */
    | { type: 'hush'; hush: boolean };

export type Config = {
    arrangement: Arrangement;
    /** The jukebox's track, in the arcade. */
    track: number | undefined;
    room: Room | undefined;
    /** How hard the chase drives, 0 to 1, once it has begun. */
    drive: number | undefined;
    hush: boolean;
};

/** How hard the chase drives in the beat named, 0 (its first leg) to 1 (its last). */
export const driveOf = (beat: string | undefined): number | undefined => {
    const leg = LEGS.findIndex((l) => l.id === beat);
    return leg < 0 ? undefined : leg / (LEGS.length - 1);
};

type EarSituationStateProps = { here: AudioDirectorState };

/** Hearing one situation: moves on when the mood puts the visit in another. */
class EarSituationState extends State<AudioDirectorState, MoodEvent> {
    readonly to = EAR_STATES;

    constructor(private readonly props: EarSituationStateProps) {
        super();
    }

    override on = {
        mood: ({ mood, where }: MoodEvent) => {
            const to = situationOf(mood, where);
            return to === this.props.here ? undefined : to;
        }
    };
}

/** What the visit sounds like, as a machine (`ear`). */
class EarMachine extends StateMachine<AudioDirectorState, MoodEvent> {
    constructor() {
        super({
            id: 'ear',
            initial: 'breakin',
            states: statesOf(EAR_STATES, (s) => new EarSituationState({ here: s }))
        });
    }
}

const isSpot = (station: unknown): station is ArcadeSpot => (ARCADE_SPOTS as readonly unknown[]).includes(station);

/** What the visit sounds like: one per visit scope (`app/game/services.ts`). */
export const AUDIO_DIRECTOR = token<AudioDirector>('audio-director');

export class AudioDirector {
    readonly machine = new EarMachine();
    private readonly locale = new LocaleMachine();
    private readonly listeners = new Set<(config: Config, before: Config | undefined) => void>();
    private last: Config | undefined;
    private spot: ArcadeSpot | undefined;
    private track: number | undefined;
    private drive: number | undefined;
    private hush = false;

    /** Starts at a mood (the visit's, as the sound begins to listen). */
    start = (mood: Atmosphere = 'hacking', where?: Where) => {
        this.machine.startAt(situationOf(mood, where));
        this.locale.start();
        this.locale.send({ type: 'mood', mood, where });
        this.last = undefined;
        this.settle();
    };

    stop = () => {
        this.locale.stop();
        this.machine.stop();
        this.last = undefined;
        this.spot = this.track = this.drive = undefined;
        this.hush = false;
    };

    get state() {
        return this.machine.state;
    }

    /** What it sounds like now. */
    get config(): Config {
        const inside = this.machine.is('arcade');
        return {
            arrangement: ARRANGEMENT[this.machine.state],
            track: inside ? (this.spot === 'gokarts' ? RACING_TRACK : this.track) : undefined,
            room: inside ? arcadeRoom(this.spot ?? 'door') : this.locale.state === 'quiet' ? undefined : streetRoom(this.locale.state),
            drive: this.drive,
            hush: this.hush
        };
    }

    /** Told whenever the configuration changes, with the one before it (if any). */
    onConfig = (listener: (config: Config, before: Config | undefined) => void) => {
        this.listeners.add(listener);
        return () => void this.listeners.delete(listener);
    };

    send = (event: AudioDirectorEvent) => {
        switch (event.type) {
            case 'mood':
                this.track = event.track;
                this.machine.send(event);
                // leaving the arcade forgets where you stood in it
                if (!this.machine.is('arcade')) this.spot = undefined;
                this.locale.send(event);
                break;
            case 'stood':
                this.locale.send(event);
                if (event.place === 'arcade' && isSpot(event.station)) this.spot = event.station;
                break;
            case 'ward':
                this.locale.send(event);
                break;
            case 'beat': {
                const drive = driveOf(event.beat);
                if (drive !== undefined) this.drive = drive;
                break;
            }
            case 'hush':
                this.hush = event.hush;
                break;
        }
        this.settle();
    };

    private settle = () => {
        if (!this.machine.running) return;
        const config = this.config;
        const before = this.last;
        if (before && JSON.stringify(before) === JSON.stringify(config)) return;
        this.last = config;
        for (const listener of this.listeners) listener(config, before);
    };
}
