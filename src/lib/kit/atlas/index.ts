/**
 * Where each chapter's ground lies in the one world the city is built in, so that chapters can
 * stand side by side, and keep clear of each other, without knowing each other. Pure data.
 */
import type { Vec3Tuple } from '#lib/engine/shared/math';

/** A piece of ground a chapter takes. */
export type Site = {
    /** Where it is measured from. */
    origin: Vec3Tuple;
    /** The point it runs straight away from. */
    away: readonly [number, number];
    /** The ground it takes: a circle this far along it from the origin, and this wide. */
    clearing: { along: number; radius: number };
    /**
     * A corridor it takes too, across its way (a railway coming in from far off): this far
     * along it, this wide either side, and from and to this far across.
     */
    corridor?: { along: number; half: number; from: number; to: number };
};

/**
 * The street you arrive in, west of the harbour: measured from the road at its shut end, it
 * runs straight away from the harbour to the arcade.
 */
export const STREET_SITE: Site = {
    origin: [-1085, 5.6, 300],
    away: [-624, -8],
    // wide enough for the elevated line and the calm city along it, which the train comes in past
    clearing: { along: 105, radius: 400 },
    // and the line itself, coming in from very far off (T7h): the street's `RAIL` is 60 along
    // from here, it bends 100 further out, and the town reaches 216 toward the city and 132
    // the other way
    corridor: { along: 70, half: 235, from: 0, to: 2600 }
};

/** The way a site runs, on the ground: a unit step. */
export const siteAxis = ({ origin, away }: Site): [number, number] => {
    const [dx, dz] = [origin[0] - away[0], origin[2] - away[1]];
    const n = Math.hypot(dx, dz);
    return [dx / n, dz / n];
};

/** How far a point is from a site's ground, its circle or its corridor (0 or less: inside it). */
export const fromSite = (site: Site, x: number, z: number) => {
    const [ax, az] = siteAxis(site);
    const [cx, cz] = [site.origin[0] + ax * site.clearing.along, site.origin[2] + az * site.clearing.along];
    const circle = Math.hypot(x - cx, z - cz) - site.clearing.radius;
    const lane = site.corridor;
    if (!lane) return circle;
    // in the site's own frame: along its way, and across it (to its right)
    const [dx, dz] = [x - site.origin[0], z - site.origin[2]];
    const along = dx * ax + dz * az;
    const across = dx * -az + dz * ax;
    const out = [Math.abs(along - lane.along) - lane.half, lane.from - across, across - lane.to];
    const outside = Math.hypot(...out.map((v) => Math.max(0, v)));
    const corridor = outside > 0 ? outside : Math.max(...out);
    return Math.min(circle, corridor);
};
