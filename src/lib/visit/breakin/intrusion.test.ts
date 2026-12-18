import { BUTLER } from '#lib/kit/butler';
import { describe, expect, it } from 'vitest';
import { COLD, Intrusion, STEPS } from './intrusion';

const booted = () => {
    const way = new Intrusion();
    way.boot();
    way.drain();
    return way;
};
const said = (way: Intrusion, line: string) => {
    way.type(line);
    return way
        .drain()
        .map((l) => l.text)
        .join('\n');
};
const THROUGH = ['ifup ghost0', 'nmap nexus.grid', 'cat drop/creds.bak', 'ssh maint@nexus.grid', 'lantern-9', './uplink --attach'];

describe('the way in', () => {
    it('boots the rig, then goes stage by stage to the biometric capture', () => {
        const way = new Intrusion();
        expect(way.snapshot()).toMatchObject({ stage: 'cold', offer: undefined });
        way.type('ifup ghost0');
        expect(way.machine.state).toBe('cold');
        way.boot();
        const seen: string[] = [way.machine.state];
        for (const line of THROUGH) {
            way.type(line);
            seen.push(way.machine.state);
        }
        expect(seen).toEqual(STEPS.slice(1));
        expect(way.snapshot()).toMatchObject({ done: true, offer: undefined });
        expect(
            way
                .drain()
                .map((l) => l.text)
                .join(' ')
        ).toMatch(/biometric hash is required/);
    });

    it('can be gone through by taking what is offered at each step', () => {
        const way = booted();
        for (let i = 0; i < 12 && !way.snapshot().done; i++) way.type(way.snapshot().offer!);
        expect(way.snapshot().done).toBe(true);
    });

    it('takes the real spellings', () => {
        const way = booted();
        way.type('sudo ip link set dev ghost0 up');
        way.type('nmap -sV -p- nexus');
        way.type('ls /tmp/drop');
        way.type('cat /tmp/drop/creds.bak');
        way.type('ssh maint@nexus');
        way.type('lantern-9');
        way.type('uplink');
        expect(way.snapshot().done).toBe(true);
    });

    it('says why a wrong line is wrong, and stays', () => {
        const way = booted();
        expect(said(way, 'rm -rf /')).toMatch(/rm: not here/);
        expect(said(way, 'hint')).toMatch(/try: ifup ghost0/);
        way.type('ifup ghost0');
        way.type('nmap nexus.grid');
        expect(said(way, 'cat drop/nothing')).toMatch(/no such file/);
        way.type('cat drop/ops.log');
        expect(way.machine.state).toBe('loot');
        way.type('cat drop/creds.bak');
        expect(said(way, 'ssh root@nexus.grid')).toMatch(/Permission denied/);
        way.type('ssh maint@nexus.grid');
        expect(said(way, 'hunter2')).toMatch(/\*{8}\nPermission denied/);
        expect(way.snapshot()).toMatchObject({ stage: 'password', secret: true });
    });

    it('never holds anyone up: skip goes straight to the capture, even while booting', () => {
        for (const way of [new Intrusion(), booted()]) {
            way.skip();
            expect(way.snapshot().done).toBe(true);
        }
        const way = booted();
        way.type('skip');
        expect(way.snapshot().done).toBe(true);
    });

    it('hints that something is wrong, and never says what', () => {
        const way = booted();
        const all = [...COLD.map((l) => l.text)];
        for (const line of ['ps', 'who', ...THROUGH.slice(0, 2), 'cat drop/ops.log', ...THROUGH.slice(2)]) {
            all.push(said(way, line));
        }
        const text = all.join('\n');
        expect(text).toMatch(/iris/);
        expect(text).toMatch(/do not enrol your face/);
        expect(text).toMatch(/mirror/);
        expect(text).not.toMatch(/watcher|we can see you|it is awake/i);
    });
});

describe('the recruiter’s machine', () => {
    it('boots the recruiting suite, which finds one candidate who answers no one, and its butler speaks', () => {
        const text = COLD.map((l) => l.text).join('\n');
        expect(text).toContain(BUTLER.product.toLowerCase());
        expect(text).toMatch(/1 match: tyler @ nexus\.grid/);
        expect(text).toMatch(/0 replies/);
        const butler = COLD.filter((l) => l.tone === 'butler');
        expect(butler.length).toBeGreaterThan(0);
        for (const line of butler) expect(line.text.startsWith(`${BUTLER.name}:`)).toBe(true);
    });
});
