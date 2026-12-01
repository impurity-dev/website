/** A reading of a hybrid logical clock: orders events that wall clocks alone could not. */
export type Stamp = { wall: number; logical: number; node: string };

export const compareStamps = (a: Stamp, b: Stamp) =>
	a.wall - b.wall || a.logical - b.logical || a.node.localeCompare(b.node);

/**
 * A hybrid logical clock: close to the wall clock, never going backwards, and always
 * ahead of anything it has seen.
 */
export class Clock {
	private wall = 0;
	private logical = 0;

	constructor(private readonly node: string) {}

	tick = (physical: number): Stamp => {
		if (physical > this.wall) [this.wall, this.logical] = [physical, 0];
		else this.logical++;
		return { wall: this.wall, logical: this.logical, node: this.node };
	};

	observe = (seen: Stamp) => {
		if (seen.wall > this.wall || (seen.wall === this.wall && seen.logical > this.logical)) {
			this.wall = seen.wall;
			this.logical = seen.logical;
		}
	};
}
