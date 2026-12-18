/**
 * What the résumé must never hold: an email, a phone number or a street address (AGENTS.md). One
 * set of patterns, used by the unit test over the content and the browser test over `/resume`.
 */
export const LEAKS: Readonly<Record<string, RegExp>> = {
    email: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/,
    phone: /(\+\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/,
    address: /\b\d{1,5}\s+([A-Z][a-z]+\s)+(Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct|Way)\b/
};
