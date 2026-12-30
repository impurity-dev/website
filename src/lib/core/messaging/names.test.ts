import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * A message is `area.verb` (a command) or `area.happened` (an event). The area names the unit that owns it, so
 * a search for the name lands at its owner: no two `messages.ts` files may declare the same area.
 */
const LIB = join(import.meta.dirname, '..', '..');

const messageFiles = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return messageFiles(path);
        return entry.name === 'messages.ts' ? [path] : [];
    });

/** Every `'area.name':` key a messages file declares. */
const keysOf = (file: string) => [...readFileSync(file, 'utf8').matchAll(/^\s+'([^'.\s]+)\.([^'\s]+)':/gm)].map(([, area, name]) => ({ area: area!, name: name! }));

/** Which unit owns each area: the folder its `messages.ts` is in. A new area is a new row, so it is a decision. */
const OWNERS: Record<string, string> = {
    alert: 'kit/alert',
    ambush: 'visit/city/ambush',
    arcade: 'visit/arcade',
    atmosphere: 'app/stage',
    browser: 'core/runtime',
    camera: 'player',
    city: 'visit/city/metropolis',
    comms: 'visit/story',
    drones: 'kit/watcher',
    fight: 'visit/blackout',
    hub: 'visit/city/hub',
    identity: 'kit/identity',
    intrusion: 'visit/breakin',
    map: 'sims/topology',
    opening: 'visit/story',
    place: 'visit/city/places',
    player: 'player',
    rewards: 'kit/rewards',
    service: 'kit/watcher',
    shell: 'kit/shell',
    stage: 'app/stage',
    story: 'visit/story',
    terminal: 'player/wrist',
    walk: 'visit/street',
    watcher: 'kit/watcher',
    world: 'engine',
    wrist: 'player/wrist'
};

describe('the names of messages', () => {
    const files = messageFiles(LIB).map((file) => ({ file: file.slice(LIB.length + 1), keys: keysOf(file) }));

    it('finds the messages of every unit', () => {
        expect(files.flatMap(({ keys }) => keys).length).toBeGreaterThan(100);
    });

    it('is an area and a camel-case word, nothing else', () => {
        const bad = files.flatMap(({ file, keys }) =>
            keys.filter(({ area, name }) => !/^[a-z]+$/.test(area) || !/^[a-z][a-zA-Z]*$/.test(name)).map((key) => `${file}: ${key.area}.${key.name}`)
        );
        expect(bad).toEqual([]);
    });

    it('has each area in one messages file, so its owner is where the name is declared', () => {
        const where = new Map<string, Set<string>>();
        for (const { file, keys } of files) for (const { area } of keys) where.set(area, (where.get(area) ?? new Set()).add(file));
        const shared = [...where].filter(([, in_]) => in_.size > 1).map(([area, in_]) => `${area}: ${[...in_].join(', ')}`);
        expect(shared).toEqual([]);
    });

    it('has each area owned by the unit that declares it', () => {
        const wrong = files.flatMap(({ file, keys }) =>
            [...new Set(keys.map(({ area }) => area))]
                .filter((area) => !OWNERS[area] || !file.startsWith(`${OWNERS[area]}/`))
                .map((area) => `${file}: ${area} (owner ${OWNERS[area] ?? 'none'})`)
        );
        expect(wrong).toEqual([]);
    });
});
