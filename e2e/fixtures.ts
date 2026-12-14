/** The jump hook: tests reach the director through `window.__experience` (a `--mode test` build). */
import { test as base, expect, type Page } from '@playwright/test';
import type { Target } from '../src/lib/app/jump';
import type { Destination } from '../src/lib/app/admin/destinations';

export class Visit {
	constructor(readonly page: Page) {}

	/** The chooser, then the terminal version: the break-in is up. */
	async enter() {
		await this.page.goto('/');
		await this.page.getByRole('button', { name: /hack the r/i }).click();
		await this.expectPath(/app:boot/);
	}

	/** Enter, then ask the director for `to` (`scene.jump`), as the admin map does. */
	async jump(to: Target) {
		await this.page.waitForFunction(() => !!window.__experience);
		await this.page.evaluate((target) => {
			window.__experience!.messages.commands.dispatch('scene.jump', { to: target });
		}, to);
	}

	/** The machines' path now, e.g. `app:world → scenes:opening → story:arcade`. */
	where = () =>
		this.page.evaluate(() => {
			const e = window.__experience!;
			return e.app.path().join(' → ');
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
		const prompt = this.page.locator(
			'input[aria-label="terminal input"], input[aria-label="command"]'
		);
		await prompt.first().fill(line);
		await prompt.first().press('Enter');
	}
}

export const test = base.extend<{ visit: Visit }>({
	visit: async ({ page }, use) => use(new Visit(page))
});
export { expect };
