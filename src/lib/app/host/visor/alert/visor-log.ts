/**
 * The system log (owner, 2026-12-23): what the visor does is also printed, line by line, on the wrist
 * deck's feed (`terminal.printed`, kind `system`). Pure: each says what changed, short enough to type out.
 */
import type { AlertKind } from '#lib/kit/alert';
import type { ShotPhase } from '#lib/visit/story';

/** The name each colour of the visor goes by in the log. */
const TONE_NAMES: Readonly<Record<string, string>> = {
    secure: 'TEAL',
    noticed: 'AMBER',
    scanning: 'ORANGE',
    exposed: 'RED',
    traced: 'RED',
    ghost: 'VIOLET'
};

/** The panel's state changed, and the visor's colour with it. */
export const toneLine = (state: string, label: string): string => `HUD TONE ${TONE_NAMES[state] ?? state.toUpperCase()} · ${label}`;

/** An alert was raised: what kind, and toward where (a compass bearing, none: all round). */
export const alertLine = (kind: AlertKind, bearing: number | undefined): string => {
    const where = bearing === undefined ? 'ALL ROUND' : `BRG ${String(Math.round(bearing)).padStart(3, '0')}`;
    return { warning: `WARN · DANGER · ${where}`, hit: `IMPACT · SIGNAL DROP`, glitch: `FAULT · DISPLAY · ${where}` }[kind];
};

/** The visor began to lock on something it could not hold, and gave up. */
export const trackLine = (found: boolean, pid?: number): string => {
    if (pid !== undefined) return found ? `TRK ${pid} · HOSTILE · LOCKED` : `TRK ${pid} · CLEAR`;
    return found ? 'TRK · ACQUIRING · LOCK UNSTABLE' : 'TRK · LOCK LOST · ERR 0x3F';
};

/** The deck's shot moved on (`pid`: what it is on). */
export const shotLine = (phase: ShotPhase, pid: number | undefined): string | undefined => {
    const on = pid === undefined ? '' : ` ${pid}`;
    return {
        charging: `TGT${on} · LOCK · CHARGING`,
        holding: `CHARGE FULL · READY`,
        firing: `DISCHARGE`,
        dissolving: `TGT${on} · ERASED`,
        recoiling: undefined,
        recharging: `CAPACITOR · REFILL`,
        idle: undefined
    }[phase];
};
