/**
 * What each district gives you for the last fight. A reward never locks anything: without
 * it the fight is still winnable, with a deliberately poor substitute. Each one shows the
 * résumé lines behind it, picked from the content, so no claim is written here.
 */
import { RESUME, type Resume } from '#lib/content/resume';

export type RewardId = 'objective' | 'lens' | 'map' | 'kit' | 'line';

export type Reward = {
    id: RewardId;
    /** The district that gives it. */
    realm: string;
    name: string;
    use: string;
    /** What you get instead if you never went to fetch it. */
    substitute: string;
    /** Said at the door to someone who skipped it. */
    jibe: string;
    evidence: (resume: Resume) => string[];
};

/**
 * Every line of work history that mentions a subject. The history is the source of the
 * distributed systems claims, so taking both would say everything twice.
 */
const mentioning = (resume: Resume, subject: RegExp) =>
    resume.experience.flatMap((job) => [...job.highlights, ...(job.more ?? [])].filter((line) => subject.test(line)).map((line) => `${line} (${job.company})`));

export const REWARDS: readonly Reward[] = [
    {
        id: 'objective',
        realm: 'about',
        name: 'THE OBJECTIVE',
        use: 'marks what must stay up',
        substitute: 'every service is labelled CRITICAL, including the lunch menu',
        jibe: 'No Objective. Everything is now top priority, which is how nothing is.',
        evidence: (resume) => [resume.profile.summary]
    },
    {
        id: 'lens',
        realm: 'experience',
        name: 'THE LENS',
        use: 'lights up the dashboard',
        substitute: 'a dashboard with one green light labelled PROBABLY FINE',
        jibe: 'No Lens. Please enjoy our premium dashboard: one green light.',
        evidence: (resume) => mentioning(resume, /observab|recovery/i)
    },
    {
        id: 'map',
        realm: 'projects',
        name: 'THE MAP AND REPLAY',
        use: 'shows what depends on what',
        substitute: 'a napkin with an arrow pointing to "the cloud?"',
        jibe: 'No Map. Someone drew you the architecture on a napkin. It says "the cloud?"',
        evidence: (resume) => mentioning(resume, /knowledge graph|replayable/i)
    },
    {
        id: 'kit',
        realm: 'skills',
        name: 'THE KIT',
        use: 'explains each recovery action before you use it',
        substitute: 'unlabelled buttons and confidence',
        jibe: 'No Kit. The buttons still work. Nobody wrote down what they do.',
        evidence: (resume) => resume.skills.filter((group) => /distributed|reliability/i.test(group.category)).map((group) => `${group.category}: ${group.items.join(', ')}`)
    },
    {
        id: 'line',
        realm: 'contact',
        name: 'THE LINE',
        use: 'calls for a hint whenever you want one',
        substitute: 'a forum thread from 2011 whose last reply is "nvm, fixed it"',
        jibe: 'No Line. For help, consult a 2011 forum thread ending "nvm, fixed it".',
        evidence: (resume) => resume.contact.map((c) => `${c.label}: ${c.value}`)
    }
];

export const rewardFor = (realm: string) => REWARDS.find((r) => r.realm === realm);

export const evidenceFor = (reward: Reward, resume: Resume = RESUME) => reward.evidence(resume);
