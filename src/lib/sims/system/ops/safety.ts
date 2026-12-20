/**
 * What must never happen, checked as the city runs. Faults may cost availability, latency and
 * freshness; they must never cost any of these.
 */
import { Registry } from '#lib/core/lifecycle/registry';
import type { Entry, RaftNode } from '#lib/sims/system/consensus/raft';

export type Invariant =
    | 'one-leader'
    | 'committed-stays'
    | 'acked-write-durable'
    | 'one-holder'
    | 'stale-fenced'
    | 'applied-once'
    | 'in-order'
    | 'shed-in-order'
    | 'no-write-lost'
    | 'one-owner'
    | 'capacity'
    | 'budget'
    | 'monotonic'
    | 'complete'
    | 'converge';

export const INVARIANTS: Record<Invariant, string> = {
    'one-leader': 'At most one leader of any group in any term',
    'committed-stays': 'A committed entry is never altered or lost, and a new leader already holds it',
    'acked-write-durable': 'A write acknowledged to a client is in its shard’s committed log',
    'one-holder': 'A lease has one holder per epoch',
    'stale-fenced': 'Nothing applies a command from a holder whose lease has passed on',
    'applied-once': 'A fact takes effect once in each store, however often it is delivered',
    'in-order': 'Each store applies a partition’s records in the log’s order, without gaps',
    'shed-in-order': 'Work of a higher priority is never shed while lower is being let in',
    'no-write-lost': 'No acknowledged write is missing from what the stores hold, where the data forbids it',
    'one-owner': 'A slot of keys is served by at most one shard at any time',
    capacity: 'No machine is promised more than it has',
    budget: 'No planned change takes an app below its minimum',
    monotonic: 'No fact in a store goes back to an older version',
    complete: 'Once drained, the graph has applied every acknowledged write',
    converge: 'Once drained, the graph and its copy in the other region hold the same facts'
};

export class Safety {
    /** Each group's one true history: each index as first committed anywhere. */
    readonly ledgers = new Registry<Entry[]>({ what: 'ledger' });
    /** The ids in each group's ledger, for asking quickly. */
    private readonly known = new Registry<Set<string>>({ what: 'group' });
    private readonly leaders = new Registry<string>({ what: 'leader' });
    private readonly holders = new Registry<string>({ what: 'holder' });
    readonly broken = new Map<Invariant, string>();
    checked = 0;

    /** What was said about a store that is being rebuilt no longer applies. */
    forget = (...invariants: Invariant[]) => invariants.forEach((i) => this.broken.delete(i));

    check = (invariant: Invariant, holds: boolean, why: () => string) => {
        this.checked++;
        if (!holds && !this.broken.has(invariant)) this.broken.set(invariant, why());
    };

    ledger = (group: string) => {
        let ledger = this.ledgers.find(group);
        if (!ledger) this.ledgers.put(group, (ledger = []));
        return ledger;
    };

    elected = (group: string, node: RaftNode) => {
        const key = `${group}/${node.term}`;
        const other = this.leaders.find(key);
        this.check('one-leader', !other || other === node.id, () => `${other} and ${node.id} both led ${group} in term ${node.term}`);
        this.leaders.put(key, node.id);
        // leader completeness: it must already hold everything committed
        const ledger = this.ledger(group);
        const missing = ledger.findIndex((entry, i) => {
            const held = node.log[i];
            return !held || held.term !== entry.term || held.id !== entry.id;
        });
        this.check('committed-stays', missing < 0, () => `${node.id} was elected leader of ${group} without entry ${missing + 1}`);
    };

    /** Returns true the first time this index is committed anywhere. */
    committed = (group: string, index: number, entry: Entry): boolean => {
        const ledger = this.ledger(group);
        const known = ledger[index - 1];
        if (known) {
            this.check('committed-stays', known.term === entry.term && known.id === entry.id, () => `two different entries were committed at ${group} ${index}`);
            return false;
        }
        this.check('committed-stays', index === ledger.length + 1, () => `${group} index ${index} committed out of order`);
        ledger[index - 1] = { term: entry.term, id: entry.id };
        if (entry.id) {
            let ids = this.known.find(group);
            if (!ids) this.known.put(group, (ids = new Set()));
            ids.add(entry.id);
        }
        return true;
    };

    granted = (lease: string, epoch: number, holder: string) => {
        const key = `${lease}/${epoch}`;
        const other = this.holders.find(key);
        this.check('one-holder', !other || other === holder, () => `${other} and ${holder} both held ${lease} epoch ${epoch}`);
        this.holders.put(key, holder);
    };

    /** Whether `id` is in `group`'s committed log. */
    has = (group: string, id: string) => this.known.find(group)?.has(id) ?? false;
}
