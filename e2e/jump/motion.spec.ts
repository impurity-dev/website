import { test, expect } from '../fixtures';

/**
 * A visitor who asked for less motion (`prefers-reduced-motion: reduce`, `Settings.reducedMotion`)
 * can still do everything: the chooser lights at once and leaves at once, the opening skips, a door
 * opens and the prompt works. The camera's shake is the viewport's, which CI has no GPU to show
 * (docs/features/e2e.md); what is checked here is what the page itself does.
 */
test.use({ reducedMotion: 'reduce' });

/** Animations that go on for ever: what a still page does not have. */
const endless = (page: import('@playwright/test').Page) =>
    page.evaluate(() =>
        document
            .getAnimations()
            .filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations === Infinity)
            .map((a) => ((a.effect as KeyframeEffect | null)?.target as Element | null)?.className ?? a.id)
            .map(String)
    );

test('the chooser is lit whole and nothing on it loops', async ({ page }) => {
    await page.goto('/');
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
    await expect(page.getByRole('button', { name: /hack the r/i })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(await endless(page)).toEqual([]);
});

test('leaving the chooser is at once, with no timed wait', async ({ page, visit }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /hack the r/i }).click();
    await visit.expectPath(/app:boot/, 2_000);
});

test('the opening skips, a door opens and the prompt works', async ({ page, visit }) => {
    await visit.enter();
    await visit.jump({ at: 'beat', beat: 'roam' });
    await visit.expectPath(/stages:opening/);
    await visit.type('skip tutorial');
    await visit.expectPath(/stages:explore/, 30_000);
    await visit.type('cd /home/tyler/about');
    await visit.type('pwd');
    await expect(page.locator('body')).toContainText('/home/tyler/about');
    await expect(page.locator('body')).not.toContainText(/permission denied/i);
});
