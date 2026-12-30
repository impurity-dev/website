import { describe, expect, it } from 'vitest';
import { alertLine, shotLine, toneLine, trackLine } from './visor-log';

describe('the visor’s system log', () => {
    it('names the colour it went to and why', () => {
        expect(toneLine('noticed', 'SOMETHING STIRS')).toBe('HUD TONE AMBER · SOMETHING STIRS');
        expect(toneLine('traced', 'TRACED')).toContain('RED');
        expect(toneLine('mystery', 'x')).toBe('HUD TONE MYSTERY · x');
    });

    it('tells an alert by its kind and the bearing it points', () => {
        expect(alertLine('warning', 94)).toBe('WARN · DANGER · BRG 094');
        expect(alertLine('hit', undefined)).toContain('IMPACT');
        expect(alertLine('glitch', undefined)).toContain('ALL ROUND');
    });

    it('says when a lock was tried and when it was lost', () => {
        expect(trackLine(true)).toContain('ACQUIRING');
        expect(trackLine(false)).toContain('LOST');
        expect(trackLine(true, 4021)).toBe('TRK 4021 · HOSTILE · LOCKED');
        expect(trackLine(false, 4021)).toBe('TRK 4021 · CLEAR');
    });

    it('prints each part of a shot that matters, and nothing for a recoil', () => {
        expect(shotLine('charging', 4021)).toBe('TGT 4021 · LOCK · CHARGING');
        expect(shotLine('holding', 4021)).toContain('READY');
        expect(shotLine('recoiling', 4021)).toBeUndefined();
    });
});
