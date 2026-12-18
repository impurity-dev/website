/**
 * A few machines agreeing on one log (Raft), as one machine sees it: the node, the wrapping
 * of its messages, and what it learns of who leads.
 */
import { construct, type Make } from '#lib/core/make';
import { RaftNode, type Entry, type RaftContext } from './raft';
import type { Message } from './messages';
import type { Safety } from './safety';
import type { Context } from './cluster';

export type GroupHooks = {
    committed: (index: number, entry: Entry) => void;
    elected?: () => void;
};

export type GroupProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    name: string;
    self: string;
    members: readonly string[];
    safety: Safety;
    hooks: GroupHooks;
};

export class Group {
    protected readonly make: Make;
    readonly node: RaftNode;

    readonly name: string;
    private readonly safety: Safety;
    private readonly hooks: GroupHooks;

    constructor(props: GroupProps) {
        this.make = props.make ?? construct;
        const { name, self, members, safety, hooks } = props;
        this.name = name;
        this.safety = safety;
        this.hooks = hooks;
        this.node = this.make(RaftNode, {
            id: self,
            peers: members.filter((m) => m !== self),
            hooks: {
                committed: (node, index, entry) => {
                    safety.committed(name, index, entry);
                    hooks.committed(index, entry);
                },
                elected: (node) => {
                    safety.elected(name, node);
                    hooks.elected?.();
                }
            }
        });
    }

    private adapt = (ctx: Context<Message>): RaftContext => ({
        now: ctx.now,
        random: ctx.random,
        send: (_from, to, message) => ctx.send(to, { type: 'raft', group: this.name, message }),
        log: (kind, text) => ctx.log(kind, text)
    });

    start = (ctx: Context<Message>) => this.node.resetElectionTimer(this.adapt(ctx));
    tick = (ctx: Context<Message>) => this.node.tick(this.adapt(ctx));
    restart = (ctx: Context<Message>) => this.node.restart(this.adapt(ctx));
    propose = (ctx: Context<Message>, id: string, data?: unknown) => this.node.propose(this.adapt(ctx), id, data);

    /** Take a message if it is this group's; says whether it was. */
    receive = (ctx: Context<Message>, from: string, message: Message): boolean => {
        if (message.type !== 'raft' || message.group !== this.name) return false;
        this.node.receive(this.adapt(ctx), from, message.message);
        return true;
    };

    get leader() {
        return this.node.leader;
    }
    get leading() {
        return this.node.role === 'leader';
    }
    /** Leading, and in touch with a majority: safe to answer from its own copy. */
    leadingNow = (now: number) => this.node.leading(now);

    /** Whether `id` has been committed here. */
    has = (id: string) => this.node.applied.has(id);
}
