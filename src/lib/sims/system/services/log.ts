/**
 * The event log: three brokers, one per zone, agreeing on one log (Raft). Events are
 * appended once however often they are offered (the id is the key), and read back by
 * partition and offset. A partition's order is the log's order. Simplification, said plainly:
 * the three partitions share one consensus group, so order is total across them; a real
 * system gives each partition its own leader.
 */
import { construct, type Make } from '#lib/core/make';
import { Registry } from '#lib/core/registry';
import type { LedgerEvent, LogRecord, Message } from '#lib/sims/system/messages';
import type { Env } from '#lib/sims/system/env';
import { Group } from '#lib/sims/system/group';
import { PARTITIONS, partitionOf } from '#lib/sims/system/partition';
import type { Actor, Context } from '#lib/sims/system/cluster';

const PAGE = 24;

export type EventLogProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    self: string;
    members: readonly string[];
    env: Env;
};

export class EventLog implements Actor<Message> {
    protected readonly make: Make;
    readonly group: Group;
    /** Each partition, rebuilt from the committed log. */
    readonly partitions: LogRecord[][] = Array.from({ length: PARTITIONS }, () => []);
    private readonly pending = new Registry<string>({ what: 'record' });
    private ctx: Context<Message> | undefined;

    readonly self: string;
    private readonly env: Env;

    constructor(props: EventLogProps) {
        this.make = props.make ?? construct;
        const { self, members, env } = props;
        this.self = self;
        this.env = env;
        this.group = this.make(Group, {
            make: this.make,
            name: 'log',
            self,
            members,
            safety: env.safety,
            hooks: {
                committed: (_i, entry) => this.commit(entry.id, entry.data as LedgerEvent | undefined)
            }
        });
    }

    boot = (ctx: Context<Message>) => this.group.start(ctx);

    restart = (ctx: Context<Message>) => {
        this.ctx = ctx;
        this.partitions.forEach((p) => (p.length = 0));
        this.pending.clear();
        this.group.restart(ctx);
    };

    tick = (ctx: Context<Message>) => {
        this.ctx = ctx;
        this.group.tick(ctx);
    };

    receive = (ctx: Context<Message>, from: string, message: Message) => {
        this.ctx = ctx;
        if (this.group.receive(ctx, from, message)) return;
        if (message.type === 'produce') {
            const { event } = message;
            if (!this.group.leading) {
                ctx.send(from, {
                    type: 'res',
                    id: event.id,
                    ok: false,
                    error: 'not-leader',
                    leader: this.group.leader
                });
                return;
            }
            if (this.group.has(event.id)) {
                // offered again: already in the log
                this.env.metrics.duplicatesAtLog++;
                ctx.send(from, { type: 'produced', id: event.id });
                return;
            }
            this.pending.put(event.id, from);
            this.group.propose(ctx, event.id, event);
            return;
        }
        if (message.type === 'fetch') {
            const { partition, offset } = message;
            if (!this.group.leadingNow(ctx.now)) {
                ctx.send(from, {
                    type: 'records',
                    partition,
                    offset,
                    records: [],
                    end: -1,
                    leader: this.group.leader
                });
                return;
            }
            const all = this.partitions[partition];
            ctx.send(from, {
                type: 'records',
                partition,
                offset,
                records: all.slice(offset, offset + PAGE),
                end: all.length
            });
        }
    };

    private commit = (id: string | undefined, event: LedgerEvent | undefined) => {
        if (!id || !event) return;
        const partition = this.partitions[partitionOf(event.key)];
        partition.push({ offset: partition.length, event });
        this.env.journeys.reached(event.id, 'logged', this.ctx?.now ?? event.at);
        const from = this.pending.find(id);
        if (from && this.ctx) {
            this.pending.delete(id);
            this.ctx.send(from, { type: 'produced', id });
        }
    };
}
