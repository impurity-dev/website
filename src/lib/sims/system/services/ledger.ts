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
import { construct, type Make } from '#lib/core/make';
import { Registry } from '#lib/core/registry';
import { apply as applyWrite, merge, read, seenBy, type Datum } from '#lib/sims/system/merge';
import type { LedgerEvent, Message, MoveStep } from '#lib/sims/system/messages';
import { homeOf, slotOf, SLOTS } from '#lib/sims/system/partition';
import type { Env } from '#lib/sims/system/env';
import { Group } from '#lib/sims/system/group';
import { ledgerMembers as ledgerMembersOf } from '#lib/sims/system/directory';
import type { Actor, Context } from '#lib/sims/system/cluster';

const OUTBOX_RETRY = 800;
const IN_FLIGHT = 12;
/** A checkpoint is written to the log this often, so a new leader need not start from the top. */
const CHECKPOINT = 40;

type Committed = { key: string; write: LedgerEvent['write']; at: number; poison: boolean };
type Checkpoint = { floor: number };
/** What the three kinds of entry that move a slot between shards say. */
type Freeze = { t: 'freeze'; slot: number; to: number };
type Adopt = { t: 'adopt'; slot: number; data: [string, Datum][]; ids: [string, string][] };
type Drop = { t: 'drop'; slot: number; to: number };

export type LedgerProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    self: string;
    shard: number;
    members: readonly string[];
    logMembers: readonly string[];
    env: Env;
};

export class Ledger implements Actor<Message> {
    protected readonly make: Make;
    readonly group: Group;
    readonly store = new Registry<Datum>({ what: 'datum' });
    /** Everything that has happened here, in order: what the outbox relays. */
    outbox: LedgerEvent[] = [];
    /** How much of the outbox is known to be in the log (learned through the checkpoints). */
    floor = 0;
    /** The writes that took effect here, with their keys: a repeat is told so, even after its slot moved. */
    readonly applied = new Registry<string>({ what: 'write' });
    /** The slots this shard holds; a slot being moved out is still held, but frozen. */
    readonly owned = new Set<number>();
    /** Slots frozen for a move out, with the move's id and where they are going. */
    readonly frozen = new Map<number, { id: string; to: number }>();
    /** Where slots that left went, so a caller that comes here is sent on. */
    readonly movedTo = new Map<number, number>();
    /** Moves already done here, by id: each step is safe to ask for again. */
    private readonly steps = new Set<string>();
    /** What to tell the control plane when a move's entry commits. */
    private readonly reports = new Registry<string>({ what: 'step' });
    /** A slot the leader has put a freeze in the log for, so no further write for it is taken. */
    private readonly freezing = new Set<number>();
    private readonly acks = new Set<string>();
    private readonly sentAt = new Registry<number>({ what: 'event' });
    private readonly pending = new Registry<string>({ what: 'write' });
    private ctx: Context<Message> | undefined;
    /** The log's members, for finding its leader. */
    private logLeader: string | undefined;
    private nextLog = 0;

    readonly self: string;
    readonly shard: number;
    private readonly logMembers: readonly string[];
    private readonly env: Env;

    constructor(props: LedgerProps) {
        this.make = props.make ?? construct;
        const { self, shard, members, logMembers, env } = props;
        this.self = self;
        this.shard = shard;
        this.logMembers = logMembers;
        this.env = env;
        this.group = this.make(Group, {
            make: this.make,
            name: `ledger-${shard}`,
            self,
            members,
            safety: env.safety,
            hooks: {
                committed: (_i, entry) => this.commit(entry.id, entry.data)
            }
        });
        this.resetSlots();
    }

    private resetSlots = () => {
        this.owned.clear();
        for (let slot = 0; slot < SLOTS; slot++) if (homeOf(slot) === this.shard) this.owned.add(slot);
        this.frozen.clear();
        this.movedTo.clear();
        this.steps.clear();
        this.reports.clear();
        this.freezing.clear();
        this.applied.clear();
    };

    /** Whether this shard takes reads and writes for the slot now. */
    serves = (slot: number) => this.owned.has(slot) && !this.frozen.has(slot);

    boot = (ctx: Context<Message>) => this.group.start(ctx);

    restart = (ctx: Context<Message>) => {
        this.ctx = ctx;
        // the log survives a crash; everything built from it is built again
        this.store.clear();
        this.resetSlots();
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
        if (message.type === 'move') return this.move(ctx, message);
        if (message.type === 'adopt') return this.takeSlot(ctx, message);
        if (message.type !== 'req') return;
        const { id, op } = message;
        const slot = slotOf(op.key);
        if (!this.owned.has(slot)) {
            // the slot is somewhere else: say where, as best this shard knows
            ctx.send(from, {
                type: 'res',
                id,
                ok: false,
                error: 'moved',
                shard: this.movedTo.get(slot) ?? homeOf(slot)
            });
            return;
        }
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
            const held = this.store.find(op.key);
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
        // a slot on its way out takes no more writes; the caller waits for it to land
        if (!this.serves(slot) || this.freezing.has(slot)) {
            ctx.send(from, { type: 'res', id, ok: false, error: 'busy' });
            return;
        }
        // a request repeated after it took effect changes nothing and is told so
        if (this.applied.has(id)) {
            this.env.metrics.dedupedWrites++;
            ctx.send(from, { type: 'res', id, ok: true });
            return;
        }
        this.pending.put(id, from);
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
        if (id.startsWith('mv:')) return this.moved(id, data as Freeze | Adopt | Drop);
        const { key, write, at, poison } = data as Committed;
        // a write that lands after its slot froze took no effect: it is told so, never acknowledged
        if (!this.serves(slotOf(key))) {
            const waiting = this.pending.find(id);
            if (waiting && this.ctx) {
                this.pending.delete(id);
                this.ctx.send(waiting, { type: 'res', id, ok: false, error: 'busy' });
            }
            return;
        }
        this.applied.put(id, key);
        const datum = applyWrite(this.store.find(key), write);
        this.store.put(key, datum);
        this.outbox.push({ id, key, write, datum, at, poison });
        this.env.journeys.reached(id, 'acked', this.ctx?.now ?? at);
        const from = this.pending.find(id);
        if (from && this.ctx) {
            this.pending.delete(id);
            this.ctx.send(from, { type: 'res', id, ok: true });
        }
    };

    // ── moving a slot to another shard ───────────────────────────────────────

    /** A step of a move, asked for by the control plane; asking again is always safe. */
    private move = (ctx: Context<Message>, m: Extract<Message, { type: 'move' }>) => {
        if (!this.group.leadingNow(ctx.now)) return;
        const { id, slot, step } = m;
        const done = (at: MoveStep) => ctx.send(m.report, { type: 'moved', id, step: at });
        if (step === 'freeze' && m.from === this.shard) {
            if (this.frozen.get(slot)?.id === id || this.steps.has(`drop:${id}`)) return done('freeze');
            // let what is in flight finish first; the next ask finds it quiet
            if (this.pending.size > 0 || !this.owned.has(slot)) return;
            this.freezing.add(slot);
            this.reports.put(`freeze:${id}`, m.report);
            this.group.propose(ctx, `mv:freeze:${id}`, {
                t: 'freeze',
                slot,
                to: m.to
            } satisfies Freeze);
        }
        if (step === 'handoff' && m.from === this.shard) {
            if (this.frozen.get(slot)?.id !== id) return;
            const data: [string, Datum][] = [...this.store].filter(([key]) => slotOf(key) === slot);
            const ids: [string, string][] = [...this.applied].filter(([, key]) => slotOf(key) === slot);
            for (const member of ledgerMembersOf(m.to))
                ctx.send(member, {
                    type: 'adopt',
                    id,
                    slot,
                    from: this.shard,
                    data,
                    ids,
                    report: m.report
                });
        }
        if (step === 'release' && m.from === this.shard) {
            if (this.steps.has(`drop:${id}`)) return done('release');
            this.reports.put(`drop:${id}`, m.report);
            this.group.propose(ctx, `mv:drop:${id}`, { t: 'drop', slot, to: m.to } satisfies Drop);
        }
    };

    /** The other shard's data for a slot arrives: take it into the log, then say so. */
    private takeSlot = (ctx: Context<Message>, m: Extract<Message, { type: 'adopt' }>) => {
        if (!this.group.leading) return;
        if (this.steps.has(`adopt:${m.id}`) && this.group.leadingNow(ctx.now)) {
            ctx.send(m.report, { type: 'moved', id: m.id, step: 'handoff' });
            return;
        }
        this.reports.put(`adopt:${m.id}`, m.report);
        this.group.propose(ctx, `mv:adopt:${m.id}`, {
            t: 'adopt',
            slot: m.slot,
            data: m.data,
            ids: m.ids
        } satisfies Adopt);
    };

    /** A committed entry of a move takes effect, here and in every copy. */
    private moved = (entry: string, data: Freeze | Adopt | Drop) => {
        const id = entry.slice(entry.indexOf(':', 3) + 1);
        const step = `${data.t}:${id}`;
        if (this.steps.has(step)) return;
        this.steps.add(step);
        if (data.t === 'freeze') {
            this.frozen.set(data.slot, { id, to: data.to });
            this.freezing.delete(data.slot);
        } else if (data.t === 'adopt') {
            for (const [key, datum] of data.data) {
                const held = this.store.find(key);
                this.store.put(key, held ? merge(held, datum) : datum);
            }
            for (const [write, key] of data.ids) this.applied.put(write, key);
            this.owned.add(data.slot);
            this.movedTo.delete(data.slot);
        } else {
            for (const key of [...this.store.names()]) if (slotOf(key) === data.slot) this.store.delete(key);
            for (const [write, key] of [...this.applied]) if (slotOf(key) === data.slot) this.applied.delete(write);
            this.owned.delete(data.slot);
            this.frozen.delete(data.slot);
            this.movedTo.set(data.slot, data.to);
        }
        const report = this.reports.find(step);
        if (report && this.ctx) {
            this.reports.delete(step);
            const at: MoveStep = data.t === 'freeze' ? 'freeze' : data.t === 'adopt' ? 'handoff' : 'release';
            this.ctx.send(report, { type: 'moved', id, step: at });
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
            this.sentAt.put(event.id, ctx.now);
            ctx.send(target, { type: 'produce', event });
            inFlight++;
        }
        // what is acknowledged from the bottom moves the floor up
        let floor = this.floor;
        while (floor < this.outbox.length && this.acks.has(this.outbox[floor].id)) floor++;
        if (floor - this.floor >= CHECKPOINT) {
            this.group.propose(ctx, `cp:${this.group.name}:${floor}`, {
                floor
            } satisfies Checkpoint);
        }
    };

    private produced = (id: string) => {
        this.sentAt.delete(id);
        this.acks.add(id);
    };
}
