import { test, expect } from '../fixtures';
import { LEAKS } from '../../src/lib/content/leaks';

test('/resume holds no phone number, address or email', async ({ page }) => {
    await page.goto('/resume');
    const text = await page.locator('body').innerText();
    for (const [what, pattern] of Object.entries(LEAKS)) expect(text, what).not.toMatch(pattern);
});
