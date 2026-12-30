/**
 * The crew's one-time tips, once the opening is over: a machine that is quiet, or showing one
 * for a few seconds. It says each tip once and never while the opening plays.
 */
import { State, StateMachine, type Handlers } from '#lib/core/machine/state-machine';
import { MAX_STEP } from '#lib/core/data/time';
import { TIPS, type TipId } from './story-script';
import type { StorySnapshot } from '#lib/visit/story/story';

/** Seconds a tip stays up. */
const TIP_SECONDS = 12;

type TipInput = { type: 'tick'; dt: number } | { type: 'notify'; id: TipId } | { type: 'dismiss' };

export type TipsProps = {
    /** The story, as far as it is read: its snapshot now. */
    story: { readonly current: StorySnapshot };
    set: (patch: Partial<StorySnapshot>) => void;
};

type TipLine = 'quiet' | 'showing';
type TipsBody = { tips: Tips };

type TipsQuietStateProps = TipsBody;

class TipsQuietState extends State<TipLine, TipInput> {
    readonly to = ['showing'] as const;
    override on: Handlers<TipLine, TipInput>;

    constructor(props: TipsQuietStateProps) {
        super();
        this.on = { notify: ({ id }) => props.tips.mention(id) };
    }
}

type TipsShowingStateProps = TipsBody;

class TipsShowingState extends State<TipLine, TipInput> {
    readonly to = ['quiet', 'showing'] as const;
    override on: Handlers<TipLine, TipInput>;

    constructor(props: TipsShowingStateProps) {
        super();
        const { tips } = props;
        this.on = {
            notify: ({ id }) => tips.mention(id),
            tick: ({ dt }) => {
                if ((tips.left -= Math.min(MAX_STEP, dt)) <= 0) return tips.hush();
            },
            dismiss: () => tips.hush()
        };
    }
}

type TipsMachineProps = TipsBody;

/** Whether the crew has a tip on show. */
class TipsMachine extends StateMachine<TipLine, TipInput> {
    constructor(props: TipsMachineProps) {
        super({ id: 'crew', initial: 'quiet', states: { quiet: new TipsQuietState(props), showing: new TipsShowingState(props) } });
    }
}

export class Tips {
    private readonly machine: TipsMachine;
    left = 0;
    private readonly told = new Set<TipId>();

    constructor(private readonly props: TipsProps) {
        this.machine = new TipsMachine({ tips: this });
        this.machine.start();
    }

    /** Time passes. */
    tick = (dt: number) => void this.machine.send({ type: 'tick', dt });

    /** Something happened that the crew may have a word about. */
    notify = (id: TipId) => void this.machine.send({ type: 'notify', id });

    dismiss = () => void this.machine.send({ type: 'dismiss' });

    /** The tip on show is put away at once, without a word (the opening begins or ends). */
    put = () => {
        this.left = 0;
        if (this.machine.is('showing')) this.machine.go('quiet');
    };

    /** A fresh visit: every tip may be said again. */
    forget = () => {
        this.told.clear();
        this.put();
    };

    /** The crew has something to say about `id`, if it has not said it. */
    mention = (id: TipId): 'showing' | void => {
        if (!this.props.story.current.finished || this.told.has(id)) return;
        this.told.add(id);
        this.left = TIP_SECONDS;
        this.props.set({ message: TIPS[id], serial: this.props.story.current.serial + 1 });
        return 'showing';
    };

    hush = (): 'quiet' => {
        this.left = 0;
        this.props.set({ message: undefined });
        return 'quiet';
    };
}
