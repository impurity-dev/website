export type TextPart = { text: string; href?: string };

const URL_PATTERN = /(https:\/\/[^\s]+)/;

/** Split a terminal line so its web addresses can be rendered as links. */
export const linkParts = (line: string): TextPart[] =>
    line
        .split(URL_PATTERN)
        .filter(Boolean)
        .map((text) => (URL_PATTERN.test(text) ? { text, href: text } : { text }));
