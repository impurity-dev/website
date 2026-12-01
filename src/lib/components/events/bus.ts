import { logger } from '$lib/components/core/logging';

export type Events = {
	/** Terminal → viewport: travel to a location id. */
	goto: { from: string; to: string };
	/** Terminal → viewport: the destination being typed, if any, and how surely (0..1). */
	aim: { to: string | undefined; strength: number };
	/** Crew channel → terminal: run this as though the visitor typed it. */
	say: { command: string };
	/** Terminal → viewport: the directory being looked at, and a file being read there. */
	view: { dir: string; file: string | undefined };
	/** Terminal → viewport: light up whatever stands for these paths. */
	ping: { paths: string[] };
	/** Viewport → terminal: a destination was clicked or tapped. */
	pick: { to: string };
	/** Viewport → UI: a cinematic flight to `to` has started. */
	travel: { to: string; duration: number };
	/** Viewport → UI: the camera has arrived at `to`. */
	arrived: { to: string };
};

export type TypedListener<T, K extends keyof T> = (payload: T[K]) => void;

export class EventBus<T extends Record<string, unknown>> {
	private readonly listeners: {
		[K in keyof T]?: Set<TypedListener<T, K>>;
	} = {};

	on = <K extends keyof T>(event: K, handler: TypedListener<T, K>) => {
		if (!this.listeners[event]) {
			this.listeners[event] = new Set();
		}
		logger.info(`registering ${event.toString()} to handler ${handler.toString()}`);
		this.listeners[event].add(handler);
		return () => this.off(event, handler);
	};

	off = <K extends keyof T>(event: K, handler: TypedListener<T, K>) => {
		logger.info(`removing ${event.toString()} handler ${handler.toString()}`);
		this.listeners[event]?.delete(handler);
	};

	emit = <K extends keyof T>(event: K, payload: T[K]) => {
		logger.info(`emitting ${event.toString()} with payload ${JSON.stringify(payload)}`);
		this.listeners[event]?.forEach((handler) => handler(payload));
	};

	once = <K extends keyof T>(event: K, handler: TypedListener<T, K>) => {
		const wrapper = (payload: T[K]) => {
			handler(payload);
			this.off(event, wrapper);
		};
		logger.info(`emitting ${event.toString()} once to handler ${handler.toString()}`);
		this.on(event, wrapper);
	};
}
