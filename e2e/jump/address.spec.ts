import { test, expect } from '../fixtures';

test('the address follows the machine', async ({ page, visit }) => {
    await visit.enter();
    await expect(page).toHaveURL(/\/hack\?state=app:boot/);
    await visit.jump({ at: 'beat', beat: 'roam' });
    await visit.expectPath(/app:world/);
    await expect(page).toHaveURL(/\/hack\?state=app:world:stages:opening/);
});
