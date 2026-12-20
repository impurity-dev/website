import { afterEach, describe, expect, it, vi } from 'vitest';

const loadLogger = async (dev: boolean) => {
    vi.resetModules();
    vi.stubEnv('DEV', dev);
    return (await import('./logging')).logger;
};

describe('logger', () => {
    afterEach(() => vi.restoreAllMocks());

    it('routes each level to the matching console method with a level prefix in dev', async () => {
        const log = vi.spyOn(console, 'log').mockImplementation(() => {});
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const logger = await loadLogger(true);

        logger.debug('d', 1);
        logger.info('i');
        logger.warn('w');
        logger.error('e', { code: 2 });

        expect(log).toHaveBeenNthCalledWith(1, '[debug]', 'd', 1);
        expect(log).toHaveBeenNthCalledWith(2, '[info]', 'i');
        expect(warn).toHaveBeenCalledWith('[warn]', 'w');
        expect(error).toHaveBeenCalledWith('[error]', 'e', { code: 2 });
    });

    it('is silent outside dev', async () => {
        const spies = (['log', 'warn', 'error'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
        const logger = await loadLogger(false);

        logger.debug('d');
        logger.info('i');
        logger.warn('w');
        logger.error('e');

        for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    });
});
