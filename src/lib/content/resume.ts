/**
 * Resume content rendered by the world: every realm and every terminal arrival message
 * reads from here. The words themselves live in `#lib/content/*.json`; edit those (see
 * the README there). This module checks them and gives them types.
 */
import awards from './awards.json';
import certifications from './certifications.json';
import contact from './contact.json';
import education from './education.json';
import distributed from './distributed.json';
import experience from './experience.json';
import expertise from './expertise.json';
import metrics from './metrics.json';
import profile from './profile.json';
import projects from './projects.json';
import publications from './publications.json';
import skills from './skills.json';
import { checkEntry, type Section } from './schema';
import { hasGlyph } from './glyphs';

export type Profile = {
    name: string;
    headline: string;
    /** What to be known for, set beside the job title. */
    focus: string;
    /** A paragraph for the plain résumé and the terminal. */
    summary: string;
    /** A few short lines. */
    bio: string[];
};

export type Job = {
    company: string;
    role: string;
    /** Free text, e.g. "2021 - NOW". */
    period: string;
    /** Context printed in the terminal. */
    summary?: string;
    /** The headline achievements, shown in 3D and in the terminal. */
    highlights: string[];
    /** Further detail, terminal only. */
    more?: string[];
};

export type Project = {
    name: string;
    /** Where it was built. */
    org?: string;
    description: string;
    tech: string[];
};

/** Evidence of distributed systems work, drawn from the jobs. */
export type DistributedWork = { title: string; detail: string; org?: string };
export type Expertise = { name: string };

export type SkillGroup = {
    category: string;
    /** Short enough for the 3D realm. */
    label: string;
    items: string[];
};

export type Education = { degree: string; focus?: string; school: string; period: string };
export type Certification = { name: string; issuer?: string; year?: string };
export type Publication = { title: string; venue: string; year?: string; note?: string };
export type Award = { title: string; detail?: string };

/** A number worth reading first; shown large on the plain résumé. */
export type Metric = { value: string; label: string; org?: string };

export type ContactLink = {
    label: string;
    value: string;
    href?: string;
};

export type Resume = {
    profile: Profile;
    metrics: Metric[];
    distributed: DistributedWork[];
    expertise: Expertise[];
    /** Newest first. */
    experience: Job[];
    projects: Project[];
    skills: SkillGroup[];
    education: Education[];
    certifications: Certification[];
    publications: Publication[];
    awards: Award[];
    contact: ContactLink[];
};

/** The parsed JSON files, before they have been checked. */
export type RawContent = Record<keyof Resume, unknown>;

export type ContentErrorProps = { problems: string[] };

export class ContentError extends Error {
    readonly problems: string[];

    constructor(props: ContentErrorProps) {
        super(`Fix these in src/lib/content:\n  ${props.problems.join('\n  ')}`);
        this.name = 'ContentError';
        this.problems = props.problems;
    }
}

/** Check raw content and drop anything marked `"hidden": true`. Throws listing every problem. */
export const buildResume = (raw: RawContent): Resume => {
    const problems: string[] = [];
    const visible = (section: Section) => {
        const entries = raw[section];
        const file = `${section}.json`;
        if (!Array.isArray(entries)) {
            problems.push(`${file}: expected a list [ ... ]`);
            return [];
        }
        return entries.flatMap((entry, i) => {
            problems.push(...checkEntry(section, entry, `${file} > entry ${i + 1}`, hasGlyph));
            if (!entry || typeof entry !== 'object' || entry.hidden === true) return [];
            const shownEntry = { ...entry };
            delete shownEntry.hidden;
            return [shownEntry];
        });
    };

    problems.push(...checkEntry('profile', raw.profile, 'profile.json', hasGlyph));
    const resume = {
        profile: raw.profile,
        metrics: visible('metrics'),
        distributed: visible('distributed'),
        expertise: visible('expertise'),
        experience: visible('experience'),
        projects: visible('projects'),
        skills: visible('skills'),
        education: visible('education'),
        certifications: visible('certifications'),
        publications: visible('publications'),
        awards: visible('awards'),
        contact: visible('contact')
    } as Resume;
    if (problems.length) throw new ContentError({ problems });
    return resume;
};

export const RESUME: Resume = buildResume({
    profile,
    metrics,
    distributed,
    expertise,
    experience,
    projects,
    skills,
    education,
    certifications,
    publications,
    awards,
    contact
});
