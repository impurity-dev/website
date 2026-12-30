import { audioRepository } from '#lib/_test/repositories';
import { BrowserService } from '#lib/core/runtime/browser-service';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioEngine, AudioParts } from './engine';
import { soundMood } from '#lib/kit/audio/mixer/mood';
import { STEPS_PER_BAR, stepSeconds } from '#lib/kit/audio/synth/groove';

/** A page that makes the one audio context a test hands it. */
class ContextBrowser extends BrowserService {
    constructor(private readonly made: AudioContext) {
        super();
    }

    override audioContext = () => this.made;
}

const grooveStep = vi.fn();
vi.mock('#lib/kit/audio/synth/synth', () => ({
    // a synth that takes whatever it is asked (made with `new`: what it gives back is the synth)
    Synth: function () {
        return new Proxy({ grooveStep } as Record<string, unknown>, {
            get: (synth, name: string) => (synth[name] ??= vi.fn())
        });
    }
}));

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

/** An engine on a fake clock, and a way to let some seconds of it go by. */
const playable = () => {
    vi.useFakeTimers();
    vi.stubGlobal('AudioContext', class {});
    vi.stubGlobal('document', { addEventListener: vi.fn(), removeEventListener: vi.fn() });
    const context = { currentTime: 0, state: 'running', close: vi.fn() };
    const engine = new AudioEngine({
        repository: audioRepository(),
        browser: new ContextBrowser(context as unknown as AudioContext)
    });
    const play = (seconds: number) => {
        for (let t = 0; t < seconds; t += 0.2) {
            context.currentTime += 0.2;
            vi.advanceTimersByTime(200);
        }
    };
    return { engine, play };
};

describe('a dropped beat', () => {
    it('does not outlast the song starting again on another of the jukebox’s tracks', () => {
        const { engine, play } = playable();
        engine.start();
        engine.setArrangement('calm');
        play(60);
        engine.dropBeat();
        grooveStep.mockClear();
        engine.setArrangement('arcade', 3);
        play(5);
        expect(grooveStep).toHaveBeenCalled();
        engine.stop();
    });
});

describe('the scan', () => {
    it('plays the break-in’s music on while you are scanned and let in, never held back or restarted', () => {
        const { engine, play } = playable();
        engine.start();
        engine.setArrangement('horror');
        engine.setArrangement('groove');
        engine.setScanning(true);
        grooveStep.mockClear();
        play(5);
        const during = grooveStep.mock.calls.map(([event]) => event.kind);
        expect(during).toContain('bass');
        engine.setScanning(false);
        grooveStep.mockClear();
        play(3);
        // no jump to the drop: the song just goes on
        expect(grooveStep.mock.calls.some(([event]) => event.kind === 'impact')).toBe(false);
        expect(grooveStep).toHaveBeenCalled();
        engine.stop();
    });
});

describe('the turn', () => {
    it('is climbed into, held a breath, and lands on a bar line', () => {
        vi.useFakeTimers();
        vi.stubGlobal('AudioContext', class {});
        vi.stubGlobal('document', { addEventListener: vi.fn(), removeEventListener: vi.fn() });
        const context = { currentTime: 0, state: 'running', close: vi.fn() };
        const engine = new AudioEngine({
            repository: audioRepository(),
            browser: new ContextBrowser(context as unknown as AudioContext)
        });
        const play = (seconds: number) => {
            for (let t = 0; t < seconds; t += 0.1) {
                context.currentTime += 0.1;
                vi.advanceTimersByTime(100);
            }
        };
        engine.start();
        engine.setArrangement('calm');
        play(0.1);
        grooveStep.mockClear();
        play(5);
        const began = grooveStep.mock.calls.find(([event]) => event.kind === 'pad')![1];
        grooveStep.mockClear();
        engine.setArrangement('falter');
        play(5);
        const calls = grooveStep.mock.calls as [{ kind: string }, number][];
        expect(calls[0][0].kind).toBe('riser');
        const [, hit] = calls.find(([event]) => event.kind === 'impact')!;
        const bar = stepSeconds('calm') * STEPS_PER_BAR;
        // counted from a sixteenth of the street's beat heard before
        const steps = (hit - began) / stepSeconds('calm');
        expect(steps).toBeCloseTo(Math.round(steps));
        const kicks = calls.filter(([event, at]) => event.kind === 'kick' && at < hit);
        expect(Math.max(...kicks.map(([, at]) => at))).toBeLessThan(hit - bar / 4 + 0.001);
        engine.stop();
    });
});

describe('AudioEngine without audio', () => {
    it('does nothing, safely, before it is started or without audio support', () => {
        const engine = new AudioEngine({ repository: audioRepository(), browser: new BrowserService() });
        engine.play('key');
        engine.setMood(soundMood(undefined));
        engine.start();
        expect(engine.started).toBe(false);
        engine.stop();
    });

    it('remembers settings and keeps the volume in range', () => {
        const engine = new AudioEngine({ repository: audioRepository(), browser: new BrowserService() });
        engine.configure({ volume: 7, muted: true });
        expect(engine.config).toEqual({ volume: 1, muted: true });
    });
});

describe('the parts of a run', () => {
    it('come from the parts it is given: the session is handed the context and the synth', () => {
        vi.stubGlobal('AudioContext', class {});
        const session = vi.fn(() => ({ dispose: vi.fn() }) as never);
        const context = { currentTime: 0, state: 'running', close: vi.fn(), destination: {} };
        const engine = new AudioEngine({
            repository: audioRepository(),
            browser: new ContextBrowser(context as unknown as AudioContext),
            parts: Object.assign(new AudioParts(), { session })
        });
        engine.start();

        expect(session).toHaveBeenCalledWith(expect.objectContaining({ context }));
        engine.stop();
    });
});
