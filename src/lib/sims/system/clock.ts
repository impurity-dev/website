/** A reading of a hybrid logical clock: orders events that wall clocks alone could not. */
export type Stamp = { wall: number; logical: number; node: string };

export const compareStamps = (a: Stamp, b: Stamp) =>
	a.wall - b.wall || a.logical - b.logical || a.node.localeCompare(b.node);
