import { describe, expect, it } from 'vitest';
import { STAGES } from './stages';

describe('STAGES', () => {
    it('keeps the Watcher and the HUD over every stage but the cinematic', () => {
        for (const [name, spec] of Object.entries(STAGES)) if (name !== 'cinematic') expect(spec.watched, name).toBe(true);
        expect(STAGES.cinematic).toMatchObject({ watched: false, hud: false, panel: undefined });
    });

    it('shows what has been collected only once the opening is over, while exploring', () => {
        expect(
            Object.entries(STAGES)
                .filter(([, s]) => s.inventory)
                .map(([name]) => name)
        ).toEqual(['explore']);
    });

    it('gives the blackout its own panel on the whole screen of a phone, with no HUD', () => {
        expect(STAGES.blackout).toMatchObject({ panel: 'blackout', crowded: true, hud: false });
    });

    it('has the crew’s comms in the stages where the story or the shell speaks', () => {
        for (const stage of ['waiting', 'opening', 'explore'] as const) expect(STAGES[stage].panel).toBe('comms');
    });

    it('crowds only the stage that needs the whole screen', () => {
        expect(
            Object.entries(STAGES)
                .filter(([, s]) => s.crowded)
                .map(([name]) => name)
        ).toEqual(['blackout']);
    });
});
