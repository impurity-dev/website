/**
 * What your arms do about what is typed: the deck arm aims and fires on a `kill`, sweeps the pack
 * on a `pkill`; the right hand strikes, reaches, works a machine; both come up to guard or are
 * thrown back by a hit. Pure: a name and a time in, a movement of each arm out. The arms' acts
 * are a machine (`ArmActor`), as the head's gestures are (`engine/cameras/gesture.ts`).
 */
import { Machine, type StateDef } from '$lib/core/machine';
import type { Vec3Tuple } from '../shared/math';

export const ARM_ACTS = ['fire', 'spray', 'strike', 'guard', 'reel', 'reach', 'work'] as const;
export type ArmActName = (typeof ARM_ACTS)[number];

/** Seconds each lasts. */
export const ARM_LASTS: Record<ArmActName, number> = {
	fire: 0.8,
	spray: 1.4,
	strike: 0.6,
	guard: 0.9,
	reel: 0.9,
	reach: 1.2,
	work: 1
};

/** Where in a `fire` the shot leaves (a share of it), and in a `spray` each of its shots. */
export const SHOT_AT = 0.16;
export const SPRAY_SHOTS = [0.2, 0.36, 0.52, 0.68] as const;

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

export const STILL_ARM: ArmMove = { shift: [0, 0, 0], turn: [0, 0], aim: 0, face: 0, flex: 0 };
const STILL: ActMove = { left: STILL_ARM, right: STILL_ARM };

/** What is left of a movement where less motion is asked for. */
export const REDUCED = 0.3;

const clamp01 = (u: number) => Math.min(1, Math.max(0, u));
const smooth = (u: number) => {
	const k = clamp01(u);
	return k * k * (3 - 2 * k);
};
/** Out and back, from 0 through 1 to 0. */
const bump = (u: number) => Math.sin(Math.PI * clamp01(u));
/** Up by `rise`, held, and down from `fall` (shares of the act). */
const held = (u: number, rise: number, fall: number) =>
	Math.min(smooth(u / rise), 1 - smooth((u - fall) / (1 - fall)));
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
		// drawn back, then driven forward and in, and back
		case 'strike': {
			const wind = bump(u / 0.3) * (u < 0.3 ? 1 : 0);
			const drive = bump((u - 0.25) / 0.45);
			return {
				right: arm({
					shift: [-0.13 * drive, 0.12 * drive - 0.02 * wind, 0.24 * drive - 0.05 * wind],
					turn: [-0.35 * drive, 0.15 * drive],
					flex: -0.45 * drive
				}),
				left: arm({ shift: [0.04 * drive, 0.04 * drive, -0.02 * drive] })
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
	}
};

/** What the arms are doing: nothing, or an act. */
export type ArmState = 'still' | ArmActName;

type ArmInput =
	{ type: 'act'; name: ArmActName } | { type: 'tick'; dt: number } | { type: 'clear' };

/**
 * The arms' acts, a machine: `still` and a state per act. An act may cut off another; each runs
 * its time and is over. Where it aims is plain data beside it.
 */
export class ArmActor {
	private readonly machine: Machine<ArmState, ArmInput>;
	/** Seconds into the act now. */
	private time = 0;
	/** Where an aimed act points, in the arms' view space (a direction from the eyes). */
	aim: Vec3Tuple = [0, 0, 1];

	constructor() {
		const all: ArmState[] = ['still', ...ARM_ACTS];
		const base = (name: ArmState): StateDef<ArmState, ArmInput> => ({
			to: all,
			enter: () => (this.time = 0),
			on: {
				act: (e) => e.name,
				clear: () => (name === 'still' ? undefined : 'still'),
				tick: (e) => {
					this.time += e.dt;
					if (name === 'still') return;
					return this.time >= ARM_LASTS[name] ? 'still' : undefined;
				}
			}
		});
		this.machine = new Machine<ArmState, ArmInput>({
			id: 'arm-acts',
			initial: 'still',
			states: Object.fromEntries(all.map((name) => [name, base(name)])) as Record<
				ArmState,
				StateDef<ArmState, ArmInput>
			>
		});
		this.machine.start();
	}

	get state() {
		return this.machine.state;
	}

	/** Do an act, whatever was being done; aimed acts point along `aim`. */
	act = (name: ArmActName, aim?: Vec3Tuple) => {
		if (aim) this.aim = aim;
		// the same act again starts over
		if (this.machine.is(name)) this.machine.send({ type: 'clear' });
		this.machine.send({ type: 'act', name });
	};

	clear = () => void this.machine.send({ type: 'clear' });

	/** Time passes; what the arms do now. */
	step = (dt: number, reduced: boolean): ActMove => {
		this.machine.send({ type: 'tick', dt });
		const state = this.machine.state;
		return state === 'still' ? STILL : sample(state, this.time, reduced);
	};

	/** Whether a shot leaves the deck this step (`from` seconds to now into the act). */
	shot = (dt: number): boolean => {
		const state = this.machine.state;
		if (state !== 'fire' && state !== 'spray') return false;
		const shots = state === 'fire' ? [SHOT_AT] : SPRAY_SHOTS;
		const [a, b] = [(this.time - dt) / ARM_LASTS[state], this.time / ARM_LASTS[state]];
		return shots.some((at) => a < at && b >= at);
	};
}
