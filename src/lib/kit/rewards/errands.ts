/**
 * What has to be done inside a section before its reward can be taken: a little reading, with
 * the real commands, of the files that are there. Which files is worked out from the résumé, so
 * it cannot ask for something that is not there; and nothing is ever gated by it: `cat` reads
 * everything, and `skip reward` hands the reward over.
 */
import { FS, lookup, sectionPath, slug, walk, type FsDir } from '#lib/content/fs';
import { RESUME, type Resume } from '#lib/content/resume';
import { rewardFor, type RewardId } from './rewards';

export type Errand = {
    reward: RewardId;
    /** What is to be done, in a few words: shown beside the way to skip it. */
    goal: string;
    /** What the crew says on arriving. */
    ask: string;
    /** The files that count. */
    files: string[];
    /** How many of them have to be read. */
    need: number;
};

const named = (root: FsDir, section: string, name: string) =>
    walk(sectionPath(section), false, root)
        .filter((found) => found.node.kind === 'file' && found.node.name === name)
        .map((found) => found.path);
const filesOf = (root: FsDir, section: string) =>
    walk(sectionPath(section), false, root)
        .filter((found) => found.node.kind === 'file' && !found.node.name.startsWith('.'))
        .map((found) => found.path);
const COUNT = ['no', 'one', 'two'];

export const errandFor = (realm: string, resume: Resume = RESUME, root: FsDir = FS): Errand | undefined => {
    const reward = rewardFor(realm);
    if (!reward) return undefined;
    const make = (files: string[], want: number, goal: (n: number) => string, ask: string) => {
        const there = files.filter((path) => lookup(path, root)?.kind === 'file');
        const need = Math.min(want, there.length);
        return { reward: reward.id, files: there, need, goal: goal(need), ask };
    };
    switch (reward.id) {
        case 'objective':
            return make(
                [`${sectionPath('about')}/profile.txt`, `${sectionPath('about')}/distributed-systems.md`],
                2,
                () => 'read the profile and the distributed systems record',
                'The Registry gives its Objective to whoever knows what they are looking at. Read who this is, and what they know of distributed systems.'
            );
        case 'lens':
            return make(
                named(root, 'experience', 'highlights.log'),
                2,
                (n) => `read the highlights of ${COUNT[n]} job${n === 1 ? '' : 's'}`,
                'The Lens is in the Archive, among the vaults. Read what was done in a couple of them: highlights.log, in each.'
            );
        case 'map':
            return make(
                named(root, 'projects', 'README.md'),
                2,
                (n) => `read ${COUNT[n]} project${n === 1 ? '' : 's'}`,
                'The Map is drawn from what has been built. Walk the bays and read a couple of the projects: README.md, in each.'
            );
        case 'kit': {
            const matching = resume.skills.filter((group) => /distributed|reliability/i.test(group.category)).map((group) => `${sectionPath('skills')}/${slug(group.label)}.txt`);
            return make(
                matching.length ? matching : filesOf(root, 'skills'),
                matching.length || 1,
                () => 'read the skills for distributed systems and reliability',
                'The Kit is for keeping a system up. ls the pods, and read the ones about distributed systems and reliability.'
            );
        }
        case 'line':
            return make(filesOf(root, 'contact'), 1, () => 'read one of the lines out', 'The Line is a way to reach outside. Read one of the addresses at the beacon.');
    }
};

/** How far along an errand is, given everything read. */
export const progressOf = (errand: Errand, read: ReadonlySet<string>) => {
    const done = Math.min(errand.need, errand.files.filter((path) => read.has(path)).length);
    return { done, need: errand.need, ready: done >= errand.need };
};
