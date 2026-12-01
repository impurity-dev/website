import { describe, expect, it } from 'vitest';
import {
	DESTINATIONS,
	getLocation,
	HUB_ID,
	LOCATIONS,
	locationDetails,
	locationPath,
	resolveLocation,
	toHex
} from './locations';
import { RESUME } from './resume';

describe('LOCATIONS', () => {
	it('has unique, lowercase ids and includes the hub', () => {
		const ids = LOCATIONS.map((l) => l.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(ids).toContain(HUB_ID);
		for (const id of ids) expect(id).toMatch(/^[a-z][a-z0-9-]*$/);
	});

	it('gives every location a title, tagline and its own colour', () => {
		for (const location of LOCATIONS) {
			expect(location.title).not.toBe('');
			expect(location.tagline).not.toBe('');
			for (const channel of location.accent) {
				expect(channel).toBeGreaterThanOrEqual(0);
				expect(channel).toBeLessThanOrEqual(1);
			}
		}
		expect(new Set(LOCATIONS.map((l) => toHex(l.accent))).size).toBe(LOCATIONS.length);
	});

	it('lists every destination except the hub', () => {
		expect(DESTINATIONS.map((l) => l.id)).toEqual(
			LOCATIONS.filter((l) => l.id !== HUB_ID).map((l) => l.id)
		);
	});
});

describe('resolveLocation', () => {
	it.each(['', '~', '/', '..', '~/', undefined])('treats %j as the hub', (input) => {
		expect(resolveLocation(input, 'projects')?.id).toBe(HUB_ID);
	});

	it.each(['projects', '/projects', './projects', '~/projects', 'projects/', 'PROJECTS'])(
		'resolves %s',
		(input) => {
			expect(resolveLocation(input, HUB_ID)?.id).toBe('projects');
		}
	);

	it('resolves . to the current location', () => {
		expect(resolveLocation('.', 'skills')?.id).toBe('skills');
	});

	it('returns undefined for unknown destinations', () => {
		expect(resolveLocation('nowhere', HUB_ID)).toBeUndefined();
		expect(getLocation('nowhere')).toBeUndefined();
	});
});

describe('locationPath / toHex', () => {
	it('shows the hub as / and others as /id', () => {
		expect(locationPath(HUB_ID)).toBe('/');
		expect(locationPath('about')).toBe('/about');
	});

	it('converts linear 0..1 colour to clamped hex', () => {
		expect(toHex([1, 0, 0.5])).toBe('#ff0080');
		expect(toHex([2, -1, 0])).toBe('#ff0000');
	});
});

describe('locationDetails', () => {
	it('prints the resume content for each realm', () => {
		expect(locationDetails('about')).toContain(RESUME.profile.name);
		const experience = locationDetails('experience').join('\n');
		for (const job of RESUME.experience) expect(experience).toContain(job.company);
		const projects = locationDetails('projects').join('\n');
		for (const project of RESUME.projects) expect(projects).toContain(project.name);
		const skills = locationDetails('skills').join('\n');
		for (const group of RESUME.skills) {
			for (const item of group.items) expect(skills).toContain(item);
		}
		for (const area of RESUME.expertise) expect(skills).toContain(area.name);
		expect(locationDetails('contact').join('\n')).toContain(RESUME.contact[0].value);
	});

	it('tells you how to navigate at the hub and nothing for unknown ids', () => {
		expect(locationDetails(HUB_ID)[0]).toContain('cd');
		expect(locationDetails('nowhere')).toEqual([]);
	});

	it('renders whatever resume it is given', () => {
		const resume = {
			...RESUME,
			expertise: [],
			skills: [{ category: 'X', label: 'X', items: ['A', 'B'] }]
		};
		expect(locationDetails('skills', resume)).toEqual(['X: A, B']);
	});
});
