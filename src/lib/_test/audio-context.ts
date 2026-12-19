/**
 * A stand-in for the Web Audio graph: every node and parameter takes whatever is asked of it
 * (connect, start, setTargetAtTime...), and each call is recorded with its arguments.
 */
type Call = { name: string; args: unknown[] };

export const fakeAudio = () => {
    const calls: Call[] = [];
    const thing = (name: string): unknown =>
        new Proxy(function () {}, {
            get: (_, key) => {
                if (key === 'value' || key === 'currentTime') return 0;
                if (typeof key === 'symbol') return undefined;
                return thing(`${name}.${key}`);
            },
            set: () => true,
            apply: (_, __, args) => {
                calls.push({ name, args });
                return thing(`${name}()`);
            }
        });
    const buffer = (channels: number, length: number) => ({ getChannelData: () => new Float32Array(length), numberOfChannels: channels, length });
    const context = new Proxy({} as Record<string, unknown>, {
        get: (_, key) => {
            if (key === 'currentTime') return 0;
            if (key === 'sampleRate') return 48000;
            if (key === 'createBuffer') return (channels: number, length: number) => buffer(channels, length);
            if (typeof key === 'symbol') return undefined;
            return thing(String(key));
        }
    }) as unknown as BaseAudioContext;
    const node = thing('node') as AudioNode;
    return { context, node, calls, buffer: buffer(1, 4800) as unknown as AudioBuffer };
};
