import { describe, expect, it } from 'vitest';
import { LEGS } from '#lib/visit/street';
import { MOODS } from './atmosphere';
import { ARRANGEMENT, EAR_STATES, AudioDirector, driveOf, situationOf } from './audio-director';

describe('the ear', () => {
    it('has an arrangement for every state, and every mood and place reaches one of them', () => {
        const audioDirector = new AudioDirector();
        expect(Object.keys(audioDirector.machine.graph()).sort()).toEqual([...EAR_STATES].sort());
        for (const state of EAR_STATES) expect(ARRANGEMENT[state]).toBeTruthy();
        for (const mood of MOODS) for (const where of ['street', 'arcade'] as const) expect(EAR_STATES).toContain(situationOf(mood, where));
    });

    it('tells the arcade from the street, with the jukebox’s track and the karts’ own', () => {
        const audioDirector = new AudioDirector();
        audioDirector.start('calm', 'street');
        expect(audioDirector.config.arrangement).toBe('calm');
        audioDirector.send({ type: 'mood', mood: 'calm', where: 'arcade', track: 3 });
        expect(audioDirector.config).toMatchObject({ arrangement: 'arcade', track: 3 });
        audioDirector.send({ type: 'stood', place: 'arcade', station: 'gokarts' });
        expect(audioDirector.config.track).not.toBe(3);
        audioDirector.send({ type: 'mood', mood: 'calm', where: 'street' });
        expect(audioDirector.config.track).toBeUndefined();
    });

    it('builds the chase leg by leg, and hushes in the air', () => {
        const audioDirector = new AudioDirector();
        const heard: number[] = [];
        audioDirector.start('angry');
        audioDirector.onConfig(({ drive }) => heard.push(drive ?? -1));
        audioDirector.send({ type: 'beat', beat: 'nothing' });
        expect(heard).toEqual([]);
        expect(driveOf('nothing')).toBeUndefined();
        audioDirector.send({ type: 'beat', beat: LEGS[LEGS.length - 1].id });
        expect(heard).toEqual([1]);
        audioDirector.send({ type: 'hush', hush: true });
        expect(audioDirector.config.hush).toBe(true);
    });

    it('says nothing when nothing moved', () => {
        const audioDirector = new AudioDirector();
        let told = 0;
        audioDirector.start('hunted');
        audioDirector.onConfig(() => told++);
        audioDirector.send({ type: 'mood', mood: 'hunted' });
        expect(told).toBe(0);
    });
});
