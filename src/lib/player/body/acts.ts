/**
 * What your arms do about what is typed: the deck arm aims and fires on a `kill`, sweeps the pack
 * on a `pkill`; the right hand strikes, reaches, works a machine; both come up to guard or are
 * thrown back by a hit. Pure: a name and a time in, a movement of each arm out. The arms' acts
 * are a machine (`ArmActor`), as the head's gestures are (`engine/cameras/gesture.ts`).
 */
import { State, StateMachine, statesOf, type Handlers } from '#lib/core/machine/state-machine';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { clamp01, smooth } from '#lib/engine/math/ease';

export const ARM_ACTS = [
    'fire',
    'charge',
    'recoil',
    'recharge',
    'spray',
    'strike',
    'guard',
    'reel',
    'reach',
    'work',
    'hop',
    'vault',
    'leap',
    'drop',
    'slide',
    'climb',
    'swing',
    'wake'
] as const;
export type ArmActName = (typeof ARM_ACTS)[number];

/** Seconds each lasts, unless told otherwise (it is played faster or slower to fit). */
export const ARM_LASTS: Record<ArmActName, number> = {
    fire: 0.8,
    charge: 1.7,
    recoil: 0.7,
    recharge: 0.7,
    spray: 1.4,
    strike: 0.7,
    guard: 0.9,
    reel: 0.9,
    reach: 1.2,
    work: 1,
    hop: 0.9,
    vault: 0.7,
    leap: 0.9,
    drop: 1,
    slide: 0.9,
    climb: 1,
    swing: 1.6,
    wake: 2.6
};

/** The acts the arms do as the legs move (a vault, a leap...), not of anything typed. */
export const MOVING_ACTS = ['hop', 'vault', 'leap', 'drop', 'slide', 'climb', 'swing'] as const;

/** Where in a `fire` the shot leaves (a share of it), and in a `spray` each of its shots. */
/** (The street's kills take the same `windup` before the hit lands: `visit/street/kill.ts`.) */
export const SHOT_AT = 0.375;
export const SPRAY_SHOTS = [0.2, 0.36, 0.52, 0.68] as const;
/** A `recoil` is the shot leaving: it kicks as it begins. */
const RECOIL_SHOT = 1e-6;

/**
 * What an act does to one arm: moves its wrist (view units: right, up, ahead), turns its forearm
 * (across and up, added to the way it points), aims it at the target (0..1), turns its back to
 * the eyes (0..1) and bends the wrist further (radians, toward the palm).
 */
export type ArmMove = {
    shift: Vec3Tuple;
    turn: [number, number];
    aim: number;
    face: number;
    flex: number;
};

export type ActMove = { left: ArmMove; right: ArmMove };

const STILL_ARM: ArmMove = { shift: [0, 0, 0], turn: [0, 0], aim: 0, face: 0, flex: 0 };
const STILL: ActMove = { left: STILL_ARM, right: STILL_ARM };

/** What is left of a movement where less motion is asked for. */
export const REDUCED = 0.3;

/** Out and back, from 0 through 1 to 0. */
const bump = (u: number) => Math.sin(Math.PI * clamp01(u));
/** Up by `rise`, held, and down from `fall` (shares of the act). */
const held = (u: number, rise: number, fall: number) => Math.min(smooth(u / rise), 1 - smooth((u - fall) / (1 - fall)));
/** A sharp kick at `at`, gone in a moment. */
const kick = (u: number, at: number) => (u < at ? 0 : Math.exp(-(u - at) * 28));

const arm = (move: Partial<ArmMove>): ArmMove => ({ ...STILL_ARM, ...move });
const scaled = (m: ArmMove, k: number): ArmMove => ({
    shift: [m.shift[0] * k, m.shift[1] * k, m.shift[2] * k],
    turn: [m.turn[0] * k, m.turn[1] * k],
    aim: m.aim * k,
    face: m.face * k,
    flex: m.flex * k
});

/** The movement `t` seconds into an act. */
export const sample = (name: ArmActName, t: number, reduced = false): ActMove => {
    if (t < 0 || t >= ARM_LASTS[name]) return STILL;
    const u = t / ARM_LASTS[name];
    const move = raw(name, u);
    return reduced ? { left: scaled(move.left, REDUCED), right: scaled(move.right, REDUCED) } : move;
};

const raw = (name: ArmActName, u: number): ActMove => {
    switch (name) {
        // the deck arm snaps up and in, aimed, kicks back as it fires, and settles
        case 'fire': {
            const up = held(u, 0.13, 0.6);
            const back = kick(u, SHOT_AT);
            return {
                left: arm({
                    shift: [0.1 * up, 0.12 * up, 0.04 * up - 0.05 * back],
                    aim: up,
                    flex: -0.35 * up,
                    turn: [0, 0.25 * back]
                }),
                right: arm({ shift: [0.02 * up, -0.02 * up, 0] })
            };
        }
        // the shot gathering, a kamehameha: both hands pull back and in to the hip, cupped round the charge,
        // trembling harder as it powers up; then a pause at the full pull, still but for the shake
        case 'charge': {
            const pull = smooth(u / 0.72);
            const shake = Math.sin(u * 140) * 0.012 * pull * (u < 0.72 ? u / 0.72 : 1);
            return {
                left: arm({ shift: [-0.02 * pull + shake, 0.05 * pull - shake, -0.16 * pull], turn: [-0.35 * pull, 0.2 * pull], flex: 0.55 * pull }),
                right: arm({ shift: [-0.2 * pull - shake, 0.1 * pull + shake, -0.1 * pull], turn: [-0.5 * pull, 0.15 * pull], flex: 0.4 * pull })
            };
        }
        // the blast: both hands thrust forward at the target at once, kicked back by it, and brought down again
        case 'recoil': {
            // (every act starts at rest: it comes up out of it in the first moments, the charge having held the arms drawn back)
            const drawn = smooth(u / 0.05) * (1 - smooth((u - 0.05) / 0.12));
            const thrust = smooth((u - 0.04) / 0.1) * (1 - smooth((u - 0.2) / 0.75));
            const back = Math.exp(-(u - 0.14) * 7) * smooth((u - 0.14) / 0.03);
            return {
                left: arm({
                    shift: [0.1 * thrust - 0.02 * drawn, 0.12 * thrust + 0.05 * drawn, 0.16 * thrust - 0.16 * drawn - 0.07 * back],
                    aim: thrust,
                    flex: -0.35 * thrust + 0.55 * drawn,
                    turn: [0, 0.3 * back]
                }),
                right: arm({ shift: [0.02 * thrust - 0.2 * drawn, -0.02 * thrust + 0.1 * drawn, 0.06 * thrust - 0.1 * drawn] })
            };
        }
        // the deck coming back to ready: the arm dips and rises, the flex easing as the charge refills
        case 'recharge': {
            const dip = bump(u * 1.4);
            const rise = smooth(u);
            return {
                left: arm({ shift: [0, -0.04 * dip, 0.01 * dip], flex: 0.2 * dip * (1 - rise), aim: 0 }),
                right: arm({})
            };
        }
        // up and across the pack, a shot at each
        case 'spray': {
            const up = held(u, 0.14, 0.78);
            const back = Math.max(...SPRAY_SHOTS.map((at) => kick(u, at)));
            const sweep = Math.sin((u - 0.15) * Math.PI * 1.6) * 0.5 * up;
            return {
                left: arm({
                    shift: [0.12 * up, 0.12 * up, 0.04 * up - 0.04 * back],
                    aim: 0.6 * up,
                    turn: [sweep, 0.2 * back],
                    flex: -0.35 * up
                }),
                right: arm({ shift: [0.02 * up, -0.03 * up, 0] })
            };
        }
        // a punch: the right fist drawn back by the hip with the shoulder, driven straight out hard (it lands as it
        // is fully out), held a moment, and brought back; the left hand comes up to guard
        case 'strike': {
            const wind = smooth(u / 0.35) * (1 - smooth((u - 0.36) / 0.08));
            const drive = smooth((u - 0.35) / 0.12) * (1 - smooth((u - 0.62) / 0.33));
            return {
                right: arm({
                    shift: [0.07 * wind - 0.12 * drive, -0.05 * wind + 0.1 * drive, -0.15 * wind + 0.4 * drive],
                    turn: [0.3 * wind - 0.4 * drive, -0.1 * wind + 0.12 * drive],
                    flex: 0.4 * wind - 0.5 * drive
                }),
                left: arm({ shift: [0.06 * Math.max(wind, drive), 0.14 * Math.max(wind, drive), 0.02 * drive], turn: [0.5 * Math.max(wind, drive), 0.2 * Math.max(wind, drive)] })
            };
        }
        // both forearms up across the face, and down again
        case 'guard': {
            const up = held(u, 0.2, 0.7);
            const each = (way: number) =>
                arm({
                    shift: [-way * 0.14 * up, 0.24 * up, 0.04 * up],
                    turn: [-way * 1.1 * up, 0.3 * up],
                    face: up
                });
            return { left: each(-1), right: each(1) };
        }
        // thrown back and down, shaking, then gathered
        case 'reel': {
            const b = bump(u);
            const fade = (1 - u) ** 2;
            const shake = Math.sin(u * 34) * 0.02 * fade;
            const each = (way: number) =>
                arm({
                    shift: [way * 0.07 * b + shake, -0.1 * b + shake, -0.06 * b],
                    turn: [way * 0.3 * b, -0.35 * b]
                });
            return { left: each(-1), right: each(1) };
        }
        // the right hand out and down to it, closes, and back
        case 'reach': {
            const b = bump(u);
            return {
                right: arm({
                    shift: [-0.06 * b, -0.04 * b, 0.26 * b],
                    turn: [-0.2 * b, -0.3 * b],
                    flex: 0.55 * smooth((u - 0.35) / 0.2) * (1 - smooth((u - 0.7) / 0.3))
                }),
                left: STILL_ARM
            };
        }
        // the right hand over to the deck, a few taps on it, and back
        case 'work': {
            const b = held(u, 0.25, 0.75);
            return {
                right: arm({
                    shift: [-0.2 * b, 0.03 * b, -0.03 * b],
                    turn: [-0.7 * b, -0.15 * b],
                    flex: (0.25 + Math.max(0, Math.sin(u * 30)) * 0.2) * b
                }),
                left: arm({ shift: [0.03 * b, 0.03 * b, 0], face: 0.3 * b })
            };
        }
        // straight up: both arms drive up and forward together, never to one side
        case 'hop': {
            const up = held(u, 0.2, 0.7);
            const each = (way: number) =>
                arm({
                    shift: [way * 0.04 * up, 0.14 * up, 0.08 * up],
                    turn: [way * 0.15 * up, 0.5 * up],
                    flex: -0.2 * up
                });
            return { left: each(-1), right: each(1) };
        }
        // the right hand planted on what is vaulted, the left out for balance
        case 'vault': {
            const plant = held(u, 0.2, 0.6);
            return {
                right: arm({
                    shift: [-0.1 * plant, -0.1 * plant, 0.2 * plant],
                    turn: [-0.3 * plant, -0.6 * plant],
                    flex: 0.9 * plant
                }),
                left: arm({
                    shift: [-0.12 * plant, 0.1 * plant, -0.05 * plant],
                    turn: [-0.5 * plant, 0]
                })
            };
        }
        // both swung up and out, then forward to land
        case 'leap': {
            const up = held(u, 0.2, 0.6);
            const fore = bump((u - 0.5) / 0.45);
            const each = (way: number) =>
                arm({
                    shift: [way * 0.1 * up, 0.18 * up - 0.05 * fore, 0.06 * fore],
                    turn: [way * 0.4 * up, 0.6 * up - 0.3 * fore],
                    flex: -0.3 * up
                });
            return { left: each(-1), right: each(1) };
        }
        // lifted a little going off, down and out to brace the landing
        case 'drop': {
            const up = held(u, 0.15, 0.4);
            const brace = held((u - 0.45) / 0.55, 0.15, 0.55);
            const each = (way: number) =>
                arm({
                    shift: [way * (0.06 * up + 0.08 * brace), 0.08 * up - 0.12 * brace, 0.02 * up],
                    turn: [way * (0.3 * up + 0.4 * brace), 0.3 * up - 0.5 * brace],
                    flex: -0.2 * up + 0.5 * brace
                });
            return { left: each(-1), right: each(1) };
        }
        // both hands low and back along the ground, together (never one to a side): Mirror's Edge
        case 'slide': {
            const k = held(u, 0.18, 0.75);
            const each = (way: number) => arm({ shift: [way * 0.1 * k, -0.16 * k, -0.1 * k], turn: [way * 0.35 * k, -0.5 * k] });
            return { left: each(-1), right: each(1) };
        }
        // a hand up and pulling down, one then the other
        case 'climb': {
            const reach = (v: number) =>
                arm({
                    shift: [0, 0.3 * bump(v), 0.12 * bump(v)],
                    turn: [0, 1.1 * bump(v)],
                    flex: 0.6 * bump((v - 0.3) / 0.7)
                });
            return { right: reach(u / 0.55), left: reach((u - 0.42) / 0.58) };
        }
        // both hands brought up before the eyes, turned over and back, the fingers flexed
        case 'wake': {
            const up = held(u, 0.28, 0.72);
            const turned = Math.sin(clamp01((u - 0.25) / 0.5) * Math.PI * 2) * up;
            const curl = Math.max(0, Math.sin((u - 0.35) * Math.PI * 7)) * up;
            const each = (way: number) =>
                arm({
                    shift: [-way * 0.06 * up, 0.17 * up, 0.02 * up],
                    turn: [-way * (0.25 * up - 0.12 * turned), 0.35 * up],
                    face: clamp01(0.5 * up + 0.5 * turned),
                    flex: 0.5 * curl - 0.15 * up
                });
            return { left: each(-1), right: each(1) };
        }
        // the right hand up on the ring over the wire, holding on through the arc; the left out
        // for balance; both down ahead to land
        case 'swing': {
            const hang = held(u, 0.1, 0.85);
            const sway = Math.sin(u * Math.PI * 2) * hang;
            return {
                right: arm({
                    shift: [-0.08 * hang, 0.42 * hang, 0.1 * hang],
                    turn: [-0.25 * hang, 1.35 * hang],
                    flex: 0.85 * hang
                }),
                left: arm({
                    shift: [-0.1 * hang, 0.06 * hang + 0.03 * sway, 0.04 * hang],
                    turn: [-0.5 * hang, 0.25 * hang + 0.15 * sway]
                })
            };
        }
    }
};

/** What the arms are doing: nothing, or an act. */
type ArmState = 'still' | ArmActName;

type ArmInput = { type: 'act'; name: ArmActName; seconds?: number } | { type: 'tick'; dt: number } | { type: 'clear' };

/** Seconds into the act now, on its usual timeline, and how much faster than usual it is played (given its own time). */
type ArmTiming = { time: number; speed: number };

type ArmActStateProps = { name: ArmState; timing: ArmTiming };

/** One state of the arms: still, or doing an act. Any may be cut off by another. */
class ArmActState extends State<ArmState, ArmInput> {
    readonly to: readonly ArmState[] = ['still', ...ARM_ACTS];
    override on: Handlers<ArmState, ArmInput>;

    constructor(private readonly props: ArmActStateProps) {
        super();
        const { name, timing } = props;
        this.on = {
            act: (e) => {
                timing.speed = e.seconds ? ARM_LASTS[e.name] / e.seconds : 1;
                return e.name;
            },
            clear: () => (name === 'still' ? undefined : 'still'),
            tick: (e) => {
                timing.time += e.dt * timing.speed;
                if (name === 'still') return;
                return timing.time >= ARM_LASTS[name] ? 'still' : undefined;
            }
        };
    }

    override enter() {
        this.props.timing.time = 0;
    }
}

type ArmActsMachineProps = { timing: ArmTiming };

/** What the arms are doing, as a machine. */
class ArmActsMachine extends StateMachine<ArmState, ArmInput> {
    constructor(props: ArmActsMachineProps) {
        super({ id: 'arm-acts', initial: 'still', states: statesOf(['still', ...ARM_ACTS], (name) => new ArmActState({ name, timing: props.timing })) });
    }
}

/**
 * The arms' acts, a machine: `still` and a state per act. An act may cut off another; each runs
 * its time and is over. Where it aims is plain data beside it.
 */
export class ArmActor {
    readonly machine: ArmActsMachine;
    /** Seconds into the act now, and how it is paced. */
    private readonly timing: ArmTiming = { time: 0, speed: 1 };
    /** Where an aimed act points, in the arms' view space (a direction from the eyes). */
    aim: Vec3Tuple = [0, 0, 1];

    constructor() {
        this.machine = new ArmActsMachine({ timing: this.timing });
        this.machine.start();
    }

    get state() {
        return this.machine.state;
    }

    /**
     * Do an act, whatever was being done; aimed acts point along `aim`; it takes `seconds` if
     * given (played faster or slower to fit).
     */
    act = (name: ArmActName, aim?: Vec3Tuple, seconds?: number) => {
        if (aim) this.aim = aim;
        // the same act again starts over
        if (this.machine.is(name)) this.machine.send({ type: 'clear' });
        this.machine.send({ type: 'act', name, seconds });
    };

    clear = () => void this.machine.send({ type: 'clear' });

    /** Time passes; what the arms do now. */
    step = (dt: number, reduced: boolean): ActMove => {
        this.machine.send({ type: 'tick', dt });
        const state = this.machine.state;
        return state === 'still' ? STILL : sample(state, this.timing.time, reduced);
    };

    /** Whether a shot leaves the deck this step (`from` seconds to now into the act). */
    shot = (dt: number): boolean => {
        const state = this.machine.state;
        if (state !== 'fire' && state !== 'spray' && state !== 'recoil') return false;
        const shots = state === 'fire' ? [SHOT_AT] : state === 'recoil' ? [RECOIL_SHOT] : SPRAY_SHOTS;
        const [a, b] = [(this.timing.time - dt * this.timing.speed) / ARM_LASTS[state], this.timing.time / ARM_LASTS[state]];
        return shots.some((at) => a < at && b >= at);
    };
}
