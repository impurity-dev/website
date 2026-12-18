import { describe, expect, it } from 'vitest';
import { ARCADE_LAYOUT, ROUTES } from './walkways';

describe('the arcade walkways', () => {
    it('lays out routes between the places', () => {
        expect(ROUTES.length).toBeGreaterThan(0);
        expect(ARCADE_LAYOUT).toBeDefined();
    });
});
