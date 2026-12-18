import { test, expect } from '../fixtures';

/**
 * The screens that stand still, as pictures (docs/features/e2e.md): `/resume`, the chooser and the
 * terminal's log, at both sizes (the `fast` and `mobile` projects). The WebGPU viewport is not
 * in any of them. Baselines are changed only by `pnpm e2e --update-snapshots`, read by the owner.
 */
const LOOK = { animations: 'disabled', caret: 'hide', maxDiffPixelRatio: 0.02 } as const;

test('/resume looks as it did', async ({ page }) => {
    await page.goto('/resume');
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot('resume.png', { ...LOOK, fullPage: true });
});

test('the chooser looks as it did', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: /hack the r/i })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    // the field behind it moves with the clock: only what is laid over it is compared
    await page.addStyleTag({ content: 'canvas { visibility: hidden !important }' });
    await expect(page).toHaveScreenshot('chooser.png', LOOK);
});

test('the terminal’s log looks as it did', async ({ page, visit }) => {
    await visit.enter();
    await visit.jump({ at: 'section', section: 'about' });
    await visit.expectPath(/stages:explore/, 30_000);
    await visit.type('clear');
    await visit.type('help');
    const log = page.getByRole('log', { name: 'terminal output' });
    await expect(log).toContainText('list commands');
    await page.evaluate(() => document.fonts.ready);
    await expect(log).toHaveScreenshot('terminal-log.png', LOOK);
});
