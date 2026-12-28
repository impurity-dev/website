/**
 * Speed felt in the lens (owner, 2026-12-10: "much more dangerous"): the field of view widens at a
 * run and kicks wider through a leap, a drop or a swing, easing back. Pure.
 */
import type { MoveKind } from '#lib/visit/street';

/** How much wider at a run, and through a move flung through the air (shares of the lens); seconds to ease. */
export const RUSH_FOV = { run: 0.07, flung: 0.12, ease: 0.2 } as const;

/** A shot's recoil dips the lens: the most it narrows (a share of the lens, the cap), and the seconds it takes to come back. */
export const RECOIL_DIP = { most: 0.05, seconds: 0.35 } as const;

const FLUNG: ReadonlySet<MoveKind> = new Set(['leap', 'drop', 'swing', 'vault']);

/**
 * The one cap on everything that changes the lens (plan 05: a steadier camera): the run, the kick
 * through the air, the room round a close target and the recoil's dip never take it, together,
 * wider than `wide` or narrower than `narrow` of itself; and it never changes faster than `rate`
 * of itself a second (2% a frame at 60).
 */
export const LENS_CAP = { wide: 0.35, narrow: 0.05, rate: 1.2 } as const;

/** The lens wanted for `base`, going as `rush` says, with `room` round a close target: all of it held to `LENS_CAP`. */
export const fovFor = (base: number, rush: { running: boolean; move: MoveKind | undefined }, recoil = 0, room = 0, cinema = 0) => {
    const share =
        (rush.running ? RUSH_FOV.run : 0) +
        (rush.move && FLUNG.has(rush.move) ? RUSH_FOV.flung : 0) +
        Math.max(0, room) +
        cinema -
        RECOIL_DIP.most * Math.min(1, Math.max(0, recoil));
    return base * (1 + Math.max(-LENS_CAP.narrow, Math.min(LENS_CAP.wide, share)));
};

/** One frame of easing the lens from `now` toward `want`, `dt` seconds on: eased, and never faster than `LENS_CAP.rate`. */
export const easeFov = (now: number, want: number, dt: number) => {
    const most = LENS_CAP.rate * now * Math.max(0, dt);
    return now + Math.max(-most, Math.min(most, (want - now) * (1 - Math.exp(-dt / RUSH_FOV.ease))));
};
