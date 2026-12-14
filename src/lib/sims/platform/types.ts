/**
 * A container orchestrator, simulated: a replicated state store (Raft), control-plane
 * hosts running the API, scheduler and controllers, worker machines whose agents run the
 * instances, and an ingress balancing traffic over the ready ones. Pure and deterministic
 * for a given seed; all times are simulated milliseconds.
 */
import type { RaftMessage } from '#lib/sims/system';
import type { Command, InstanceReport } from './state';

export type Tier = 'ingress' | 'store' | 'control' | 'node';

export type NodeId = string;

export type { Entry } from '#lib/sims/system';

/** What a node agent is told to run. */
export type Assigned = { name: string; app: string; version: string };

export type Message =
	| RaftMessage
	// the control plane and the store
	| { type: 'propose'; id: string; command: Command }
	| { type: 'watch'; since: number }
	| { type: 'changes'; upto: number }
	// agents and the ingress, talking to the control plane
	| { type: 'report'; ready: boolean; instances: InstanceReport[] }
	| { type: 'desired'; revision: number; instances: Assigned[] }
	| { type: 'endpoints?' }
	| {
			type: 'endpoints';
			revision: number;
			byApp: Record<string, { name: string; node: string }[]>;
	  }
	// a sample of user traffic, only for show
	| { type: 'traffic'; ok: boolean };

export type Packet = {
	from: NodeId;
	to: NodeId;
	message: Message;
	sent: number;
	arrives: number;
	/** It will be lost on the way: drawn until then, never delivered. */
	lost: boolean;
};

export type EventKind = 'fault' | 'election' | 'recovery' | 'schedule' | 'rollout' | 'violation';

export type LogEvent = { at: number; kind: EventKind; text: string };

/** What a node is and can send; everything else it learns from messages. */
export type Context = {
	now: number;
	random: () => number;
	send: (from: NodeId, to: NodeId, message: Message) => void;
	log: (kind: EventKind, text: string) => void;
};
