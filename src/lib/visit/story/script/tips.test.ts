import { describe, expect, it } from 'vitest';
import { TIPS } from './story-script';
import type { StorySnapshot } from '#lib/visit/story/story';
import { Tips } from './tips';

const make = (finished = true) => {
    let snap = { finished, serial: 0, message: undefined } as unknown as StorySnapshot;
    const tips = new Tips({
        story: {
            get current() {
                return snap;
            }
        },
        set: (patch) => void (snap = { ...snap, ...patch })
    });
    return { tips, snap: () => snap };
};

describe('Tips', () => {
    it('says a tip once the opening is over, and each only once', () => {
        const { tips, snap } = make();
        tips.notify('home');
        expect(snap().message).toBe(TIPS.home);
        expect(snap().serial).toBe(1);
        tips.dismiss();
        tips.notify('home');

        expect(snap().message).toBeUndefined();
        expect(snap().serial).toBe(1);
    });

    it('says nothing while the opening plays', () => {
        const { tips, snap } = make(false);
        tips.notify('home');

        expect(snap().message).toBeUndefined();
    });

    it('puts a tip away after its few seconds, never by a long stall', () => {
        const { tips, snap } = make();
        tips.notify('home');
        tips.tick(5);
        expect(snap().message).toBeDefined();
        for (let i = 0; i < 200; i++) tips.tick(0.1);

        expect(snap().message).toBeUndefined();
    });

    it('lets another tip take the place of the one on show', () => {
        const { tips, snap } = make();
        tips.notify('home');
        tips.notify('realm');

        expect(snap().message).toBe(TIPS.realm);
    });

    it('puts a tip away at once without a word, and says all again after forgetting', () => {
        const { tips, snap } = make();
        tips.notify('home');
        tips.put();
        expect(tips.left).toBe(0);
        tips.hush();
        tips.notify('home');
        expect(snap().serial).toBe(1);
        tips.forget();
        tips.notify('home');

        expect(snap().message).toBe(TIPS.home);
        expect(snap().serial).toBe(2);
    });
});
