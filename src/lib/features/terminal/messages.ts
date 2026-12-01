export type ShellCommands = {
	/** Run this as though the visitor typed it. Handled by the terminal. */
	'shell.run': { command: string };
};

export type ShellEvents = {
	/** The destination being typed, if any, and how surely (0..1). */
	'shell.aimed': { to: string | undefined; strength: number };
	/** The directory being looked at, and a file being read there. */
	'shell.viewed': { dir: string; file: string | undefined };
	/** The shell picked these paths out. */
	'shell.pinged': { paths: string[] };
};
