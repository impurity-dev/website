/** Which of the three shards, and which of the log's partitions, a key belongs to. */
export const SHARDS = 3;
export const PARTITIONS = 3;

const hash = (text: string) => {
	let h = 2166136261;
	for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
	return h >>> 0;
};

export const shardOf = (key: string) => hash(key) % SHARDS;
export const partitionOf = (key: string) => hash(`p:${key}`) % PARTITIONS;
