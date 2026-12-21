/**
 * Raft (Ongaro & Ousterhout), as the database tier runs it: randomized election timeouts,
 * leader election with the up-to-date-log rule, log replication with the consistency
 * check and conflict truncation, and commitment only of current-term entries by majority.
 * Two refinements from the dissertation: **pre-vote**, so a node returning from isolation
 * cannot depose a healthy leader with an inflated term, and **check-quorum**, so a leader
 * cut off from the majority steps down instead of carrying on as though it still led.
 */
export type NodeId = string;

/** A log entry: which command, and any payload it carries to the replicas. */
export type Entry = {
    term: number;
    /** Which command this is; none for a new leader's no-op. */
    id: string | undefined;
    data?: unknown;
};

export type RaftMessage =
    | { type: 'vote?'; term: number; lastIndex: number; lastTerm: number; pre: boolean }
    | { type: 'vote'; term: number; granted: boolean; pre: boolean }
    | {
          type: 'append';
          term: number;
          prevIndex: number;
          prevTerm: number;
          entries: Entry[];
          commit: number;
      }
    | { type: 'appended'; term: number; ok: boolean; match: number };

/** What a node can do: say something, and tell what happened. */
export type RaftContext = {
    now: number;
    random: () => number;
    send: (from: NodeId, to: NodeId, message: RaftMessage) => void;
    log: (kind: 'election', text: string) => void;
};

type Context = RaftContext;
type Message = RaftMessage;

export type Role = 'follower' | 'pre-candidate' | 'candidate' | 'leader';

const RAFT = {
    heartbeat: 300,
    election: [1400, 2600] as const,
    batch: 128
} as const;

/** Called as entries become committed, and as a node takes over. */
export type RaftHooks = {
    committed: (node: RaftNode, index: number, entry: Entry) => void;
    elected: (node: RaftNode) => void;
};

type Persistent = { term: number; votedFor: NodeId | undefined; log: Entry[] };

export type RaftNodeProps = {
    id: NodeId;
    peers: readonly NodeId[];
    hooks: RaftHooks;
};

export class RaftNode {
    // on disk: survives a crash
    term = 0;
    votedFor: NodeId | undefined;
    /** One-based in the protocol: `log[i - 1]` is entry `i`. */
    log: Entry[] = [];

    // in memory: lost in a crash
    role: Role = 'follower';
    leader: NodeId | undefined;
    commitIndex = 0;
    private votes = new Set<NodeId>();
    private electionDue = 0;
    private heartbeatDue = 0;
    private heardFromLeader = -Infinity;
    readonly nextIndex = new Map<NodeId, number>();
    readonly matchIndex = new Map<NodeId, number>();
    private readonly lastAck = new Map<NodeId, number>();
    /** The state machine: which writes have taken effect. Rebuilt by replaying the log. */
    applied = new Set<string>();

    readonly id: NodeId;
    readonly peers: readonly NodeId[];
    private readonly hooks: RaftHooks;

    constructor(props: RaftNodeProps) {
        const { id, peers, hooks } = props;
        this.id = id;
        this.peers = peers;
        this.hooks = hooks;
    }

    get majority() {
        return Math.floor((this.peers.length + 1) / 2) + 1;
    }

    get lastIndex() {
        return this.log.length;
    }

    /** Where each id sits (one-based), kept up to the log lazily so a retry is a lookup, not a scan. */
    private readonly slots = new Map<string, number>();
    private slotted = 0;
    private slottedLog: Entry[] = this.log;

    private indexOf = (id: string): number | undefined => {
        if (this.slottedLog !== this.log || this.slotted > this.log.length) {
            this.slots.clear();
            this.slotted = 0;
            this.slottedLog = this.log;
        }
        for (; this.slotted < this.log.length; this.slotted++) {
            const entry = this.log[this.slotted];
            if (entry.id !== undefined && !this.slots.has(entry.id)) this.slots.set(entry.id, this.slotted + 1);
        }
        return this.slots.get(id);
    };

    termAt = (index: number) => (index === 0 ? 0 : (this.log[index - 1]?.term ?? -1));

    /** Come back from a crash: only what was on disk survives. */
    restart = (ctx: Context) => {
        const disk: Persistent = { term: this.term, votedFor: this.votedFor, log: this.log };
        Object.assign(this, disk);
        this.role = 'follower';
        this.leader = undefined;
        this.commitIndex = 0;
        this.applied = new Set();
        this.votes.clear();
        this.heardFromLeader = -Infinity;
        this.resetElectionTimer(ctx);
    };

    resetElectionTimer = (ctx: Context) => {
        const [low, high] = RAFT.election;
        this.electionDue = ctx.now + low + ctx.random() * (high - low);
    };

    tick = (ctx: Context) => {
        if (this.role === 'leader') {
            if (!this.hasQuorum(ctx.now)) {
                ctx.log('election', `${this.id} steps down: no word from a majority (check-quorum)`);
                this.become('follower', ctx);
                this.leader = undefined;
                return;
            }
            if (ctx.now >= this.heartbeatDue) this.replicate(ctx);
            return;
        }
        if (ctx.now >= this.electionDue) this.campaign(ctx, true);
    };

    /**
     * Take a write, if leading. Idempotent: a key already in the log is not appended again,
     * so a client may retry as often as it likes.
     */
    propose = (ctx: Context, id: string, data?: unknown): number | undefined => {
        if (this.role !== 'leader') return undefined;
        const existing = this.indexOf(id);
        if (existing) return existing;
        this.log.push({ term: this.term, id, data });
        this.replicate(ctx);
        return this.lastIndex;
    };

    receive = (ctx: Context, from: NodeId, message: Message) => {
        if (message.type === 'vote?') this.onVoteRequest(ctx, from, message);
        else if (message.type === 'vote') this.onVote(ctx, from, message);
        else if (message.type === 'append') this.onAppend(ctx, from, message);
        else if (message.type === 'appended') this.onAppended(ctx, from, message);
    };

    private become = (role: Role, ctx: Context) => {
        this.role = role;
        this.votes.clear();
        this.resetElectionTimer(ctx);
    };

    /** A higher term anywhere means this node is behind: follow. */
    private observe = (ctx: Context, term: number) => {
        if (term <= this.term) return;
        if (this.role === 'leader') {
            ctx.log('election', `${this.id} steps down: saw term ${term}`);
        }
        this.term = term;
        this.votedFor = undefined;
        this.leader = undefined;
        this.become('follower', ctx);
    };

    private campaign = (ctx: Context, pre: boolean) => {
        this.become(pre ? 'pre-candidate' : 'candidate', ctx);
        this.leader = undefined;
        this.votes.add(this.id);
        if (!pre) {
            this.term++;
            this.votedFor = this.id;
            ctx.log('election', `${this.id} campaigns for term ${this.term}`);
        }
        const lastIndex = this.lastIndex;
        for (const peer of this.peers) {
            ctx.send(this.id, peer, {
                type: 'vote?',
                // a pre-vote asks about the term it would take, without taking it
                term: pre ? this.term + 1 : this.term,
                lastIndex,
                lastTerm: this.termAt(lastIndex),
                pre
            });
        }
    };

    private onVoteRequest = (ctx: Context, from: NodeId, m: Extract<Message, { type: 'vote?' }>) => {
        if (!m.pre) this.observe(ctx, m.term);
        const myLast = this.termAt(this.lastIndex);
        const upToDate = m.lastTerm > myLast || (m.lastTerm === myLast && m.lastIndex >= this.lastIndex);
        let granted: boolean;
        if (m.pre) {
            // refuse while a leader is evidently alive
            const quiet = ctx.now - this.heardFromLeader >= RAFT.election[0];
            granted = m.term > this.term && upToDate && quiet && this.role !== 'leader';
        } else {
            const free = this.votedFor === undefined || this.votedFor === from;
            granted = m.term === this.term && free && upToDate;
            if (granted) {
                this.votedFor = from;
                this.resetElectionTimer(ctx);
            }
        }
        ctx.send(this.id, from, {
            type: 'vote',
            term: m.pre ? m.term : this.term,
            granted,
            pre: m.pre
        });
    };

    private onVote = (ctx: Context, from: NodeId, m: Extract<Message, { type: 'vote' }>) => {
        if (!m.pre) this.observe(ctx, m.term);
        const wanted = m.pre ? 'pre-candidate' : 'candidate';
        if (this.role !== wanted || !m.granted || m.term !== this.term + (m.pre ? 1 : 0)) return;
        this.votes.add(from);
        if (this.votes.size < this.majority) return;
        if (m.pre) {
            this.campaign(ctx, false);
            return;
        }
        ctx.log('election', `${this.id} leads term ${this.term} with ${this.votes.size}/${this.peers.length + 1} votes`);
        this.become('leader', ctx);
        this.leader = this.id;
        for (const peer of this.peers) {
            this.nextIndex.set(peer, this.lastIndex + 1);
            this.matchIndex.set(peer, 0);
            this.lastAck.set(peer, ctx.now);
        }
        this.hooks.elected(this);
        // a no-op of its own term lets it commit whatever earlier leaders left behind
        this.log.push({ term: this.term, id: undefined });
        this.replicate(ctx);
    };

    private replicate = (ctx: Context) => {
        this.heartbeatDue = ctx.now + RAFT.heartbeat;
        for (const peer of this.peers) this.sendAppend(ctx, peer);
    };

    private sendAppend = (ctx: Context, peer: NodeId) => {
        const next = this.nextIndex.get(peer) ?? this.lastIndex + 1;
        const prevIndex = next - 1;
        ctx.send(this.id, peer, {
            type: 'append',
            term: this.term,
            prevIndex,
            prevTerm: this.termAt(prevIndex),
            entries: this.log.slice(prevIndex, prevIndex + RAFT.batch),
            commit: this.commitIndex
        });
    };

    private onAppend = (ctx: Context, from: NodeId, m: Extract<Message, { type: 'append' }>) => {
        this.observe(ctx, m.term);
        if (m.term < this.term) {
            ctx.send(this.id, from, { type: 'appended', term: this.term, ok: false, match: 0 });
            return;
        }
        if (this.role !== 'follower') this.become('follower', ctx);
        this.leader = from;
        this.heardFromLeader = ctx.now;
        this.resetElectionTimer(ctx);

        // the consistency check: my log must hold what comes just before
        if (this.termAt(m.prevIndex) !== m.prevTerm) {
            ctx.send(this.id, from, {
                type: 'appended',
                term: this.term,
                ok: false,
                match: Math.min(m.prevIndex - 1, this.lastIndex)
            });
            return;
        }
        m.entries.forEach((entry, i) => {
            const index = m.prevIndex + 1 + i;
            if (this.termAt(index) === entry.term) return;
            // conflict: drop it and everything after, which cannot have been committed
            this.log.length = index - 1;
            this.slotted = Math.min(this.slotted, index - 1);
            for (const [key, at] of this.slots) if (at >= index) this.slots.delete(key);
            this.log.push({ ...entry });
        });
        const matched = m.prevIndex + m.entries.length;
        this.advance(Math.min(m.commit, matched));
        ctx.send(this.id, from, { type: 'appended', term: this.term, ok: true, match: matched });
    };

    private onAppended = (ctx: Context, from: NodeId, m: Extract<Message, { type: 'appended' }>) => {
        this.observe(ctx, m.term);
        if (this.role !== 'leader' || m.term !== this.term) return;
        this.lastAck.set(from, ctx.now);
        if (!m.ok) {
            this.nextIndex.set(from, Math.max(1, m.match + 1));
            this.sendAppend(ctx, from);
            return;
        }
        const match = Math.max(this.matchIndex.get(from) ?? 0, m.match);
        this.matchIndex.set(from, match);
        this.nextIndex.set(from, match + 1);
        for (let n = this.lastIndex; n > this.commitIndex; n--) {
            // only entries of this term are committed by counting replicas (figure 8)
            if (this.termAt(n) !== this.term) break;
            const holders = 1 + this.peers.filter((p) => (this.matchIndex.get(p) ?? 0) >= n).length;
            if (holders >= this.majority) {
                this.advance(n);
                break;
            }
        }
        // still behind: keep it coming without waiting for the next heartbeat
        if (match < this.lastIndex && m.match > 0) this.sendAppend(ctx, from);
    };

    private advance = (to: number) => {
        while (this.commitIndex < to) {
            const index = ++this.commitIndex;
            const entry = this.log[index - 1];
            if (entry.id) this.applied.add(entry.id);
            this.hooks.committed(this, index, entry);
        }
    };

    /** Leading, and in touch with a majority just now: safe to answer reads as the leader. */
    leading = (now: number) => this.role === 'leader' && this.hasQuorum(now);

    private hasQuorum = (now: number) => 1 + this.peers.filter((p) => now - (this.lastAck.get(p) ?? now) < RAFT.election[0]).length >= this.majority;
}
