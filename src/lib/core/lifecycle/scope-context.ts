import { createContext } from 'svelte';
import type { Scope } from './scope';

/** The visit's scope, set once by the page; a screen reads its services from it. */
export const [getScope, setScope] = createContext<Scope>();
