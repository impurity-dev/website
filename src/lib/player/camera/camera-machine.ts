import { State, StateMachine, type Part } from '#lib/core/machine/state-machine';
import type { StanceInput } from '#lib/player/feet';

export type CameraMode = 'resting' | 'jumping' | 'cinematic';
export type CameraInput = StanceInput;

/** What the camera's modes do to the world host. */
export type CameraHooks = {
    /** Back from a flight or the arrival: stand where the visitor is meant to. */
    stand(): void;
    /** Let go of a flight or of the cinematic: told which, for whatever held the camera. */
    left(mode: 'jumping' | 'cinematic'): void;
};

type CameraProps = { hooks: CameraHooks };

type CameraRestingStateProps = CameraProps & { stance: Part };

/** The camera rests: the visitor's stance runs inside it. */
class CameraRestingState extends State<CameraMode, CameraInput> {
    readonly to = ['jumping', 'cinematic'] as const;
    override readonly child: Part;

    constructor(private readonly props: CameraRestingStateProps) {
        super();
        this.child = props.stance;
    }

    override enter() {
        this.props.hooks.stand();
    }
}

type CameraJumpingStateProps = CameraProps;

class CameraJumpingState extends State<CameraMode, CameraInput> {
    readonly to = ['resting', 'cinematic'] as const;

    constructor(private readonly props: CameraJumpingStateProps) {
        super();
    }

    override exit() {
        this.props.hooks.left('jumping');
    }
}

type CameraCinematicStateProps = CameraProps;

class CameraCinematicState extends State<CameraMode, CameraInput> {
    readonly to = ['resting'] as const;

    constructor(private readonly props: CameraCinematicStateProps) {
        super();
    }

    override exit() {
        this.props.hooks.left('cinematic');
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
