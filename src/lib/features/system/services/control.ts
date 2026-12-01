/**
 * The control plane: three machines, one per zone, agreeing on a log (Raft). What it keeps
 * is small and matters most: who holds each lease, and at what epoch. Anything that must
 * have exactly one worker (a consumer for a partition, the one shipping to the other region)
 * holds a lease here and presents its epoch with everything it does, so work from a holder
 * that has been replaced is refused: it is fenced.
 */
import type { Message } from '../messages';
import type { Env } from '../env';
import { Group } from '../group';
import type { Actor, Context } from '../world';

export const LEASE_TTL = 3000;

type Lease = { holder: string; epoch: number; expires: number };
type Ask = { name: string; who: string; at: number };

export class Control implements Actor<Message> {
	readonly group: Group;
	/** What the committed log says, rebuilt by replaying it. */
	readonly leases = new Map<string, Lease>();
	private readonly pending = new Map<string, { from: string; name: string; who: string }>();
	private ctx: Context<Message> | undefined;

	constructor(
		readonly self: string,
		members: readonly string[],
		private readonly env: Env
	) {
		this.group = new Group('control', self, members, env.safety, {
			committed: (_i, entry) => this.apply(entry.id, entry.data as Ask | undefined)
		});
	}

	boot = (ctx: Context<Message>) => this.group.start(ctx);

	tick = (ctx: Context<Message>) => {
		this.ctx = ctx;
		this.group.tick(ctx);
	};

	restart = (ctx: Context<Message>) => {
		this.ctx = ctx;
		this.leases.clear();
		this.pending.clear();
		this.group.restart(ctx);
	};

	receive = (ctx: Context<Message>, from: string, message: Message) => {
		this.ctx = ctx;
		if (this.group.receive(ctx, from, message)) return;
		if (message.type !== 'lease?') return;
		if (!this.group.leading) {
			ctx.send(from, {
				type: 'lease',
				name: message.name,
				granted: false,
				epoch: 0,
				leader: this.group.leader
			});
			return;
		}
		const id = `${message.name}/${message.who}/${ctx.now}`;
		this.pending.set(id, { from, name: message.name, who: message.who });
		this.group.propose(ctx, id, {
			name: message.name,
			who: message.who,
			at: ctx.now
		} satisfies Ask);
	};

	/** Every member applies the same entries in the same order, so each reaches the same answer. */
	private apply = (id: string | undefined, ask: Ask | undefined) => {
		if (!id || !ask) return;
		const held = this.leases.get(ask.name);
		let granted: boolean;
		if (held && held.expires > ask.at && held.holder !== ask.who) granted = false;
		else {
			granted = true;
			const epoch =
				held?.holder === ask.who && held.expires > ask.at ? held.epoch : (held?.epoch ?? 0) + 1;
			if (epoch !== held?.epoch) this.env.safety.granted(ask.name, epoch, ask.who);
			this.leases.set(ask.name, { holder: ask.who, epoch, expires: ask.at + LEASE_TTL });
		}
		const waiting = this.pending.get(id);
		if (!waiting || !this.ctx) return;
		this.pending.delete(id);
		const now = this.leases.get(ask.name)!;
		this.ctx.send(waiting.from, {
			type: 'lease',
			name: ask.name,
			granted,
			epoch: now.epoch,
			holder: now.holder
		});
	};
}
