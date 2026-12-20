/** Everything the machines of the city say to each other. */
import type { Datum, Vv, Write } from './merge';
import type { RaftMessage } from '#lib/sims/system/consensus/raft';
import type { Assigned, InstanceReport } from './services/fleet/fleet';

export type Priority = 'critical' | 'normal' | 'bulk';
/** What a client asks of the system. */
export type Op = { kind: 'read'; key: string } | { kind: 'write'; key: string; write: Write };

type Failure =
    | 'not-leader'
    | 'shed'
    | 'limited'
    | 'timeout'
    | 'unavailable'
    | 'fenced'
    | 'busy'
    /** The slot has gone to another shard: try there. */
    | 'moved';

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
          /** The name this request is followed under, if someone is following it. */
          trace?: string;
      }
    | {
          type: 'res';
          id: string;
          ok: boolean;
          error?: Failure;
          /** Who to try, if it was not the leader. */
          leader?: string;
          /** The shard to try, if the key's slot has moved. */
          shard?: number;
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
    | { type: 'shipped'; partition: number; next: number }
    // moving a slot from one shard to another (the control plane drives it)
    | {
          type: 'move';
          id: string;
          slot: number;
          from: number;
          to: number;
          step: MoveStep;
          report: string;
      }
    | { type: 'moved'; id: string; step: MoveStep }
    | {
          type: 'adopt';
          id: string;
          slot: number;
          from: number;
          data: [string, Datum][];
          ids: [string, string][];
          report: string;
      }
    // the node agents and the orchestrator
    | { type: 'beat'; node: string; instances?: InstanceReport[] }
    | {
          type: 'orders';
          leader: string;
          cordoned: boolean;
          jobs: { name: string; epoch: number }[];
          /** The newest state this was drawn from: older orders never undo newer ones. */
          revision: number;
          instances: Assigned[];
      }
    | { type: 'job-done'; name: string; epoch: number; node: string };

/** The steps of moving a slot: stop writes, hand the data over, let go. */
export type MoveStep = 'freeze' | 'handoff' | 'release';
