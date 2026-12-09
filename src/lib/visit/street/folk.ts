/**
 * How the crowd's people hold themselves as they walk, stand and look about, and what its dogs
 * look like: cubes on joints (`engine/voxels/figures.ts`; a person is `voxels/person.ts`). Pure.
 */
import type { Vec3Tuple } from '$lib/engine/shared/math';
import type { Figure, FigurePart, Joint } from '$lib/engine/voxels/figures';
import { LEG, type Look } from '$lib/engine/voxels/person';
import { Material, type MaterialId } from '$lib/engine/voxels/town';

/** How a body is moving: how far it has walked, how fast, how long it has been, where it looks. */
export type Motion = { walked: number; speed: number; time: number; glance: number };

/** The ground one pair of steps covers: the legs are timed to it, so feet never skate. */
export const STRIDE = 4.4;

export const personStance = (look: Look, { walked, speed, time, glance }: Motion) => {
	const going = Math.min(1, speed / 2.5);
	const phase = (walked / (STRIDE * look.height)) * Math.PI * 2 + look.seed * 6.3;
	const swing = 0.5 * going;
	const breath = Math.sin(time * 1.7 + look.seed * 40);
	const leg = (side: number) => {
		const p = phase + side;
		return [swing * Math.sin(p), -going * 0.85 * Math.max(0, Math.cos(p))];
	};
	const arm = (side: number, holds: boolean) => {
		// an arm holding an umbrella stays up; the others swing against the legs
		if (holds) return [0.5, 1.5];
		const rest = 0.04 * breath * (1 - going);
		return [-0.7 * swing * Math.sin(phase + side) + rest, 0.18 + 0.2 * going];
	};
	const lift = -(1 - Math.cos(swing * Math.sin(phase))) * LEG * look.height;
	return {
		angles: [...leg(0), ...leg(Math.PI), ...arm(0, false), ...arm(Math.PI, look.umbrella), glance],
		lift: lift + breath * 0.025 * (1 - going)
	};
};

/** A dog's joints: four legs, the tail, the head. */
export const D = { legs: [0, 1, 2, 3], tail: 4, head: 5 } as const;

export type Coat = { coat: MaterialId; trim: MaterialId };

export const COATS: readonly Coat[] = [
	{ coat: Material.Wood, trim: Material.Trim },
	{ coat: Material.Marble, trim: Material.Wood },
	{ coat: Material.Trim, trim: Material.Marble }
];

const box = (at: Vec3Tuple, size: Vec3Tuple, material: MaterialId, joint?: number): FigurePart => ({
	at,
	size,
	material,
	joint
});

const dogJoints: readonly Joint[] = [
	...(
		[
			[0.75, 0.4],
			[0.75, -0.4],
			[-0.75, 0.4],
			[-0.75, -0.4]
		] as const
	).map(([a, r]): Joint => ({ pivot: [a, 1.1, r], axis: 'pitch' })),
	{ pivot: [-1, 1.7, 0], axis: 'yaw' },
	{ pivot: [0.9, 1.8, 0], axis: 'pitch' }
];

const legs = (coat: MaterialId, paw: MaterialId) =>
	D.legs.flatMap((j) => {
		const [a, , r] = dogJoints[j].pivot;
		return [
			box([a, 0.72, r], [0.34, 0.8, 0.34], coat, j),
			box([a + 0.06, 0.17, r], [0.44, 0.34, 0.38], paw, j)
		];
	});

export const dogFigure = ({ coat, trim }: Coat, seed: number): Figure => ({
	seed,
	joints: dogJoints,
	parts: [
		box([0, 1.45, 0], [2, 0.9, 0.95], coat),
		box([1, 1.85, 0], [0.55, 0.7, 0.6], coat, D.head),
		box([1.35, 2.2, 0], [0.85, 0.85, 0.85], coat, D.head),
		box([1.95, 2, 0], [0.5, 0.4, 0.45], coat, D.head),
		box([2.25, 2.05, 0], [0.14, 0.18, 0.2], Material.Trim, D.head),
		box([1.2, 2.75, 0.32], [0.3, 0.42, 0.22], trim, D.head),
		box([1.2, 2.75, -0.32], [0.3, 0.42, 0.22], trim, D.head),
		box([-1.25, 1.95, 0], [0.7, 0.26, 0.26], trim, D.tail),
		...legs(coat, trim)
	]
});

/** A robot dog: plated metal, a strip of light down its back, a visor where its eyes are. */
export const robotFigure = (seed: number): Figure => ({
	seed,
	joints: dogJoints,
	parts: [
		box([0, 1.55, 0], [2.1, 0.75, 0.9], Material.Metal),
		box([0, 2, 0], [1.6, 0.16, 0.18], Material.Neon),
		box([1.35, 2.15, 0], [0.8, 0.7, 0.75], Material.Metal, D.head),
		box([1.78, 2.25, 0], [0.12, 0.22, 0.65], Material.Cool, D.head),
		box([-1.35, 2.05, 0], [0.8, 0.14, 0.14], Material.Trim, D.tail),
		box([-1.75, 2.05, 0], [0.2, 0.2, 0.2], Material.TailLight, D.tail),
		...legs(Material.Trim, Material.Metal)
	]
});

/** A dog's legs trot in diagonal pairs; its tail goes; standing a while, its nose goes down. */
export const dogStance = (
	seed: number,
	{ walked, speed, time, glance }: Motion,
	sniffs: number,
	wags = true
) => {
	const going = Math.min(1, speed / 2);
	const phase = (walked / 2.4) * Math.PI * 2 + seed * 6.3;
	const step = 0.55 * going * Math.sin(phase);
	return {
		angles: [
			step,
			-step,
			-step,
			step,
			wags ? 0.6 * Math.sin(time * 6 + seed * 9) : 0,
			glance - sniffs
		],
		lift: going * 0.07 * Math.abs(Math.sin(phase))
	};
};
