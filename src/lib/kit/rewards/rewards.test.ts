import { describe, expect, it } from 'vitest';
import { RESUME } from '#lib/content/resume';
import { evidenceFor, REWARDS, rewardFor } from './rewards';

describe('rewards', () => {
    it('has one reward per district, each with its own id and realm', () => {
        expect(new Set(REWARDS.map((r) => r.id)).size).toBe(REWARDS.length);
        expect(new Set(REWARDS.map((r) => r.realm)).size).toBe(REWARDS.length);
    });

    it('finds a reward by the district that gives it', () => {
        expect(rewardFor('experience')?.id).toBe('lens');
        expect(rewardFor('nowhere')).toBeUndefined();
    });

    it('never locks: every reward has a poor substitute and a jibe for skipping it', () => {
        for (const reward of REWARDS) {
            expect(reward.substitute.length).toBeGreaterThan(0);
            expect(reward.jibe.length).toBeGreaterThan(0);
        }
    });

    it('takes its evidence from the résumé, not from text written here', () => {
        for (const reward of REWARDS) expect(evidenceFor(reward, RESUME).every((line) => typeof line === 'string')).toBe(true);
        expect(evidenceFor(rewardFor('about')!, { ...RESUME, profile: { ...RESUME.profile, summary: 'SENTINEL' } })).toEqual(['SENTINEL']);
    });
});
