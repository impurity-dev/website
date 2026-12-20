import { token } from '#lib/core/lifecycle/scope';
import type { Watcher } from './watcher';

/** The Watcher of a visit, shared by the terminal, the HUD and the viewport. */
export const WATCHER = token<Watcher>('watcher');
