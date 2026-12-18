import { test, expect } from '../fixtures';

const output = (page: import('@playwright/test').Page) => page.locator('body');

test('the prompt is reachable in the world and `skip tutorial` ends the opening', async ({ page, visit }) => {
    await visit.enter();
    await visit.jump({ at: 'beat', beat: 'roam' });
    await visit.expectPath(/stages:opening/);
    await visit.type('skip tutorial');
    await visit.expectPath(/stages:explore/, 30_000);
    await expect(output(page)).not.toContainText(/permission denied/i);
});

test('during the opening /home/tyler is Permission denied', async ({ page, visit }) => {
    await visit.enter();
    await visit.jump({ at: 'beat', beat: 'roam' });
    await visit.expectPath(/stages:opening/);
    await visit.type('cd /home/tyler');
    await expect(output(page)).toContainText(/permission denied/i);
});

test('after the opening cd /home/tyler works', async ({ page, visit }) => {
    await visit.enter();
    await visit.jump({ at: 'section', section: 'about' });
    await visit.expectPath(/stages:explore/, 30_000);
    await visit.type('cd /home/tyler');
    await visit.type('pwd');
    await expect(output(page)).toContainText('/home/tyler');
});
