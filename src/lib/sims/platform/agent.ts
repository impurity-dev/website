/**
 * The agent on each machine: it runs what it was last told to, restarts what dies, and
 * reports back. Cut off from the control plane it carries on as it was.
 */
import type { InstanceReport, Phase } from './state';
import type { Assigned } from './types';

export const AGENT = {
	report: 700,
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

export class Agent {
	readonly containers = new Map<string, Container>();
	/** The newest desired state acted on: an older one must never undo it. */
	revision = 0;
	reportDue = 0;
	turn = 0;

	/** A machine that lost power comes back with nothing running. */
	reset = () => {
		this.containers.clear();
		this.revision = 0;
	};

	sync = (now: number, revision: number, wanted: readonly Assigned[]) => {
		if (revision < this.revision) return;
		this.revision = revision;
		const keep = new Set(wanted.map((w) => w.name));
		for (const name of this.containers.keys())
			if (!keep.has(name)) this.containers.delete(name);
		for (const w of wanted) {
			if (this.containers.has(w.name)) continue;
			this.containers.set(w.name, {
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
	tick = (now: number, crashes: (app: string, version: string) => boolean, startup = 1) => {
		for (const c of this.containers.values()) {
			if (c.phase === 'CrashLoop') {
				if (now >= c.retryAt) Object.assign(c, { phase: 'Starting', since: now });
			} else if (c.phase === 'Starting') {
				if (now - c.since < AGENT.startTime * startup) continue;
				if (crashes(c.app, c.version)) {
					c.restarts++;
					c.phase = 'CrashLoop';
					c.retryAt =
						now + Math.min(AGENT.backoffCap, AGENT.backoff * 2 ** (c.restarts - 1));
				} else Object.assign(c, { phase: 'Running', since: now });
			} else if (c.hungAt !== undefined) {
				if (now - c.hungAt >= AGENT.unreadyAfter) c.ready = false;
				if (now - c.hungAt >= AGENT.killAfter) {
					c.restarts++;
					Object.assign(c, {
						phase: 'Starting',
						since: now,
						ready: false,
						hungAt: undefined
					});
				}
			} else if (now - c.since >= AGENT.readyAfter * startup) c.ready = true;
		}
	};

	report = (): InstanceReport[] =>
		[...this.containers.values()].map(({ name, phase, ready, restarts }) => ({
			name,
			phase,
			ready,
			restarts
		}));
}
