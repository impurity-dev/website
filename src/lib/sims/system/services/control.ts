/**
 * The control plane: three machines, one per zone, agreeing on a log (Raft). What it keeps
 * is small and matters most: who holds each lease, and at what epoch. Anything that must
 * have exactly one worker (a consumer for a partition, the one shipping to the other region)
 * holds a lease here and presents its epoch with everything it does, so work from a holder
 * that has been replaced is refused: it is fenced.
 */
import { construct, type Make } from '#lib/core/make';
import { Registry } from '#lib/core/registry';
import type { Message } from '#lib/sims/system/messages';
import type { Env } from '#lib/sims/system/env';
import { Group } from '#lib/sims/system/group';
import { ledgerMembers } from '#lib/sims/system/directory';
import { SHARDS, SLOTS } from '#lib/sims/system/partition';
import type { Actor, Context } from '#lib/sims/system/cluster';
import type { AppName, InstanceReport } from './fleet';
import { Orchestrator, type OrchEntry } from './orchestrator';
import { SlotMap, type MapEntry } from './rebalance';

export const LEASE_TTL = 3000;
/** How often the leader looks at what differs from what is wanted. */
const PLAN_EVERY = 500;

type Lease = { holder: string; epoch: number; expires: number };
type Ask = { t: 'lease'; name: string; who: string; at: number };
type Entry = Ask | OrchEntry | MapEntry;
export type Said = { ok: boolean; said: string };

export type ControlProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    self: string;
    members: readonly string[];
    env: Env;
};

export class Control implements Actor<Message> {
    protected readonly make: Make;
    readonly group: Group;
    /** What the committed log says, rebuilt by replaying it. */
    readonly leases = new Registry<Lease>({ what: 'lease' });
    private readonly pending = new Registry<{ from: string; name: string; who: string }>({
        what: 'request'
    });
    /** Who is placed where and what runs: the orchestrator's state, as committed. */
    readonly orchestrator: Orchestrator;
    /** Which shard holds each slot, and any move in progress. */
    readonly slots: InstanceType<typeof SlotMap>;
    private ctx: Context<Message> | undefined;
    private since = 0;
    private wasLeading = false;
    private lastPlan = 0;
    private readonly noted = new Set<string>();

    readonly self: string;
    private readonly env: Env;

    constructor(props: ControlProps) {
        this.make = props.make ?? construct;
        this.slots = this.make(SlotMap);
        const { self, members, env } = props;
        this.self = self;
        this.env = env;
        this.orchestrator = this.make(Orchestrator, { make: this.make, safety: env.safety });
        this.group = this.make(Group, {
            make: this.make,
            name: 'control',
            self,
            members,
            safety: env.safety,
            hooks: {
                committed: (_i, entry) => this.apply(entry.id, entry.data as Entry | undefined)
            }
        });
    }

    boot = (ctx: Context<Message>) => this.group.start(ctx);

    tick = (ctx: Context<Message>) => {
        this.ctx = ctx;
        this.group.tick(ctx);
        const leading = this.group.leadingNow(ctx.now);
        if (leading && !this.wasLeading) {
            // it has heard no one yet: it judges nothing until it has
            this.since = ctx.now;
            this.orchestrator.forgetHearing();
        }
        this.wasLeading = leading;
        if (leading && ctx.now - this.lastPlan >= PLAN_EVERY) {
            this.lastPlan = ctx.now;
            this.plan(ctx);
        }
    };

    restart = (ctx: Context<Message>) => {
        this.ctx = ctx;
        this.leases.clear();
        this.pending.clear();
        this.noted.clear();
        this.orchestrator.reset();
        this.slots.reset();
        this.wasLeading = false;
        this.group.restart(ctx);
    };

    receive = (ctx: Context<Message>, from: string, message: Message) => {
        this.ctx = ctx;
        if (this.group.receive(ctx, from, message)) return;
        if (message.type === 'beat') return this.beat(ctx, from, message.node, message.instances);
        if (message.type === 'job-done') return this.finished(ctx, message);
        if (message.type === 'moved') return this.landed(ctx, message);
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
        this.pending.put(id, { from, name: message.name, who: message.who });
        this.group.propose(ctx, id, {
            t: 'lease',
            name: message.name,
            who: message.who,
            at: ctx.now
        } satisfies Ask);
    };

    /** Every member applies the same entries in the same order, so each reaches the same answer. */
    private apply = (id: string | undefined, entry: Entry | undefined) => {
        if (!id || !entry) return;
        if (entry.t === 'lease') return this.lease(id, entry);
        if (entry.t === 'move-begin' || entry.t === 'move-step' || entry.t === 'move-end' || entry.t === 'even') return this.slots.apply(entry);
        this.orchestrator.apply(entry);
    };

    private lease = (id: string, ask: Ask) => {
        const held = this.leases.find(ask.name);
        let granted: boolean;
        if (held && held.expires > ask.at && held.holder !== ask.who) granted = false;
        else {
            granted = true;
            const epoch = held?.holder === ask.who && held.expires > ask.at ? held.epoch : (held?.epoch ?? 0) + 1;
            if (epoch !== held?.epoch) this.env.safety.granted(ask.name, epoch, ask.who);
            this.leases.put(ask.name, { holder: ask.who, epoch, expires: ask.at + LEASE_TTL });
        }
        const waiting = this.pending.find(id);
        if (!waiting || !this.ctx) return;
        this.pending.delete(id);
        const now = this.leases.find(ask.name)!;
        this.ctx.send(waiting.from, {
            type: 'lease',
            name: ask.name,
            granted,
            epoch: now.epoch,
            holder: now.holder
        });
    };

    // ── the orchestrator and the rebalancer ──────────────────────────────────

    private beat = (ctx: Context<Message>, from: string, node: string, instances: InstanceReport[] | undefined) => {
        this.orchestrator.heard(node, ctx.now, instances);
        if (!this.group.leadingNow(ctx.now)) return;
        ctx.send(from, {
            type: 'orders',
            leader: this.self,
            revision: this.group.node.commitIndex,
            ...this.orchestrator.ordersFor(node)
        });
    };

    private finished = (ctx: Context<Message>, m: Extract<Message, { type: 'job-done' }>) => {
        if (!this.group.leadingNow(ctx.now)) return;
        if (!this.orchestrator.current(m.name, m.node, m.epoch)) {
            // from a machine that no longer has the job: fenced, and not counted
            if (this.orchestrator.jobs.has(m.name)) this.orchestrator.fenced++;
            return;
        }
        this.group.propose(ctx, `jd:${m.name}:${m.epoch}`, {
            t: 'job-done',
            name: m.name,
            node: m.node,
            epoch: m.epoch
        } satisfies OrchEntry);
    };

    /** A shard says a step of the move has taken effect in its own log. */
    private landed = (ctx: Context<Message>, m: Extract<Message, { type: 'moved' }>) => {
        const move = this.slots.move;
        if (!this.group.leadingNow(ctx.now) || !move || move.id !== m.id || move.step !== m.step) return;
        const next = this.slots.after(m.step);
        if (next)
            this.group.propose(ctx, `mvs:${m.id}:${next}`, {
                t: 'move-step',
                id: m.id,
                step: next
            });
        else this.group.propose(ctx, `mve:${m.id}`, { t: 'move-end', id: m.id });
    };

    private plan = (ctx: Context<Message>) => {
        for (const p of this.orchestrator.plan(ctx.now, this.since, {
            random: ctx.random,
            load: this.env.load,
            note: (key, kind, text) => {
                if (this.noted.has(key)) return;
                this.noted.add(key);
                ctx.log(kind, text);
            }
        }))
            this.group.propose(ctx, p.id, p.data);
        const { move } = this.slots;
        if (move) {
            for (const member of ledgerMembers(move.from))
                ctx.send(member, {
                    type: 'move',
                    id: move.id,
                    slot: move.slot,
                    from: move.from,
                    to: move.to,
                    step: move.step,
                    report: this.self
                });
        } else if (this.slots.even) {
            const next = this.slots.evening();
            if (next)
                this.group.propose(ctx, `mb:${next.slot}:${next.to}:${this.slots.version}`, {
                    t: 'move-begin',
                    id: `${next.slot}-${next.to}-${this.slots.version}`,
                    ...next
                });
            else this.group.propose(ctx, `ev:${this.slots.version}:off`, { t: 'even', on: false });
        }
    };

    // ── what an operator can ask (served by the leader) ──────────────────────

    /** Take a stateless machine out of service, or put it back. */
    cordon = (ctx: Context<Message>, id: string, on: boolean, drain = false): Said => {
        if (!this.group.leadingNow(ctx.now)) return { ok: false, said: 'the control plane has no leader' };
        const why = on ? this.orchestrator.mayCordon(id) : undefined;
        if (why) return { ok: false, said: why };
        this.group.propose(ctx, `cd:${id}:${on}:${ctx.now}`, { t: 'cordon', id, on, drain });
        return {
            ok: true,
            said: on ? (drain ? `${id} is being drained` : `${id} is being taken out of service`) : `${id} is being put back`
        };
    };

    /** Roll an app out to another version (or back to the last). */
    release = (ctx: Context<Message>, app: AppName, version: string): Said => {
        if (!this.group.leadingNow(ctx.now)) return { ok: false, said: 'the control plane has no leader' };
        const held = this.orchestrator.fleet.apps.find(app);
        if (!held) return { ok: false, said: `no app called '${app}'` };
        if (held.version === version) return { ok: false, said: `${app} is already at ${version}` };
        this.group.propose(ctx, `dp:${app}:${version}:${ctx.now}`, {
            t: 'app-deploy',
            app,
            version
        });
        ctx.log('rollout', `rolling out ${app} ${version}`);
        return { ok: true, said: `rolling out ${app} ${version}` };
    };

    /** Set how many of an app should run. */
    scale = (ctx: Context<Message>, app: AppName, replicas: number): Said => {
        if (!this.group.leadingNow(ctx.now)) return { ok: false, said: 'the control plane has no leader' };
        if (!this.orchestrator.fleet.apps.has(app)) return { ok: false, said: `no app called '${app}'` };
        const n = Math.max(0, Math.min(16, Math.round(replicas)));
        this.group.propose(ctx, `sc:${app}:${n}:${ctx.now}`, { t: 'app-scale', app, replicas: n });
        return { ok: true, said: `${app} is being scaled to ${n}` };
    };

    /** Move one slot to another shard. */
    beginMove = (ctx: Context<Message>, slot: number, to: number): Said => {
        if (!this.group.leadingNow(ctx.now)) return { ok: false, said: 'the control plane has no leader' };
        if (!Number.isInteger(slot) || slot < 0 || slot >= SLOTS) return { ok: false, said: `there are slots 0 to ${SLOTS - 1}` };
        if (!Number.isInteger(to) || to < 0 || to >= SHARDS) return { ok: false, said: `there are shards 0 to ${SHARDS - 1}` };
        const from = this.slots.owners[slot];
        if (from === to) return { ok: false, said: `slot ${slot} is already on shard ${to}` };
        if (this.slots.move) return { ok: false, said: 'a slot is already being moved' };
        this.group.propose(ctx, `mb:${slot}:${to}:${this.slots.version}`, {
            t: 'move-begin',
            id: `${slot}-${to}-${this.slots.version}`,
            slot,
            from,
            to
        });
        return { ok: true, said: `slot ${slot} is moving from shard ${from} to shard ${to}` };
    };

    /** Spread the slots evenly, one move at a time. */
    evenOut = (ctx: Context<Message>): Said => {
        if (!this.group.leadingNow(ctx.now)) return { ok: false, said: 'the control plane has no leader' };
        this.group.propose(ctx, `ev:${this.slots.version}:${ctx.now}`, { t: 'even', on: true });
        return { ok: true, said: 'the slots will be spread evenly' };
    };
}
