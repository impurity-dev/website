/** Taking the page to wherever the shell goes: elements say which path they stand for. */
import { parentPath } from '#lib/content/fs';

const PINGED = 'pinged';
const PING_MS = 3000;

/** The element for a path, or for the nearest directory above it that has one. */
export const elementFor = (path: string, find: (path: string) => Element | null = (p) => document.querySelector(`[data-path="${CSS.escape(p)}"]`)): Element | undefined => {
    for (let at = path; ; at = parentPath(at)) {
        const element = find(at);
        if (element) return element;
        if (at === '/') return undefined;
    }
};

export const highlight = (paths: readonly string[]) => {
    for (const element of new Set(paths.flatMap((p) => elementFor(p) ?? []))) {
        element.classList.add(PINGED);
        setTimeout(() => element.classList.remove(PINGED), PING_MS);
    }
};

export const show = (dir: string, file?: string) => {
    const path = file ?? dir;
    const element = elementFor(path);
    if (!element) return;
    // anything folded away that holds it is opened
    element.closest('details')?.setAttribute('open', '');
    element.scrollIntoView({ block: 'start' });
    if (path !== '/') highlight([path]);
};
