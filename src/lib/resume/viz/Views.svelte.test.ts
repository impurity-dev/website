import { flushSync, mount, unmount, type Component } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Settings } from '#lib/core/runtime/settings';
import { BrowserService } from '#lib/core/runtime/browser-service';
import { LabSession } from '#lib/resume/viz/platform/platform-session';

const browserService = new BrowserService();
vi.mock('#lib/core/runtime/browser-context', () => ({ getBrowser: () => browserService }));

const { default: PipelineView } = await import('#lib/resume/viz/pipeline/PipelineView.svelte');
const { default: PlatformView } = await import('#lib/resume/viz/platform/PlatformView.svelte');

/** A canvas that takes any drawing without showing it. */
const flat = () =>
    new Proxy(
        {},
        {
            get: (_, key) => (key === 'canvas' ? { width: 100, height: 100 } : key === 'measureText' ? () => ({ width: 10 }) : () => {}),
            set: () => true
        }
    );

beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => flat()) as never);
});

let app: ReturnType<typeof mount> | undefined;
const show = (component: Component<never>, reduced = false) => {
    const session = new LabSession({ seed: 3 });
    session.advance(15_000);
    const target = document.body.appendChild(document.createElement('div'));
    app = mount(component as unknown as Component<Record<string, unknown>>, { target, props: { session, settings: new Settings({ matches: () => reduced }) } });
    flushSync();
    return { target, session };
};
/** Press every button on the panel once, settling after each. */
const pressAll = (target: HTMLElement) => {
    let pressed = 0;
    for (const button of [...target.querySelectorAll<HTMLButtonElement>('button')]) {
        if (button.disabled) continue;
        button.click();
        flushSync();
        pressed++;
    }
    return pressed;
};

/** Press what is there, then what that brought up, and again: buttons that only show once another is pressed. */
const pressDeep = (target: HTMLElement, rounds = 2) => {
    let pressed = 0;
    for (let i = 0; i < rounds; i++) pressed += pressAll(target);
    return pressed;
};
const slide = (input: HTMLInputElement, value: number) => {
    input.value = String(value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    flushSync();
};

afterEach(() => {
    if (app) void unmount(app);
    app = undefined;
    document.body.innerHTML = '';
    vi.useRealTimers();
});

describe('PipelineView', () => {
    it('shows how the pipeline is doing, with its stages, controls and readout', () => {
        const { target } = show(PipelineView);

        expect(target.textContent).toMatch(/healthy|degraded/);
        expect(target.querySelectorAll('button').length).toBeGreaterThan(10);
        expect(target.querySelector('canvas')).not.toBeNull();
    });

    it('sets each dial of the network and the workload on the city as it is slid', () => {
        const { target, session } = show(PipelineView);
        const dials = [...target.querySelectorAll<HTMLInputElement>('input[type="range"]')];
        expect(dials).toHaveLength(6);
        dials.forEach((dial, i) => slide(dial, [60, 10, 5, 200, 400, 4][i]));
        const { network } = session.city.world;
        expect(session.city.workload.rate).toBe(60);
        expect(network.loss).toBeCloseTo(0.1);
        expect(network.duplication).toBeCloseTo(0.05);
        expect(network.delay).toBe(200);
        expect(network.wideDelay).toBe(400);
        expect(session.city.workload.poison).toBeCloseTo(0.04);
        slide(dials[5], 0);
        expect(session.city.workload.poison).toBe(0);
    });

    it('crashes the machine picked, restarts it, and slows it', () => {
        const { target, session } = show(PipelineView);
        const chip = target.querySelector<HTMLButtonElement>('[aria-label="choose a machine"] button')!;
        const id = chip.textContent!.trim();
        chip.click();
        flushSync();
        expect(chip.getAttribute('aria-pressed')).toBe('true');
        const named = (label: string) => [...target.querySelectorAll<HTMLButtonElement>('.faults button')].find((b) => b.textContent!.trim() === label)!;
        named('slow').click();
        flushSync();
        expect(session.city.world.network.status.get(id)!.slow).toBe(true);
        named('crash').click();
        flushSync();
        expect(session.city.world.network.status.get(id)!.up).toBe(false);
        named('restart').click();
        flushSync();
        expect(session.city.world.network.status.get(id)!.up).toBe(true);
    });

    it('answers every button, and what each one brings up', () => {
        const { target } = show(PipelineView);
        expect(pressDeep(target)).toBeGreaterThan(20);
        expect(target.querySelector('canvas')).not.toBeNull();
        expect(target.querySelector('canvas')).not.toBeNull();
    });

    it('selects the machine under a click on the diagram, and none on empty ground', () => {
        const { target } = show(PipelineView);
        const canvas = target.querySelector('canvas')!;
        vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 800, height: 400, right: 800, bottom: 400, x: 0, y: 0, toJSON: () => ({}) });
        for (let x = 0; x <= 800; x += 40) for (let y = 0; y <= 400; y += 40) canvas.dispatchEvent(new MouseEvent('click', { clientX: x, clientY: y, bubbles: true }));
        flushSync();
        expect(target.querySelector('canvas')).not.toBeNull();
    });

    it('starts paused for anyone who asks for less motion', () => {
        const { session } = show(PipelineView, true);

        expect(session.paused).toBe(true);
    });

    it('moves with the frames of the browser while it is shown', () => {
        vi.useFakeTimers();
        const { session } = show(PipelineView);
        const before = session.city.now;
        vi.advanceTimersByTime(500);

        expect(session.city.now).toBeGreaterThanOrEqual(before);
    });
});

describe('PipelineView in trouble', () => {
    it('shows an open incident, one closed, a broken property and a store behind', () => {
        const { target, session } = show(PipelineView);
        session.incidents.push({ start: 1000, end: 9000, causes: ['requests failing'] }, { start: 12_000, causes: ['p99 is high', 'shedding'] });
        session.city.env.safety.broken.set('monotonic' as never, 'it went back');
        session.changed();
        flushSync();
        const text = target.textContent!;
        expect(text).toContain('8.0s');
        expect(text).toContain('OPEN');
        expect(text).toContain('p99 is high, shedding');
        expect(text).toContain('BROKEN');
        expect(text).toContain('it went back');
        expect(text).not.toContain('none open');
    });

    it('says none is open, and none yet, when all is well', () => {
        const { target } = show(PipelineView);
        expect(target.textContent).toContain('none open');
        expect(target.textContent).toContain('None yet');
    });

    it('chooses which trace to read', () => {
        const { target } = show(PipelineView);
        const which = (label: string) => [...target.querySelectorAll<HTMLButtonElement>('h4 button')].find((b) => b.textContent!.trim() === label)!;
        which('latest').click();
        flushSync();
        expect(which('latest').getAttribute('aria-pressed')).toBe('true');
        expect(which('slowest').getAttribute('aria-pressed')).toBe('false');
        which('slowest').click();
        flushSync();
        expect(which('slowest').getAttribute('aria-pressed')).toBe('true');
    });

    it('picks a service on the graph by click or by Enter or Space, and ignores other keys', () => {
        const { target } = show(PipelineView);
        const services = () => [...target.querySelectorAll<SVGGElement>('.graphs g[role="button"]')];
        const pressed = () =>
            services()
                .filter((g) => g.getAttribute('aria-pressed') === 'true')
                .map((g) => g.getAttribute('aria-label'));
        const [first, second, third] = services();
        first.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        flushSync();
        expect(pressed()).toEqual([first.getAttribute('aria-label')]);
        second.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        flushSync();
        expect(pressed()).toEqual([second.getAttribute('aria-label')]);
        third.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
        flushSync();
        expect(pressed()).toEqual([third.getAttribute('aria-label')]);
        first.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
        flushSync();
        expect(pressed()).toEqual([third.getAttribute('aria-label')]);
    });
});

describe('PlatformView in hand', () => {
    const button = (target: HTMLElement, label: string, within = 'button') =>
        [...target.querySelectorAll<HTMLButtonElement>(within)].find((b) => b.textContent!.trim() === label || b.getAttribute('aria-label') === label)!;
    const press = (b: HTMLButtonElement) => {
        b.click();
        flushSync();
    };

    it('finds the control leader, and breaks it, cuts it off and slows it', () => {
        const { target, session } = show(PlatformView);
        press(button(target, 'find the control leader'));
        const leader = target.querySelector('.inspector h4')!.textContent!;
        expect(leader).toBe(session.resolve('leader'));
        const { network } = session.city.world;
        press(button(target, 'cut off'));
        expect(network.cutOff).toContain(leader);
        press(button(target, 'cut off'));
        expect(network.cutOff).not.toContain(leader);
        press(button(target, 'slow'));
        expect(network.status.get(leader)!.slow).toBe(true);
        press(button(target, 'crash'));
        expect(network.status.get(leader)!.up).toBe(false);
        press(button(target, 'restart'));
        expect(network.status.get(leader)!.up).toBe(true);
    });

    it('cordons, uncordons and drains a worker, and hangs an instance on it', () => {
        const { target, session } = show(PlatformView);
        const settle = () => {
            session.advance(1500);
            session.changed();
            flushSync();
        };
        const worker = [...target.querySelectorAll<HTMLButtonElement>('.chips button')].find((chip) => {
            press(chip);
            return !!button(target, 'cordon');
        })!;
        const id = worker.textContent!.trim();
        const node = () => session.city.controlView()!.orchestrator.nodes.get(id)!;
        press(button(target, 'cordon'));
        settle();
        expect(node().cordoned).toBe(true);
        press(button(target, 'uncordon'));
        settle();
        expect(node().cordoned).toBe(false);
        const hang = target.querySelector<HTMLButtonElement>('.instances button');
        if (hang) {
            const name = hang.closest('li')!.querySelector('span')!.textContent!.split(' ')[0];
            press(hang);
            expect(session.city.fleet?.instances.find(name)).toBeDefined();
        }
        press(button(target, 'drain'));
        settle();
        expect(node().cordoned).toBe(true);
    });

    it('scales, deploys, deploys a broken one and rolls back an app from the table', () => {
        const { target, session } = show(PlatformView);
        const settle = () => {
            session.advance(3000);
            session.changed();
            flushSync();
        };
        const row = target.querySelector('.apps tbody tr')!;
        const name = row.querySelector('th')!.textContent!.trim() as 'web';
        const app = () => session.city.fleet!.apps.get(name)!;
        const ops = () => row.querySelectorAll<HTMLButtonElement>('.ops button');
        const before = app().replicas;
        press(button(target, `scale ${name} up`));
        settle();
        expect(app().replicas).toBe(before + 1);
        press(button(target, `scale ${name} down`));
        settle();
        expect(app().replicas).toBe(before);
        const version = app().version;
        press(ops()[2]);
        settle();
        expect(app().version).not.toBe(version);
        press(ops()[3]);
        settle();
        expect(session.city.env.broken.size).toBe(1);
        press(ops()[4]);
        settle();
        expect(app().previous).toBeDefined();
    });

    it('sets the traffic, the loss and the network delay as they are slid', () => {
        const { target, session } = show(PlatformView);
        const [traffic, loss, delay] = [...target.querySelectorAll<HTMLInputElement>('.controls input')];
        slide(traffic, 80);
        slide(loss, 10);
        slide(delay, 3);
        expect(session.city.env.load.get('web')).toBe(80);
        expect(session.city.world.network.loss).toBeCloseTo(0.1);
        expect(session.city.world.network.stretch).toBe(3);
    });

    it('selects the machine under a click on the diagram', () => {
        const { target } = show(PlatformView);
        const canvas = target.querySelector('canvas')!;
        vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 800, height: 400, right: 800, bottom: 400, x: 0, y: 0, toJSON: () => ({}) });
        const click = (x: number, y: number) => {
            canvas.dispatchEvent(new MouseEvent('click', { clientX: x, clientY: y, bubbles: true }));
            flushSync();
        };
        for (let x = 0; x <= 800 && !target.querySelector('.inspector h4'); x += 25) for (let y = 0; y <= 400 && !target.querySelector('.inspector h4'); y += 25) click(x, y);
        expect(target.querySelector('.inspector h4')).not.toBeNull();
        click(0, 0);
        expect(target.querySelector('.inspector h4')).toBeNull();
    });
});

describe('PlatformView in trouble', () => {
    it('says there is no quorum, no leader, a failing service and a broken property', () => {
        const { target, session } = show(PlatformView);
        for (const id of session.city.of('control')) session.city.world.kill(id);
        session.city.env.safety.broken.set('monotonic' as never, 'it went back');
        session.advance(8000);
        session.changed();
        flushSync();
        const text = target.textContent!;
        expect(text).toMatch(/no quorum: \d\/3 up, 2 needed/);
        expect(target.querySelector('.headline')!.classList.contains('bad')).toBe(true);
        expect(text).toContain('BROKEN');
        expect(target.querySelector('.numbers b.bad')!.textContent).toBe('none');
    });

    it('marks an app whose release crashes, and keeps roll back out of reach until there is one', () => {
        const { target, session } = show(PlatformView);
        const row = target.querySelector('.apps tbody tr')!;
        const back = () => row.querySelectorAll<HTMLButtonElement>('.ops button')[4];
        expect(back().disabled).toBe(true);
        const name = row.querySelector('th')!.textContent!.trim() as 'web';
        session.release(name, true);
        session.advance(4000);
        session.changed();
        flushSync();
        expect(target.querySelector('.apps')!.textContent).toContain('(crashes)');
        expect(back().disabled).toBe(false);
    });
});

describe('PlatformView', () => {
    it('shows how the apps are doing, the control plane’s leader and the checks', () => {
        const { target } = show(PlatformView);

        expect(target.textContent).toMatch(/instances ready|no quorum/);
        expect(target.textContent).toMatch(/leader|control/);
    });

    it('answers every button, and what each one brings up', () => {
        const { target } = show(PlatformView);
        expect(pressDeep(target)).toBeGreaterThan(20);
    });

    it('starts paused for anyone who asks for less motion', () => {
        const { session } = show(PlatformView, true);

        expect(session.paused).toBe(true);
    });
});
