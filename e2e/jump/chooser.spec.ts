import { test, expect } from '../fixtures';

test('the chooser is the first screen of /', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: /hack the r/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /read the r/i })).toBeVisible();
});

test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('/resume is drawn and never loads the game', async ({ page }) => {
        const loaded: string[] = [];
        page.on('request', (r) => loaded.push(r.url()));
        await page.goto('/resume');
        await expect(page.locator('body')).toContainText(/tyler/i);
        expect(loaded.filter((u) => /babylon|webgpu|breakin/i.test(u))).toEqual([]);
    });
});

test('choosing the terminal starts the break-in', async ({ visit }) => {
    await visit.enter();
    expect(await visit.where()).toMatch(/^app:boot/);
});
