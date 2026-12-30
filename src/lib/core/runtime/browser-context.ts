import { createContext } from 'svelte';
import type { BrowserService } from './browser-service';

/** Set once by the root layout, so every page and screen speaks to the same browser service. */
export const [getBrowser, setBrowser] = createContext<BrowserService>();
