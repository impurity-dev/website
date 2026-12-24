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

/** The lens wanted for `base`, going as `rush` says. */
export const fovFor = (base: number, rush: { running: boolean; move: MoveKind | undefined }, recoil = 0) =>
    base * (1 + (rush.running ? RUSH_FOV.run : 0) + (rush.move && FLUNG.has(rush.move) ? RUSH_FOV.flung : 0) - RECOIL_DIP.most * Math.min(1, Math.max(0, recoil)));

/** One frame of easing the lens from `now` toward `want`, `dt` seconds on. */
export const easeFov = (now: number, want: number, dt: number) => now + (want - now) * (1 - Math.exp(-dt / RUSH_FOV.ease));
