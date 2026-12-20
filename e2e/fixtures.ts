/** The jump hook: tests reach the director through `window.__game` (a `--mode test` build). */
import { test as base, expect, type Page } from '@playwright/test';
import type { Target } from '../src/lib/app/game/jump';
import type { Destination } from '../src/lib/app/admin/destinations';

export class Visit {
    constructor(readonly page: Page) {}

    /** The chooser, then the terminal version: the break-in is up. */
    async enter() {
        await this.page.goto('/');
        await this.page.getByRole('button', { name: /hack the r/i }).click();
        await this.expectPath(/app:boot/);
    }

    /** Enter, then ask the director for `to` (`stage.jump`), as the admin map does. */
    async jump(to: Target) {
        await this.page.waitForFunction(() => !!window.__game);
        await this.page.evaluate((target) => {
            window.__game!.messages.commands.dispatch('stage.jump', { to: target });
        }, to);
    }

    /** The machines' path now, e.g. `app:world → stages:opening → story:arcade`. */
    where = () =>
        this.page.evaluate(() => {
            // a page still loading has no experience yet
            return window.__game?.app.path().join(' → ') ?? '';
        });

    async expectPath(pattern: RegExp, timeout = 15_000) {
        await expect.poll(this.where, { timeout, message: 'machine path' }).toMatch(pattern);
    }

    /** Every node of the admin map. */
    async destinations(): Promise<Destination[]> {
        await this.page.waitForFunction(() => !!window.__destinations);
        return this.page.evaluate(() => window.__destinations as Destination[]);
    }

    /** Typed into whichever prompt is on screen (the break-in's, or the terminal's). */
    async type(line: string) {
        const prompt = this.page.locator('input[aria-label="terminal input"], input[aria-label="command"]');
        await prompt.first().fill(line);
        await prompt.first().press('Enter');
    }
}

/** Console errors a machine without WebGPU is allowed to make: the world gives up and says so. */
const EXPECTED = /webgpu|navigator\.gpu|gpu adapter|requestadapter|failed to load resource/i;

export const test = base.extend<{ visit: Visit }>({
    // a spec fails on any uncaught exception or console error the page makes, not only on what it asserts
    visit: async ({ page }, use) => {
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(`uncaught: ${error.message}`));
        page.on('console', (message) => {
            if (message.type() === 'error' && !EXPECTED.test(message.text())) errors.push(`console.error: ${message.text()}`);
        });
        await use(new Visit(page));
        expect(errors, 'errors the page made').toEqual([]);
    }
});
export { expect };
