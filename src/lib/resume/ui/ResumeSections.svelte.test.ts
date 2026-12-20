import { flushSync, mount, unmount, type Component } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { RESUME } from '#lib/content/resume';
import { jobSlugs } from '#lib/content/fs';
import ResumeContact from './ResumeContact.svelte';
import ResumeCredentials from './ResumeCredentials.svelte';
import ResumeDistributed from './ResumeDistributed.svelte';
import ResumeExperience from './ResumeExperience.svelte';
import ResumeExpertise from './ResumeExpertise.svelte';
import ResumeHero from './ResumeHero.svelte';
import ResumeProjects from './ResumeProjects.svelte';
import ResumeSkills from './ResumeSkills.svelte';

let mounted: ReturnType<typeof mount>[] = [];
const show = (component: Component<never>, props: Record<string, unknown>) => {
    const target = document.body.appendChild(document.createElement('div'));
    mounted.push(mount(component as unknown as Component<Record<string, unknown>>, { target, props }));
    flushSync();
    return target;
};

afterEach(() => {
    mounted.forEach((m) => void unmount(m));
    mounted = [];
    document.body.innerHTML = '';
});

describe('résumé sections', () => {
    it('names the owner and the headline in the hero, with the figures that stand behind it', () => {
        const page = show(ResumeHero, { resume: RESUME, primary: RESUME.contact.find((c) => c.href) });

        expect(page.querySelector('h1')?.textContent).toContain(RESUME.profile.name);
        expect(page.textContent).toContain(RESUME.profile.headline);
        expect(page.querySelectorAll('.metrics li')).toHaveLength(RESUME.metrics.length);
        expect(page.querySelector('.calls a[href^="http"], .calls a[rel]')).not.toBeNull();
    });

    it('leaves out the call to act when there is no contact link', () => {
        const page = show(ResumeHero, { resume: RESUME, primary: undefined });

        expect(page.querySelectorAll('.calls a')).toHaveLength(1);
    });

    it('lists each area of core expertise, or nothing when there are none', () => {
        const page = show(ResumeExpertise, { resume: RESUME });
        expect(page.querySelectorAll('.expertise li')).toHaveLength(RESUME.expertise.length);
        const empty = show(ResumeExpertise, { resume: { ...RESUME, expertise: [] } });

        expect(empty.querySelector('section')).toBeNull();
    });

    it('shows the distributed work, the experience of each job, the projects, skills and credentials', () => {
        const distributed = show(ResumeDistributed, { resume: RESUME });
        const experience = show(ResumeExperience, { resume: RESUME, vaults: jobSlugs(RESUME.experience) });
        const projects = show(ResumeProjects, { resume: RESUME });
        const skills = show(ResumeSkills, { resume: RESUME });
        const credentials = show(ResumeCredentials, { resume: RESUME });

        for (const job of RESUME.experience) expect(experience.textContent).toContain(job.company);
        for (const project of RESUME.projects) expect(projects.textContent).toContain(project.name);
        for (const group of RESUME.skills) expect(skills.textContent).toContain(group.category);
        expect(distributed.textContent?.length).toBeGreaterThan(0);
        expect(credentials.textContent?.length).toBeGreaterThan(0);
    });

    it('shows each way to get in touch, and offers the live system', () => {
        let hacked = 0;
        const page = show(ResumeContact, { resume: RESUME, hackIn: () => void hacked++ });

        for (const c of RESUME.contact.filter((c) => c.href)) expect(page.querySelector(`a[href="${c.href}"]`), c.label).not.toBeNull();
        [...page.querySelectorAll('a')].find((a) => a.textContent?.includes('ssh into'))!.click();

        expect(hacked).toBe(1);
    });

    it('leaves out every part of the résumé that is empty, and shows nothing of a section with nothing in it', () => {
        const bare = {
            ...RESUME,
            distributed: [],
            experience: [],
            projects: [],
            skills: [],
            education: [],
            certifications: [],
            publications: [],
            awards: [],
            metrics: [],
            expertise: []
        };

        for (const [component, props] of [
            [ResumeDistributed, { resume: bare }],
            [ResumeExperience, { resume: bare, vaults: [] }],
            [ResumeProjects, { resume: bare }],
            [ResumeSkills, { resume: bare }],
            [ResumeCredentials, { resume: bare }],
            [ResumeHero, { resume: bare, primary: undefined }]
        ] as const)
            expect(show(component as unknown as Component<never>, props).querySelector('.metrics li, section li')).toBeNull();
    });

    it('shows each credential kind only when there is one', () => {
        const only = (key: 'education' | 'certifications' | 'publications' | 'awards') => {
            const bare = { ...RESUME, education: [], certifications: [], publications: [], awards: [], [key]: RESUME[key] };
            return show(ResumeCredentials, { resume: bare }).querySelectorAll('li').length;
        };
        const counts = (['education', 'certifications', 'publications', 'awards'] as const).map(only);

        expect(counts.some((n) => n > 0)).toBe(true);
        expect(new Set(counts).size).toBeGreaterThan(1);
    });

    it('shows a job without a summary or more to say, and a project or a piece of work with no organisation', () => {
        const job = { ...RESUME.experience[0], summary: undefined, more: undefined };
        const experience = show(ResumeExperience, { resume: { ...RESUME, experience: [job] }, vaults: ['a'] });
        expect(experience.querySelector('.context')).toBeNull();
        const project = { ...RESUME.projects[0], org: undefined };
        expect(show(ResumeProjects, { resume: { ...RESUME, projects: [project] } }).querySelector('em')).toBeNull();
        const work = { ...RESUME.distributed[0], org: undefined };
        expect(show(ResumeDistributed, { resume: { ...RESUME, distributed: [work] } }).querySelector('em')).toBeNull();
        const metric = { ...RESUME.metrics[0], org: undefined };

        expect(show(ResumeHero, { resume: { ...RESUME, metrics: [metric] }, primary: undefined }).querySelector('.metrics em')).toBeNull();
    });

    it('prints a contact with no link as plain words, not a link', () => {
        const contact = [{ label: 'phone', value: 'by post' }];
        const page = show(ResumeContact, { resume: { ...RESUME, contact }, hackIn: () => {} });

        expect(page.querySelector('.calls a')).toBeNull();
        expect(page.querySelector('.calls span')!.textContent).toBe('phone: by post');
    });

    it('shows a job with nothing under it, a project with no stack and a group of skills with none, and marks only the newest job', () => {
        const job = { ...RESUME.experience[0], highlights: [], more: [] };
        const experience = show(ResumeExperience, { resume: { ...RESUME, experience: [job, { ...job, company: 'Another' }] }, vaults: ['a', 'b'] });
        expect(experience.querySelectorAll('.added li')).toHaveLength(0);
        expect(experience.querySelectorAll('.when b')).toHaveLength(1);
        const project = { ...RESUME.projects[0], tech: [] };
        expect(show(ResumeProjects, { resume: { ...RESUME, projects: [project] } }).querySelector('.stack span')).toBeNull();
        const group = { ...RESUME.skills[0], items: [] };

        expect(show(ResumeSkills, { resume: { ...RESUME, skills: [group] } }).querySelector('dd li')).toBeNull();
    });
});
