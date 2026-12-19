import { State, StateMachine, type Part } from '#lib/core/state-machine';
import type { StanceInput } from './character-controller';

export type CameraMode = 'resting' | 'jumping' | 'cinematic';
export type CameraInput = StanceInput;

/** What the camera's modes do to the world host. */
type CameraHooks = {
    /** Back from a flight or the arrival: stand where the visitor is meant to. */
    stand(): void;
    /** Leaving a jump. */
    endWarp(): void;
    /** Leaving the cinematic. */
    clearIntro(): void;
};

type CameraProps = { hooks: CameraHooks };

/** The camera rests: the visitor's stance runs inside it. */
class CameraRestingState extends State<CameraMode, CameraInput> {
    readonly to = ['jumping', 'cinematic'] as const;
    override readonly child: Part;

    constructor(private readonly props: CameraProps & { stance: Part }) {
        super();
        this.child = props.stance;
    }

    override enter() {
        this.props.hooks.stand();
    }
}

class CameraJumpingState extends State<CameraMode, CameraInput> {
    readonly to = ['resting', 'cinematic'] as const;

    constructor(private readonly props: CameraProps) {
        super();
    }

    override exit() {
        this.props.hooks.endWarp();
    }
}

class CameraCinematicState extends State<CameraMode, CameraInput> {
    readonly to = ['resting'] as const;

    constructor(private readonly props: CameraProps) {
        super();
    }

    override exit() {
        this.props.hooks.clearIntro();
    }
}

export type CameraMachineProps = CameraProps & { stance: Part };

/** How the camera is held: resting, in a jump, or in the cinematic. */
export class CameraMachine extends StateMachine<CameraMode, CameraInput> {
    constructor(props: CameraMachineProps) {
        const { hooks, stance } = props;
        super({
            id: 'camera',
            initial: 'resting',
            states: { resting: new CameraRestingState({ hooks, stance }), jumping: new CameraJumpingState({ hooks }), cinematic: new CameraCinematicState({ hooks }) }
        });
    }
}
