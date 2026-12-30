/**
 * Your arms coming into view: built in as they appear, then the deck powered on. A machine
 * (`unseen`, `hidden`, `forming`, `booting`, `on`): the first build of a visit is the whole one,
 * each after a trip a quick one. Time arrives a frame at a time; what the shaders need comes out.
 */
import { State, StateMachine } from '#lib/core/machine/state-machine';
import { BUILT } from '#lib/engine/effects/build';
import { FORM, formSeconds, powerAt, type FormPace } from './form';

type Presence = 'unseen' | 'hidden' | 'forming' | 'booting' | 'on';
type Input = { type: 'show' } | { type: 'hide' } | { type: 'done' };

/** Whether the deck is dark (the arms not there yet, or being built), powering on, or on. */
export type DeckPower = 'off' | 'booting' | 'on';

/** What the shaders are told: seconds into the build (or `BUILT`), its front's length, the power. */
export type Forming = { formed: number; length: number; power: number; deck: DeckPower };

/** What the build's states tell the arms: how it is to be paced. */
type PresenceBody = { paced(pace: FormPace): void };

/** Not shown yet (`unseen`) or shown and put away again (`hidden`): the next show forms them. */
class ArmsRestState extends State<Presence, Input> {
    readonly to = ['forming'] as const;
    override on = { show: () => 'forming' as const };
}

type ArmsFormingStateProps = { body: PresenceBody };

class ArmsFormingState extends State<Presence, Input> {
    readonly to = ['booting', 'hidden'] as const;
    override on = { done: () => 'booting' as const, hide: () => 'hidden' as const };

    constructor(private readonly props: ArmsFormingStateProps) {
        super();
    }

    override enter(from: Presence | undefined) {
        this.props.body.paced(from === 'unseen' ? 'full' : 'quick');
    }
}

class ArmsBootingState extends State<Presence, Input> {
    readonly to = ['on', 'hidden'] as const;
    override on = { done: () => 'on' as const, hide: () => 'hidden' as const };
}

class ArmsOnState extends State<Presence, Input> {
    readonly to = ['hidden'] as const;
    override on = { hide: () => 'hidden' as const };
}

type ArmsMachineProps = { body: PresenceBody };

/** How the arms come to be: unseen, forming, booting, on, or put away. */
class ArmsMachine extends StateMachine<Presence, Input> {
    constructor(props: ArmsMachineProps) {
        super({
            id: 'arms',
            initial: 'unseen',
            states: {
                unseen: new ArmsRestState(),
                hidden: new ArmsRestState(),
                forming: new ArmsFormingState({ body: props.body }),
                booting: new ArmsBootingState(),
                on: new ArmsOnState()
            }
        });
    }
}

export class ArmsPresence {
    readonly machine: ArmsMachine;
    /** How the build now running is paced, and how long the stage has run. */
    private pace: FormPace = 'full';
    private since = 0;

    constructor() {
        this.machine = new ArmsMachine({ body: { paced: (pace) => (this.pace = pace) } });
        this.machine.onChange(() => (this.since = 0));
        this.machine.start();
    }

    get state() {
        return this.machine.state;
    }

    /** A new visit: the next time they are seen, the whole build again. */
    reset = () => {
        this.machine.stop();
        this.machine.start();
    };

    /** One frame: shown or not, with less motion (built and on at once) or not. */
    update = (dt: number, hidden: boolean, still: boolean): Forming => {
        this.machine.send({ type: hidden ? 'hide' : 'show' });
        this.since += dt;
        const { build, boot } = FORM[this.pace];
        if (this.machine.is('forming') && (still || this.since >= formSeconds(build))) this.machine.send({ type: 'done' });
        if (this.machine.is('booting') && (still || this.since >= boot)) this.machine.send({ type: 'done' });
        switch (this.machine.state) {
            case 'forming':
                return { formed: this.since, length: build, power: 0, deck: 'off' };
            case 'booting':
                return {
                    formed: formSeconds(build) + this.since,
                    length: build,
                    power: powerAt(this.since, boot),
                    deck: 'booting'
                };
            case 'on':
                return { formed: BUILT, length: build, power: 2, deck: 'on' };
            default:
                return { formed: 0, length: build, power: 0, deck: 'off' };
        }
    };
}
