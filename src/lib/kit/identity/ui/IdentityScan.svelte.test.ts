import { flushSync } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { screens } from '#lib/_test/mount';
import type { ScanRequest } from '#lib/kit/identity/verify';

const scans = { complete: vi.fn() };
vi.mock('#lib/core/lifecycle/scope-context', () => ({ getScope: () => ({ get: () => scans }) }));
const { default: IdentityScan } = await import('./IdentityScan.svelte');

const { show, clear } = screens();
const request = (over: Partial<ScanRequest> = {}): ScanRequest => ({ alias: 'ghost-7', known: false, ...over }) as ScanRequest;
/** Let `ms` go by, the screen settling as the sequence goes on. */
const wait = async (ms: number) => {
    await vi.advanceTimersByTimeAsync(ms);
    flushSync();
};
const start = (props: Record<string, unknown> = {}) => {
    vi.useFakeTimers();
    scans.complete.mockClear();
    const [onsound, oncaptured] = [vi.fn(), vi.fn()];
    const target = show(IdentityScan, { request: request(), onsound, oncaptured, ...props });
    return { target, onsound, oncaptured, status: () => target.querySelector('.status')!.textContent };
};

describe('IdentityScan', () => {
    it('is a modal dialog that takes the focus, looking for the subject', () => {
        const { target, status } = start();
        const dialog = target.querySelector('.scan') as HTMLElement;

        expect(dialog.getAttribute('role')).toBe('dialog');
        expect(dialog.getAttribute('aria-modal')).toBe('true');
        expect(document.activeElement).toBe(dialog);
        expect(status()).toBe('LOCATING SUBJECT');
    });

    it('counts down three, beeping, then takes the photo with a flash', async () => {
        const { target, onsound, oncaptured, status } = start();
        await wait(400);
        expect(status()).toBe('HOLD STILL');
        expect(target.querySelector('.countdown')!.textContent).toBe('3');
        await wait(800);
        expect(target.querySelector('.countdown')!.textContent).toBe('1');
        await wait(400);

        expect(onsound).toHaveBeenCalledWith('beep');
        expect(onsound).toHaveBeenCalledWith('shutter');
        expect(oncaptured).toHaveBeenCalledOnce();
        expect(status()).toBe('IMAGE CAPTURED');
        expect(target.querySelector('.flash')).not.toBeNull();
        await wait(500);
        expect(target.querySelector('.flash')).toBeNull();
    });

    it('prints readouts of a first visit, forging a new identity, then names the alias', async () => {
        const { target, status } = start();
        await wait(2000);
        expect(status()).toBe('SCANNING IDENTITY');
        await wait(6000);
        const lines = [...target.querySelectorAll('.readouts div')].map((d) => d.textContent);

        expect(lines.some((l) => l!.includes('NO RECORD'))).toBe(true);
        expect(lines.some((l) => l!.includes('forging new identity'))).toBe(true);
        expect(status()).toMatch(/ASSIGNING ALIAS|ACCESS GRANTED/);
    });

    it('says a returning visitor is recognised, and re-verified', async () => {
        const { target, status } = start({ request: request({ known: true }) });
        await wait(2000);
        expect(status()).toBe('RE-VERIFYING SUBJECT');
        await wait(6000);

        expect([...target.querySelectorAll('.readouts div')].some((d) => d.textContent!.includes('MATCH'))).toBe(true);
    });

    it('is through to its grant in about six seconds when nothing is held behind it', async () => {
        const { status } = start();
        await wait(6000);

        expect(status()).toBe('ACCESS GRANTED');
    });

    it('grants access, sounding it with the alias, and tells the scans it is complete', async () => {
        const { target, onsound, status } = start();
        await wait(20_000);

        expect(status()).toBe('ACCESS GRANTED');
        expect(target.querySelector('.name')!.textContent).toBe('ghost-7');
        expect(target.querySelector('.scan')!.className).toContain('granted');
        expect(onsound).toHaveBeenCalledWith('granted', 'ghost-7');
        expect(scans.complete).toHaveBeenCalledOnce();
    });

    it('holds still on the capture while something heavy is done behind, at most a while', async () => {
        const { status } = start({ hold: true });
        await wait(3500);
        expect(status()).toBe('PROCESSING CAPTURE');
        await wait(10_000);

        expect(status()).not.toBe('PROCESSING CAPTURE');
    });

    it('swallows the keys while it runs, so no shortcut reaches what is under it', () => {
        start();
        const event = new KeyboardEvent('keydown', { key: '`', cancelable: true, bubbles: true });
        window.dispatchEvent(event);

        expect(event.defaultPrevented).toBe(true);
    });

    it('is framed when held in something, and stops its sequence when taken down', async () => {
        const { target } = start({ framed: true });
        expect(target.querySelector('.scan')!.className).toContain('framed');
        clear();
        await wait(30_000);

        expect(scans.complete).not.toHaveBeenCalled();
    });
});
