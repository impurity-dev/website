import { Repository } from '#lib/core/data/repository';
import { token } from '#lib/core/lifecycle/scope';
import { DEFAULT_THEME, findTheme, type TerminalTheme } from './themes';

/** The terminal theme the visitor chose, kept on this device between visits. */
export class ThemeRepository extends Repository {
    private static readonly KEY = 'site.terminal.theme';

    theme = (): TerminalTheme => findTheme(this.readText(ThemeRepository.KEY)) ?? DEFAULT_THEME;

    save = (id: string) => this.writeText(ThemeRepository.KEY, id);
}

export const THEME_REPOSITORY = token<ThemeRepository>('theme repository');
