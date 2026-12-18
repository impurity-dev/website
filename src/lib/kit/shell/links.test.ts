import { describe, expect, it } from 'vitest';
import { linkParts } from './links';

describe('linkParts', () => {
    it('turns web addresses into links and leaves the rest as text', () => {
        expect(linkParts('LinkedIn   https://example.org/in/me now')).toEqual([
            { text: 'LinkedIn   ' },
            { text: 'https://example.org/in/me', href: 'https://example.org/in/me' },
            { text: ' now' }
        ]);
    });

    it('never links other schemes', () => {
        expect(linkParts('javascript:alert(1)')).toEqual([{ text: 'javascript:alert(1)' }]);
    });
});
