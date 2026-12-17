import { describe, expect, it } from 'vitest';
import { LEGS } from '#lib/visit/street';
import { MOODS } from './atmosphere';
import { ARRANGEMENT, EAR_STATES, Ear, driveOf, situationOf } from './ear';

describe('the ear', () => {
	it('has an arrangement for every state, and every mood and place reaches one of them', () => {
		const ear = new Ear();
		expect(Object.keys(ear.machine.graph()).sort()).toEqual([...EAR_STATES].sort());
		for (const state of EAR_STATES) expect(ARRANGEMENT[state]).toBeTruthy();
		for (const mood of MOODS)
			for (const where of ['street', 'arcade'] as const)
				expect(EAR_STATES).toContain(situationOf(mood, where));
	});

	it('tells the arcade from the street, with the jukebox’s track and the karts’ own', () => {
		const ear = new Ear();
		ear.start('calm', 'street');
		expect(ear.config.arrangement).toBe('calm');
		ear.send({ type: 'mood', mood: 'calm', where: 'arcade', track: 3 });
		expect(ear.config).toMatchObject({ arrangement: 'arcade', track: 3 });
		ear.send({ type: 'stood', place: 'arcade', station: 'gokarts' });
		expect(ear.config.track).not.toBe(3);
		ear.send({ type: 'mood', mood: 'calm', where: 'street' });
		expect(ear.config.track).toBeUndefined();
	});

	it('builds the chase leg by leg, and hushes in the air', () => {
		const ear = new Ear();
		const heard: number[] = [];
		ear.start('angry');
		ear.onConfig(({ drive }) => heard.push(drive ?? -1));
		ear.send({ type: 'beat', beat: 'nothing' });
		expect(heard).toEqual([]);
		expect(driveOf('nothing')).toBeUndefined();
		ear.send({ type: 'beat', beat: LEGS[LEGS.length - 1].id });
		expect(heard).toEqual([1]);
		ear.send({ type: 'hush', hush: true });
		expect(ear.config.hush).toBe(true);
	});

	it('says nothing when nothing moved', () => {
		const ear = new Ear();
		let told = 0;
		ear.start('hunted');
		ear.onConfig(() => told++);
		ear.send({ type: 'mood', mood: 'hunted' });
		expect(told).toBe(0);
	});
});
