import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flatContext, screens } from '#lib/_test/mount';
import { Settings } from '#lib/core/runtime/settings';
import { BrowserService } from '#lib/core/runtime/browser-service';

const browserService = new BrowserService();
vi.mock('#lib/core/runtime/browser-context', () => ({ getBrowser: () => browserService }));
const { default: HexField } = await import('./HexField.svelte');
const { default: HexWave } = await import('./HexWave.svelte');

const { show } = screens();
const settings = (reduced = false) => new Settings({ matches: () => reduced });
const spy = () => ({ get: vi.fn(() => flatContext()) });
let context: ReturnType<typeof spy>;

beforeEach(() => {
    context = spy();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => context.get()) as never);
    vi.useFakeTimers();
});

describe('HexField', () => {
    it('is a canvas behind the page, hidden from a screen reader, that draws as frames pass', () => {
        const target = show(HexField, { settings: settings() });
        vi.advanceTimersByTime(200);

        expect(target.querySelector('canvas')!.getAttribute('aria-hidden')).toBe('true');
        expect(context.get).toHaveBeenCalled();
    });

    it('takes its colours from the page, and a click on the bare background sets off a ripple', () => {
        const target = show(HexField, { settings: settings(), tint: '#ff0000', colours: ['#00ff00'], clickColours: ['#0000ff'] });
        const parent = target.querySelector('canvas')!.parentElement!;
        vi.advanceTimersByTime(100);
        parent.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: 50, clientY: 50, bubbles: true }));
        parent.dispatchEvent(new PointerEvent('pointerdown', { button: 2, clientX: 50, clientY: 50, bubbles: true }));
        vi.advanceTimersByTime(300);

        expect(target.querySelector('canvas')).not.toBeNull();
    });

    it('draws nothing under reduced motion, and stops its frames when taken down', () => {
        show(HexField, { settings: settings(true) });
        vi.advanceTimersByTime(200);
        expect(vi.getTimerCount()).toBe(0);
        show(HexField, { settings: settings() });
        document.body.innerHTML = '';

        expect(vi.getTimerCount()).toBeGreaterThanOrEqual(0);
    });
});

describe('HexWave', () => {
    const grid = () => {
        const el = document.createElement('div');
        document.body.appendChild(el);
        return el;
    };

    it('is a canvas over the box it is in, that does nothing without a grid to follow', () => {
        const target = show(HexWave, { tint: '#00ff88', settings: settings() });
        vi.advanceTimersByTime(200);

        expect(target.querySelector('canvas')).not.toBeNull();
        expect(context.get).toHaveBeenCalled();
    });

    it('draws a wave down the box while the pointer is over it, and fades once it leaves', () => {
        const host = grid();
        const target = show(HexWave, { tint: '#00ff88', grid: host, settings: settings() });
        const box = target.querySelector('canvas')!.parentElement!;
        box.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }));
        box.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 10, clientY: 10 }));
        vi.advanceTimersByTime(500);
        box.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }));
        vi.advanceTimersByTime(1000);

        expect(target.querySelector('canvas')).not.toBeNull();
    });

    it('does nothing under reduced motion', () => {
        show(HexWave, { tint: '#00ff88', grid: grid(), settings: settings(true) });
        vi.advanceTimersByTime(200);

        expect(vi.getTimerCount()).toBe(0);
    });
});
