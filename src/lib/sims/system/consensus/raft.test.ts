/** Each of Raft's rules on its own, so that breaking any one of them fails a test. */
import { describe, expect, it } from 'vitest';
import { RaftNode, type RaftHooks } from './raft';
import type { RaftContext as Context, RaftMessage as Message } from './raft';

type NodeId = string;

const IDS = ['a', 'b', 'c', 'd', 'e'];

const setup = (hooks: Partial<RaftHooks> = {}) => {
    const sent: { from: NodeId; to: NodeId; message: Message }[] = [];
    const ctx: Context = {
        now: 10_000,
        random: () => 0.5,
        send: (from, to, message) => sent.push({ from, to, message }),
        log: () => {}
    };
    const node = new RaftNode({
        id: 'a',
        peers: IDS.slice(1),
        hooks: {
            committed: () => {},
            elected: () => {},
            ...hooks
        }
    });
    node.resetElectionTimer(ctx);
    const reply = () => sent.at(-1)!.message;
    const ask = (from: NodeId, term: number, lastIndex = 9, lastTerm = 9, pre = false) => {
        node.receive(ctx, from, { type: 'vote?', term, lastIndex, lastTerm, pre });
        return reply() as Extract<Message, { type: 'vote' }>;
    };
    const append = (term: number, prevIndex: number, prevTerm: number, terms: number[], commit = 0, from = 'b') => {
        const entries = terms.map((t, i) => ({ term: t, id: `t${t}-${prevIndex + i + 1}` }));
        node.receive(ctx, from, { type: 'append', term, prevIndex, prevTerm, entries, commit });
        return reply() as Extract<Message, { type: 'appended' }>;
    };
    const wait = (ms: number) => {
        ctx.now += ms;
        node.tick(ctx);
    };
    /** Win a real election from wherever the node is. */
    const elect = () => {
        wait(5000);
        for (const pre of [true, false]) {
            const term = node.term + (pre ? 1 : 0);
            for (const peer of ['b', 'c']) node.receive(ctx, peer, { type: 'vote', term, granted: true, pre });
        }
    };
    const acknowledge = (peer: NodeId, match: number) => node.receive(ctx, peer, { type: 'appended', term: node.term, ok: true, match });
    return { node, ctx, sent, ask, append, wait, elect, acknowledge };
};

describe('voting', () => {
    it('gives one vote a term', () => {
        const { ask } = setup();
        expect(ask('b', 1).granted).toBe(true);
        expect(ask('c', 1).granted).toBe(false);
        expect(ask('c', 2).granted).toBe(true);
    });

    it('remembers its vote through a crash', () => {
        const { node, ctx, ask } = setup();
        ask('b', 3);
        node.restart(ctx);
        expect(ask('c', 3).granted).toBe(false);
        expect(node.term).toBe(3);
    });

    it('refuses a candidate whose log is behind its own', () => {
        const { append, ask } = setup();
        append(2, 0, 0, [1, 2]);
        expect(ask('c', 3, 5, 1).granted).toBe(false);
        expect(ask('c', 4, 1, 2).granted).toBe(false);
        expect(ask('c', 5, 2, 2).granted).toBe(true);
    });

    it('grants no pre-vote while it still hears from a leader, and takes no term from one', () => {
        const { node, append, ask, ctx } = setup();
        append(1, 0, 0, []);
        expect(ask('c', 9, 9, 9, true).granted).toBe(false);
        expect(node.term).toBe(1);
        ctx.now += 3000;
        expect(ask('c', 9, 9, 9, true).granted).toBe(true);
        expect(node.term).toBe(1);
    });

    it('only campaigns for real once a majority would vote for it', () => {
        const { node, wait, ctx } = setup();
        wait(5000);
        expect([node.role, node.term]).toEqual(['pre-candidate', 0]);
        node.receive(ctx, 'b', { type: 'vote', term: 1, granted: true, pre: true });
        expect(node.role).toBe('pre-candidate');
        node.receive(ctx, 'c', { type: 'vote', term: 1, granted: true, pre: true });
        expect([node.role, node.term]).toEqual(['candidate', 1]);
    });

    it('needs a majority to lead: the same voter twice counts once', () => {
        const { node, wait, ctx } = setup();
        wait(5000);
        for (const peer of ['b', 'b', 'b']) node.receive(ctx, peer, { type: 'vote', term: 1, granted: true, pre: true });
        expect(node.role).toBe('pre-candidate');
    });
});

describe('replication', () => {
    it('refuses an append that does not join on to its log', () => {
        const { node, append } = setup();
        append(1, 0, 0, [1]);
        const refused = append(1, 3, 1, [1]);
        expect(refused.ok).toBe(false);
        expect(refused.match).toBe(1);
        expect(node.log).toHaveLength(1);
    });

    it('overwrites a conflicting tail, but never truncates on a stale, shorter append', () => {
        const { node, append } = setup();
        append(1, 0, 0, [1, 1, 1]);
        append(1, 0, 0, [1]);
        expect(node.log).toHaveLength(3);
        append(2, 1, 1, [2], 0, 'c');
        expect(node.log.map((e) => e.term)).toEqual([1, 2]);
    });

    it('ignores a leader from an older term', () => {
        const { node, append } = setup();
        append(5, 0, 0, [5]);
        expect(append(4, 0, 0, [4]).ok).toBe(false);
        expect(node.log[0].term).toBe(5);
    });

    it('commits only what it knows matches, however far the leader has got', () => {
        const { node, append } = setup();
        append(1, 0, 0, [1, 1], 50);
        expect(node.commitIndex).toBe(2);
    });
});

describe('leading', () => {
    it('commits once a majority holds an entry, not before', () => {
        const { node, elect, acknowledge, ctx } = setup();
        elect();
        const index = node.propose(ctx, 'w1')!;
        acknowledge('b', index);
        expect(node.commitIndex).toBe(0);
        acknowledge('c', index);
        expect(node.commitIndex).toBe(index);
        expect(node.applied.has('w1')).toBe(true);
    });

    it('never commits an earlier term’s entry by counting copies (figure 8)', () => {
        const { node, append, elect, acknowledge } = setup();
        append(1, 0, 0, [1]);
        elect();
        acknowledge('b', 1);
        acknowledge('c', 1);
        expect(node.commitIndex).toBe(0);
        // an entry of its own term, on a majority, takes the old one with it
        acknowledge('b', 2);
        acknowledge('c', 2);
        expect(node.commitIndex).toBe(2);
    });

    it('appends a retried write once', () => {
        const { node, elect, ctx } = setup();
        elect();
        expect(node.propose(ctx, 'w1')).toBe(node.propose(ctx, 'w1'));
        expect(node.log.filter((e) => e.id === 'w1')).toHaveLength(1);
    });

    it('finds a write by its place in the log through many writes, and forgets one a conflict dropped', () => {
        const { node, elect, ctx } = setup();
        elect();
        const places = ['w1', 'w2', 'w3'].map((id) => node.propose(ctx, id));
        expect(places).toEqual([places[0], places[0]! + 1, places[0]! + 2]);
        expect(node.propose(ctx, 'w2')).toBe(places[1]);
        node.log.length = places[1]! - 1;
        node.log.push({ term: 9, id: 'other' });
        expect(node.propose(ctx, 'w3')).toBe(node.lastIndex);
        expect(node.log.filter((e) => e.id === 'w3')).toHaveLength(1);
    });

    it('steps down when it stops hearing from a majority', () => {
        const { node, elect, wait } = setup();
        elect();
        wait(3000);
        expect(node.role).toBe('follower');
    });

    it('steps down on seeing a higher term', () => {
        const { node, elect, ctx } = setup();
        elect();
        node.receive(ctx, 'b', { type: 'appended', term: node.term + 1, ok: false, match: 0 });
        expect(node.role).toBe('follower');
    });
});
