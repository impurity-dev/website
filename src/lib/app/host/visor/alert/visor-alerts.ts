/**
 * What is wrong around you, as the visor has it (owner, 2026-12-23): alerts raised over the bus
 * (`alert.raised`) that flash and point toward where they come from, a glitch that sets the whole visor
 * rattling, and a lock the visor tries to take and cannot (`alert.tracked`). Pure: time passes in `step`.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import { ALERT_SECONDS, type AlertKind } from '#lib/kit/alert';

export type ActiveAlert = { id: number; kind: AlertKind; at: Vec3Tuple | undefined; left: number; total: number };

/** Seconds a lock on something goes on after it was last told (it is told every frame it is there). */
const TRACK_HOLD = 0.25;

/** How wrong the visor is while it is locked on the mouth (owner, 2026-12-27: the visor is on the fritz anytime we lock onto it). */
export const FRITZ = 0.95;

export class Alerts {
    private list: ActiveAlert[] = [];
    private tracked: { at: Vec3Tuple; left: number; status: 'null' | undefined; pid: number | undefined; fritz: boolean } | undefined;
    private count = 0;

    raise = ({ kind, at, seconds = ALERT_SECONDS[kind] }: { kind: AlertKind; at?: Vec3Tuple; seconds?: number }) => {
        this.list.push({ id: ++this.count, kind, at, left: seconds, total: seconds });
    };

    /** The visor is trying to lock on `at` (none: it lets go); `pid`: a process coming at you, which it can lock on (no glitch); `fritz`: the mouth, which sets the visor on the fritz (`FRITZ`) for as long as it is on it. */
    track = (at: Vec3Tuple | undefined, status?: 'null', pid?: number, fritz = false) => {
        this.tracked = at && { at, left: TRACK_HOLD, status, pid, fritz };
    };

    /** The process it is locked on, if what it tracks is one. */
    get trackedPid(): number | undefined {
        return this.tracked?.pid;
    }

    /** `null`: it scanned and found no target. */
    get trackStatus(): 'null' | undefined {
        return this.tracked?.status;
    }

    step = (dt: number) => {
        for (const alert of this.list) alert.left -= dt;
        this.list = this.list.filter((alert) => alert.left > 0);
        if (this.tracked && (this.tracked.left -= dt) <= 0) this.tracked = undefined;
    };

    active = (): readonly ActiveAlert[] => this.list;

    /** What it is trying to lock on, and cannot. */
    get tracking(): Vec3Tuple | undefined {
        return this.tracked?.at;
    }

    /** How wrong the visor is, 0 to 1: a glitch alert fades in and out; trying to lock on something it cannot (not a process) is always some of it. */
    get glitch(): number {
        const glitches = this.list.filter((a) => a.kind === 'glitch').map((a) => Math.sin(Math.PI * Math.min(1, Math.max(0, a.left / a.total))) ** 0.5);
        return Math.round(Math.max(this.tracked?.fritz ? FRITZ : this.tracked && this.tracked.pid === undefined ? 0.7 : 0, ...glitches) * 20) / 20;
    }
}
