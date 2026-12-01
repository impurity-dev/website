/** The shapes that travel through the pipeline. All times are simulated milliseconds. */

export type Region = 'east' | 'west';
export const REGIONS: readonly Region[] = ['east', 'west'];
export const other = (region: Region): Region => (region === 'east' ? 'west' : 'east');

export type Health = 'healthy' | 'degraded' | 'down';

/** A change to the operational knowledge graph. */
export type Operation =
	| { kind: 'status'; value: Health }
	| { kind: 'alert' }
	| { kind: 'depends'; on: string; present: boolean };

/** A hybrid logical clock reading: orders events that wall clocks alone could not. */
export type Stamp = { wall: number; logical: number; node: string };

export type OpsEvent = {
	/** `producer#sequence`: the idempotency key everywhere. */
	id: string;
	producer: string;
	origin: Region;
	/** The graph entity it is about, and the partition key, so one entity stays in order. */
	entity: string;
	op: Operation;
	stamp: Stamp;
	born: number;
	/** Malformed for the current consumer: it cannot process it until fixed. */
	poison: boolean;
};

export type Topic = 'local' | 'remote';
export const TOPICS: readonly Topic[] = ['local', 'remote'];
export const PARTITIONS = 3;
/** One partition of one topic, e.g. `local-2`. */
export type Slot = string;
export const SLOTS: readonly Slot[] = TOPICS.flatMap((t) =>
	Array.from({ length: PARTITIONS }, (_, p) => `${t}-${p}`)
);

export type Message =
	| { type: 'produce'; slot: Slot; batch: OpsEvent[] }
	| { type: 'produced'; slot: Slot; ids: string[]; error?: 'not-leader' | 'too-few-replicas' }
	// followers copying their leader
	| { type: 'follow'; slot: Slot; offset: number; lastEpoch: number }
	| {
			type: 'copy';
			slot: Slot;
			/** The leader's epoch: a follower ignores a copy from an older one. */
			epoch: number;
			offset: number;
			records: { event: OpsEvent; epoch: number }[];
			highWatermark: number;
			truncate?: number;
	  }
	// consumers and mirrors reading committed records
	| { type: 'poll'; slot: Slot; offset: number }
	| { type: 'records'; slot: Slot; offset: number; events: OpsEvent[] }
	// consumers writing to their region's graph store
	| { type: 'apply'; slot: Slot; event: OpsEvent }
	| { type: 'applied'; slot: Slot; id: string };

export type Packet = {
	from: string;
	to: string;
	message: Message;
	sent: number;
	arrives: number;
	lost: boolean;
};

export type EventKind = 'fault' | 'broker' | 'group' | 'recovery' | 'data' | 'violation';
export type LogEvent = { at: number; kind: EventKind; text: string };

/** Where one event spent its time, for the trace view. */
export type Trace = {
	id: string;
	origin: Region;
	entity: string;
	born: number;
	/** Replicated to enough brokers to be acknowledged. */
	committed?: number;
	/** Picked up by a consumer in its own region. */
	consumed?: number;
	/** Visible in the graph, per region. */
	applied: Partial<Record<Region, number>>;
	/** Arrived in the other region's log. */
	mirrored?: number;
};
