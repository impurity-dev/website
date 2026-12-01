import type { WatcherEvent } from './watcher';

export type WatcherEvents = {
	'watcher.acted': { what: WatcherEvent };
	/** One of the cluster's services was killed from the prompt. */
	'service.killed': { index: number };
};
