import { describe, expect, it } from 'vitest';
import { behindGone } from './street-motion';

describe('the street falling away behind you', () => {
    it('shows no sky through the gaps once any stretch has begun to go, and none before', () => {
        expect(behindGone([undefined, undefined, undefined])).toBe(false);
        expect(behindGone([0, undefined])).toBe(false);
        expect(behindGone([undefined, 0.4])).toBe(true);
        expect(behindGone([12, 3])).toBe(true);
    });
});
