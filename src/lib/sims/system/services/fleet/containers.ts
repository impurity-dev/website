/**
 * What a worker's agent runs: the instances it was told to, restarted when they die, with a
 * report of how each is doing. Cut off from the control plane it carries on as it was; a
 * machine that lost power comes back with nothing running.
 */
import { Registry } from '#lib/core/lifecycle/registry';
import type { AppName, Assigned, InstanceReport, Phase } from './fleet';

export const CONTAINER = {
    startTime: 1500,
    readyAfter: 600,
    /** Backoff before restarting something that keeps crashing: doubles to the cap. */
    backoff: 1000,
    backoffCap: 12_000,
    /** A hung process fails readiness, then liveness, which restarts it. */
    unreadyAfter: 800,
    killAfter: 3200
} as const;

export type Container = Assigned & {
    phase: Phase;
    ready: boolean;
    restarts: number;
    /** When the current phase began. */
    since: number;
    retryAt: number;
    hungAt: number | undefined;
};

export class Containers {
    readonly running = new Registry<Container>({ what: 'container' });
    /** The newest orders acted on: older ones must never undo them. */
    revision = 0;

    reset = () => {
        this.running.clear();
        this.revision = 0;
    };

    sync = (now: number, revision: number, wanted: readonly Assigned[]) => {
        if (revision < this.revision) return;
        this.revision = revision;
        const keep = new Set(wanted.map((w) => w.name));
        for (const name of this.running.names()) if (!keep.has(name)) this.running.delete(name);
        for (const w of wanted) {
            if (this.running.has(w.name)) continue;
            this.running.put(w.name, {
                ...w,
                phase: 'Starting',
                ready: false,
                restarts: 0,
                since: now,
                retryAt: 0,
                hungAt: undefined
            });
        }
    };

    /** `crashes` says whether a version cannot run; `startup` slows a slow machine. */
    tick = (now: number, crashes: (app: AppName, version: string) => boolean, startup = 1) => {
        let restarted = 0;
        for (const c of this.running.values()) {
            if (c.phase === 'CrashLoop') {
                if (now >= c.retryAt) Object.assign(c, { phase: 'Starting', since: now });
            } else if (c.phase === 'Starting') {
                if (now - c.since < CONTAINER.startTime * startup) continue;
                if (crashes(c.app, c.version)) {
                    c.restarts++;
                    restarted++;
                    c.phase = 'CrashLoop';
                    c.retryAt = now + Math.min(CONTAINER.backoffCap, CONTAINER.backoff * 2 ** (c.restarts - 1));
                } else Object.assign(c, { phase: 'Running', since: now });
            } else if (c.hungAt !== undefined) {
                if (now - c.hungAt >= CONTAINER.unreadyAfter) c.ready = false;
                if (now - c.hungAt >= CONTAINER.killAfter) {
                    c.restarts++;
                    restarted++;
                    Object.assign(c, {
                        phase: 'Starting',
                        since: now,
                        ready: false,
                        hungAt: undefined
                    });
                }
            } else if (now - c.since >= CONTAINER.readyAfter * startup) c.ready = true;
        }
        return restarted;
    };

    /** Make one hang: alive, answering nothing. */
    hang = (name: string, now: number) => {
        const c = this.running.find(name);
        if (!c || c.hungAt !== undefined) return false;
        c.hungAt = now;
        return true;
    };

    report = (): InstanceReport[] =>
        [...this.running.values()].map(({ name, phase, ready, restarts }) => ({
            name,
            phase,
            ready,
            restarts
        }));
}
