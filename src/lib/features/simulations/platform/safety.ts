/**
 * What must never happen, checked as the simulation runs. Faults may cost availability;
 * they must never cost any of these.
 */
import type { RaftNode } from './raft';
import type { Entry } from './types';

export type Invariant = 'one-leader' | 'committed-stays' | 'one-holder' | 'capacity' | 'budget';

export const INVARIANTS: Record<Invariant, string> = {
	'one-leader': 'At most one store leader in any term',
	'committed-stays': 'A committed change is never altered or lost',
	'one-holder': 'A lease has one holder per epoch',
	capacity: 'No machine is promised more than it has',
	budget: 'No planned change takes an app below its minimum'
};

export class Safety {
	/** The one true history: each index as first committed anywhere. */
	readonly ledger: Entry[] = [];
	private readonly leaders = new Map<number, string>();
	private readonly holders = new Map<string, string>();
	readonly broken = new Map<Invariant, string>();
	checked = 0;

	check = (invariant: Invariant, holds: boolean, why: () => string) => {
		this.checked++;
		if (!holds && !this.broken.has(invariant)) this.broken.set(invariant, why());
	};

	elected = (node: RaftNode) => {
		const other = this.leaders.get(node.term);
		this.check(
			'one-leader',
			!other || other === node.id,
			() => `${other} and ${node.id} both led term ${node.term}`
		);
		this.leaders.set(node.term, node.id);
		// leader completeness: it must already hold everything committed
		const missing = this.ledger.findIndex((entry, i) => {
			const held = node.log[i];
			return !held || held.term !== entry.term || held.id !== entry.id;
		});
		this.check(
			'committed-stays',
			missing < 0,
			() => `${node.id} was elected without entry ${missing + 1}`
		);
	};

	/** Returns the entry's command id the first time it is committed anywhere. */
	committed = (index: number, entry: Entry): string | undefined => {
		const known = this.ledger[index - 1];
		if (known) {
			this.check(
				'committed-stays',
				known.term === entry.term && known.id === entry.id,
				() => `two different entries were committed at ${index}`
			);
			return undefined;
		}
		this.check(
			'committed-stays',
			index === this.ledger.length + 1,
			() => `index ${index} committed out of order`
		);
		this.ledger[index - 1] = { ...entry };
		return entry.id;
	};

	granted = (lease: string, epoch: number, holder: string) => {
		const key = `${lease}/${epoch}`;
		const other = this.holders.get(key);
		this.check(
			'one-holder',
			!other || other === holder,
			() => `${other} and ${holder} both held ${lease} epoch ${epoch}`
		);
		this.holders.set(key, holder);
	};
}
