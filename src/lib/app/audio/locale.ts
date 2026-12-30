/**
 * Where the visitor is, for the ear: which locale's bed is going under everything else
 * (`visit/street/street-sounds.ts`), as one machine, `quiet` while the arcade has its own mix or
 * nothing is playing. It is told where you stand and the mood of the visit (both already on the
 * event bus) and never calls the sound itself: whoever listens to `onChange` plays the room.
 */
import { State, StateMachine, statesOf } from '#lib/core/machine/state-machine';
import { LOCALES, localeOf, type Locale } from '#lib/visit/street';
import type { Atmosphere, Where } from './atmosphere';

export type LocaleState = Locale | 'quiet';
const LOCALE_STATES: readonly LocaleState[] = ['quiet', ...LOCALES];

export type LocaleEvent =
    /** Standing somewhere new (`opening.stood`). */
    | { type: 'stood'; place: string; station: string | number | undefined }
    /** Standing at a waypoint of the city, in this ward (`city.stood`). */
    | { type: 'ward'; ward: string }
    /** The mood of the visit moved on (`atmosphere.changed`). */
    | { type: 'mood'; mood: Atmosphere; where?: Where };

/** Where a mood alone puts you, if it does: the safehouse, the city, or nowhere in the street (the arcade). */
const OF_MOOD = (mood: Atmosphere, where?: Where): LocaleState | undefined => {
    if (mood === 'calm' && where === 'arcade') return 'quiet';
    // the break-in is on a screen: no place to hear
    if (mood === 'hacking' || mood === 'diving') return 'quiet';
    if (mood === 'sheltered') return 'safehouse';
    if (mood === 'hunted') return 'city';
    return undefined;
};

type LocalePlaceStateProps = { here: LocaleState };

/** Standing in one place of the ear's map: moves on when told of another. */
class LocalePlaceState extends State<LocaleState, LocaleEvent> {
    readonly to = LOCALE_STATES;

    constructor(private readonly props: LocalePlaceStateProps) {
        super();
    }

    override on = {
        stood: ({ place, station }: Extract<LocaleEvent, { type: 'stood' }>) => {
            if (place === 'arcade') return 'quiet';
            // the hunted city's own ground (the causeway's stations) stays the city's
            if (this.props.here === 'city' && typeof station !== 'string' && place !== 'safehouse') return;
            const to = localeOf(place, station);
            return to === this.props.here ? undefined : to;
        },
        // the city's ground, from the first waypoint of it: its own bed, whatever the mood was
        ward: () => (this.props.here === 'city' ? undefined : 'city'),
        mood: ({ mood, where }: Extract<LocaleEvent, { type: 'mood' }>) => {
            const to = OF_MOOD(mood, where) ?? (this.props.here === 'quiet' ? 'street' : undefined);
            return to === this.props.here ? undefined : to;
        }
    };
}

/** The locale machine (started by whoever plays the sound). */
export class LocaleMachine extends StateMachine<LocaleState, LocaleEvent> {
    constructor() {
        super({
            id: 'locale',
            initial: 'quiet',
            states: statesOf(LOCALE_STATES, (s) => new LocalePlaceState({ here: s }))
        });
    }
}
