import { StateMachine } from '#lib/core/machine/state-machine';
import { BeatState, IdleState, hand, pose, type BeatParams, type CinemaInput, type Playing } from './beat';

/**
 * The shot as the eyes live it (the deck's own phases are `visit/story/chase/shot.ts`): the shoulders
 * brace and the head dips in as it charges, hold it steady, kick back as it fires, stay on the dissolving body, then
 * the recoil and the settling. The beats share the shot's time in the shot's own proportions. The arms keep their own acts.
 */
/** The share of the shot the bracing takes (the charge): the whole is the charge's seconds over this. */
export const BRACE = 0.3;

export type AimBeat = 'idle' | 'brace' | 'hold' | 'kick' | 'stay' | 'recoil' | 'settle';

type AimMachineProps = { playing: Playing };

export class AimMachine extends StateMachine<AimBeat, CinemaInput, BeatParams<AimBeat>> {
    constructor(props: AimMachineProps) {
        const beat = (next: AimBeat, share: number, reached: ReturnType<typeof pose>) =>
            new BeatState<AimBeat>({ playing: props.playing, share, pose: reached, next, idle: 'idle' });
        super({
            id: 'aim',
            initial: 'idle',
            states: {
                idle: new IdleState<AimBeat>({ playing: props.playing, first: 'brace' }),
                brace: beat('hold', BRACE, pose(-0.35, 1.5, 0.03, hand(), hand(), -0.03)),
                hold: beat('kick', 0.13, pose(-0.45, 2, 0.035, hand(), hand(), -0.04)),
                kick: beat('stay', 0.06, pose(0.1, 5, -0.04, hand(), hand(), 0.02)),
                stay: beat('recoil', 0.28, pose(-0.1, 2.5, -0.01)),
                recoil: beat('settle', 0.08, pose(0, -0.8, 0)),
                settle: beat('idle', 0.15, pose(0, 0, 0))
            }
        });
    }
}
