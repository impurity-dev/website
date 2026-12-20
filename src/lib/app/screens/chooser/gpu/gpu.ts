/** Whether this machine can draw the 3D world, asked before the visitor goes in. */

/** The text is one short line, so the card keeps its size when the answer comes in. */
export type GpuStatus = { level: 'ok' | 'warn' | 'bad'; text: string };

/** What is needed of `navigator.gpu`. */
export type Gpu = {
    requestAdapter(): Promise<{
        info?: { isFallbackAdapter?: boolean };
        isFallbackAdapter?: boolean;
    } | null>;
};

const NONE: GpuStatus = { level: 'bad', text: 'No WebGPU: no 3D.' };

export const gpuStatus = async (gpu: Gpu | undefined): Promise<GpuStatus> => {
    // a browser may have `navigator.gpu` and still give no adapter, or refuse outright
    const adapter = await gpu?.requestAdapter().catch(() => null);
    if (!adapter) return NONE;
    // older browsers say it on the adapter itself
    return (adapter.info?.isFallbackAdapter ?? adapter.isFallbackAdapter) ? { level: 'warn', text: 'Software only, slow.' } : { level: 'ok', text: 'WebGPU ready.' };
};
