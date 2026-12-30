import { StateMachine } from '#lib/core/machine/state-machine';
import { BeatState, IdleState, pose, type BeatParams, type CinemaInput, type Playing } from './beat';

/**
 * The look back at the mouth on the street behind you, as the eyes live it (the head's own turn is
 * `player/head`): you flinch round with the weight dropped and a lean away, hold on it eating the road
 * with a faint tremor of dread, then wrench back to the way ahead.
 */
export type LookBeat = 'idle' | 'flinch' | 'stare' | 'wrench' | 'settle';

type MouthGlanceMachineProps = { playing: Playing };

export class MouthGlanceMachine extends StateMachine<LookBeat, CinemaInput, BeatParams<LookBeat>> {
    constructor(props: MouthGlanceMachineProps) {
        const beat = (next: LookBeat, share: number, reached: ReturnType<typeof pose>) =>
            new BeatState<LookBeat>({ playing: props.playing, share, pose: reached, next, idle: 'idle' });
        super({
            id: 'look',
            initial: 'idle',
            states: {
                idle: new IdleState<LookBeat>({ playing: props.playing, first: 'flinch' }),
                flinch: beat('stare', 0.2, pose(-0.5, 1.5, 0.07)),
                stare: beat('wrench', 0.5, pose(-0.7, 3, 0.1)),
                wrench: beat('settle', 0.18, pose(-0.1, -0.5, -0.03)),
                settle: beat('idle', 0.12, pose(0, 0, 0))
            }
        });
    }
}
