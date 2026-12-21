/**
 * The words under each story in Storybook: where the thing is, what it is, and where the game
 * uses it. Read from the source (the exhibits file's imports, the doc comment over each
 * declaration, the files that import it), so they cannot be written wrong by hand. Node only; the
 * stories test writes them (`WRITE_STORIES=1`).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const ROOT = resolve('.');
const LIB = join(ROOT, 'src/lib');

/** Helpers that build a story, not things shown by it. */
const HELPERS = new Set([
    'controlsFor',
    'hexOf',
    'rgbOf',
    'onPlinth',
    'blocksExhibit',
    'voxelsExhibit',
    'cellsExhibit',
    'Blocks',
    'objectExhibit',
    'objectCellsExhibit',
    'cubes',
    'shows',
    'sideControl',
    'own',
    'num',
    'flag',
    'side'
]);

type Doc = {
    name: string;
    /** `src/lib/...:line` */
    where: string;
    about: string;
    usedBy: string[];
};

let sources: Map<string, string> | undefined;
/** Every non-test, non-story source file of the app, by path. */
const allSources = () => {
    if (sources) return sources;
    const found = new Map<string, string>();
    sources = found;
    const walk = (dir: string) => {
        for (const name of readdirSync(dir)) {
            const path = join(dir, name);
            if (statSync(path).isDirectory()) walk(path);
            else if (/\.(ts|svelte)$/.test(name) && !/\.(test|stories|exhibits)\b/.test(name)) found.set(path, readFileSync(path, 'utf8'));
        }
    };
    walk(LIB);
    return sources;
};

/** A module specifier as a file path under src/lib, or undefined (a package). */
const resolveModule = (from: string, spec: string): string | undefined => {
    const base = spec.startsWith('#lib/') ? join(LIB, spec.slice(5)) : spec.startsWith('.') ? resolve(dirname(from), spec) : undefined;
    if (!base) return undefined;
    return [`${base}.ts`, `${base}.svelte`, join(base, 'index.ts'), base].find((p) => allSources().has(p));
};

/** The names a file imports, each with the module it is from. */
const importsOf = (file: string, text: string) => {
    const found = new Map<string, string>();
    for (const m of text.matchAll(/import\s+(type\s+)?\{([^}]*)\}\s+from\s+'([^']+)'/g)) {
        if (m[1]) continue;
        const path = resolveModule(file, m[3]);
        if (!path) continue;
        for (const part of m[2].split(',')) {
            const name = part
                .trim()
                .split(/\s+as\s+/)[0]
                .replace(/^type\s+/, '');
            if (name && !part.trim().startsWith('type ')) found.set(name, path);
        }
    }
    return found;
};

/** The statement (or the line) of an exhibits file that makes the exhibit with this id and title. */
const statementOf = (text: string, id: string, title: string): string => {
    const lines = text.split('\n');
    const tail = id.slice(id.indexOf('-') + 1);
    const at = [id, title, tail].map((s) => lines.findIndex((l) => l.includes(`'${s}'`) || l.includes(`'${s.toLowerCase()}'`))).find((i) => i >= 0);
    if (at === undefined) return '';
    const indent = (l: string) => l.match(/^\t*/)![0].length;
    if (/^(export )?const /.test(lines[at])) {
        let end = at + 1;
        while (end < lines.length && !/^(export |const |\/\*\*|\/\/)/.test(lines[end])) end++;
        return lines.slice(at, end).join('\n');
    }
    // inside something: an item of a list is its own; else the whole statement it is part of
    let top = at;
    while (top > 0 && indent(lines[top]) > 0) top--;
    if (!/\[\s*$/.test(lines[top])) {
        let end = top + 1;
        while (end < lines.length && !/^(export |const |\/\*\*|\/\/)/.test(lines[end])) end++;
        return lines.slice(top, end).join('\n');
    }
    let start = at;
    while (start > top + 1 && indent(lines[start]) > 1) start--;
    let end = start + 1;
    while (end < lines.length && indent(lines[end]) > indent(lines[start])) end++;
    // the line that closes it, if it is one
    if (end < lines.length && /^\t*[)}\]]/.test(lines[end]) && end > start + 1) end++;
    return lines.slice(start, end).join('\n');
};

/** The doc comment over a declaration (or the file's first), as plain words, and where it is. */
const declaration = (path: string, name: string) => {
    const text = allSources().get(path) ?? '';
    const lines = text.split('\n');
    const at = lines.findIndex((l) => new RegExp(`^export (default )?(abstract )?(class|const|function|type) ${name}\\b`).test(l));
    const words = (comment: string) =>
        comment
            .replace(/\s*\*\/\s*$/, '')
            .replace(/\/\*\*|^\s*\*\s?/gm, '')
            .replace(/\s+/g, ' ')
            .trim();
    if (at > 0 && lines[at - 1].trim() === '*/') {
        let start = at - 1;
        while (start > 0 && !lines[start].includes('/**')) start--;
        return { line: at + 1, about: words(lines.slice(start, at).join('\n')) };
    }
    if (at > 0 && lines[at - 1].trim().startsWith('/**')) return { line: at + 1, about: words(lines[at - 1]) };
    const head = text.match(/^\s*\/\*\*[\s\S]*?\*\//);
    return { line: at >= 0 ? at + 1 : 1, about: head ? words(head[0]) : '' };
};

/** The source of a function or constant (not a class: that is long, and the story shows its use). */
const sourceOf = (path: string, name: string, most = 70): string | undefined => {
    const lines = (allSources().get(path) ?? '').split('\n');
    const at = lines.findIndex((l) => new RegExp(`^export (const|function) ${name}\\b`).test(l));
    if (at < 0) return undefined;
    // to the first line back at the left edge that closes it (a one-liner ends where it starts)
    let end = at;
    if (!/;\s*$/.test(lines[at])) while (end < lines.length - 1 && !/^[})\]]+[;,]?\s*$/.test(lines[end + 1])) end++;
    if (end > at || !/;\s*$/.test(lines[at])) end = Math.min(end + 1, lines.length - 1);
    const body = lines.slice(at, Math.min(end + 1, at + most));
    return end + 1 - at > most ? `${body.join('\n')}\n// ...` : body.join('\n');
};

/** The files that import `name` from `path`, as folders (the units that use it). */
const usedBy = (path: string, name: string): string[] => {
    const users = new Set<string>();
    for (const [file, text] of allSources()) {
        if (file === path) continue;
        const imported = importsOf(file, text).get(name);
        if (imported === path) users.add(relative(ROOT, file));
    }
    return [...users].sort().slice(0, 6);
};

/** What an exhibit shows: the classes and functions its code reaches for, documented. */
const docsOf = (exhibitsFile: string, id: string, title: string): Doc[] => {
    const text = readFileSync(exhibitsFile, 'utf8');
    // an id made by a template names no line: then what the whole file builds with
    const found = statementOf(text, id, title);
    const statement = found || text.replace(/^import[\s\S]*?;\n/gm, '');
    const imports = importsOf(exhibitsFile, text);
    const names = [...imports.keys()].filter((name) => !HELPERS.has(name) && (found || /^[A-Z][a-z]/.test(name)) && new RegExp(`\\b${name}\\b`).test(statement));
    return names.slice(0, 4).map((name) => {
        const path = imports.get(name)!;
        const { line, about } = declaration(path, name);
        return {
            name,
            where: `${relative(ROOT, path)}:${line}`,
            about,
            usedBy: usedBy(path, name)
        };
    });
};

/** The Markdown shown under a story. */
export const docText = (exhibitsFile: string, id: string, title: string): string => {
    const docs = docsOf(exhibitsFile, id, title);
    const here = `Made in \`${relative(ROOT, exhibitsFile)}\` (id \`${id}\`).`;
    if (!docs.length) return here;
    const parts = docs.map(
        (d) =>
            `**\`${d.name}\`**: ${d.about || 'no description yet.'}\n\n- Where: \`${d.where}\`\n- Used by: ${
                d.usedBy.length ? d.usedBy.map((u) => `\`${u}\``).join(', ') : 'only this story'
            }`
    );
    return `${here}\n\n${parts.join('\n\n')}`;
};

/** A file's path as the game imports it (`#lib/...`, no extension). */
const asImport = (path: string) => `#lib/${relative(LIB, path)}`.replace(/\/index\.ts$/, '').replace(/\.ts$/, '');

/** Cut the common indent off a block. */
const dedent = (code: string) => {
    const lines = code.replace(/\s+$/, '').split('\n');
    const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^\s*/)![0].length));
    return lines.map((l) => l.slice(indent)).join('\n');
};

/**
 * The code that makes the exhibit, as the Source tab shows it: the imports it needs and the
 * statement that builds it (how the game's own class is used), not the `StageView` it sits in.
 */
export const codeOf = (exhibitsFile: string, id: string, title: string): string => {
    const text = readFileSync(exhibitsFile, 'utf8');
    const found = statementOf(text, id, title);
    const imports = importsOf(exhibitsFile, text);
    const body =
        found ||
        text
            .replace(/^import[\s\S]*?;\n/gm, '')
            .split('\n')
            .slice(0, 60)
            .join('\n');
    const lines = [...imports]
        .filter(([name]) => !HELPERS.has(name) && new RegExp(`\\b${name}\\b`).test(body))
        .map(([name, path]) => `import { ${name} } from '${asImport(path)}';`);
    const used = [...imports].filter(([name]) => !HELPERS.has(name) && new RegExp(`\\b${name}\\b`).test(body));
    // a piece that is a function: show it as well as where it is laid out
    const bodies = used
        .map(([name, path]) => ({ path, text: sourceOf(path, name) }))
        .filter((b) => b.text)
        .slice(0, 2)
        .map((b) => `// ${asImport(b.path)}\n${b.text}`);
    const head = `${lines.join('\n')}${lines.length ? '\n\n' : ''}${dedent(body)}`;
    return bodies.length ? `${head}\n\n${bodies.join('\n\n')}` : head;
};

/** What a whole section is, in a few words: its exhibits file's own header, and what is in it. */
export const sectionText = (exhibitsFile: string, titles: readonly string[], shaders: boolean) => {
    const head = readFileSync(exhibitsFile, 'utf8').match(/^\s*\/\*\*([\s\S]*?)\*\//);
    const about = head
        ? head[1]
              .replace(/^\s*\*\s?/gm, '')
              .replace(/\s+/g, ' ')
              .trim()
        : '';
    const what = shaders ? 'Each shader of this part, seen through the class that draws with it.' : `${titles.length} stories, each one thing alone.`;
    return `${about ? `${about}\n\n` : ''}${what} Open a story's Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn \`${relative(ROOT, dirname(exhibitsFile))}\`: ${titles.map((t) => `\`${t}\``).join(', ')}.`;
};
