/**
 * Your arms coming into view: built in as they appear, then the deck powered on. A machine
 * (`unseen`, `hidden`, `forming`, `booting`, `on`): the first build of a visit is the whole one,
 * each after a trip a quick one. Time arrives a frame at a time; what the shaders need comes out.
 */
import { StateMachine } from '#lib/core/state-machine';
import { BUILT } from '#lib/engine/effects/build';
import { FORM, formSeconds, powerAt, type FormPace } from './form';

export type Presence = 'unseen' | 'hidden' | 'forming' | 'booting' | 'on';
type Input = { type: 'show' } | { type: 'hide' } | { type: 'done' };

/** Whether the deck is dark (the arms not there yet, or being built), powering on, or on. */
export type DeckPower = 'off' | 'booting' | 'on';

/** What the shaders are told: seconds into the build (or `BUILT`), its front's length, the power. */
export type Forming = { formed: number; length: number; power: number; deck: DeckPower };

export class ArmsPresence {
    readonly machine: StateMachine<Presence, Input>;
    /** How the build now running is paced, and how long the stage has run. */
    private pace: FormPace = 'full';
    private since = 0;

    constructor() {
        const hide = () => 'hidden' as const;
        this.machine = new StateMachine<Presence, Input>({
            id: 'arms',
            initial: 'unseen',
            states: {
                unseen: { to: ['forming'], on: { show: () => 'forming' } },
                hidden: { to: ['forming'], on: { show: () => 'forming' } },
                forming: {
                    to: ['booting', 'hidden'],
                    enter: (from) => (this.pace = from === 'unseen' ? 'full' : 'quick'),
                    on: { done: () => 'booting', hide }
                },
                booting: { to: ['on', 'hidden'], on: { done: () => 'on', hide } },
                on: { to: ['hidden'], on: { hide } }
            }
        });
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
