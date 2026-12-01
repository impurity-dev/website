/**
 * The ledger: the system of record, in three shards. Each shard is three machines, one per
 * zone, agreeing on a log; one leads and takes the writes, the others copy it and can
 * answer reads from a copy that may be behind (replication lag). A write is acknowledged
 * only once a majority has it, so losing any one zone loses nothing acknowledged, and a
 * leader cut off from the others cannot commit a thing: its term is its fence.
 *
 * Each committed write also lands in the shard's outbox in the same step, so the record of
 * what happened and the message saying so can never disagree. The leader relays the outbox
 * to the event log at least once; the log drops repeats.
 */
import { apply as applyWrite, read, seenBy, type Datum } from '../merge';
import type { LedgerEvent, Message } from '../messages';
import type { Env } from '../env';
import { Group } from '../group';
import type { Actor, Context } from '../world';

const OUTBOX_RETRY = 800;
const IN_FLIGHT = 12;
/** A checkpoint is written to the log this often, so a new leader need not start from the top. */
const CHECKPOINT = 40;

type Committed = { key: string; write: LedgerEvent['write']; at: number; poison: boolean };
type Checkpoint = { floor: number };

export class Ledger implements Actor<Message> {
	readonly group: Group;
	readonly store = new Map<string, Datum>();
	/** Everything that has happened here, in order: what the outbox relays. */
	outbox: LedgerEvent[] = [];
	/** How much of the outbox is known to be in the log (learned through the checkpoints). */
	floor = 0;
	private readonly acks = new Set<string>();
	private readonly sentAt = new Map<string, number>();
	private readonly pending = new Map<string, string>();
	private ctx: Context<Message> | undefined;
	/** The log's members, for finding its leader. */
	private logLeader: string | undefined;
	private nextLog = 0;

	constructor(
		readonly self: string,
		readonly shard: number,
		members: readonly string[],
		private readonly logMembers: readonly string[],
		private readonly env: Env
	) {
		this.group = new Group(`ledger-${shard}`, self, members, env.safety, {
			committed: (_i, entry) => this.commit(entry.id, entry.data)
		});
	}

	boot = (ctx: Context<Message>) => this.group.start(ctx);

	restart = (ctx: Context<Message>) => {
		this.ctx = ctx;
		// the log survives a crash; everything built from it is built again
		this.store.clear();
		this.outbox = [];
		this.floor = 0;
		this.acks.clear();
		this.sentAt.clear();
		this.pending.clear();
		this.group.restart(ctx);
	};

	tick = (ctx: Context<Message>) => {
		this.ctx = ctx;
		this.group.tick(ctx);
		if (this.group.leadingNow(ctx.now)) this.relay(ctx);
	};

	receive = (ctx: Context<Message>, from: string, message: Message) => {
		this.ctx = ctx;
		if (this.group.receive(ctx, from, message)) return;
		if (message.type === 'produced') {
			this.logLeader = from;
			return this.produced(message.id);
		}
		if (message.type === 'res') {
			// the log would not take it: it may have a new leader
			this.sentAt.delete(message.id);
			this.logLeader = message.leader;
			if (!message.leader) this.nextLog++;
			return;
		}
		if (message.type !== 'req') return;
		const { id, op } = message;
		if (op.kind === 'read') {
			const strong = message.consistency !== 'any';
			if (strong && !this.group.leadingNow(ctx.now)) {
				ctx.send(from, {
					type: 'res',
					id,
					ok: false,
					error: 'not-leader',
					leader: this.group.leader
				});
				return;
			}
			const held = this.store.get(op.key);
			ctx.send(from, {
				type: 'res',
				id,
				ok: true,
				value: held ? read(held) : '',
				vv: seenBy(held),
				stale: !this.group.leadingNow(ctx.now)
			});
			return;
		}
		if (!this.group.leading) {
			ctx.send(from, {
				type: 'res',
				id,
				ok: false,
				error: 'not-leader',
				leader: this.group.leader
			});
			return;
		}
		// a request repeated after it took effect changes nothing and is told so
		if (this.group.has(id)) {
			this.env.metrics.dedupedWrites++;
			ctx.send(from, { type: 'res', id, ok: true });
			return;
		}
		this.pending.set(id, from);
		this.group.propose(ctx, id, {
			key: op.key,
			write: op.write,
			at: ctx.now,
			poison: id.endsWith('!')
		} satisfies Committed);
	};

	/** A committed entry takes effect, here and in every copy. */
	private commit = (id: string | undefined, data: unknown) => {
		if (!id || !data) return;
		if (id.startsWith('cp:')) {
			this.floor = Math.max(this.floor, (data as Checkpoint).floor);
			return;
		}
		const { key, write, at, poison } = data as Committed;
		const datum = applyWrite(this.store.get(key), write);
		this.store.set(key, datum);
		this.outbox.push({ id, key, write, datum, at, poison });
		const from = this.pending.get(id);
		if (from && this.ctx) {
			this.pending.delete(id);
			this.ctx.send(from, { type: 'res', id, ok: true });
		}
	};

	// ── the outbox ───────────────────────────────────────────────────────────

	private relay = (ctx: Context<Message>) => {
		const target = this.logLeader ?? this.logMembers[this.nextLog % this.logMembers.length];
		let inFlight = this.sentAt.size;
		for (const [id, at] of this.sentAt) {
			if (ctx.now - at >= OUTBOX_RETRY) {
				// no answer: the log's leader may have moved
				this.logLeader = undefined;
				this.nextLog++;
				this.sentAt.delete(id);
				inFlight--;
			}
		}
		let i = this.floor;
		while (inFlight < IN_FLIGHT && i < this.outbox.length) {
			const event = this.outbox[i++];
			if (this.acks.has(event.id) || this.sentAt.has(event.id)) continue;
			this.sentAt.set(event.id, ctx.now);
			ctx.send(target, { type: 'produce', event });
			inFlight++;
		}
		// what is acknowledged from the bottom moves the floor up
		let floor = this.floor;
		while (floor < this.outbox.length && this.acks.has(this.outbox[floor].id)) floor++;
		if (floor - this.floor >= CHECKPOINT) {
			this.group.propose(ctx, `cp:${this.group.name}:${floor}`, { floor } satisfies Checkpoint);
		}
	};

	private produced = (id: string) => {
		this.sentAt.delete(id);
		this.acks.add(id);
	};
}
