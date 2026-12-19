import { describe, expect, it } from 'vitest';
import { MAN } from './shell-man';

describe('MAN', () => {
    it('opens every entry with how the command is used, and says more after', () => {
        for (const [name, lines] of Object.entries(MAN)) {
            expect(lines.length, name).toBeGreaterThan(1);
            expect(lines[0].includes(name), name).toBe(true);
        }
    });
});
