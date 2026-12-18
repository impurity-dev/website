/** Moves of a visitor, shared by the steps of the playthrough. */
import type { Page } from '@playwright/test';
import { expect, type Visit } from '../fixtures';

/** What the prompt offers now: the break-in's placeholder, or the terminal's first offer. */
export const offered = (page: Page) =>
    page.evaluate(() => {
        const field = document.querySelector<HTMLInputElement>('input[aria-label="command"]');
        if (field?.placeholder) return field.placeholder;
        const first = document.querySelector('[aria-label="commands to try"] .offer');
        if (!first) return '';
        const copy = first.cloneNode(true) as HTMLElement;
        copy.querySelectorAll('i, small').forEach((n) => n.remove());
        return copy.textContent?.trim() ?? '';
    });

/** Longest the visit may sit on one machine path with nothing on offer. */
const STALL = 90_000;

/** From the chooser to the harbour: type each line the terminal offers until the opening is over. */
export const playOpening = async (visit: Visit) => {
    const { page } = visit;
    await visit.enter();
    let path = await visit.where();
    let since = Date.now();
    for (;;) {
        const now = await visit.where();
        if (now !== path) {
            console.log(`[playthrough] ${now}`);
            path = now;
            since = Date.now();
        }
        if (/stages:explore/.test(now)) return;
        const line = await offered(page);
        if (line) {
            await visit.type(line);
            await page.waitForTimeout(400);
        } else if (Date.now() - since > STALL) {
            throw new Error(`stalled at ${now} for ${STALL / 1000}s with nothing on offer`);
        } else await page.waitForTimeout(500);
    }
};

/** In the city: visit each section and take its reward. */
export const collectRewards = async (visit: Visit, sections: readonly string[]) => {
    const { page } = visit;
    // no challenge may stand in the way of a script
    await visit.type('ghost');
    for (const section of sections) {
        await visit.type(`cd /home/tyler/${section}`);
        await expect(page.locator('body')).toContainText(new RegExp(section, 'i'));
        await page.waitForTimeout(3000);
        await visit.type('take');
        console.log(`[playthrough] took ${section}`);
    }
};

/** The Blackout: open it, win each wave with the Line's help, reach the review. */
export const playBlackout = async (visit: Visit) => {
    const { page } = visit;
    await visit.type('blackout');
    const fight = page.getByRole('region', { name: 'the blackout' });
    await expect(fight).toBeVisible({ timeout: 60_000 });
    const deadline = Date.now() + 30 * 60_000;
    while (Date.now() < deadline) {
        if (await page.locator('.blackout.saved').count()) return;
        const go = fight.locator('button.go');
        if (await go.count()) await go.first().click();
        else if (await fight.locator('.actions button.hinted').count()) await fight.locator('.actions button.hinted').first().click();
        else if (await fight.getByRole('button', { name: /ask for help/i }).count()) await fight.getByRole('button', { name: /ask for help/i }).click();
        await page.waitForTimeout(500);
    }
    throw new Error('the Blackout was not won in thirty minutes');
};
