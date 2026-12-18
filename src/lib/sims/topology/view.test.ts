import { describe, expect, it } from 'vitest';
import { get } from 'svelte/store';
import { CommandBus } from '#lib/core/messaging/command-bus';
import { MapView } from './view';
import { serveMap } from './serve';
import type { MapCommands } from './messages';

describe('the map view', () => {
    it('opens and closes, and a second open is refused', () => {
        const map = new MapView();
        expect(get(map.shown)).toBe(false);
        expect(map.open()).toBe(true);
        expect(get(map.shown)).toBe(true);
        expect(map.open()).toBe(false);
        expect(map.close()).toBe(true);
        expect(map.close()).toBe(false);
        expect(get(map.shown)).toBe(false);
    });

    it('is served as commands, which the one handler may refuse', () => {
        const bus = new CommandBus<MapCommands>();
        const map = new MapView();
        const release = serveMap(bus, map);
        expect(bus.dispatch('map.open', {})).toBe(true);
        expect(map.view.is('open')).toBe(true);
        expect(bus.dispatch('map.open', {})).toBe(false);
        expect(bus.dispatch('map.close', {})).toBe(true);
        release();
        expect(() => serveMap(bus, map)).not.toThrow();
    });
});
