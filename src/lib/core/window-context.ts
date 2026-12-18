import { createContext } from 'svelte';
import type { WindowService } from './window-service';

/** Set once by the root layout, so every page and screen speaks to the same window service. */
export const [getWindow, setWindow] = createContext<WindowService>();
