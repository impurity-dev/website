/** Tuning for the Watcher and the visitor's signal integrity. Durations are seconds. */
export const RULES = {
    maxIntegrity: 100,
    /** Lost when you are seen: three failures from full health trace you. */
    damage: 34,
    /** Regained by slipping past it. */
    reward: 10,
    regenPerSecond: 1 / 3,
    /** No healing for this long after being seen, so three quick failures do trace you. */
    regenDelay: 45,
    /** Chance that a `cd` is intercepted, when neither rule below decides it. */
    interceptChance: 0.35,
    /** A trip is always intercepted if the previous `guaranteeEvery - 1` were not. */
    guaranteeEvery: 4,
    timeBase: 2.5,
    timePerChar: 0.35,
    /** The eye opening: the clock has not started yet. */
    lead: 0.8,
    /** Safe period after being traced. */
    grace: 60,
    /** Range of quiet time before an idle sighting. */
    firstQuiet: [30, 50],
    quiet: [45, 95],
    phases: { stirring: 3.2, searching: 8, withdrawing: 1.8, locked: 2.4 },
    /** A trip that never reports arriving stops counting as in progress after this. */
    travelTimeout: 12
} as const;

/** Short, made-up shell commands: readable under pressure. */
export const CHALLENGES: readonly string[] = [
    'mask --signature',
    'spoof --mac',
    'kill -9 trace',
    'scrub logs',
    'sever uplink',
    'go dark',
    'null route',
    'hide pid',
    'drop packets',
    'forge token',
    'wipe cache',
    'jam sensor',
    'blind iris',
    'cut feed',
    'cloak.exe',
    'rm -rf trail',
    'proxy chain',
    'salt hash'
];

export const timeLimit = (phrase: string) => RULES.timeBase + RULES.timePerChar * phrase.length;

/** Typing is forgiving about case and spacing, nothing else. */
export const normalise = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Whether the next trip is intercepted. `since` counts trips since the last interception
 * (0 on the very first trip), so the first trip is safe and it never strikes twice running.
 */
export const shouldIntercept = (since: number, random: () => number) => {
    if (since === 0) return false;
    if (since >= RULES.guaranteeEvery - 1) return true;
    return random() < RULES.interceptChance;
};
