import type { Settings } from '#lib/core/runtime/settings';
import type { BrowserService } from '#lib/core/runtime/browser-service';

/**
 * For pages outside the game: choose the terminal version. The game's code is only fetched
 * when asked for, so the plain résumé stays light.
 */
export const enterTerminal = async (browserService: BrowserService, settings: Settings) => {
    const { visitOf } = await import('#lib/app/index');
    const { game } = visitOf(browserService, settings);
    // the chooser was never on this page: what it would have loaded starts now, behind the break-in
    game.load();
    game.choose();
};
