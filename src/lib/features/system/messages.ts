/** Everything the machines of the city say to each other. */
import type { Datum, Vv, Write } from './merge';
import type { RaftMessage } from './raft';

export type Priority = 'critical' | 'normal' | 'bulk';
export const PRIORITIES: readonly Priority[] = ['critical', 'normal', 'bulk'];

/** What a client asks of the system. */
export type Op = { kind: 'read'; key: string } | { kind: 'write'; key: string; write: Write };

export type Failure =
	'not-leader' | 'shed' | 'limited' | 'timeout' | 'unavailable' | 'fenced' | 'busy';

/** A fact that took effect in the ledger, handed on by its outbox. */
export type LedgerEvent = {
	/** The request that made it: the idempotency key everywhere downstream. */
	id: string;
	key: string;
	write: Write;
	/** What the key holds after the write, in a form that can be merged in any order, any number of times. */
	datum: Datum;
	/** Marked as malformed: a consumer cannot process it until it is fixed. */
	poison?: boolean;
	at: number;
};

export type LogRecord = { offset: number; event: LedgerEvent };

export type Message =
	/** A group of machines agreeing on a log. */
	| { type: 'raft'; group: string; message: RaftMessage }
	// the request path
	| {
			type: 'req';
			id: string;
			op: Op;
			priority: Priority;
			deadline: number;
			client: string;
			/** `any` accepts a copy that may be behind; the default is the leader's. */
			consistency?: 'strong' | 'any';
	  }
	| {
			type: 'res';
			id: string;
			ok: boolean;
			error?: Failure;
			/** Who to try, if it was not the leader. */
			leader?: string;
			value?: string;
			/** The versions seen, for a document: sent back with the next write to it. */
			vv?: Vv;
			/** Served from a copy that may be behind. */
			stale?: boolean;
	  }
	| { type: 'invalidate'; key: string }
	// the control plane's leases
	| { type: 'lease?'; name: string; who: string }
	| {
			type: 'lease';
			name: string;
			granted: boolean;
			epoch: number;
			holder?: string;
			leader?: string;
	  }
	// the log and what reads it
	| { type: 'produce'; event: LedgerEvent }
	| { type: 'produced'; id: string }
	| { type: 'fetch'; partition: number; offset: number }
	| {
			type: 'records';
			partition: number;
			offset: number;
			records: LogRecord[];
			end: number;
			leader?: string;
	  }
	// consumers and what they feed
	| { type: 'apply'; partition: number; records: LogRecord[]; epoch: number; holder: string }
	| { type: 'applied'; partition: number; next: number; fenced?: boolean }
	// across the bridge
	| { type: 'ship'; partition: number; records: LogRecord[]; epoch: number }
	| { type: 'shipped'; partition: number; next: number };

export type Kind = Message['type'];
