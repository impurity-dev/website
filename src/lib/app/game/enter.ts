import type { Settings } from '#lib/core/runtime/settings';
import type { WindowService } from '#lib/core/runtime/window-service';

/**
 * For pages outside the game: choose the terminal version. The game's code is only fetched
 * when asked for, so the plain résumé stays light.
 */
export const enterTerminal = async (windowService: WindowService, settings: Settings) => {
    const { visitOf } = await import('#lib/app/index');
    const { game } = visitOf(windowService, settings);
    // the chooser was never on this page: what it would have loaded starts now, behind the break-in
    game.load();
    game.choose();
};
