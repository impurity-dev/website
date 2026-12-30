/**
 * What a face feels. One machine per face: `feel` moves it to another emotion, and `LOOKS` says
 * how each one is worn (brows, lids, mouth, eyes). Owners map their own moments to emotions
 * (the story's beats, the HUD's states); this unit knows none of them.
 */
import { writable } from 'svelte/store';
import { State, StateMachine, statesOf, type Handlers } from '#lib/core/machine/state-machine';

export const EMOTIONS = ['calm', 'curious', 'uneasy', 'alarmed', 'afraid', 'angry', 'determined', 'relieved', 'glitch'] as const;
export type Emotion = (typeof EMOTIONS)[number];

/** How an emotion is worn. Brows: tilt in degrees (+ is angry, - is worried), lift in units. */
export type Look = {
    tilt: number;
    lift: number;
    /** How open the eyes are, 0 shut to 1 wide. */
    lids: number;
    /** The mouth's corners, - is a frown, + is a smile. */
    smile: number;
    /** Pupil radius in drawing units. */
    pupil: number;
    /** How fast the eyes dart, in glances a second. */
    restless: number;
    /** A tremble, in units. */
    shake: number;
};

export const LOOKS: Record<Emotion, Look> = {
    calm: { tilt: 0, lift: 0, lids: 0.85, smile: 0.2, pupil: 2.8, restless: 0.15, shake: 0 },
    curious: { tilt: -4, lift: -3, lids: 1, smile: 0.1, pupil: 3.2, restless: 0.4, shake: 0 },
    uneasy: { tilt: -10, lift: -1, lids: 0.9, smile: -0.4, pupil: 3.6, restless: 0.7, shake: 0 },
    alarmed: { tilt: -14, lift: -4, lids: 1.15, smile: -0.2, pupil: 4.4, restless: 1.4, shake: 0 },
    afraid: { tilt: -18, lift: -5, lids: 1.25, smile: -0.7, pupil: 5.2, restless: 1.8, shake: 1 },
    angry: { tilt: 16, lift: 3, lids: 0.65, smile: -0.8, pupil: 2.4, restless: 0.3, shake: 0 },
    determined: { tilt: 9, lift: 1, lids: 0.75, smile: -0.1, pupil: 2.8, restless: 0.1, shake: 0 },
    relieved: { tilt: -6, lift: -2, lids: 0.6, smile: 0.8, pupil: 3, restless: 0.2, shake: 0 },
    glitch: { tilt: 0, lift: 0, lids: 1, smile: -0.3, pupil: 0, restless: 2.5, shake: 1 }
};

type Feel = { type: 'feel'; emotion: Emotion };

export type ExpressionProps = {
    initial?: Emotion;
};

type ExpressionEmotionStateProps = { emotion: Emotion };

/** Feeling one emotion: any other can follow. */
class ExpressionEmotionState extends State<Emotion, Feel> {
    readonly to = EMOTIONS;
    override on: Handlers<Emotion, Feel>;

    constructor(props: ExpressionEmotionStateProps) {
        super();
        this.on = { feel: (event) => (event.emotion === props.emotion ? undefined : event.emotion) };
    }
}

type ExpressionMachineProps = { initial: Emotion };

/** A face's emotion, as a machine. */
class ExpressionMachine extends StateMachine<Emotion, Feel> {
    constructor(props: ExpressionMachineProps) {
        super({ id: 'expression', initial: props.initial, states: statesOf(EMOTIONS, (emotion) => new ExpressionEmotionState({ emotion })) });
    }
}

/** A face's emotion: any emotion can follow any other. */
export class Expression {
    readonly machine: ExpressionMachine;
    private readonly store = writable<Emotion>('calm');
    readonly subscribe = this.store.subscribe;

    constructor(props: ExpressionProps = {}) {
        const { initial = 'calm' } = props;
        this.machine = new ExpressionMachine({ initial });
        this.machine.start();
        this.store.set(initial);
        this.machine.onChange(({ to }) => this.store.set(to));
    }

    get emotion(): Emotion {
        return this.machine.state;
    }

    feel = (emotion: Emotion) => void this.machine.send({ type: 'feel', emotion });
}
