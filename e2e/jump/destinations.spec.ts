import { test, expect } from '../fixtures';
import type { Destination } from '../../src/lib/app/admin/destinations';

/** The admin map's nodes, jumped to in the browser: the twin of `destinations.test.ts`. */
test('every node of the admin map can be jumped to', async ({ visit }) => {
    test.setTimeout(10 * 60_000);
    await visit.enter();
    const flat = (d: Destination): Destination[] => [d, ...(d.within ?? []).flatMap(flat)];
    const nodes = (await visit.destinations()).flatMap(flat);
    expect(nodes.length).toBeGreaterThan(20);
    for (const node of nodes) {
        await test.step(node.id, async () => {
            await visit.jump(node.to);
            // landed: the machine is somewhere past the chooser, in the part the target names
            const expected = node.to.at === 'breakin' ? /app:boot/ : node.to.at === 'scan' ? /app:scan/ : /app:world/;
            await visit.expectPath(expected, 30_000);
        });
    }
});
