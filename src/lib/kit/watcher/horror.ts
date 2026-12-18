/**
 * What makes a drone wrong: pure curves of time, read by `flock.ts`. A heartbeat in its light, an
 * eye that closes slowly, limbs that unfold as it closes in, a stop to look at you, a twitching fall.
 */

/** A heart's two beats (lub-dub) as a 0..1 pulse, `phase` in beats (any real). */
export const heartbeat = (phase: number) => {
    const t = phase - Math.floor(phase);
    const bump = (at: number, width: number) => Math.exp(-(((t - at) / width) ** 2));
    return Math.min(1, bump(0.08, 0.06) + 0.7 * bump(0.34, 0.07));
};

/** A beam's brightness, 0.45..1 of itself, beating faster as the hunt (`alarm`, 0..1) closes. */
export const beamFlicker = (clock: number, alarm: number, seed = 0) => 0.45 + 0.55 * heartbeat(clock * (0.9 + alarm * 1.3) + seed * 0.37);

/** The lid, 0 shut .. 1 open: held half open, and every few seconds slowly drawn shut and up. */
export const slowLid = (clock: number, seed: number) => {
    const period = 8 + seed * 1.3;
    const t = ((clock + seed * 3.1) % period) / period;
    const close = Math.max(0, 1 - Math.abs(t - 0.9) / 0.1);
    return 0.55 * (1 - close * close * (3 - 2 * close)) + 0.1;
};

/** How far its limbs are unfolded: folded at rest, out as it hunts and all the way when it dives. */
export const unfold = (alarm: number, diving: boolean) => (diving ? 1 : Math.max(0, Math.min(1, (alarm - 0.25) / 0.6)) * 0.85);

/**
 * Its rounds: `time` is the clock its patrol is flown on, which stands still for `STOP` seconds
 * each `period`, and `glance` (0..1) is how far it has turned to look at you while it stands.
 */
export const STOP = 2.4;
export const rounds = (i: number, clock: number) => {
    const period = 13 + i * 2.3;
    const run = period - STOP;
    const cycle = Math.floor(clock / period);
    const phase = clock - cycle * period;
    const into = Math.max(0, phase - run);
    const edge = Math.min(into, STOP - into);
    return {
        time: cycle * run + Math.min(phase, run),
        glance: into > 0 ? Math.min(1, edge / 0.6) : 0
    };
};

/** How hard a killed drone is jerking, `fallen` seconds into its fall: wild at first, then spasms. */
export const twitch = (fallen: number) => {
    if (fallen < 0) return 0;
    const wild = Math.exp(-fallen * 0.5);
    const spasm = Math.max(0, Math.sin(fallen * 7.3) * Math.sin(fallen * 2.9)) ** 3 * 0.5;
    return Math.min(1, wild + spasm);
};

/** How near the nearest drone is to you, 0 (far, or none) .. 1 (right beside you). */
export const nearness = (distance: number) => Math.max(0, Math.min(1, (40 - distance) / 28));
