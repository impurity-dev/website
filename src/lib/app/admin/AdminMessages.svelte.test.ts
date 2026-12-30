import { flushSync } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { press, screens } from '#lib/_test/mount';
import { MessageLog } from '#lib/core/messaging/message-log';
import AdminMessages from './AdminMessages.svelte';

const { show } = screens();

const said = (log: MessageLog, name: string, sender: string, handled = true, heardBy: string[] = []) => {
    const span = log.begin({ kind: 'event', name, sender, heardBy, payload: '{}' });
    log.end(span, handled ? 'ok' : 'nobody');
    return span;
};

describe('AdminMessages', () => {
    it('lists the newest first, with who sent each, and marks the unattributed', () => {
        const log = new MessageLog();
        said(log, 'street.lit', 'street');
        said(log, 'shell.ran', '?');
        const target = show(AdminMessages, { log, onclose: vi.fn() });

        const rows = [...target.querySelectorAll('li')];
        expect(rows.map((row) => row.textContent)).toEqual([expect.stringContaining('shell.ran'), expect.stringContaining('street.lit')]);
        expect(rows[0]?.querySelector('.unknown')).not.toBeNull();
        expect(target.textContent).toContain('1 unattributed');
    });

    it('shows who heard each message, and finds it by the listener', () => {
        const log = new MessageLog();
        said(log, 'street.lit', 'street', true, ['SoundDirector', 'host']);
        said(log, 'shell.ran', 'shell', true, ['Terminal']);
        const target = show(AdminMessages, { log, onclose: vi.fn() });

        expect(target.textContent).toContain('→ SoundDirector, host');
        const filter = target.querySelector('input')!;
        filter.value = 'Terminal';
        filter.dispatchEvent(new Event('input', { bubbles: true }));
        flushSync();
        expect([...target.querySelectorAll('li')].map((row) => row.textContent)).toEqual([expect.stringContaining('shell.ran')]);
    });

    it('shows each message as a span: its id, what sent it, how deep, its status, and finds a whole trace', () => {
        const log = new MessageLog();
        const root = log.begin({ kind: 'event', name: 'street.lit', sender: 'street', payload: '{}' });
        log.within(root, () => {
            const child = log.begin({ kind: 'command', name: 'watcher.alert', sender: 'shell', payload: '{}' });
            log.end(child, 'refused');
        });
        log.end(root, 'ok');
        said(log, 'hub.moved', 'hub');
        const target = show(AdminMessages, { log, onclose: vi.fn() });

        const rows = [...target.querySelectorAll('li')];
        expect(rows.map((row) => row.querySelector('.id')?.textContent)).toEqual([`#3 t3`, `#2 ← #1`, `#1 t1`]);
        expect(rows[1]?.querySelector('.status')?.textContent).toBe('refused');
        expect(rows[1]?.getAttribute('style')).toContain('padding-left: 1.25rem');

        const filter = target.querySelector('input')!;
        filter.value = 't1';
        filter.dispatchEvent(new Event('input', { bubbles: true }));
        flushSync();
        expect([...target.querySelectorAll('li')].map((row) => row.querySelector('.id')?.textContent)).toEqual([`#2 ← #1`, `#1 t1`]);
    });

    it('shows a message that arrives while it is open, and strikes one nobody took', () => {
        const log = new MessageLog();
        const target = show(AdminMessages, { log, onclose: vi.fn() });
        said(log, 'watcher.alert', 'story', false);
        flushSync();

        expect(target.querySelector('li.lost')?.textContent).toContain('watcher.alert');
    });

    it('filters by sender or name, clears, and closes', () => {
        const log = new MessageLog();
        said(log, 'street.lit', 'street');
        said(log, 'shell.ran', 'terminal');
        const onclose = vi.fn();
        const target = show(AdminMessages, { log, onclose });
        const filter = target.querySelector<HTMLInputElement>('input')!;
        filter.value = 'terminal';
        filter.dispatchEvent(new Event('input', { bubbles: true }));
        flushSync();

        expect(target.querySelectorAll('li')).toHaveLength(1);
        const [clear, close] = [...target.querySelectorAll('button')];
        press(clear!);
        expect(log.entries).toHaveLength(0);
        press(close!);
        expect(onclose).toHaveBeenCalledOnce();
    });

    it('sets the prefix the log keeps stacks for', () => {
        const log = new MessageLog();
        const target = show(AdminMessages, { log, onclose: vi.fn() });
        const stack = target.querySelectorAll<HTMLInputElement>('input')[1]!;
        stack.value = 'street.';
        stack.dispatchEvent(new Event('input', { bubbles: true }));
        flushSync();
        said(log, 'street.lit', 'street');
        flushSync();

        expect(log.stacks).toBe('street.');
        expect(target.querySelector('pre')?.textContent).toContain('Error');
    });
});
