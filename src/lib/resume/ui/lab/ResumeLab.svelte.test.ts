import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LabSession } from '#lib/resume/viz';
import { flatContext, press, screens } from '#lib/_test/mount';
import { Settings } from '#lib/core/runtime/settings';
import { BrowserService } from '#lib/core/runtime/browser-service';
import { Lab, LABS } from '#lib/resume/rules/lab';

const browserService = new BrowserService();
vi.mock('#lib/core/runtime/browser-context', () => ({ getBrowser: () => browserService }));
const { default: ResumeLab } = await import('./ResumeLab.svelte');

const { show } = screens();

beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => flatContext()) as never);
});

const mountLab = (active: string) => {
    const lab = new Lab({ session: new LabSession({ seed: 2 }) });
    const target = show(ResumeLab, { settings: new Settings({ matches: () => true }), lab, active });
    return { target, lab };
};

describe('ResumeLab', () => {
    it('is the section of the simulations, with a tab for each and the pipeline or the platform in it', () => {
        const pipeline = mountLab('pipeline').target;

        expect(pipeline.querySelector('#cluster')).not.toBeNull();
        expect(pipeline.querySelectorAll('[role="tab"]')).toHaveLength(LABS.length);
        expect(pipeline.querySelector('[aria-selected="true"]')!.textContent).toContain(LABS.find((l) => l.id === 'pipeline')!.title.replaceAll(' ', '-'));
        expect(mountLab('platform').target.querySelector('[aria-selected="true"]')!.textContent).toContain(LABS.find((l) => l.id === 'platform')!.title.replaceAll(' ', '-'));
    });

    it('shows the other simulation when its tab is pressed', () => {
        const { target, lab } = mountLab('pipeline');
        const tabs = [...target.querySelectorAll('[role="tab"]')];
        press(tabs.find((t) => t.getAttribute('aria-selected') === 'false'));

        expect(lab.active).toBe('platform');
    });
});
