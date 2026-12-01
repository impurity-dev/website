/**
 * For pages outside the game: choose the terminal version. The game's code is only fetched
 * when asked for, so the plain résumé stays light.
 */
export const enterTerminal = async () => {
	const { experience } = await import('./index');
	experience.choose();
};
