/**
 * The one city that runs while someone is playing: the engine, advanced by the frame's time,
 * with the faults the visitor can cause by hand. The 3D city only reads it.
 */
import { MACHINES, type Zone } from '$lib/features/topology';
import { City } from './city';
import { SHARDS } from './partition';
import { Control } from './services/control';
import { EventLog } from './services/log';
import { Ledger } from './services/ledger';

/** Simulated time runs at this many times the clock on the wall. */
const SPEED = 1;
/** However long a frame took, never run more than this much at once. */
const MAX_FRAME = 0.1;

export type Fault = { ok: true; said: string } | { ok: false; error: string };

export class Live {
	private engine: City | undefined;
	private readonly seed: number;

	constructor(seed = Math.floor(Math.random() * 1e6)) {
		this.seed = seed;
	}

	/** Built when first wanted, so a page that never shows the city never pays for it. */
	get city(): City {
		return (this.engine ??= new City(this.seed));
	}

	get started() {
		return this.engine !== undefined;
	}

	/** Advance by a frame's time. */
	step = (seconds: number) => this.city.run(Math.min(seconds, MAX_FRAME) * 1000 * SPEED);

	isUp = (machine: string) => this.city.world.isUp(machine);
	isSlow = (machine: string) => this.city.world.network.status.get(machine)?.slow === true;

	/** The machine currently leading its group (a ledger shard, the log, the control plane). */
	isLeader = (machine: string) => {
		const actor = this.city.world.actor<Ledger | EventLog | Control>(machine);
		return !!actor && 'group' in actor && this.isUp(machine) && actor.group.leading;
	};

	get bridgeCut() {
		return this.city.world.network.bridgeCut;
	}

	/** Work arriving a second, as the clients are sending it. */
	get load() {
		return this.city.workload.rate;
	}

	/** Break something: a machine, a whole service, a zone, or the bridge. */
	fail = (target: string): Fault => {
		const { world } = this.city;
		if (target === 'bridge') {
			world.cutBridge();
			return { ok: true, said: 'the bridge to the west region is cut' };
		}
		const zone = /^zone:?([abc])$/.exec(target)?.[1] as Zone | undefined;
		if (zone) {
			world.killZone(zone);
			return { ok: true, said: `zone ${zone} is lost: every ward is damaged, none destroyed` };
		}
		if (MACHINES.some((m) => m.id === target)) {
			world.kill(target);
			return { ok: true, said: `${target} is down` };
		}
		const service = world.of(target as never);
		if (service.length) {
			service.forEach(world.kill);
			return { ok: true, said: `every ${target} is down` };
		}
		return { ok: false, error: `fail: no machine, service or zone called '${target}'` };
	};

	/** Take a stateless machine out of service, or put it back. */
	cordon = (machine: string, on: boolean) => this.city.cordon(machine, on);

	/** Move one slot to a shard, or (with no slot) spread them evenly. */
	rebalance = (slot?: number, to?: number) =>
		slot === undefined || to === undefined ? this.city.evenOut() : this.city.moveSlot(slot, to);

	/** What the control plane has decided, as lines to read. */
	report = (what: 'slots' | 'jobs'): string[] => {
		const control = this.city.controlView();
		if (!control) return ['the control plane is not up'];
		if (what === 'slots') {
			const { owners, move, version } = control.slots;
			const lines = Array.from({ length: SHARDS }, (_, shard) => {
				const mine = owners.flatMap((o, slot) => (o === shard ? [slot] : []));
				return `shard ${shard}: slots ${mine.join(' ') || '(none)'}`;
			});
			lines.push(
				move
					? `moving slot ${move.slot} from shard ${move.from} to shard ${move.to} (${move.step})`
					: `no move in progress (version ${version})`
			);
			return lines;
		}
		const jobs = [...control.orchestrator.jobs.values()].slice(-6);
		if (!jobs.length) return ['no job has been made yet'];
		return jobs.map(
			(j) =>
				`${j.name.padEnd(12)} ${j.done ? 'done' : 'running'} on ${j.node ?? '(not placed)'} epoch ${j.epoch}`
		);
	};

	repair = () => {
		this.city.world.repair();
	};
}

export const live = new Live();
