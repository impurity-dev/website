import type { Settings } from '#lib/core/settings';
import type { WindowService } from '#lib/core/window-service';

/**
 * For pages outside the game: choose the terminal version. The game's code is only fetched
 * when asked for, so the plain résumé stays light.
 */
export const enterTerminal = async (windowService: WindowService, settings: Settings) => {
    const { visitOf } = await import('./index');
    const { game } = visitOf(windowService, settings);
    game.choose();
};
