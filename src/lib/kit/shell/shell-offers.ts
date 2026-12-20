/** Commands on offer at the prompt: what could be typed now, shown over it and taken with Tab. */
export type Offer = {
    command: string;
    /** The colours of those pointing you to it, if anyone is: the first is its own. */
    tones?: readonly string[];
    /** Who they are, by name. */
    by?: string;
};

/** How long is left to type the first offer, of how long. */
export type Countdown = { left: number; seconds: number };

const shared = (words: readonly string[]) =>
    words.reduce((a, b) => {
        let i = 0;
        while (i < a.length && a[i] === b[i]) i++;
        return a.slice(0, i);
    });

/**
 * Tab among the offers. `stem` is what was typed by hand, `line` what the prompt holds now.
 * One offer fits the stem: all of it. Several: as far as they agree, then each in turn.
 * None: nothing, and Tab is the shell's.
 */
export const tabOffer = (stem: string, line: string, offers: readonly Offer[]): string | undefined => {
    const fits = offers.map((o) => o.command).filter((c) => c.startsWith(stem));
    if (!fits.length) return undefined;
    const common = shared(fits);
    if (line.length < common.length) return common;
    return fits[(fits.indexOf(line) + 1) % fits.length];
};
