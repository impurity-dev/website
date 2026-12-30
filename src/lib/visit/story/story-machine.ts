import { State, StateMachine, type Handlers, type Part } from '#lib/core/machine/state-machine';
import { MAX_STEP } from '#lib/core/data/time';
import { BEATS, HURRIED, TUTORIAL } from '#lib/visit/story/script/story-script';
import type { Beat, BeatId } from '#lib/visit/story/script/story-script';
import type { Story } from './story';
import type { Step, StoryInput } from './story-types';

type StoryBody = { story: Story };

type StoryOverStateProps = StoryBody;

/** The end: the opening is over. */
class StoryOverState extends State<Step, StoryInput> {
    readonly to = [] as const;

    constructor(private readonly props: StoryOverStateProps) {
        super();
    }

    override enter(from: Step | undefined) {
        this.props.story.finished(from);
    }
}

type StoryBeatStateProps = StoryBody & { beat: Beat; index: number; inside: Partial<Record<BeatId, Part>> };

/** One beat of the opening: it runs its time, and goes on (or is skipped past). */
class StoryBeatState extends State<Step, StoryInput> {
    readonly to: readonly Step[];
    override readonly child: Part | undefined;
    override on: Handlers<Step, StoryInput>;

    constructor(private readonly props: StoryBeatStateProps) {
        super();
        const { story, beat, index, inside } = props;
        const next = (BEATS[index + 1]?.id ?? 'over') as Step;
        // skipping the tutorial runs the turn quickly; skipping the turn goes to the rescue
        const ahead: Step[] = [
            next,
            ...(TUTORIAL.includes(beat.id) ? (['stir'] as const) : []),
            ...(beat.skips ? [beat.skips] : []),
            ...(beat.turn ? (['through'] as const) : []),
            'over'
        ];
        this.to = [...new Set(ahead)];
        // what each beat holds inside it: a place to explore
        this.child = inside[beat.id];
        this.on = {
            tick: ({ dt }) => {
                story.elapsed += Math.min(MAX_STEP, dt);
                // on the world's clock, which may be slowed
                const step = Math.min(MAX_STEP, dt);
                if (story.husks.step(step * story.rate, step)) story.tell();
                if (beat.announces) story.announce(beat);
                const due = beat.counter?.[story.countered];
                if (due && story.elapsed >= due.at) story.counter(due);
                if (beat.ways) return story.chase.tick(beat, next, Math.min(MAX_STEP, dt));
                if (beat.quick?.length) story.chase.quickTick();
                const after = beat.after && beat.after * (story.hurried && beat.turn ? HURRIED : 1);
                // skipped out of the tutorial: the turn, quickly, then off the edge
                if (after && story.elapsed >= after) return story.hurried && beat.id === 'seen' ? 'through' : next;
            },
            next: () => next,
            skip: () => story.skipping(),
            input: ({ line }) => story.hear(beat, next, line)
        };
    }

    override enter() {
        this.props.story.arrive(this.props.beat);
    }
}

type StoryMachineProps = StoryBody & { inside: Partial<Record<BeatId, Part>> };

/** The opening: a state per beat, then `over`. */
export class StoryMachine extends StateMachine<Step, StoryInput> {
    constructor(props: StoryMachineProps) {
        const states = { over: new StoryOverState(props) } as unknown as Record<Step, State<Step, StoryInput>>;
        BEATS.forEach((beat, index) => {
            states[beat.id] = new StoryBeatState({ ...props, beat, index });
        });
        super({ id: 'story', initial: BEATS[0].id, states });
    }
}
