import { describe, expect, it } from 'vitest';
import { denied, elevate, notInSudoers, reauth } from './sudo';

describe('sudo', () => {
    it('takes sudo and its own flags off a line, and says whether root was asked for', () => {
        expect(elevate('sudo kill 412')).toEqual({ root: true, name: 'kill', args: ['412'] });
        expect(elevate('  sudo -E  pkill husk')).toEqual({
            root: true,
            name: 'pkill',
            args: ['husk']
        });
        expect(elevate('kill -9 412')).toEqual({ root: false, name: 'kill', args: ['-9', '412'] });
        expect(elevate('sudo')).toEqual({ root: true, name: '', args: [] });
        expect(elevate('')).toEqual({ root: false, name: '', args: [] });
    });

    it('speaks as Linux does when it refuses', () => {
        expect(denied('kill', '412')).toEqual({
            error: 'kill: (412) - Operation not permitted',
            hint: '(try: sudo kill 412)'
        });
        expect(notInSudoers('watcher')).toMatch(/not in the sudoers file. This incident will be reported/);
    });

    it('counts the re-authentication in whole seconds, never zero', () => {
        expect(reauth(6.2)).toMatch(/7s$/);
        expect(reauth(0)).toMatch(/1s$/);
    });
});
