/** A deployed site, not a test build: the pages load under their base path, with their assets. */
import { test, expect } from '@playwright/test';

test('the chooser loads with its assets', async ({ page }) => {
    const failed: string[] = [];
    page.on('response', (r) => r.status() >= 400 && failed.push(`${r.status()} ${r.url()}`));
    await page.goto('./');
    await expect(page.getByRole('button', { name: /hack the r/i })).toBeVisible();
    expect(failed).toEqual([]);
});

test('/resume loads with its assets and no game', async ({ page }) => {
    const failed: string[] = [];
    page.on('response', (r) => r.status() >= 400 && failed.push(`${r.status()} ${r.url()}`));
    await page.goto('./resume');
    await expect(page.locator('body')).toContainText(/tyler/i);
    expect(failed).toEqual([]);
});
