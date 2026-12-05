/**
 * Where each chapter's ground lies in the one world the city is built in, so that chapters can
 * stand side by side, and keep clear of each other, without knowing each other. Pure data.
 */
import type { Vec3Tuple } from '$lib/engine/shared/math';

/** A piece of ground a chapter takes. */
export type Site = {
	/** Where it is measured from. */
	origin: Vec3Tuple;
	/** The point it runs straight away from. */
	away: readonly [number, number];
	/** The ground it takes: a circle this far along it from the origin, and this wide. */
	clearing: { along: number; radius: number };
};

/**
 * The street you arrive in, west of the harbour: measured from the road at its shut end, it
 * runs straight away from the harbour to the arcade.
 */
export const STREET_SITE: Site = {
	origin: [-1085, 5.6, 300],
	away: [-624, -8],
	// wide enough for the elevated line and the calm city along it, which the train comes in past
	clearing: { along: 105, radius: 400 }
};

/** The way a site runs, on the ground: a unit step. */
export const siteAxis = ({ origin, away }: Site): [number, number] => {
	const [dx, dz] = [origin[0] - away[0], origin[2] - away[1]];
	const n = Math.hypot(dx, dz);
	return [dx / n, dz / n];
};

/** How far a point is from a site's ground (0 or less: inside it). */
export const fromSite = (site: Site, x: number, z: number) => {
	const [ax, az] = siteAxis(site);
	const [cx, cz] = [
		site.origin[0] + ax * site.clearing.along,
		site.origin[2] + az * site.clearing.along
	];
	return Math.hypot(x - cx, z - cz) - site.clearing.radius;
};
