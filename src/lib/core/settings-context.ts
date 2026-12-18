import { createContext } from 'svelte';
import type { Settings } from './settings';

/** Set once by the root layout: the one copy of what the visitor asked of the page, for every page below. */
export const [getSettings, setSettings] = createContext<Settings>();
