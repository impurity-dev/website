import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '../fixtures';

/** The two pages a recruiter lands on: nothing serious or critical to a screen reader or keyboard. */
for (const path of ['/', '/resume']) {
    test(`${path} has no serious accessibility violations`, async ({ page }) => {
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        const { violations } = await new AxeBuilder({ page }).analyze();
        const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
        expect(serious.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} nodes, e.g. ${v.nodes[0]?.target}`)).toEqual([]);
    });
}
