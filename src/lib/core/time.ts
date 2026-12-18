/** Longest step the game's clocks take at once, so a stalled tab cannot fail anyone. */
export const MAX_STEP = 0.1;

/**
 * Let the page run what is waiting (painting, input) before going on. A message channel rather
 * than a timeout: timeouts are throttled to a second apiece in a background tab.
 */
export const breathe = () =>
    new Promise<void>((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => {
            channel.port1.close();
            resolve();
        };
        channel.port2.postMessage(undefined);
    });
