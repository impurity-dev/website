import { describe, expect, it } from 'vitest';
import { DESTINATIONS, HUB_ID } from './locations';
import { buildFs, childPath, complete, FS, glob, homePath, inOwnerHome, jobSlugs, lookup, OWNER_HOME, parentPath, realmOf, resolvePath, sectionPath, setUser, walk } from './fs';
import { RESUME } from './resume';

const everything = walk('/', true);
const textUnder = (path: string) =>
    walk(path, false)
        .flatMap(({ node }) => (node.kind === 'file' ? node.lines : []))
        .join('\n');

describe('the file system', () => {
    it('is a Linux machine: the résumé in its owner’s home, a section to a directory, yours beside it', () => {
        for (const name of ['bin', 'dev', 'etc', 'home', 'mnt', 'tmp', 'usr', 'var']) expect(lookup(`/${name}`)?.kind, name).toBe('dir');
        expect(OWNER_HOME).toBe('/home/tyler');
        for (const { id } of DESTINATIONS) {
            expect(sectionPath(id)).toBe(`/home/tyler/${id}`);
            expect(lookup(sectionPath(id))?.kind).toBe('dir');
            // deeper in: nothing of the résumé at the top
            expect(lookup(`/${id}`)).toBeUndefined();
        }
        expect(lookup(homePath())?.kind).toBe('dir');
        expect(lookup('/etc/passwd')?.kind).toBe('file');
    });

    it('names your home for your alias, and ~ is it', () => {
        const root = buildFs();
        setUser('neon_hound.a0', root);
        expect(lookup('/home/neon_hound.a0', root)?.kind).toBe('dir');
        expect(lookup('/home/neon_hound.a0/.crew-notes', root)?.kind).toBe('file');
        expect(homePath(root)).toBe('/home/neon_hound.a0');
    });

    it('holds the whole resume, so exploring never loses anything', () => {
        for (const job of RESUME.experience) {
            for (const line of [job.company, job.role, ...job.highlights, ...(job.more ?? [])]) {
                expect(textUnder('/home/tyler/experience')).toContain(line);
            }
        }
        for (const project of RESUME.projects) expect(textUnder('/home/tyler/projects')).toContain(project.description);
        for (const item of RESUME.skills.flatMap((g) => g.items)) expect(textUnder('/home/tyler/skills')).toContain(item);
        expect(textUnder('/home/tyler/about')).toContain(RESUME.profile.summary);
        expect(textUnder('/home/tyler/contact')).toContain(RESUME.contact[0].value);
    });

    it('gives every job its own directory name, even at the same company', () => {
        const slugs = jobSlugs(RESUME.experience);
        expect(new Set(slugs).size).toBe(RESUME.experience.length);
        expect(slugs[0]).toBe('oracle');
        expect(slugs).toContain('liberty-mutual');
        expect(slugs).toContain('liberty-mutual-2018');
    });

    it('hides the crew notes from a plain listing, and keeps them free of resume claims', () => {
        const hidden = everything.filter(({ node }) => node.name.startsWith('.'));
        expect(hidden.length).toBeGreaterThanOrEqual(3);
        const shown = walk('/', false).map((f) => f.path);
        for (const { path, node } of hidden) {
            expect(shown).not.toContain(path);
            if (node.kind === 'file') expect(node.lines.every((l) => /^(ORIN|VESPER):/.test(l))).toBe(true);
        }
    });

    it('has no two entries with the same path', () => {
        expect(new Set(everything.map((e) => e.path)).size).toBe(everything.length);
        expect(FS.name).toBe('');
    });
});

describe('paths', () => {
    it.each([
        ['/home/tyler', 'experience', '/home/tyler/experience'],
        ['/home/tyler/experience', 'oracle', '/home/tyler/experience/oracle'],
        ['/home/tyler/experience/oracle', '..', '/home/tyler/experience'],
        ['/home/tyler/experience/oracle', '../../skills', '/home/tyler/skills'],
        ['/home/tyler/experience', '~', homePath()],
        ['/', '~tyler', '/home/tyler'],
        ['/home/tyler/experience', '~tyler/about', '/home/tyler/about'],
        ['/', 'home/tyler/skills', '/home/tyler/skills'],
        ['/home/tyler/experience', './oracle/', '/home/tyler/experience/oracle'],
        ['/', '../../..', '/']
    ])('from %s, %s is %s', (cwd, input, path) => {
        expect(resolvePath(cwd, input)).toBe(path);
    });

    it('knows which place a path is in', () => {
        expect(realmOf('/')).toBe(HUB_ID);
        expect(realmOf('/home/tyler')).toBe(HUB_ID);
        expect(realmOf('/etc/passwd')).toBe(HUB_ID);
        // a section is the owner's: the same name in someone else's home is nowhere special
        expect(realmOf('/home/guest/skills')).toBe(HUB_ID);
        expect(inOwnerHome('/home/tyler')).toBe(true);
        expect(inOwnerHome('/home/tyler/skills/x.txt')).toBe(true);
        expect(inOwnerHome('/home/tylerx')).toBe(false);
        expect(inOwnerHome(homePath())).toBe(false);
        expect(realmOf('/home/tyler/experience/oracle/role.txt')).toBe('experience');
        expect(parentPath('/home/tyler/experience/oracle')).toBe('/home/tyler/experience');
        expect(childPath('/home/tyler', 'about')).toBe('/home/tyler/about');
    });

    it('expands stars, without turning up hidden files', () => {
        expect(glob('/home/tyler/experience/*/highlights.log')).toHaveLength(RESUME.experience.length);
        expect(glob('/home/tyler/experience/*').some((p) => p.includes('/.'))).toBe(false);
        expect(glob('/home/tyler/experience/.*')).toContain('/home/tyler/experience/.note');
        expect(glob('/nothing/*')).toEqual([]);
    });
});

describe('tab completion', () => {
    const commands = ['cat', 'cd', 'clear', 'ps'];

    it('completes a command, or offers the choices', () => {
        expect(complete('p', '/', commands)).toEqual({ line: 'ps ', options: [] });
        expect(complete('c', '/', commands).options).toEqual(['cat', 'cd', 'clear']);
    });

    it('completes paths, adding a slash after a directory', () => {
        expect(complete('cd exp', '/home/tyler', commands).line).toBe('cd experience/');
        expect(complete('cat experience/or', '/home/tyler', commands).line).toBe('cat experience/oracle/');
        expect(complete('cd /home/ty', '/', commands).line).toBe('cd /home/tyler/');
        expect(complete('cat hi', '/home/tyler/experience/oracle', commands).line).toBe('cat highlights.log ');
    });

    it('goes as far as the choices agree', () => {
        const { line, options } = complete('cd lib', '/home/tyler/experience', commands);
        expect(line).toBe('cd liberty-mutual');
        expect(options).toHaveLength(3);
    });

    it('offers hidden files only once a dot is typed', () => {
        expect(complete('cat ', '/home/tyler/experience', commands).options).not.toContain('.note');
        expect(complete('cat .', '/home/tyler/experience', commands).line).toBe('cat .note ');
    });

    it('leaves what it cannot complete', () => {
        expect(complete('cd zzz', '/', commands)).toEqual({ line: 'cd zzz', options: [] });
    });
});

describe('completing the ways out', () => {
    it('finishes ~/resume or ~/hack after cd, only where that way out exists', () => {
        expect(complete('cd ~/re', '/', ['cd'], undefined, ['resume']).line).toBe('cd ~/resume');
        expect(complete('cd ~/h', '/', ['cd'], undefined, ['hack']).line).toBe('cd ~/hack');
        expect(complete('cd ~/', '/', ['cd'], undefined, ['hack']).line).toBe('cd ~/hack');
        // not the other version's way, and not for any other command
        expect(complete('cd ~/hack', '/', ['cd'], undefined, ['resume']).line).toBe('cd ~/hack');
        expect(complete('ls ~/re', '/', ['cd', 'ls'], undefined, ['resume']).line).toBe('ls ~/re');
    });
});
