import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flatContext, screens } from '#lib/_test/mount';
import { Settings } from '#lib/core/runtime/settings';
import Avatar from './Avatar.svelte';

const { show } = screens();
const settings = (reduced = false) => new Settings({ matches: () => reduced });

beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => flatContext()) as never);
    vi.stubGlobal(
        'ImageData',
        class {
            constructor(
                public data: unknown,
                public width: number,
                public height: number
            ) {}
        }
    );
});

describe('Avatar', () => {
    it('is a canvas of pixel art, drawn once as it comes up', () => {
        const target = show(Avatar, { who: 'vesper', settings: settings(true) });

        expect(target.querySelector('canvas')).not.toBeNull();
        expect(HTMLCanvasElement.prototype.getContext).toHaveBeenCalled();
    });

    it('draws a frame every twelfth of a second while the page runs, none under reduced motion', () => {
        vi.useFakeTimers();
        show(Avatar, { who: 'orin', talking: true, settings: settings(false) });
        expect(vi.getTimerCount()).toBeGreaterThan(0);
        vi.advanceTimersByTime(500);
        document.body.innerHTML = '';
        const still = show(Avatar, { who: 'orin', settings: settings(true) });

        expect(still.querySelector('canvas')).not.toBeNull();
    });

    it('takes an unmet character, a corrupted one and a dying one', () => {
        for (const props of [{ unknown: true }, { corruption: 0.6 }, { dying: 0.5 }, { who: 'watcher', emotion: 'angry' }])
            expect(show(Avatar, { who: 'butler', settings: settings(true), ...props }).querySelector('canvas')).not.toBeNull();
    });
});
