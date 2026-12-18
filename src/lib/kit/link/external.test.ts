import { describe, expect, it } from 'vitest';
import { external, isHttps } from './external';

describe('isHttps', () => {
    it('follows https addresses only', () => {
        expect(isHttps('https://example.com/a?b=1')).toBe(true);
        expect(isHttps('http://example.com')).toBe(false);
        expect(isHttps('javascript:alert(1)')).toBe(false);
        expect(isHttps('/resume')).toBe(false);
        expect(isHttps('#top')).toBe(false);
    });
});

describe('external', () => {
    it('opens an https address in a new tab with no opener', () => {
        expect(external('https://example.com')).toEqual({
            href: 'https://example.com',
            target: '_blank',
            rel: 'noopener noreferrer'
        });
    });

    it('gives nothing for an address that is not https', () => {
        expect(external('javascript:alert(1)')).toEqual({});
    });
});
