/** What the crew has to say about the rewards, and the fight they are for. */
import { REWARDS, type Reward } from './rewards';
import type { Errand } from './errands';

export const asked = (errand: Errand) => `[ORIN] ${errand.ask}`;

export const progressed = (done: number, need: number) => `[ORIN] ${done} of ${need}.`;

export const READY = "[VESPER] That is what we came for. 'take' it.";

/** What is said as a reward is taken, when `held` (counting this one) have been. */
export const taken = (reward: Reward, held: number): string[] => [
    `[VESPER] ${reward.name}. In the blackout it ${reward.use}.`,
    ...(held === 1
        ? ['[ORIN] That is what these are for: when the Watcher in the Rain takes the city down, they are what you fight with. You can fight without them. It is only worse.']
        : []),
    held === REWARDS.length ? "[VESPER] All five. 'blackout' when you are ready." : `[ORIN] ${held} of ${REWARDS.length}. 'inventory' shows where the rest are.`
];
