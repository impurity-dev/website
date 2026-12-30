/**
 * The stages of the world (`StageMachine`): waiting → opening ⇄ explore ⇄ blackout / cinematic. Each is a
 * class; the blackout is entered with what the visitor carries in (`params.held`), handed on by whoever
 * moves there. The game says what each stage does to the visit (`StageHooks`) and owns the machines that
 * run inside the stages (the story's steps, the fight's phases).
 */
import { moveTo, State, StateMachine, type Handlers, type Part } from '#lib/core/machine/state-machine';
import type { RewardId } from '#lib/kit/rewards';
import type { GameEvent } from './app-machine';
import type { Stage } from './stages';

/** What the blackout is entered with. */
type Carried = { held: readonly RewardId[] };

export type StageParams = { waiting: void; opening: void; explore: void; blackout: Carried; cinematic: void };

/** What a stage does to the visit, and what it asks of it. */
export type StageHooks = {
    /** Free play: nothing runs but the crew's tips and the Watcher. */
    passing(dt: number): void;
    /** The crew says what is in the way, once a visit. */
    welcome(): void;
    /** The Watcher is dismissed for the cinematic. */
    dismiss(): void;
    /** Whether the 3D world has come up. */
    worldUp(): boolean;
    /** Whether the story has begun, and whether it is still going. */
    storyStarted(): boolean;
    storyActive(): boolean;
    /** Whether the fight is still open. */
    fightOpen(): boolean;
};

/** What each stage may do with the shared events. */
type StageProps = { hooks: StageHooks };
type StageBase<K extends Stage, Next extends Stage = never> = State<Stage, GameEvent, StageParams, K, Next>;

const fight = ({ held }: Extract<GameEvent, { type: 'blackout' }>) => moveTo('blackout', { held });
const cinematic = () => 'cinematic' as const;

type WaitingStateProps = StageProps;

/** The world is up or coming: the shell already works. */
class WaitingState extends State<Stage, GameEvent, StageParams, 'waiting'> implements StageBase<'waiting'> {
    readonly to = ['opening', 'explore', 'blackout', 'cinematic'] as const;
    override on: Handlers<Stage, GameEvent>;

    constructor(private readonly props: WaitingStateProps) {
        super();
        const { hooks } = props;
        this.on = {
            tick: ({ dt }) => hooks.passing(dt),
            ready: () => (hooks.storyStarted() && !hooks.storyActive() ? 'explore' : 'opening'),
            blackout: fight,
            cinematic
        };
    }

    // the world may have come up while the identity scan still had the screen
    override enter() {
        if (this.props.hooks.worldUp()) this.host.send({ type: 'ready' });
    }
}

type OpeningStateProps = StageProps & { child: Part };

/** The opening: nothing else is allowed to start; `skip` is the way out. */
class OpeningState extends State<Stage, GameEvent, StageParams, 'opening'> {
    readonly to = ['explore'] as const;
    override on: Handlers<Stage, GameEvent>;

    override readonly child: Part;

    constructor(props: OpeningStateProps) {
        super();
        this.child = props.child;
        this.on = { storyOver: () => (props.hooks.storyActive() ? undefined : 'explore') };
    }
}

type ExploreStateProps = StageProps;

/** Free play. */
class ExploreState extends State<Stage, GameEvent, StageParams, 'explore'> {
    readonly to = ['opening', 'blackout', 'cinematic'] as const;
    override on: Handlers<Stage, GameEvent>;

    constructor(private readonly props: ExploreStateProps) {
        super();
        const { hooks } = props;
        this.on = {
            tick: ({ dt }) => hooks.passing(dt),
            ready: () => (hooks.storyStarted() ? undefined : 'opening'),
            blackout: fight,
            cinematic,
            depart: () => {}
        };
    }

    override enter() {
        this.props.hooks.welcome();
    }
}

type BlackoutStateProps = StageProps & { child: Part };

/** The end fight: its phases run inside, started with what was carried in. */
class BlackoutState extends State<Stage, GameEvent, StageParams, 'blackout'> {
    readonly to = ['explore', 'cinematic'] as const;
    override on: Handlers<Stage, GameEvent>;

    override readonly child: Part;

    constructor(props: BlackoutStateProps) {
        super();
        this.child = props.child;
        this.on = { cinematic, fightOver: () => (props.hooks.fightOpen() ? undefined : 'explore') };
    }

    override enter(_from: Stage | undefined, params: Carried) {
        this.host.send({ type: 'blackout', held: params?.held ?? [] });
    }
}

type CinematicStateProps = StageProps;

class CinematicState extends State<Stage, GameEvent, StageParams, 'cinematic'> {
    readonly to = ['explore', 'blackout'] as const;
    override on: Handlers<Stage, GameEvent>;

    constructor(private readonly props: CinematicStateProps) {
        super();
        this.on = { cinematicEnd: () => 'explore', blackout: fight, depart: () => 'explore' };
    }

    override enter() {
        this.props.hooks.dismiss();
    }
}

export type StageMachineProps = {
    hooks: StageHooks;
    /** The story's steps, run inside the opening. */
    steps: Part;
    /** The fight's phases, run inside the blackout. */
    phases: Part;
};

export class StageMachine extends StateMachine<Stage, GameEvent, StageParams> {
    constructor(props: StageMachineProps) {
        const { hooks, steps, phases } = props;
        super({
            id: 'stages',
            initial: 'waiting',
            states: {
                waiting: new WaitingState({ hooks }),
                opening: new OpeningState({ hooks, child: steps }),
                explore: new ExploreState({ hooks }),
                blackout: new BlackoutState({ hooks, child: phases }),
                cinematic: new CinematicState({ hooks })
            }
        });
    }
}
