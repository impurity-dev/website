/**
 * A look over the shoulder: the head comes round to something behind and goes back, on the
 * clock on the wall (the world may be slowed). Pure: how far round it is, moment by moment.
 */
export const GLANCE_BACK = {
	after: 0.5,
	round: 0.45,
	held: 0.8,
	back: 0.45,
	amount: 0.96
} as const;

/** How far round the head is held on one pouncing on you. */
export const POUNCE_HELD = 0.85;

/** How far round the head turns to one of the chase's moments (something bursting, flying past). */
export const MOMENT_HELD = 0.75;

const ease = (k: number) => {
	const t = Math.max(0, Math.min(1, k));
	return t * t * (3 - 2 * t);
};

/** How far round (0..1) `t` seconds in, or nothing once it is over. */
export const glanceAt = (t: number): number | undefined => {
	const { after, round, held, back, amount } = GLANCE_BACK;
	if (t >= after + round + held + back) return undefined;
	return (
		amount * Math.min(ease((t - after) / round), 1 - ease((t - after - round - held) / back))
	);
};
