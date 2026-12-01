import { logger } from '$lib/components/core/logging';

/** Does the work; returning false means it was refused. */
export type CommandHandler<P> = (payload: P) => boolean | void;

/** Sends instructions to the one part that carries each of them out. */
export class CommandBus<T extends Record<string, unknown>> {
	private readonly handlers = new Map<keyof T, CommandHandler<never>>();

	/** Take on a command. Throws if somebody else already has. Returns how to let go. */
	handle = <K extends keyof T>(command: K, handler: CommandHandler<T[K]>) => {
		if (this.handlers.has(command)) {
			throw new Error(`${command.toString()} already has a handler`);
		}
		this.handlers.set(command, handler as CommandHandler<never>);
		return () => {
			if (this.handlers.get(command) === handler) this.handlers.delete(command);
		};
	};

	/** False if nobody is there to do it, or whoever is refused. */
	dispatch = <K extends keyof T>(command: K, payload: T[K]): boolean => {
		const handler = this.handlers.get(command) as CommandHandler<T[K]> | undefined;
		if (!handler) {
			logger.warn(`no handler for ${command.toString()}`);
			return false;
		}
		logger.info(`command ${command.toString()} ${JSON.stringify(payload)}`);
		return handler(payload) !== false;
	};
}
