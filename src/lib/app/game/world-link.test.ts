import { describe, expect, it } from 'vitest';
import { WorldLinkMachine } from './world-link';

describe('WorldLinkMachine', () => {
    it('starts with the world down, and goes up when it comes up, and down again', () => {
        const link = new WorldLinkMachine();
        link.start();

        expect(link.state).toBe('down');
        link.send({ type: 'up' });
        expect(link.state).toBe('up');
        link.send({ type: 'down' });
        expect(link.state).toBe('down');
    });

    it('ignores going down when it is down, and up when it is up', () => {
        const link = new WorldLinkMachine();
        link.start();
        link.send({ type: 'down' });
        expect(link.state).toBe('down');
        link.send({ type: 'up' });
        link.send({ type: 'up' });

        expect(link.state).toBe('up');
    });

    it('allows only the two moves', () => {
        expect(new WorldLinkMachine().graph()).toEqual({ down: ['up'], up: ['down'] });
    });
});
