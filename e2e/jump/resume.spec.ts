import { test, expect } from '../fixtures';
import { LEAKS } from '../../src/lib/content/leaks';

test('/resume holds no phone number, address or email', async ({ page }) => {
    await page.goto('/resume');
    const text = await page.locator('body').innerText();
    for (const [what, pattern] of Object.entries(LEAKS)) expect(text, what).not.toMatch(pattern);
});

test('/resume loads none of the game: no 3D code and no loading of the world', async ({ page }) => {
    const scripts: string[] = [];
    page.on('response', async (response) => {
        if (response.request().resourceType() === 'script') scripts.push(await response.text().catch(() => ''));
    });
    await page.goto('/resume');
    await page.waitForLoadState('networkidle');
    // the viewport's start of the engine and the street's cubes live only in the game's chunks
    for (const code of scripts) {
        expect(code).not.toContain('msaaSamples');
        expect(code).not.toContain('street-cubes');
    }
});
