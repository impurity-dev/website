/**
 * Morse as on and off units: a dot one unit on, a dash three, one off between marks, three
 * between letters, seven between words. Pure, both ways, so what is hidden can be checked.
 */
const CODE: Record<string, string> = {
    A: '.-',
    B: '-...',
    C: '-.-.',
    D: '-..',
    E: '.',
    F: '..-.',
    G: '--.',
    H: '....',
    I: '..',
    J: '.---',
    K: '-.-',
    L: '.-..',
    M: '--',
    N: '-.',
    O: '---',
    P: '.--.',
    Q: '--.-',
    R: '.-.',
    S: '...',
    T: '-',
    U: '..-',
    V: '...-',
    W: '.--',
    X: '-..-',
    Y: '-.--',
    Z: '--..',
    '0': '-----',
    '1': '.----',
    '2': '..---',
    '3': '...--',
    '4': '....-',
    '5': '.....',
    '6': '-....',
    '7': '--...',
    '8': '---..',
    '9': '----.'
};

/** `text` as units, on (true) and off, with no gap after the last mark. */
export const morseUnits = (text: string): boolean[] => {
    const units: boolean[] = [];
    const words = text.toUpperCase().trim().split(/\s+/);
    words.forEach((word, w) => {
        if (w) units.push(...Array(7).fill(false));
        [...word].forEach((letter, l) => {
            if (l) units.push(false, false, false);
            const marks = CODE[letter];
            if (!marks) throw new Error(`morse: no code for ${letter}`);
            [...marks].forEach((mark, m) => {
                if (m) units.push(false);
                units.push(...Array(mark === '.' ? 1 : 3).fill(true));
            });
        });
    });
    return units;
};

/** Units back to text: runs of on are marks, runs of off part them. */
export const readMorse = (units: readonly boolean[]): string => {
    const letters = Object.fromEntries(Object.entries(CODE).map(([k, v]) => [v, k]));
    let text = '';
    let marks = '';
    let i = 0;
    while (i < units.length) {
        let run = 0;
        const on = units[i];
        while (i < units.length && units[i] === on) {
            run++;
            i++;
        }
        if (on) marks += run >= 3 ? '-' : '.';
        else if (run >= 3) {
            text += letters[marks] ?? '?';
            marks = '';
            if (run >= 7) text += ' ';
        }
    }
    if (marks) text += letters[marks] ?? '?';
    return text.trim();
};
