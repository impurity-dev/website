import { describe, expect, it } from 'vitest';
import { ScanPhaseMachine } from './phases';

describe('the scan overlay', () => {
    it('goes from looking, to reading, to naming, to done, and no further', () => {
        const phases = new ScanPhaseMachine();
        phases.start();
        const seen: string[] = [phases.state];
        phases.onChange(({ to }) => seen.push(to));

        for (let i = 0; i < 6; i++) phases.send({ type: 'next' });

        expect(seen).toEqual(['acquire', 'analyze', 'alias', 'granted']);
    });

    it('cannot skip a phase', () => {
        const phases = new ScanPhaseMachine();
        phases.start();

        expect(() => phases.go('granted')).toThrow('invalid transition');
    });
});
