import { describe, expect, it } from 'vitest';
import { HUB_ID } from '#lib/content/locations';
import { facingFor } from './facing';

const places = ['harbour', 'edge', 'experience'];
const hub = { cwd: HUB_ID, dir: '/home/tyler', places };
const archive = { cwd: 'experience', dir: '/home/tyler/experience', places };

describe('what the line being typed is about', () => {
    it('turns to somewhere being walked to, more surely as it is spelt out', () => {
        const some = facingFor('go ed', hub)!;
        expect(some.what).toBe('edge');
        expect(facingFor('run edge', hub)).toEqual({ what: 'edge', strength: 1 });
        expect(some.strength).toBeLessThan(1);
        expect(some.strength).toBeGreaterThan(0.3);
    });

    it('waits until the name is unmistakable', () => {
        expect(facingFor('go e', hub)).toBeUndefined();
        expect(facingFor('go nowhere', hub)).toBeUndefined();
        expect(facingFor('go ', hub)).toBeUndefined();
    });

    it('turns to the file or folder being named, from where the shell stands', () => {
        expect(facingFor('cat READ', archive)?.what).toBe('/home/tyler/experience/README.txt');
        expect(facingFor('cd ora', archive)?.what).toBe('/home/tyler/experience/oracle');
        expect(facingFor('cat oracle/ro', archive)?.what).toBe('/home/tyler/experience/oracle/role.txt');
        expect(facingFor('ls /home/tyler/experience/oracle/', archive)?.what).toBe('/home/tyler/experience/oracle');
    });

    it('from outside, turns to a place’s door; never to where you already are', () => {
        expect(facingFor('cd ski', hub)?.what).toBe('skills');
        expect(facingFor('cd experience', archive)).toBeUndefined();
        expect(facingFor('cd ..', archive)).toBeUndefined();
        expect(facingFor('cd skills', archive)).toBeUndefined();
        // a door by its full path, from anywhere outside
        expect(facingFor('cd /home/tyler/ski', { ...hub, dir: '/' })?.what).toBe('skills');
    });

    it('does not turn to what is hidden until it is being named', () => {
        expect(facingFor('cat .n', archive)?.what).toBe('/home/tyler/experience/.note');
        expect(facingFor('cat n', archive)).toBeUndefined();
    });

    it('leaves other lines alone', () => {
        expect(facingFor('mount /dev/causeway', hub)).toBeUndefined();
        expect(facingFor('help', hub)).toBeUndefined();
    });
});
