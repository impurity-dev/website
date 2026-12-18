/**
 * The whole visit from `/`, played as a visitor does: at each step the terminal offers a line and
 * the test types it. Nothing is jumped to; a beat that stalls fails the run (docs/features/e2e.md).
 */
import { test, expect } from '../fixtures';
import { collectRewards, playBlackout, playOpening } from './play';

const SECTIONS = ['about', 'experience', 'projects', 'skills', 'contact'];

test('the whole experience, from the chooser to the Blackout won', async ({ page, visit }) => {
    await test.step('the opening, to the harbour', () => playOpening(visit));
    await test.step('the five sections', () => collectRewards(visit, SECTIONS));
    await test.step('the Blackout', () => playBlackout(visit));
    await expect(page.locator('.blackout.saved')).toBeVisible();
});
