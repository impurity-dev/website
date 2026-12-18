import { describe, expect, it } from 'vitest';
import { DESTINATIONS, HUB_ID } from '#lib/content/locations';
import { aimFor } from './aim';

describe('aimFor', () => {
    it('reaches for a destination as soon as its name is unmistakable, more surely as you go', () => {
        const first = aimFor('cd /home/tyler/s', HUB_ID)!;
        const more = aimFor('cd /home/tyler/ski', HUB_ID)!;
        expect(first.to).toBe('skills');
        expect(more.strength).toBeGreaterThan(first.strength);
        expect(aimFor('cd /home/tyler/skills', HUB_ID)).toEqual({ to: 'skills', strength: 1 });
    });

    it('reads every spelling of the path cd accepts, from where you are', () => {
        for (const [line, dir] of [
            ['cd /home/tyler/about', '/'],
            ['cd ~tyler/about', '/'],
            ['cd /home/tyler/About/', '/'],
            ['  cd  about ', '/home/tyler'],
            ['cd ./about', '/home/tyler'],
            ['cd tyler/about', '/home'],
            ['cd ../about', '/home/tyler/skills']
        ])
            expect(aimFor(line, HUB_ID, dir)?.to, line).toBe('about');
    });

    it('reaches for every destination', () => {
        for (const { id } of DESTINATIONS) expect(aimFor(`cd /home/tyler/${id}`, HUB_ID)?.to).toBe(id);
    });

    it('reaches for nothing by its bare name, or otherwise', () => {
        for (const line of ['', 'cd', 'cd ', 'cd ..', 'cd about', 'cd /about', 'cd nowhere', 'ls skills']) expect(aimFor(line, HUB_ID), line).toBeUndefined();
        expect(aimFor('cd /home/tyler/skillsx', HUB_ID)).toBeUndefined();
    });

    it('ignores where you already are', () => {
        expect(aimFor('cd /home/tyler/skills', 'skills')).toBeUndefined();
    });
});
