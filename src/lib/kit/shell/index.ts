/** What `terminal` shows the rest of the app: rules and data. No screens, no 3D. */
export { type Aim, aimFor } from './aim';
export { type NavigationState, arrivalLines, createCommands } from './commands';
export { Confirm } from './confirm';
export { FpsMeter, toneOf } from './fps';
export { ALWAYS, availableCommands, hintFor } from './hints';
export { linkParts } from './links';
export { LogViewer, PEEK, type LogView } from './log-view';
export { tabOffer, type Countdown, type Offer } from './offers';
export { fail, flags, ok } from './result';
export { createFsCommands, type Takedowns } from './shell-fs';
export { type Command, type Line, type Terminal, TerminalSession } from './session';
export { pagePalette, type PagePalette } from './palette';
export { THEMES, type TerminalTheme, findTheme } from './themes';
export { ThemeRepository, THEME_REPOSITORY } from './theme-repository';
export type { ShellCommands, ShellEvents } from './messages';
export { facingFor, type Facing } from './facing';
export {
	denied,
	elevate,
	GRANT,
	LEARNED,
	NOT_GRANTED,
	notInSudoers,
	reauth,
	type Elevated,
	type Learnable
} from './sudo';
