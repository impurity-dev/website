/**
 * The system the visitor is looking into, as a file system: a plain Linux tree, with the
 * résumé in its owner's home (`/home/tyler`, a directory per section) and the visitor's own
 * home beside it (`/home/<alias>`, which `~` means). Every directory and file of the résumé is
 * built from it, so exploring can never disagree with the rest of the site. The shell reads
 * it, and the world builds its places from the same paths. (Owner, 2026-12-05: Linux, the
 * sections deeper in, full paths only; the tree is later the map of the hostile world.)
 */
import { DESTINATIONS, HUB_ID } from './locations';
import { RESUME, type Job, type Resume } from './resume';

export type FsFile = {
    kind: 'file';
    name: string;
    lines: string[];
    /** For `open`. */
    href?: string;
};

export type FsDir = {
    kind: 'dir';
    name: string;
    children: FsNode[];
    /** Shown beside its name in a listing. */
    note?: string;
};

export type FsNode = FsDir | FsFile;

export const isHidden = (name: string) => name.startsWith('.');

export const slug = (text: string) =>
    text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

const file = (name: string, lines: string[], href?: string): FsFile => ({
    kind: 'file',
    name,
    lines,
    href
});
const dir = (name: string, children: FsNode[], note?: string): FsDir => ({
    kind: 'dir',
    name,
    children,
    note
});
/** A file only if it has something in it. */
const listed = (name: string, lines: string[]) => (lines.length ? [file(name, lines)] : []);
const joined = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(', ');

/**
 * A directory name for each job, newest first: the company, with the year it began added
 * where an earlier stint there already has the plain name.
 */
export const jobSlugs = (jobs: readonly Job[]) => {
    const taken = new Set<string>();
    return jobs.map((job) => {
        let name = slug(job.company);
        if (taken.has(name)) name = `${name}-${/\d{4}/.exec(job.period)?.[0] ?? taken.size}`;
        taken.add(name);
        return name;
    });
};

/** Whose home the résumé is in, and where. */
export const OWNER = 'tyler';
export const OWNER_HOME = `/home/${OWNER}`;

/** Where a section of the résumé is: its directory in the owner's home. */
export const sectionPath = (id: string) => `${OWNER_HOME}/${id}`;

/** The visitor's own home's name until the scan names them. */
export const GUEST = 'guest';

// Notes the crew left behind. They are about the game, never about the resume's owner.
const CREW_NOTES = [
    'ORIN: not everything here is listed. ls -a shows what hides.',
    `ORIN: there is more than one of these. start in ${OWNER_HOME}/experience.`,
    'VESPER: the drones are just processes. think about that.'
];
const ARCHIVE_NOTE = ['VESPER: sudo ps aux lists what is hunting you.', 'VESPER: sudo kill takes a drone out of the air. it comes back, and the Watcher in the Rain hears you.'];
const OLD_TRACE = ['ORIN: reading fast? grep searches every record at once. try: grep kafka /'];

export const buildFs = (resume: Resume = RESUME): FsDir => {
    const slugs = jobSlugs(resume.experience);
    const jobs = resume.experience.map((job, i) =>
        dir(
            slugs[i],
            [
                file('role.txt', [job.role, `${job.company}  (${job.period})`, ...(job.summary ? ['', job.summary] : [])]),
                ...listed(
                    'highlights.log',
                    job.highlights.map((h) => `+ ${h}`)
                ),
                ...listed(
                    'details.log',
                    (job.more ?? []).map((h) => `+ ${h}`)
                ),
                // left in the oldest record, for whoever digs that far
                ...(i === resume.experience.length - 1 ? [file('.trace', OLD_TRACE)] : [])
            ],
            job.period
        )
    );

    const about = dir('about', [
        file('profile.txt', [resume.profile.name, `${resume.profile.headline} // ${resume.profile.focus}`, '', resume.profile.summary]),
        ...listed(
            'distributed-systems.md',
            resume.distributed.map((d) => `- ${d.title}: ${d.detail}`)
        ),
        ...listed(
            'expertise.txt',
            resume.expertise.map((e) => e.name)
        ),
        ...listed(
            'education.txt',
            resume.education.map((e) => `${joined(e.degree, e.focus, e.school)}  (${e.period})`)
        ),
        ...listed(
            'certifications.txt',
            resume.certifications.map((c) => joined(c.name, c.issuer, c.year))
        ),
        ...listed(
            'publications.txt',
            resume.publications.map((p) => joined(p.title, p.venue, p.year, p.note))
        ),
        ...listed(
            'awards.txt',
            resume.awards.map((a) => joined(a.title, a.detail))
        )
    ]);

    const sections: Record<string, FsNode[]> = {
        about: about.children,
        experience: [
            file('README.txt', [`${jobs.length} records, newest first. cd into one, then cat what you find.`, 'all at once: cat */highlights.log']),
            ...jobs,
            file('.note', ARCHIVE_NOTE)
        ],
        projects: resume.projects.map((p) => dir(slug(p.name), [file('README.md', [p.name, ...(p.org ? [p.org] : []), '', p.description]), ...listed('stack.txt', p.tech)])),
        skills: resume.skills.map((g) => file(`${slug(g.label)}.txt`, [g.category, '', ...g.items])),
        contact: resume.contact.map((c) => file(`${slug(c.label)}.url`, [c.value, ...(c.href ? [c.href] : [])], c.href))
    };

    const owner = dir(
        OWNER,
        DESTINATIONS.map((d) => dir(d.id, sections[d.id] ?? [], d.title))
    );
    const guest = dir(GUEST, [file('.crew-notes', CREW_NOTES)]);
    // the rest of a Linux machine: there, and quiet (the city's own machine has its own
    // /etc, /mnt, /dev and /var, which the shell asks it about in the city)
    return dir('', [
        dir(
            'bin',
            ['bash', 'cat', 'cd', 'grep', 'ls', 'man'].map((n) => file(n, ['ELF 64-bit LSB executable']))
        ),
        dir('dev', [file('null', []), file('tty', [])]),
        dir('etc', [
            file('hostname', ['nexus']),
            file('passwd', ['root:x:0:0:root:/root:/bin/bash', `${OWNER}:x:1000:1000::${OWNER_HOME}:/bin/bash`, `${GUEST}:x:1001:1001::/home/${GUEST}:/bin/bash`])
        ]),
        dir('home', [owner, guest]),
        dir('mnt', []),
        dir('tmp', []),
        dir('usr', [dir('bin', []), dir('share', [])]),
        dir('var', [dir('log', [])])
    ]);
};

export const FS = buildFs();

/** The visitor's home in `root`: the one home that is not the owner's. */
const guestHome = (root: FsDir) => {
    const home = root.children.find((c) => c.name === 'home') as FsDir | undefined;
    return home?.children.find((c) => c.name !== OWNER && c.kind === 'dir') as FsDir | undefined;
};

/** Name the visitor's home for their alias (the scan grants it; a trace renames it). */
export const setUser = (alias: string, root: FsDir = FS) => {
    const home = guestHome(root);
    if (home && alias) home.name = alias;
};

/** Where `~` is: the visitor's home. */
export const homePath = (root: FsDir = FS) => `/home/${guestHome(root)?.name ?? GUEST}`;

/** The absolute path `input` means when typed in `cwd`. Understands `~`, `~user`, `.` and `..`. */
export const resolvePath = (cwd: string, input: string) => {
    const raw = input.replace(/^~(?=\/|$)/, homePath()).replace(/^~([a-z][\w-]*)(?=\/|$)/, '/home/$1');
    const parts = (raw.startsWith('/') ? raw : `${cwd}/${raw}`).split('/');
    const out: string[] = [];
    for (const part of parts) {
        if (part === '' || part === '.') continue;
        if (part === '..') out.pop();
        else out.push(part);
    }
    return `/${out.join('/')}`;
};

export const childPath = (parent: string, name: string) => (parent === '/' ? `/${name}` : `${parent}/${name}`);

export const parentPath = (path: string) => resolvePath(path, '..');

/** The location a path is inside: a section of the owner's home, or else the hub. */
export const realmOf = (path: string) => {
    const [, home, owner, section] = path.split('/');
    if (home !== 'home' || owner !== OWNER || !section) return HUB_ID;
    return DESTINATIONS.some((d) => d.id === section) ? section : HUB_ID;
};

/** Whether `path` is the owner's home or inside it (refused until the opening is over). */
export const inOwnerHome = (path: string) => path === OWNER_HOME || path.startsWith(`${OWNER_HOME}/`);

export const lookup = (path: string, root: FsDir = FS): FsNode | undefined => {
    let node: FsNode = root;
    for (const part of path.split('/').filter(Boolean)) {
        const next: FsNode | undefined = node.kind === 'dir' ? node.children.find((c) => c.name === part) : undefined;
        if (!next) return undefined;
        node = next;
    }
    return node;
};

/** Every path matching an absolute `pattern` whose parts may contain `*`. */
export const glob = (pattern: string, root: FsDir = FS): string[] => {
    let found: { path: string; node: FsNode }[] = [{ path: '/', node: root }];
    for (const part of pattern.split('/').filter(Boolean)) {
        const test = new RegExp(`^${part.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
        found = found.flatMap(({ path, node }) =>
            node.kind !== 'dir'
                ? []
                : node.children
                      // a star never turns up what is hidden
                      .filter((c) => test.test(c.name) && (!isHidden(c.name) || isHidden(part)))
                      .map((c) => ({ path: childPath(path, c.name), node: c }))
        );
    }
    return found.map((f) => f.path);
};

/** Everything under `path`, depth first, as full paths. */
export const walk = (path: string, hidden: boolean, root: FsDir = FS): { path: string; node: FsNode }[] => {
    const node = lookup(path, root);
    if (node?.kind !== 'dir') return [];
    return node.children
        .filter((c) => hidden || !isHidden(c.name))
        .flatMap((c) => {
            const at = childPath(path, c.name);
            return [{ path: at, node: c }, ...walk(at, hidden, root)];
        });
};

/**
 * Tab completion for a typed line: a command name first, then a path. Returns the line as
 * far as it can be completed, and the choices when there is more than one.
 */
export const complete = (
    line: string,
    cwd: string,
    commands: readonly string[],
    root: FsDir = FS,
    /** Ways out under `~/` (the other version of the site), completed after `cd`. */
    exits: readonly string[] = []
): { line: string; options: string[] } => {
    const at = line.lastIndexOf(' ') + 1;
    const word = line.slice(at);
    if (at > 0 && line.startsWith('cd ') && /^~\/?[a-z]*$/.test(word)) {
        const way = exits.filter((e) => `~/${e}`.startsWith(word.length > 1 ? word : '~/'));
        if (way.length === 1) return { line: `${line.slice(0, at)}~/${way[0]}`, options: [] };
    }
    const slash = word.lastIndexOf('/') + 1;
    const prefix = at === 0 ? word : word.slice(slash);
    let matches: { name: string; end: string }[];
    if (at === 0) {
        matches = commands.filter((c) => c.startsWith(prefix)).map((name) => ({ name, end: ' ' }));
    } else {
        const folder = lookup(resolvePath(cwd, word.slice(0, slash) || '.'), root);
        matches = (folder?.kind === 'dir' ? folder.children : [])
            .filter((c) => c.name.startsWith(prefix) && (!isHidden(c.name) || isHidden(prefix)))
            .map((c) => ({ name: c.name, end: c.kind === 'dir' ? '/' : ' ' }));
    }
    if (!matches.length) return { line, options: [] };
    let shared = matches[0].name;
    for (const { name } of matches) {
        while (!name.startsWith(shared)) shared = shared.slice(0, -1);
    }
    const head = line.slice(0, at + (at === 0 ? 0 : slash));
    if (matches.length === 1) return { line: head + shared + matches[0].end, options: [] };
    return { line: head + shared, options: matches.map((m) => m.name) };
};
