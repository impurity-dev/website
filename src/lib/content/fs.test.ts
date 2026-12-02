import { describe, expect, it } from 'vitest';
import { DESTINATIONS, HUB_ID } from './locations';
import {
	childPath,
	complete,
	FS,
	glob,
	jobSlugs,
	lookup,
	parentPath,
	realmOf,
	resolvePath,
	walk
} from './fs';
import { RESUME } from './resume';

const everything = walk('/', true);
const textUnder = (path: string) =>
	walk(path, false)
		.flatMap(({ node }) => (node.kind === 'file' ? node.lines : []))
		.join('\n');

describe('the file system', () => {
	it('has a directory for every destination', () => {
		for (const { id } of DESTINATIONS) expect(lookup(`/${id}`)?.kind).toBe('dir');
	});

	it('holds the whole resume, so exploring never loses anything', () => {
		for (const job of RESUME.experience) {
			for (const line of [job.company, job.role, ...job.highlights, ...(job.more ?? [])]) {
				expect(textUnder('/experience')).toContain(line);
			}
		}
		for (const project of RESUME.projects)
			expect(textUnder('/projects')).toContain(project.description);
		for (const item of RESUME.skills.flatMap((g) => g.items))
			expect(textUnder('/skills')).toContain(item);
		expect(textUnder('/about')).toContain(RESUME.profile.summary);
		expect(textUnder('/contact')).toContain(RESUME.contact[0].value);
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
			if (node.kind === 'file')
				expect(node.lines.every((l) => /^(ORIN|VESPER):/.test(l))).toBe(true);
		}
	});

	it('has no two entries with the same path', () => {
		expect(new Set(everything.map((e) => e.path)).size).toBe(everything.length);
		expect(FS.name).toBe('');
	});
});

describe('paths', () => {
	it.each([
		['/', 'experience', '/experience'],
		['/experience', 'oracle', '/experience/oracle'],
		['/experience/oracle', '..', '/experience'],
		['/experience/oracle', '../../skills', '/skills'],
		['/experience', '~', '/'],
		['/experience', '~/about', '/about'],
		['/experience', './oracle/', '/experience/oracle'],
		['/', '../../..', '/']
	])('from %s, %s is %s', (cwd, input, path) => {
		expect(resolvePath(cwd, input)).toBe(path);
	});

	it('knows which place a path is in', () => {
		expect(realmOf('/')).toBe(HUB_ID);
		expect(realmOf('/experience/oracle/role.txt')).toBe('experience');
		expect(parentPath('/experience/oracle')).toBe('/experience');
		expect(childPath('/', 'about')).toBe('/about');
	});

	it('expands stars, without turning up hidden files', () => {
		expect(glob('/experience/*/highlights.log')).toHaveLength(RESUME.experience.length);
		expect(glob('/experience/*').some((p) => p.includes('/.'))).toBe(false);
		expect(glob('/experience/.*')).toContain('/experience/.note');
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
		expect(complete('cd exp', '/', commands).line).toBe('cd experience/');
		expect(complete('cat experience/or', '/', commands).line).toBe('cat experience/oracle/');
		expect(complete('cat hi', '/experience/oracle', commands).line).toBe('cat highlights.log ');
	});

	it('goes as far as the choices agree', () => {
		const { line, options } = complete('cd lib', '/experience', commands);
		expect(line).toBe('cd liberty-mutual');
		expect(options).toHaveLength(2);
	});

	it('offers hidden files only once a dot is typed', () => {
		expect(complete('cat ', '/experience', commands).options).not.toContain('.note');
		expect(complete('cat .', '/experience', commands).line).toBe('cat .note ');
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
