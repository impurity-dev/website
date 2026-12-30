import { StateMachine } from '#lib/core/machine/state-machine';
import { BeatState, hand, IdleState, pose, type BeatParams, type CinemaInput, type Playing } from './beat';

/**
 * Both hands, mirrored (owner, 2026-12-28: "the jump and slide STILL move sideways, it should look like Mirror's Edge"): what the left does
 * the right does the other way, so a move is only ever forward, up and down, never to one side. `shift` and `turn` are the right hand's.
 */
const both = (shift: [number, number, number], turn: [number, number], flex = 0, face = 0) =>
    [hand([-shift[0], shift[1], shift[2]], [-turn[0], turn[1]], flex, face), hand(shift, turn, flex, face)] as const;

/** Down on the wet: a stride, the weight drops, the shoulder leads, a leg out ahead and the hands low, then a push off and up. */
export type SlideBeat = 'idle' | 'plant' | 'drop' | 'skid' | 'rise' | 'settle';

type SlideMachineProps = { playing: Playing };

export class SlideMachine extends StateMachine<SlideBeat, CinemaInput, BeatParams<SlideBeat>> {
    constructor(props: SlideMachineProps) {
        const beat = (next: SlideBeat, share: number, reached: ReturnType<typeof pose>) =>
            new BeatState<SlideBeat>({ playing: props.playing, share, pose: reached, next, idle: 'idle' });
        super({
            id: 'slide',
            initial: 'idle',
            states: {
                idle: new IdleState<SlideBeat>({ playing: props.playing, first: 'plant' }),
                plant: beat('drop', 0.14, pose(0.3, 1, 0, ...both([0.08, -0.08, 0.02], [0.1, -0.2]))),
                drop: beat('skid', 0.2, pose(-3, 5, 0, ...both([0.1, -0.14, -0.1], [0.3, -0.4]), 0.02)),
                skid: beat('rise', 0.36, pose(-4.4, 7, 0, ...both([0.14, -0.2, -0.12], [0.35, -0.6]), 0.04)),
                rise: beat('settle', 0.2, pose(-1.2, 3, 0, ...both([0.08, -0.08, 0.02], [0.15, -0.2]), 0.02)),
                settle: beat('idle', 0.1, pose(0, 0, 0))
            }
        });
    }
}

/** Over it: a crouch, a drive of both arms, the top of the hop looking down at what passes under, the right hand on it, the knees take the landing. */
export type VaultBeat = 'idle' | 'crouch' | 'launch' | 'apex' | 'land' | 'settle';

type VaultMachineProps = { playing: Playing };

export class VaultMachine extends StateMachine<VaultBeat, CinemaInput, BeatParams<VaultBeat>> {
    constructor(props: VaultMachineProps) {
        const beat = (next: VaultBeat, share: number, reached: ReturnType<typeof pose>) =>
            new BeatState<VaultBeat>({ playing: props.playing, share, pose: reached, next, idle: 'idle' });
        super({
            id: 'vault',
            initial: 'idle',
            states: {
                idle: new IdleState<VaultBeat>({ playing: props.playing, first: 'crouch' }),
                // Mirror's Edge (owner, 2026-12-28: "the jump needs to look more like parkour"): a hard plant with the arms driven back, a spring that
                // throws both arms forward and up, the top of it reaching out over the thing and looking down it, and a landing that bites: the
                // eyes drop with the knees, the hands slap down in front, then the run takes up again with the shoulders still
                crouch: beat('launch', 0.18, pose(-1.2, 1, 0, ...both([0.1, -0.24, -0.14], [0.2, -0.5]))),
                launch: beat('apex', 0.14, pose(2.4, 4, 0, ...both([0.12, 0.3, 0.22], [0.4, 0.7]), 0.04)),
                apex: beat('land', 0.28, pose(3, -14, 0, ...both([0.1, 0.12, 0.3], [0.4, 0.2]), 0.05)),
                land: beat('settle', 0.26, pose(-1.4, -4, 0, ...both([0.1, -0.2, 0.16], [0.5, -0.7], 0.5))),
                settle: beat('idle', 0.14, pose(0, 0, 0))
            }
        });
    }
}

/** Low out of its way: a flinch away, folded with both arms over the head as it passes, then up. */
export type DuckBeat = 'idle' | 'flinch' | 'fold' | 'pass' | 'rise' | 'settle';

type DuckMachineProps = { playing: Playing };

export class DuckMachine extends StateMachine<DuckBeat, CinemaInput, BeatParams<DuckBeat>> {
    constructor(props: DuckMachineProps) {
        const beat = (next: DuckBeat, share: number, reached: ReturnType<typeof pose>) =>
            new BeatState<DuckBeat>({ playing: props.playing, share, pose: reached, next, idle: 'idle' });
        const guard = [hand([-0.06, 0.24, 0.04], [0.3, 0.8], 0, 0.6), hand([0.06, 0.24, 0.04], [-0.3, 0.8], 0, 0.6)] as const;
        super({
            id: 'duck',
            initial: 'idle',
            states: {
                idle: new IdleState<DuckBeat>({ playing: props.playing, first: 'flinch' }),
                flinch: beat('fold', 0.2, pose(-1.2, -3, 0, hand([-0.08, 0.18, 0.06], [0.2, 0.5], 0, 0.4), hand([0.08, 0.18, 0.06], [-0.2, 0.5], 0, 0.4))),
                fold: beat('pass', 0.25, pose(-3.4, 4, 0, ...guard)),
                pass: beat('rise', 0.25, pose(-3.6, 6, 0, ...guard)),
                rise: beat('settle', 0.18, pose(-0.8, 1, 0, hand([-0.04, 0.08, 0.04], [0.1, 0.3]), hand([0.04, 0.08, 0.04], [-0.1, 0.3]))),
                settle: beat('idle', 0.12, pose(0, 0, 0))
            }
        });
    }
}
