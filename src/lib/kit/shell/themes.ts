export type TerminalTheme = {
	id: string;
	name: string;
	background: string;
	foreground: string;
	/** Typed input and echoed commands. */
	input: string;
	prompt: string;
	error: string;
	/** Header and borders; omitted = follow the current location's colour. */
	accent?: string;
};

const theme = (
	id: string,
	name: string,
	[background, foreground, input, prompt, error, accent]: string[]
): TerminalTheme => ({ id, name, background, foreground, input, prompt, error, accent });

/** The accent a theme without one takes: the soft green of the résumé. */
export const FALLBACK_ACCENT = '#4af2a1';

export const DEFAULT_THEME = theme('nexus', 'Nexus (default, follows the world)', [
	'rgba(0, 0, 0, 0.78)',
	'#86efac',
	'#bbf7d0',
	'#4ade80',
	'#f87171'
]);

export const THEMES: readonly TerminalTheme[] = [
	DEFAULT_THEME,
	theme('matrix', 'Matrix', [
		'rgba(0, 8, 2, 0.86)',
		'#00e639',
		'#b8ffc8',
		'#00ff41',
		'#ff4b4b',
		'#00ff41'
	]),
	theme('dracula', 'Dracula', ['#282a36', '#f8f8f2', '#f1fa8c', '#50fa7b', '#ff5555', '#bd93f9']),
	theme('nord', 'Nord', ['#2e3440', '#d8dee9', '#eceff4', '#a3be8c', '#bf616a', '#88c0d0']),
	theme('gruvbox', 'Gruvbox Dark', [
		'#282828',
		'#ebdbb2',
		'#fbf1c7',
		'#b8bb26',
		'#fb4934',
		'#fabd2f'
	]),
	theme('solarized-dark', 'Solarized Dark', [
		'#002b36',
		'#839496',
		'#93a1a1',
		'#859900',
		'#dc322f',
		'#268bd2'
	]),
	theme('solarized-light', 'Solarized Light', [
		'#fdf6e3',
		'#586e75',
		'#073642',
		'#5f6f00',
		'#dc322f',
		'#1f6fad'
	]),
	theme('monokai', 'Monokai', ['#272822', '#f8f8f2', '#e6db74', '#a6e22e', '#f92672', '#66d9ef']),
	theme('one-dark', 'One Dark', [
		'#282c34',
		'#abb2bf',
		'#e5c07b',
		'#98c379',
		'#e06c75',
		'#61afef'
	]),
	theme('tokyo-night', 'Tokyo Night', [
		'#1a1b26',
		'#c0caf5',
		'#e0af68',
		'#9ece6a',
		'#f7768e',
		'#7aa2f7'
	]),
	theme('catppuccin', 'Catppuccin Mocha', [
		'#1e1e2e',
		'#cdd6f4',
		'#f9e2af',
		'#a6e3a1',
		'#f38ba8',
		'#cba6f7'
	]),
	theme('catppuccin-macchiato', 'Catppuccin Macchiato', [
		'#24273a',
		'#cad3f5',
		'#eed49f',
		'#a6da95',
		'#ed8796',
		'#c6a0f6'
	]),
	theme('catppuccin-frappe', 'Catppuccin Frappe', [
		'#303446',
		'#c6d0f5',
		'#e5c890',
		'#a6d189',
		'#e78284',
		'#ca9ee6'
	]),
	theme('catppuccin-latte', 'Catppuccin Latte', [
		'#eff1f5',
		'#4c4f69',
		'#1e1e2e',
		'#2c6e1f',
		'#d20f39',
		'#8839ef'
	]),
	theme('rose-pine', 'Rose Pine', [
		'#191724',
		'#e0def4',
		'#f6c177',
		'#9ccfd8',
		'#eb6f92',
		'#c4a7e7'
	]),
	theme('kanagawa', 'Kanagawa', [
		'#1f1f28',
		'#dcd7ba',
		'#e6c384',
		'#98bb6c',
		'#ff5d62',
		'#7e9cd8'
	]),
	theme('everforest', 'Everforest', [
		'#2d353b',
		'#d3c6aa',
		'#dbbc7f',
		'#a7c080',
		'#e67e80',
		'#7fbbb3'
	]),
	theme('github-dark', 'GitHub Dark', [
		'#0d1117',
		'#c9d1d9',
		'#e3b341',
		'#56d364',
		'#ff7b72',
		'#58a6ff'
	]),
	theme('ayu-dark', 'Ayu Dark', [
		'#0b0e14',
		'#bfbdb6',
		'#ffb454',
		'#aad94c',
		'#f07178',
		'#39bae6'
	]),
	theme('ubuntu', 'Ubuntu', ['#300a24', '#eeeeec', '#fce94f', '#8ae234', '#ff6b6b', '#e95420']),
	theme('synthwave', 'Synthwave 84', [
		'#262335',
		'#f0e9ff',
		'#fede5d',
		'#72f1b8',
		'#fe4450',
		'#ff7edb'
	]),
	theme('amber', 'Amber CRT', [
		'rgba(14, 8, 0, 0.9)',
		'#ffb000',
		'#ffd580',
		'#ffc233',
		'#ff5c33',
		'#ffb000'
	])
];

export const THEME_KEY = 'terminal-theme';

/** Other names people are likely to type. */
const ALIASES: Record<string, string> = {
	'catppuccin-mocha': 'catppuccin',
	catpuccin: 'catppuccin',
	mocha: 'catppuccin',
	macchiato: 'catppuccin-macchiato',
	frappe: 'catppuccin-frappe',
	latte: 'catppuccin-latte',
	gruvbox_dark: 'gruvbox',
	rosepine: 'rose-pine',
	tokyonight: 'tokyo-night',
	onedark: 'one-dark',
	solarized: 'solarized-dark',
	default: 'nexus'
};

export const findTheme = (id: string | null | undefined) => {
	const wanted = id?.toLowerCase() ?? '';
	const real = Object.hasOwn(ALIASES, wanted) ? ALIASES[wanted] : wanted;
	return THEMES.find((t) => t.id === real);
};

/** `storage` is optional because it can be missing or blocked (SSR, private modes). */
export const loadTheme = (storage?: Pick<Storage, 'getItem'>): TerminalTheme => {
	try {
		return findTheme(storage?.getItem(THEME_KEY)) ?? DEFAULT_THEME;
	} catch {
		return DEFAULT_THEME;
	}
};

export const saveTheme = (id: string, storage?: Pick<Storage, 'setItem'>) => {
	try {
		storage?.setItem(THEME_KEY, id);
	} catch {
		// the theme still applies for this visit
	}
};
