/**
 * The crew's one-time tips, once the opening is over: a machine that is quiet, or showing one
 * for a few seconds. It says each tip once and never while the opening plays.
 */
import { StateMachine } from '#lib/core/state-machine';
import { MAX_STEP } from '#lib/core/time';
import { TIPS, type TipId } from './script';
import type { StorySnapshot } from './story';

/** Seconds a tip stays up. */
const TIP_SECONDS = 12;

type TipInput = { type: 'tick'; dt: number } | { type: 'notify'; id: TipId } | { type: 'dismiss' };

export type TipsProps = {
    snapshot: () => StorySnapshot;
    set: (patch: Partial<StorySnapshot>) => void;
};

export class Tips {
    private readonly machine: StateMachine<'quiet' | 'showing', TipInput>;
    private left = 0;
    private readonly told = new Set<TipId>();

    constructor(private readonly props: TipsProps) {
        this.machine = new StateMachine<'quiet' | 'showing', TipInput>({
            id: 'crew',
            initial: 'quiet',
            states: {
                quiet: { to: ['showing'], on: { notify: ({ id }) => this.mention(id) } },
                showing: {
                    to: ['quiet', 'showing'],
                    on: {
                        notify: ({ id }) => this.mention(id),
                        tick: ({ dt }) => {
                            if ((this.left -= Math.min(MAX_STEP, dt)) <= 0) return this.hush();
                        },
                        dismiss: () => this.hush()
                    }
                }
            }
        });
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
    private mention = (id: TipId): 'showing' | void => {
        if (!this.props.snapshot().finished || this.told.has(id)) return;
        this.told.add(id);
        this.left = TIP_SECONDS;
        this.props.set({ message: TIPS[id], serial: this.props.snapshot().serial + 1 });
        return 'showing';
    };

    private hush = (): 'quiet' => {
        this.left = 0;
        this.props.set({ message: undefined });
        return 'quiet';
    };
}
