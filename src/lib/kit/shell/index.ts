/** What `terminal` shows the rest of the app: rules and data. No screens, no 3D. */
export { type Aim, aimFor } from './aim';
export { type NavigationState, arrivalLines, createCommands } from '#lib/kit/shell/commands/commands';
export { Confirm } from '#lib/kit/shell/commands/confirm';
export { FpsMeter, toneOf } from './fps';
export { ALWAYS, availableCommands, hintFor, PromptHelp, type Completion, type PromptHelpProps } from './hints';
export { linkParts } from './links';
export { LogViewer, PEEK, type LogView } from '#lib/kit/shell/ui/log-view';
export { tabOffer, type Countdown, type Offer } from './shell-offers';
export { fail, flags, ok } from './result';
export { createFsCommands, type Takedowns } from '#lib/kit/shell/commands/shell-fs';
export { type Command, type Line, type Terminal, TerminalSession } from './session';
export { pagePalette, type PagePalette } from '#lib/kit/shell/themes/palette';
export { THEMES, type TerminalTheme, findTheme } from '#lib/kit/shell/themes/themes';
export { ThemeRepository, THEME_REPOSITORY } from '#lib/kit/shell/themes/theme-repository';
export type { ShellCommands, ShellEvents } from './messages';
export { facingFor, type Facing } from './facing';
export { denied, elevate, GRANT, LEARNED, NOT_GRANTED, notInSudoers, reauth, type Elevated, type Learnable } from '#lib/kit/shell/commands/sudo';
