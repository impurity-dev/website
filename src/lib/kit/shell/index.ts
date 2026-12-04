/** What `terminal` shows the rest of the app: rules and data. No screens, no 3D. */
export { type Aim, aimFor } from './aim';
export { type NavigationState, arrivalLines, createCommands } from './commands';
export { Confirm } from './confirm';
export { FpsMeter, toneOf } from './fps';
export { hintFor } from './hints';
export { linkParts } from './links';
export { createLogView, PEEK, type LogView } from './log-view';
export { createFsCommands } from './shell-fs';
export { type Command, type Line, type Terminal, TerminalManager } from './terminal';
export { THEMES, type TerminalTheme, findTheme, loadTheme, saveTheme } from './themes';
export type { ShellCommands, ShellEvents } from './messages';
export { facingFor, type Facing } from './facing';
